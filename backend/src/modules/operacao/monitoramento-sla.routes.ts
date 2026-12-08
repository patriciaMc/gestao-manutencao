import { Router } from 'express';
import type { Prisma, StatusManutencao } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { validarBody } from '../../middlewares/validate';
import { permitirCom } from '../../middlewares/rbac';
import { exigirSetorDoChamado } from '../../lib/escopo-triagem';
import { registrarAuditoria } from '../../services/auditoria.service';
import { AppError } from '../../errors/AppError';

export const monitoramentoSlaRouter = Router();
monitoramentoSlaRouter.use(autenticar, permitirCom('MANUTENCAO_CONSULTAR'));
const encerrados: StatusManutencao[] = ['CONCLUIDA', 'NEGADA', 'ENCERRADA', 'BAIXADO'];
const podeEditar = permitirCom(['MANUTENCAO_TRIAR', 'MANUTENCAO_FISCALIZAR']);

monitoramentoSlaRouter.get('/', async (req, res) => {
  const { tipo, unidadeId, busca } = z.object({
    tipo: z.enum(['CIVIL', 'EQUIPAMENTO']), unidadeId: z.string().uuid().optional(), busca: z.string().trim().max(120).default(''),
  }).parse(req.query);
  exigirSetorDoChamado(req.usuario!, tipo);
  const termo = { contains: busca, mode: 'insensitive' } as const;
  const codigo = /^(?:MAN-)?0*(\d{1,9})$/i.exec(busca);
  const where: Prisma.ManutencaoWhereInput = { tipo, unidadeId,
    ...(busca && { OR: [...(codigo ? [{ numero: Number(codigo[1]) }] : []), { titulo: termo }, { descricaoProblema: termo },
      { tombamentoReferencia: termo }, { unidade: { nome: termo } }, { contrato: { prestador: { nome: termo } } }] }) };
  const [itens, total] = await Promise.all([
    prisma.manutencao.findMany({
      where, orderBy: [{ criadoEm: 'desc' }, { numero: 'desc' }], take: 500,
      select: { id: true, numero: true, titulo: true, descricaoProblema: true, status: true, tombamentoReferencia: true,
        criadoEm: true, slaCivilVenceEm: true, slaEquipamentoVenceEm: true, prioridadeCivil: true, slaCivilIniciadoEm: true,
        tempoBloqueadoSegundos: true, bloqueadoEm: true, unidade: { select: { nome: true } },
        contrato: { select: { prestador: { select: { nome: true } } } } },
    }),
    prisma.manutencao.count({ where }),
  ]);
  res.set('Cache-Control', 'private, no-store').json({ itens, total });
});

monitoramentoSlaRouter.patch('/:id/prazo', podeEditar, validarBody(z.object({
  prazo: z.iso.datetime({ offset: true }).transform(valor => new Date(valor)).nullable(),
})), async (req, res) => {
  exigirSetorDoChamado(req.usuario!, 'EQUIPAMENTO');
  const id = req.params.id;
  await prisma.$transaction(async tx => {
    const antes = await tx.manutencao.findFirst({ where: { id, tipo: 'EQUIPAMENTO' }, select: { slaEquipamentoVenceEm: true, criadoEm: true } });
    if (!antes) throw new AppError('Chamado de equipamentos não encontrado.', 404);
    if (req.body.prazo && req.body.prazo < antes.criadoEm) throw new AppError('O prazo deve ser posterior à abertura.', 422);
    const salvo = await tx.manutencao.updateMany({
      where: { id, tipo: 'EQUIPAMENTO', status: { notIn: encerrados }, slaEquipamentoVenceEm: antes.slaEquipamentoVenceEm },
      data: { slaEquipamentoVenceEm: req.body.prazo },
    });
    if (!salvo.count) throw new AppError('O chamado foi encerrado ou o prazo mudou. Atualize o painel.', 409);
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'DEFINIR_PRAZO_EQUIPAMENTO', entidade: 'manutencao',
      entidadeId: id, dadosAntes: { prazo: antes.slaEquipamentoVenceEm }, dadosDepois: req.body }, tx);
  });
  res.status(204).end();
});
