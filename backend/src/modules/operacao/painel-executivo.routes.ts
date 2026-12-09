import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import type { MedicaoEmail } from '../manutencoes/medicao-email';

type Area = 'PATRIMONIO' | 'CIVIL' | 'EQUIPAMENTO';
type Movimento = { unidadeId: string; mes: string; aberturas: number; concluidos: number; pendentes: number; medicoes: number; valor: number };
type Inventario = { unidadeId: string; bens: number; comValor: number; valor: number };

function areasExecutivas(ator: AuthPayload): Area[] {
  if (ator.perfil !== 'OPERADOR') return [];
  const geral = ['GESTOR', 'DESENVOLVEDOR', 'ADMINISTRADOR'].includes(ator.tipoConta ?? '') ||
    (!ator.tipoConta && ator.permissoes.includes('USUARIOS_ADMINISTRAR'));
  const areas: Area[] = [];
  if ((geral || ator.tipoConta === 'GESTOR_PATRIMONIO') &&
    ator.permissoes.includes('INVENTARIO_GERENCIAR') && ator.permissoes.includes('SOLICITACOES_GERENCIAR')) areas.push('PATRIMONIO');
  if ((geral || ator.tipoConta === 'GESTOR_MANUTENCAO') &&
    ator.permissoes.includes('MANUTENCAO_CONSULTAR') && ator.permissoes.includes('RELATORIOS_VISUALIZAR')) areas.push('CIVIL', 'EQUIPAMENTO');
  return areas;
}

const consulta = z.object({
  area: z.enum(['PATRIMONIO', 'CIVIL', 'EQUIPAMENTO']),
  fim: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),
  meses: z.enum(['3', '6', '12']).default('6').transform(Number),
});

function limites(fim: string, meses: number) {
  const [ano, mes] = fim.split('-').map(Number);
  const inicio = new Date(Date.UTC(ano, mes - meses, 1)).toISOString().slice(0, 10);
  const limite = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 10);
  // Datas da interface representam meses civis de Joinville. Os campos do Prisma armazenam UTC.
  return {
    de: Prisma.sql`(${inicio}::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC'`,
    ate: Prisma.sql`(${limite}::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC'`,
  };
}

export const painelExecutivoRouter = Router();
painelExecutivoRouter.get('/', autenticar, async (req, res) => {
  const { area, fim, meses } = consulta.parse(req.query);
  if (!areasExecutivas(req.usuario!).includes(area)) throw new AppError('Seu perfil não tem acesso ao painel executivo deste setor.', 403);

  const { de, ate } = limites(fim, meses);
  const mesAbertura = Prisma.sql`to_char(criado_em AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM')`;
  const patrimonio = area === 'PATRIMONIO';

  const [unidades, movimentos, inventario] = await Promise.all([
    prisma.unidade.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }),
    patrimonio ? prisma.$queryRaw<Movimento[]>`
      SELECT unidade_origem_id AS "unidadeId", ${mesAbertura} AS mes,
        COUNT(*)::int AS aberturas, COUNT(*) FILTER (WHERE status = 'CONCLUIDA')::int AS concluidos,
        COUNT(*) FILTER (WHERE status NOT IN ('CONCLUIDA', 'NEGADA', 'CANCELADA', 'EXPIRADA'))::int AS pendentes,
        0 AS medicoes, 0 AS valor
      FROM solicitacao WHERE criado_em >= ${de} AND criado_em < ${ate} GROUP BY 1, 2
    ` : prisma.$queryRaw<Movimento[]>`
      SELECT "unidadeId", mes, SUM(aberturas)::int AS aberturas, SUM(concluidos)::int AS concluidos,
        SUM(pendentes)::int AS pendentes, SUM(medicoes)::int AS medicoes, SUM(valor)::float8 AS valor
      FROM (
        SELECT unidade_id AS "unidadeId", ${mesAbertura} AS mes, COUNT(*) AS aberturas,
          COUNT(*) FILTER (WHERE status = 'CONCLUIDA') AS concluidos,
          COUNT(*) FILTER (WHERE status NOT IN ('CONCLUIDA', 'NEGADA', 'ENCERRADA', 'BAIXADO')) AS pendentes,
          0 AS medicoes, 0 AS valor
        FROM manutencao WHERE tipo = ${area}::"TipoManutencao" AND criado_em >= ${de} AND criado_em < ${ate} GROUP BY 1, 2
        UNION ALL
        SELECT unidade_id, to_char(conferido_medicao_em AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM'),
          0, 0, 0, COUNT(*), SUM(valor_medicao_aprovado)
        FROM manutencao WHERE tipo = ${area}::"TipoManutencao" AND conferido_medicao_em >= ${de}
          AND conferido_medicao_em < ${ate} AND valor_medicao_aprovado IS NOT NULL GROUP BY 1, 2
      ) dados GROUP BY 1, 2
    `,
    patrimonio ? prisma.$queryRaw<Inventario[]>`
      SELECT unidade_id AS "unidadeId", COUNT(*)::int AS bens, COUNT(valor_aquisicao)::int AS "comValor",
        COALESCE(SUM(valor_aquisicao), 0)::float8 AS valor
      FROM equipamento WHERE status <> 'BAIXADO' GROUP BY unidade_id
    ` : [],
  ]);
  res.set('Cache-Control', 'private, no-store').json({ unidades, movimentos, inventario });
});


