import { Router } from 'express';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { calcularVigencia, itemPrecoSchema, lerItensPreco, numeroPreco, validarValidadeSinapi } from './importar-precos';

import { hojeCivil } from './precos';

export const tabelasContratoRouter = Router({ mergeParams: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, fields: 12 } });
const limite = limitarFrequencia({ janelaMs: 15 * 60 * 1000, max: 20, chave: (req) => req.usuario?.sub ?? req.ip ?? 'desconhecido' });
const percentual = z.string().transform(numeroPreco).pipe(z.number().min(0).max(100)).default(0);
const schema = z.object({
  nome: z.string().trim().min(2).max(120),
  origem: z.enum(['SINAPI', 'ORCAMENTO']),
  dataBase: z.string(),
  emitidaEm: z.string().optional(),
  localidade: z.string().trim().min(1).max(120).optional(),
  categoria: z.string().trim().min(1).max(160).optional(),
  validaAte: z.string().optional(),
  desconto: percentual,
  bdi: percentual,
  tipoPadrao: itemPrecoSchema.shape.tipo.optional(),
  itens: z.array(itemPrecoSchema).min(1).max(20000).optional(),
});

tabelasContratoRouter.get<{ id: string }>('/', async (req, res) => {
  res.json(await prisma.tabelaPrecoContrato.findMany({
    where: { contratoId: req.params.id, origem: { not: 'LICITACAO' } },
    orderBy: [{ dataBase: 'desc' }, { criadoEm: 'desc' }],
    include: { _count: { select: { itens: true } } },
  }));
});

tabelasContratoRouter.get<{ id: string; tabelaId: string }>('/:tabelaId/itens', async (req, res) => {
  const busca = String(req.query.busca ?? '').trim().slice(0, 100);
  res.json(await prisma.itemSinapi.findMany({
    where: {
      tabelaPrecoId: req.params.tabelaId, tabelaPreco: { contratoId: req.params.id },
      ...(busca && { OR: [{ codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } }, { categoriaCivil: { nome: { contains: busca, mode: 'insensitive' } } }] }),
    },
    include: { categoriaCivil: { select: { id: true, nome: true } } },
    orderBy: { codigo: 'asc' }, take: 50,
  }));
});

tabelasContratoRouter.post<{ id: string }>('/', limite, upload.single('arquivo'), async (req, res) => {
  const entrada = schema.parse(req.body);
  const contratoId = req.params.id;
  const vigencia = calcularVigencia(entrada.origem, entrada.dataBase);
  if (entrada.origem === 'SINAPI' && entrada.validaAte !== undefined) {
    vigencia.validaAte = validarValidadeSinapi(entrada.validaAte, vigencia.dataBase);
  }
  const emitidaEm = entrada.origem === 'SINAPI' && entrada.emitidaEm
    ? calcularVigencia('ORCAMENTO', entrada.emitidaEm).dataBase : undefined;
  const localidade = entrada.origem === 'SINAPI' ? entrada.localidade : undefined;
  const linhas = req.file ? lerItensPreco(req.file.buffer, entrada.tipoPadrao) : entrada.itens;
  if (!linhas?.length) throw new AppError('Inclua os itens da tabela de preços.', 422);
  if (new Set(linhas.map((item) => item.codigo.toUpperCase())).size !== linhas.length) throw new AppError('Há códigos duplicados.', 422);
  try {
    const criada = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${contratoId} FOR UPDATE`;
      const contrato = await tx.contrato.findFirst({
        where: { id: contratoId, itens: { some: { modalidade: 'CIVIL' } } }, select: { id: true, prestador: { select: { manutencaoPredial: true } }, itens: { where: { modalidade: 'CIVIL' }, select: { categoriaCivil: { select: { id: true, nome: true } } } } },
      });
      if (!contrato) throw new AppError('Cadastre um item de cobertura Civil no contrato antes de importar os preços.', 422);
      if (entrada.origem === 'SINAPI' && contrato.prestador?.manutencaoPredial === false) {
        throw new AppError('O prestador não está configurado para manutenção predial civil.', 422);
      }
      const categorias = new Map((contrato.itens ?? []).flatMap(({ categoriaCivil }) =>
        categoriaCivil ? [[categoriaCivil.nome.toLocaleLowerCase('pt-BR'), categoriaCivil.id]] : []));
      const classificadas = linhas.map(({ categoria, ...item }) => {
        const nome = categoria ?? entrada.categoria;
        const categoriaCivilId = nome ? categorias.get(nome.toLocaleLowerCase('pt-BR')) : undefined;
        if (nome && !categoriaCivilId) throw new AppError(`A categoria “${nome}” não está configurada para este contrato.`, 422);
        return { ...item, categoriaCivilId };
      });
      const tabela = await tx.tabelaPrecoContrato.create({
        data: { contratoId, nome: entrada.nome, origem: entrada.origem, ...vigencia, emitidaEm, localidade,
          descontoPercentual: entrada.origem === 'SINAPI' ? entrada.desconto : 0,
          bdiPercentual: entrada.origem === 'SINAPI' ? entrada.bdi : 0 },
      });
      for (let i = 0; i < linhas.length; i += 1000) {
        await tx.itemSinapi.createMany({ data: classificadas.slice(i, i + 1000).map((item) => ({
          ...item, codigo: item.codigo.toUpperCase(), tabelaPrecoId: tabela.id, referencia: entrada.dataBase.slice(0, 7),
        })) });
      }
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'CADASTRAR_TABELA_PRECO', entidade: 'contrato', entidadeId: contratoId,
        dadosDepois: { tabelaId: tabela.id, origem: tabela.origem, itens: linhas.length, ...vigencia, emitidaEm, localidade },
      }, tx);
      return { ...tabela, _count: { itens: linhas.length } };
    }, { timeout: 45000 });
    res.status(201).json(criada);
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe uma tabela com este nome e data no contrato.', 409);
    }
    throw erro;
  }
});

const editarSinapi = z.object({
  ativo: z.boolean().optional(),
  validaAte: z.string().optional(),
}).strict().refine((dados) => dados.ativo !== undefined || dados.validaAte !== undefined);

tabelasContratoRouter.patch<{ id: string; tabelaId: string }>('/:tabelaId', async (req, res) => {
  const dados = editarSinapi.parse(req.body);
  const atualizada = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${req.params.id} FOR UPDATE`;
    const antes = await tx.tabelaPrecoContrato.findFirst({
      where: { id: req.params.tabelaId, contratoId: req.params.id, origem: 'SINAPI' },
    });
    if (!antes) throw new AppError('Referência SINAPI não encontrada neste contrato.', 404);
    const validaAte = dados.validaAte === undefined
      ? antes.validaAte : validarValidadeSinapi(dados.validaAte, antes.dataBase);
    if (dados.ativo === true && validaAte < hojeCivil()) {
      throw new AppError('Atualize a data de validade antes de ativar uma referência vencida.', 422);
    }
    const tabela = await tx.tabelaPrecoContrato.update({
      where: { id: antes.id }, data: { ativo: dados.ativo, validaAte },
      include: { _count: { select: { itens: true } } },
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_VIGENCIA_SINAPI', entidade: 'contrato', entidadeId: req.params.id,
      dadosAntes: { tabelaId: antes.id, ativo: antes.ativo, validaAte: antes.validaAte },
      dadosDepois: { tabelaId: tabela.id, ativo: tabela.ativo, validaAte: tabela.validaAte },
    }, tx);
    return tabela;
  });
  res.json(atualizada);
});
