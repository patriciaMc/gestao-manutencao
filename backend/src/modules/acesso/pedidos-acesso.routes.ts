import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';
import { confirmarAdministradorNoBanco } from '../usuarios/administrador';

const catalogo = [
  { area: 'Unidade', funcoes: [
    { id: 'UNIDADE_APOIO', nome: 'Apoio', campos: ['unidade'] },
    { id: 'UNIDADE_COORDENACAO', nome: 'Coordenação', campos: ['unidade'] },
  ] },
  { area: 'Prestador', funcoes: [
    { id: 'PRESTADOR_CIVIL', nome: 'Civil', campos: ['empresa', 'contrato'] },
    { id: 'PRESTADOR_EQUIPAMENTOS', nome: 'Equipamentos', campos: ['empresa', 'contrato'] },
    { id: 'PRESTADOR', nome: 'Prestador', campos: ['empresa', 'contrato'] },
  ] },
  { area: 'Patrimônio', funcoes: [
    { id: 'PATRIMONIO_ADM', nome: 'Administrador', campos: [] },
    { id: 'PATRIMONIO_TRIAGEM', nome: 'Triagem', campos: [] },
    { id: 'PATRIMONIO_GALPAO', nome: 'Operador de galpão', campos: ['galpao'] },
  ] },
  ...[{ chave: 'CIVIL', area: 'Manutenção civil' }, { chave: 'EQUIPAMENTOS', area: 'Manutenção de equipamentos' }]
    .map(({ chave, area }) => ({
      area, funcoes: [
        { id: `${chave}_TRIAGEM`, nome: 'Triagem', campos: [] },
        { id: `${chave}_TECNICO`, nome: 'Técnico', campos: [] },
        { id: `${chave}_ADM`, nome: 'Administrador', campos: [] },
        { id: `${chave}_GESTOR`, nome: 'Gestor', campos: [] },
      ],
    })),
  { area: 'Desenvolvimento', funcoes: [{ id: 'DESENVOLVEDOR', nome: 'Desenvolvedor', campos: [] }] },
];

const campo = z.string().trim().max(160).optional();
const entrada = z.object({
  funcao: z.string().max(40),
  unidade: campo, empresa: campo, contrato: campo, galpao: campo,
  justificativa: z.string().trim().min(5).max(1500),
}).superRefine((dados, ctx) => {
  const funcao = catalogo.flatMap(({ funcoes }) => funcoes).find(({ id }) => id === dados.funcao);
  if (!funcao) {
    ctx.addIssue({ code: 'custom', path: ['funcao'], message: 'Selecione uma função disponível.' });
    return;
  }
  for (const chave of ['unidade', 'empresa', 'contrato', 'galpao'] as const) {
    if (funcao.campos.includes(chave) && !dados[chave]) {
      ctx.addIssue({ code: 'custom', path: [chave], message: 'Preencha o vínculo solicitado.' });
    }
  }
});

const decisao = z.object({
  situacao: z.enum(['ATENDIDA', 'RECUSADA']),
  devolutiva: z.string().trim().min(5).max(1000),
});

const limite = limitarFrequencia({
  janelaMs: 60 * 60 * 1000, max: 10,
  chave: (req) => req.usuario!.sub,
  mensagem: 'Aguarde antes de enviar outra solicitação de perfil.',
});

export const pedidosAcessoRouter = Router();
pedidosAcessoRouter.use(autenticar);

pedidosAcessoRouter.get('/', async (req, res) => {
  const pedidos = await prisma.pedidoAcesso.findMany({
    where: { usuarioId: req.usuario!.sub }, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }], take: 50,
  });
  res.json({ catalogo, pedidos });
});

pedidosAcessoRouter.post('/', env.rateLimitAtivo ? limite : (_req, _res, next) => next(), validarBody(entrada), async (req, res) => {
  const dados = req.body as z.infer<typeof entrada>;
  const campos = catalogo.flatMap(({ funcoes }) => funcoes).find(({ id }) => id === dados.funcao)!.campos;
  const usuarioId = req.usuario!.sub;
  const pedido = await prisma.$transaction(async (tx) => {
    const criado = await tx.pedidoAcesso.create({ data: {
      usuarioId, funcao: dados.funcao, justificativa: dados.justificativa,
      unidade: campos.includes('unidade') ? dados.unidade : undefined,
      empresa: campos.includes('empresa') ? dados.empresa : undefined,
      contrato: campos.includes('contrato') ? dados.contrato : undefined,
      galpao: campos.includes('galpao') ? dados.galpao : undefined,
    } });
    await registrarAuditoria({ usuarioId, acao: 'SOLICITAR_PERFIL', entidade: 'pedido_acesso',
      entidadeId: criado.id, dadosDepois: { funcao: criado.funcao } }, tx);
    return criado;
  });
  res.status(201).json(pedido);
});

pedidosAcessoRouter.use('/administracao', permitirCom('USUARIOS_ADMINISTRAR'), confirmarAdministradorNoBanco);

pedidosAcessoRouter.get('/administracao', async (req, res) => {
  const pagina = z.coerce.number().int().min(1).max(10000).default(1).safeParse(req.query.pagina);
  if (!pagina.success) throw new AppError('Página inválida.', 422);
  const pedidos = await prisma.pedidoAcesso.findMany({
    orderBy: [{ decididoEm: { sort: 'desc', nulls: 'first' } }, { criadoEm: 'desc' }, { id: 'desc' }],
    skip: (pagina.data - 1) * 25, take: 26,
    include: { usuario: { select: { id: true, nome: true, email: true, matricula: true } } },
  });
  res.json({ catalogo, pedidos: pedidos.slice(0, 25), mais: pedidos.length > 25 });
});

pedidosAcessoRouter.patch('/administracao/:id', validarBody(decisao), async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) throw new AppError('Solicitação inválida.', 422);
  const dados = req.body as z.infer<typeof decisao>;
  await prisma.$transaction(async (tx) => {
    const alterado = await tx.pedidoAcesso.updateMany({
      where: { id: id.data, situacao: 'PENDENTE' }, data: { ...dados, decididoEm: new Date() },
    });
    if (!alterado.count) throw new AppError('Solicitação indisponível para análise.', 409);
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'DECIDIR_SOLICITACAO_PERFIL', entidade: 'pedido_acesso',
      entidadeId: id.data, dadosAntes: { situacao: 'PENDENTE' }, dadosDepois: { situacao: dados.situacao } }, tx);
  });
  res.status(204).end();
});
