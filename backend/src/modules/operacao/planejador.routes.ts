import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';

export const planejadorRouter = Router();
planejadorRouter.use(autenticar, (req, _res, next) => {
  if (req.usuario!.impersonadoPor) throw new AppError('O planejador só pode ser aberto na própria sessão.', 403);
  next();
});

const tarefa = z.object({
  titulo: z.string().trim().min(1).max(150),
  descricao: z.string().trim().max(1200).nullable().optional(),
  prazo: z.iso.date().transform(dia => new Date(dia + 'T00:00:00Z')).nullable().optional(),
  estado: z.enum(['A_FAZER', 'EM_ANDAMENTO', 'CONCLUIDA']).optional(),
});

planejadorRouter.get('/', async (req, res) => {
  res.json(await prisma.tarefaPessoal.findMany({ where: { usuarioId: req.usuario!.sub },
    orderBy: [{ prazo: 'asc' }, { criadoEm: 'desc' }] }));
});
planejadorRouter.post('/', validarBody(tarefa), async (req, res) => {
  res.status(201).json(await prisma.tarefaPessoal.create({ data: { ...req.body, usuarioId: req.usuario!.sub } }));
});
planejadorRouter.patch('/:id', validarBody(tarefa.partial()), async (req, res) => {
  const where = { id: req.params.id, usuarioId: req.usuario!.sub };
  const atualizou = await prisma.tarefaPessoal.updateMany({ where, data: req.body });
  if (!atualizou.count) throw new AppError('Tarefa não encontrada.', 404);
  res.json(await prisma.tarefaPessoal.findFirst({ where }));
});
planejadorRouter.delete('/:id', async (req, res) => {
  const removida = await prisma.tarefaPessoal.deleteMany({ where: { id: req.params.id, usuarioId: req.usuario!.sub } });
  if (!removida.count) throw new AppError('Tarefa não encontrada.', 404);
  res.status(204).end();
});
