import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { areasInternas } from '../../lib/comunicacao-interna';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';

export const gestaoBensRouter = Router();
const editar = permitirCom('INVENTARIO_GERENCIAR');
gestaoBensRouter.use(autenticar, permitirCom(['INVENTARIO_GERENCIAR', 'ATAS_GERENCIAR']), (req, _res, next) => {
  if (!areasInternas(req.usuario!).includes('PATRIMONIO')) throw new AppError('A gestão de bens é do Patrimônio.', 403);
  next();
});

const dadosBem = {
  id: true, tombamento: true, descricao: true, valorAquisicao: true, dataAquisicao: true,
  emendaParlamentar: true, unidade: { select: { nome: true } }, controle: true,
} as const;

gestaoBensRouter.get('/', async (req, res) => {
  const { modulo, busca, incluirTodos, pagina } = z.object({
    modulo: z.enum(['depreciacao', 'emendas']), busca: z.string().trim().max(120).default(''),
    incluirTodos: z.literal('1').optional(), pagina: z.coerce.number().int().min(1).max(10000).default(1),
  }).parse(req.query);
  const termo = { contains: busca, mode: 'insensitive' } as const;
  const itens = await prisma.equipamento.findMany({
    where: {
      ...(modulo === 'emendas' && !incluirTodos && { emendaParlamentar: true }),
      ...(busca && { OR: [{ tombamento: termo }, { descricao: termo }, { unidade: { nome: termo } }, { controle: { numeroEmenda: termo } }] }),
    },
    select: dadosBem, orderBy: { tombamento: 'asc' }, take: 31, skip: (pagina - 1) * 30,
  });
  res.json({ itens: itens.slice(0, 30), mais: itens.length > 30 });
});

const data = z.iso.date().transform(dia => new Date(dia + 'T00:00:00Z'));
gestaoBensRouter.patch('/:id/depreciacao', editar, validarBody(z.object({
  inicioDepreciacao: data,
  vidaUtilMeses: z.number().int().min(1).max(1200),
  valorResidual: z.number().min(0).max(9_999_999_999.99).multipleOf(0.01),
})), async (req, res) => {
  const equipamentoId = req.params.id;
  const { valorResidual } = req.body;
  const registro = await prisma.$transaction(async tx => {
    const bem = await tx.equipamento.findUnique({ where: { id: equipamentoId }, select: { valorAquisicao: true } });
    if (!bem) throw new AppError('Bem não encontrado.', 404);
    if (bem.valorAquisicao === null || bem.valorAquisicao.lessThan(valorResidual)) {
      throw new AppError('Informe um valor de aquisição igual ou superior ao valor residual.', 422);
    }
    const atualizado = await tx.controleBem.upsert({ where: { equipamentoId }, create: { equipamentoId, ...req.body }, update: req.body });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CONFIGURAR_DEPRECIACAO', entidade: 'equipamento',
      entidadeId: equipamentoId, dadosDepois: req.body }, tx);
    return atualizado;
  });
  res.json(registro);
});

gestaoBensRouter.patch('/:id/emenda', editar, validarBody(z.object({
  emendaParlamentar: z.boolean(), numeroEmenda: z.string().trim().max(80).nullable(),
  autorEmenda: z.string().trim().max(160).nullable(), processoSeiEmenda: z.string().trim().max(80).nullable(),
}).refine(dados => !dados.emendaParlamentar || Boolean(dados.numeroEmenda), 'Informe o número da emenda.')), async (req, res) => {
  const equipamentoId = req.params.id;
  const { emendaParlamentar, ...referencia } = req.body;
  const dados = emendaParlamentar ? referencia : { numeroEmenda: null, autorEmenda: null, processoSeiEmenda: null };
  const registro = await prisma.$transaction(async tx => {
    const bem = await tx.equipamento.updateMany({ where: { id: equipamentoId }, data: { emendaParlamentar } });
    if (!bem.count) throw new AppError('Bem não encontrado.', 404);
    await tx.controleBem.upsert({ where: { equipamentoId }, create: { equipamentoId, ...dados }, update: dados });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_EMENDA_DO_BEM', entidade: 'equipamento',
      entidadeId: equipamentoId, dadosDepois: { emendaParlamentar, ...dados } }, tx);
    return tx.equipamento.findUniqueOrThrow({ where: { id: equipamentoId }, select: dadosBem });
  });
  res.json(registro);
});
