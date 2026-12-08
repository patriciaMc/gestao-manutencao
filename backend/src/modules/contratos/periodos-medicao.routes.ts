import { Perfil, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { contratoDoPerfilPrestador, modalidadePrestador } from '../../lib/escopo-prestador';
import { setorDosChamados } from '../../lib/escopo-triagem';
import { contratosDoSetor } from '../../lib/escopo-administrativo';
import { prisma } from '../../lib/prisma';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';

export const periodosMedicaoRouter = Router({ mergeParams: true });
export const camposPeriodoMedicao = {
  id: true, competencia: true, numero: true, inicio: true, fechamento: true,
} satisfies Prisma.PeriodoMedicaoSelect;

const dataCivil = z.iso.date().transform((data) => new Date(`${data}T00:00:00.000Z`));
const entrada = z.object({
  competencia: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Informe mês e ano da competência.'),
  numero: z.number().int().positive().max(999999),
  inicio: dataCivil,
  fechamento: dataCivil,
}).refine((p) => p.inicio <= p.fechamento, 'O fechamento deve ser no dia do início ou depois.');

async function travarContrato(tx: Prisma.TransactionClient, contratoId: string) {
  const contratos = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM contrato WHERE id = ${contratoId} FOR UPDATE`;
  if (!contratos.length) throw new AppError('Contrato não encontrado.', 404);
}

periodosMedicaoRouter.get<{ id: string }>('/', async (req, res) => {
  const usuario = req.usuario!;
  const contrato = await prisma.contrato.findFirst({
    where: { id: req.params.id, ...contratosDoSetor(usuario, setorDosChamados(usuario)), ...(usuario.perfil === Perfil.TERCEIRIZADA && contratoDoPerfilPrestador(usuario)) },
    select: { periodosMedicao: {
      orderBy: { competencia: 'asc' },
      select: { ...camposPeriodoMedicao, ...(!modalidadePrestador(usuario) && { _count: { select: { emissoes: true } } }) },
    } },
  });
  if (!contrato) throw new AppError('Contrato não encontrado.', 404);
  res.json(contrato.periodosMedicao);
});

periodosMedicaoRouter.put('/', validarBody(entrada), async (req, res) => {
  const contratoId = req.params.id;
  const dados = req.body as z.infer<typeof entrada>;
  const ano = Number(dados.competencia.slice(0, 4));

  const salvo = await prisma.$transaction(async (tx) => {
    await travarContrato(tx, contratoId);
    const chave = { contratoId, competencia: dados.competencia };
    const antes = await tx.periodoMedicao.findUnique({
      where: { contratoId_competencia: chave },
      include: { _count: { select: { emissoes: true } } },
    });
    if (antes?._count.emissoes) throw new AppError('Este período já tem emissão e está fechado para edição.', 409);
    const conflitos = await tx.periodoMedicao.findMany({
      where: {
        contratoId, competencia: { not: dados.competencia },
        OR: [{ inicio: { lte: dados.fechamento }, fechamento: { gte: dados.inicio } }, { ano, numero: dados.numero }],
      }, select: camposPeriodoMedicao,
    });
    if (conflitos.length) {
      throw new AppError(`O número ou as datas coincidem com outro período do contrato (${conflitos.map(p => p.competencia).join(', ')}).`, 409);
    }
    const periodo = await tx.periodoMedicao.upsert({
      where: { contratoId_competencia: chave },
      create: { ...dados, contratoId, ano },
      update: dados,
      select: camposPeriodoMedicao,
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'SALVAR_PERIODO_MEDICAO', entidade: 'contrato', entidadeId: contratoId,
      dadosAntes: antes, dadosDepois: periodo,
    }, tx);
    return periodo;
  });
  res.json(salvo);
});
