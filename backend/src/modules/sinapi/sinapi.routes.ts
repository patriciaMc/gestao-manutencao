import { exigirSetorAdministrativo } from '../../lib/escopo-administrativo';
import { Router } from 'express';
import { AppError } from '../../errors/AppError';
import { buscarPorId } from '../manutencoes/manutencoes.service';
import { tabelasParaChamado } from './precos';
import { Perfil, type Prisma } from '@prisma/client';
import { z } from 'zod';
import { coberturaContrato, modalidadePrestador } from '../../lib/escopo-prestador';
import type { AuthPayload } from '../../middlewares/auth';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitir, permitirCom } from '../../middlewares/rbac';

// Tabela de referência SINAPI usada para precificar serviços e materiais do chamado civil.
// Consulta para quem monta ou aprova o orçamento; o cadastro dos itens ainda é feito por seed/importação.
export const sinapiRouter = Router();

sinapiRouter.use(autenticar, (req, _res, next) => {
  exigirSetorAdministrativo(req.usuario!, 'CIVIL');
  next();
});

const LIMITE = 50;
const LIMITE_FAVORITOS = 100;
const contratoIdSchema = z.string().uuid();
const codigoSchema = z.string().trim().min(1).max(20);
const origemSinapi: Prisma.ItemSinapiWhereInput = { OR: [{ tabelaPrecoId: null }, { tabelaPreco: { origem: 'SINAPI' } }] };

async function contratoDoPrestador(id: string, usuario: AuthPayload) {
  const prestadorId = usuario.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const contrato = await prisma.contrato.findFirst({ where: { id, prestadorId, ...(modalidadePrestador(usuario) && coberturaContrato('CIVIL')) }, select: { id: true, regraSinapi: true } });
  if (!contrato) throw new AppError('Contrato não encontrado.', 404);
  return contrato;
}

function regraDoContrato(regra?: string, permiteOrcamento = true): Prisma.ItemSinapiWhereInput {
  if (regra !== 'COMPOSICOES' && regra !== 'ITENS_SEPARADOS') return {};
  const tipo: Prisma.ItemSinapiWhereInput = { tipo: regra === 'COMPOSICOES' ? 'COMPOSICAO' : { not: 'COMPOSICAO' } };
  return permiteOrcamento ? { OR: [tipo, { tabelaPreco: { origem: { in: ['ORCAMENTO', 'LICITACAO'] } } }] } : tipo;
}

sinapiRouter.get('/', permitirCom(['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR', 'CONTRATOS_GERENCIAR'], Perfil.TERCEIRIZADA), async (req, res) => {
  const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 80) : '';
  const manutencaoId = typeof req.query.manutencaoId === 'string' ? req.query.manutencaoId : undefined;
  const apenasSinapi = req.query.origem === 'SINAPI';
  const codigoExato = req.query.codigo === undefined ? undefined : codigoSchema.parse(req.query.codigo);
  const contratoDireto = !manutencaoId && req.query.contratoId !== undefined
    ? await contratoDoPrestador(contratoIdSchema.parse(req.query.contratoId), req.usuario!) : null;
  const chamado = manutencaoId ? await buscarPorId(req.usuario!, manutencaoId) : null;
  if (chamado && chamado.tipo !== 'CIVIL') throw new AppError('Tabela de preços disponível apenas para chamados civis.', 422);
  const execucao = req.query.medicao === '1' ? chamado?.ordemServico?.saidaEm ?? chamado?.ordemServico?.executadaEm ?? chamado?.aguardandoRetornoEm ?? chamado?.dataConclusao : null;
  const tabelas = await tabelasParaChamado(chamado?.contratoItem?.contratoId ?? chamado?.contratoId ?? contratoDireto?.id, execucao ?? undefined);
  const contratoId = chamado?.contrato?.id ?? chamado?.contratoId;
  const regra = contratoId ? (await prisma.contrato.findUnique({ where: { id: contratoId }, select: { regraSinapi: true } }))?.regraSinapi : contratoDireto?.regraSinapi;
  const itens = await prisma.itemSinapi.findMany({
    where: {
      ativo: true,
      tabelaPrecoId: tabelas ? { in: tabelas } : null,
      AND: [
        ...(chamado ? [{ OR: [{ categoriaCivilId: null }, { categoriaCivilId: chamado.categoriaCivilId ?? null }] }] : []),
        regraDoContrato(regra, !apenasSinapi && !contratoDireto),
        ...(apenasSinapi || contratoDireto ? [origemSinapi] : []),
      ],
      ...(codigoExato && { codigo: codigoExato }),
      ...(busca
        ? { OR: [{ codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } }] }
        : {}),
    },
    include: { tabelaPreco: { select: { origem: true, nome: true } } },
    orderBy: { descricao: 'asc' },
    take: LIMITE,
  });
  res.json(req.usuario!.perfil === Perfil.TERCEIRIZADA
    ? itens.map(({ preco: _preco, ...item }) => item)
    : itens);
});

