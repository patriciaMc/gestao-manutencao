import { Router } from 'express';
import { AppError } from '../../errors/AppError';
import { buscarPorId } from '../manutencoes/manutencoes.service';
import { tabelasParaChamado } from './precos';
import { Perfil } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';

// Tabela de referência SINAPI usada para precificar serviços e materiais do chamado civil.
// Consulta para quem monta ou aprova o orçamento; o cadastro dos itens ainda é feito por seed/importação.
export const sinapiRouter = Router();

sinapiRouter.use(autenticar);

const LIMITE = 50;

sinapiRouter.get('/', permitirCom(['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR', 'CONTRATOS_GERENCIAR'], Perfil.TERCEIRIZADA), async (req, res) => {
  const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 80) : '';
  const manutencaoId = typeof req.query.manutencaoId === 'string' ? req.query.manutencaoId : undefined;
  const chamado = manutencaoId ? await buscarPorId(req.usuario!, manutencaoId) : null;
  if (chamado && chamado.tipo !== 'CIVIL') throw new AppError('Tabela de preços disponível apenas para chamados civis.', 422);
  const tabelas = await tabelasParaChamado(chamado?.contratoItem?.contratoId ?? chamado?.contratoId);
  const contratoId = chamado?.contrato?.id ?? chamado?.contratoId;
  const regra = contratoId ? (await prisma.contrato.findUnique({ where: { id: contratoId }, select: { regraSinapi: true } }))?.regraSinapi : undefined;
  const itens = await prisma.itemSinapi.findMany({
    where: {
      ativo: true,
      tabelaPrecoId: tabelas ? { in: tabelas } : null,
      ...(chamado && {
        AND: [{ OR: [{ categoriaCivilId: null }, { categoriaCivilId: chamado.categoriaCivilId ?? null }] },
          ...(regra === 'COMPOSICOES' ? [{ OR: [{tipo:'COMPOSICAO' as const},{tabelaPreco:{origem:'ORCAMENTO' as const}}] }] : regra === 'ITENS_SEPARADOS' ? [{OR:[{NOT:{tipo:'COMPOSICAO' as const}},{tabelaPreco:{origem:'ORCAMENTO' as const}}]}] : [])],
      }),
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