const filtroChamados = consulta.extend({
  area: z.enum(['CIVIL', 'EQUIPAMENTO']),
  unidadeId: z.string().uuid(),
  meses: z.enum(['1', '3', '6', '12']).default('6').transform(Number),
  criterio: z.enum(['abertura', 'aprovacao', 'historico']),
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
});

const resumoChamado = {
  id: true, numero: true, titulo: true, descricaoProblema: true, status: true, abertoPorContestacao: true,
  criadoEm: true, conferidoMedicaoEm: true, custoFinal: true, valorMedicaoAprovado: true, localAfetado: true,
  setores: { select: { setor: { select: { nome: true } } } },
  equipamento: { select: { descricao: true, tombamento: true, setor: { select: { nome: true } } } },
  contratoItem: { select: { servico: { select: { nome: true } } } },
  categoriaCivil: { select: { nome: true } },
  contrato: { select: { numero: true, prestador: { select: { nome: true } } } },
} as const;

painelExecutivoRouter.get('/chamados', autenticar, async (req, res) => {
  const { area, unidadeId, fim, meses, criterio, pagina } = filtroChamados.parse(req.query);
  if (!areasExecutivas(req.usuario!).includes(area)) throw new AppError('Seu perfil não tem acesso ao painel executivo deste setor.', 403);
  const where: Prisma.ManutencaoWhereInput = { tipo: area, unidadeId };
  if (criterio !== 'historico') {
    const { de, ate } = limites(fim, meses);
    const [faixa] = await prisma.$queryRaw<{ inicio: Date; fim: Date }[]>`SELECT ${de} AS inicio, ${ate} AS fim`;
    const periodo = { gte: faixa.inicio, lt: faixa.fim };
    if (criterio === 'abertura') where.criadoEm = periodo;
    else {
      where.conferidoMedicaoEm = periodo;
      where.valorMedicaoAprovado = { not: null };
    }
  }
  const porPagina = 15;
  const [chamados, total] = await Promise.all([
    prisma.manutencao.findMany({ where, select: resumoChamado, skip: (pagina - 1) * porPagina, take: porPagina,
      orderBy: [criterio === 'aprovacao' ? { conferidoMedicaoEm: 'desc' } : { criadoEm: 'desc' }, { numero: 'desc' }] }),
    prisma.manutencao.count({ where }),
  ]);
  res.set('Cache-Control', 'private, no-store').json({ chamados, total, porPagina });
});

painelExecutivoRouter.get('/chamados/:id', autenticar, async (req, res) => {
  const { area, unidadeId } = filtroChamados.pick({ area: true, unidadeId: true }).parse(req.query);
  if (!areasExecutivas(req.usuario!).includes(area)) throw new AppError('Seu perfil não tem acesso ao painel executivo deste setor.', 403);
  const chamado = await prisma.manutencao.findFirst({
    where: { id: z.string().uuid().parse(req.params.id), tipo: area, unidadeId },
    select: {
      id: true, numero: true, orcamentoDescricao: true,
      ordemServico: { select: { relatorioExecucao: true, observacaoExecucao: true, escopo: true } },
      linhasRelatorio: { orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }], select: {
        descricao: true, codigoSinapi: true, unidadeMedida: true, quantidade: true, valorUnitario: true,
      } },
      medicaoPrestador: { select: { medicao: { select: { documento: true } } } },
    },
  });
  if (!chamado) throw new AppError('Chamado não encontrado nesta unidade e modalidade.', 404);
  const medicao = chamado.medicaoPrestador?.medicao.documento as Pick<MedicaoEmail, 'chamados'> | undefined;
  const medido = medicao?.chamados?.find(item => item.id === chamado.id || (!item.id && item.numero === chamado.numero));
  const linhasMedidas = medido?.linhas?.map(({ descricao, codigo, unidade, quantidade, unitario, total }) =>
    ({ descricao, codigo, unidade, quantidade, unitario, total }));
  const linhas = linhasMedidas?.length ? linhasMedidas : chamado.linhasRelatorio.map(linha => ({
    descricao: linha.descricao, codigo: linha.codigoSinapi, unidade: linha.unidadeMedida,
    quantidade: Number(linha.quantidade), unitario: Number(linha.valorUnitario),
    total: Number(linha.quantidade.mul(linha.valorUnitario).toDecimalPlaces(2)),
  }));
  res.set('Cache-Control', 'private, no-store').json({
    relatorio: medido?.relatorioExecucao || chamado.ordemServico?.relatorioExecucao || chamado.ordemServico?.observacaoExecucao || null,
    escopo: chamado.ordemServico?.escopo ?? chamado.orcamentoDescricao,
    fonte: linhasMedidas?.length ? 'Medição Emitida' : 'Relatório de Execução',
    linhas,
  });
});
