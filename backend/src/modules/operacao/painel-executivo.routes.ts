import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { autenticar, type AuthPayload } from '../../middlewares/auth';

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

export const painelExecutivoRouter = Router();
painelExecutivoRouter.get('/', autenticar, async (req, res) => {
  const { area, fim, meses } = consulta.parse(req.query);
  if (!areasExecutivas(req.usuario!).includes(area)) throw new AppError('Seu perfil não tem acesso ao painel executivo deste setor.', 403);

  const [ano, mes] = fim.split('-').map(Number);
  const inicio = new Date(Date.UTC(ano, mes - meses, 1)).toISOString().slice(0, 10);
  const limite = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 10);
  // Datas da interface representam meses civis de Joinville. Os campos do Prisma armazenam UTC.
  const de = Prisma.sql`(${inicio}::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC'`;
  const ate = Prisma.sql`(${limite}::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'UTC'`;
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