const favoritoSelect = { codigo: true, descricao: true } as const;

function prestadorDaSessao(prestadorId: string | null) {
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  return prestadorId;
}

sinapiRouter.get('/favoritos', permitir(Perfil.TERCEIRIZADA), async (req, res) => {
  const prestadorId = prestadorDaSessao(req.usuario!.prestadorId);
  const { id } = await contratoDoPrestador(contratoIdSchema.parse(req.query.contratoId), req.usuario!);
  const favoritos = await prisma.codigoSinapiFavorito.findMany({ where: { contratoId: id, prestadorId, contrato: { prestadorId } }, select: favoritoSelect,
    orderBy: [{ criadoEm: 'desc' }, { codigo: 'asc' }], take: LIMITE_FAVORITOS });
  res.set('Cache-Control', 'private, no-store').json(favoritos);
});

sinapiRouter.put('/favoritos', permitir(Perfil.TERCEIRIZADA), async (req, res) => {
  const dados = z.object({ contratoId: contratoIdSchema, itemId: z.string().uuid() }).strict().parse(req.body);
  const prestadorId = prestadorDaSessao(req.usuario!.prestadorId);
  const contrato = await contratoDoPrestador(dados.contratoId, req.usuario!);
  const tabelas = await tabelasParaChamado(contrato.id);
  const item = await prisma.itemSinapi.findFirst({ where: { id: dados.itemId, ativo: true,
    tabelaPrecoId: tabelas ? { in: tabelas } : null, AND: [origemSinapi, regraDoContrato(contrato.regraSinapi, false)],
  }, select: favoritoSelect });
  if (!item) throw new AppError('Selecione um código SINAPI vigente deste contrato.', 422);
  const favorito = await prisma.$transaction(async tx => {
    const vinculo = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM contrato WHERE id = ${contrato.id} AND prestador_id = ${prestadorId} FOR UPDATE`;
    if (!vinculo.length) throw new AppError('Contrato não encontrado.', 404);
    const escopo = { prestadorId, contratoId: contrato.id };
    const chave = { prestadorId_contratoId_codigo: { ...escopo, codigo: item.codigo } };
    const existente = await tx.codigoSinapiFavorito.findUnique({ where: chave, select: favoritoSelect });
    if (!existente && await tx.codigoSinapiFavorito.count({ where: escopo }) >= LIMITE_FAVORITOS) {
      throw new AppError('O contrato atingiu o limite de 100 códigos salvos.', 422);
    }
    return tx.codigoSinapiFavorito.upsert({ where: chave,
      create: { ...escopo, ...item }, update: { descricao: item.descricao }, select: favoritoSelect });
  });
  res.json(favorito);
});

sinapiRouter.delete('/favoritos', permitir(Perfil.TERCEIRIZADA), async (req, res) => {
  const { contratoId, codigo } = z.object({ contratoId: contratoIdSchema, codigo: codigoSchema }).parse(req.query);
  const prestadorId = prestadorDaSessao(req.usuario!.prestadorId);
  const contrato = await contratoDoPrestador(contratoId, req.usuario!);
  await prisma.codigoSinapiFavorito.deleteMany({ where: { contratoId: contrato.id, codigo, prestadorId, contrato: { prestadorId } } });
  res.status(204).end();
});
