import { Router } from 'express';
import type { ConversaInterna, Prisma } from '@prisma/client';
import { z } from 'zod';
import { areasInternas, podeComunicacaoInterna, TIPO_AVISO_INTERSETORIAL } from '../../lib/comunicacao-interna';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import { codigoManutencao, codigoSolicitacao } from '../../services/avisos.service';

const destinoSchema = z.enum(['PATRIMONIO', 'CIVIL', 'EQUIPAMENTO', 'TODOS']);
const tipoSchema = z.enum(['BEM', 'MAN', 'SOL']);
const textoSchema = z.string().trim().min(1).max(2000);
const mensagemCampos = { id: true, texto: true, criadoEm: true, autor: { select: { id: true, nome: true, perfil: true } } } as const;
const pessoaCampos = { id: true, nome: true, funcao: true, perfil: true, tipoConta: true, permissoes: true } as const;
const caminho = (c: Pick<ConversaInterna, 'destino' | 'id'>) => `/conversas?canal=${c.destino ? 'setores' : 'privadas'}&topico=${c.id}`;

export const comunicacaoRouter = Router();
comunicacaoRouter.use(autenticar, async (req, res, next) => {
  const sessao = req.usuario!;
  const conta = await prisma.usuario.findUnique({ where: { id: sessao.sub }, select: { ...pessoaCampos, ativo: true } });
  if (!conta?.ativo || !podeComunicacaoInterna(sessao) || !areasInternas(conta).length) {
    throw new AppError('A Central Interna é restrita às equipes autorizadas.', 403);
  }
  req.usuario = { ...sessao, tipoConta: conta.tipoConta, permissoes: sessao.permissoes.filter(permissao => conta.permissoes.includes(permissao)) };
  if (!podeComunicacaoInterna(req.usuario)) throw new AppError('A Central Interna é restrita às equipes autorizadas.', 403);
  res.set('Cache-Control', 'private, no-store');
  next();
});

function acesso(ator: AuthPayload, id?: string): Prisma.ConversaInternaWhereInput {
  return {
    id,
    OR: [
      { destino: { not: null } },
      ...(!ator.impersonadoPor ? [{ destino: null, participantes: { has: ator.sub } }] : []),
    ],
  };
}

async function encontrar(id: string, ator: AuthPayload) {
  const topico = await prisma.conversaInterna.findFirst({ where: acesso(ator, z.string().uuid().parse(id)) });
  if (!topico) throw new AppError('Conversa não encontrada.', 404);
  return topico;
}

async function referencia(tipo: string, where: { id: string } | { numero: number } | { tombamento: string }) {
  switch (tipo) {
    case 'BEM': {
      if ('numero' in where) return null;
      const bem = await prisma.equipamento.findUnique({ where, select: {
        id: true, tombamento: true, descricao: true, unidade: { select: { nome: true } },
      } });
      return bem && { id: bem.id, codigo: bem.tombamento, titulo: bem.descricao, unidade: bem.unidade.nome,
        href: `/historico-do-bem/${bem.id}`, status: null, tipo };
    }
    case 'MAN': {
      if ('tombamento' in where) return null;
      const chamado = await prisma.manutencao.findUnique({ where, select: {
        id: true, numero: true, titulo: true, status: true, tipo: true, unidade: { select: { nome: true } },
      } });
      return chamado && { id: chamado.id, codigo: codigoManutencao(chamado.numero), titulo: chamado.titulo,
        unidade: chamado.unidade.nome, href: `/manutencoes/${chamado.id}`, status: chamado.status, tipo, modalidade: chamado.tipo };
    }
    case 'SOL': {
      if ('tombamento' in where) return null;
      const pedido = await prisma.solicitacao.findUnique({ where, select: {
        id: true, numero: true, titulo: true, status: true, unidadeOrigem: { select: { nome: true } },
      } });
      return pedido && { id: pedido.id, codigo: codigoSolicitacao(pedido.numero), titulo: pedido.titulo,
        unidade: pedido.unidadeOrigem.nome, href: `/solicitacoes/${pedido.id}`, status: pedido.status, tipo };
    }
    default: return null;
  }
}

async function porCodigo(tipo: string, codigo: string) {
  if (tipo === 'BEM') return referencia(tipo, { tombamento: codigo });
  const numero = Number(codigo.toUpperCase().replace(new RegExp('^' + tipo + '-?'), ''));
  return /^\d{1,9}$/.test(codigo.toUpperCase().replace(new RegExp('^' + tipo + '-?'), '')) && numero > 0
    ? referencia(tipo, { numero }) : null;
}

async function destinatarios(tx: Prisma.TransactionClient, topico: ConversaInterna, autorId: string, criadoEm: Date) {
  const pessoas = await tx.usuario.findMany({
    where: {
      ativo: true, perfil: 'OPERADOR',
      id: { not: autorId, ...(topico.destino === null && { in: topico.participantes }) },
    }, select: pessoaCampos,
  });
  const dados = pessoas.filter(p => {
    const areas = areasInternas(p);
    return areas.length > 0 && (!topico.destino || topico.destino === 'TODOS' || areas.includes(topico.destino) || p.id === topico.autorId);
  }).map(p => ({
    usuarioId: p.id, tipo: TIPO_AVISO_INTERSETORIAL, titulo: topico.destino ? 'Nova mensagem entre setores' : 'Nova mensagem privada',
    mensagem: topico.destino ? topico.assunto : 'Abra a conversa na Central de Comunicação.',
    href: caminho(topico), criadoEm,
  }));
  if (dados.length) await tx.avisoUsuario.createMany({ data: dados });
}

comunicacaoRouter.get('/pessoas', async (req, res) => {
  if (req.usuario!.impersonadoPor) throw new AppError('Use sua própria sessão para iniciar uma conversa privada.', 403);
  const busca = z.string().trim().min(2).max(80).parse(req.query.busca);
  const termo = { contains: busca, mode: 'insensitive' as const };
  const pessoas = await prisma.usuario.findMany({
    where: { perfil: 'OPERADOR', ativo: true, id: { not: req.usuario!.sub }, OR: [{ nome: termo }, { funcao: termo }] },
    select: pessoaCampos, orderBy: [{ nome: 'asc' }, { id: 'asc' }],
  });
  res.json(pessoas.filter(p => areasInternas(p).length).slice(0, 30).map(p => ({
    id: p.id, nome: p.nome, funcao: p.funcao, tipoConta: p.tipoConta, areas: areasInternas(p),
  })));
});

comunicacaoRouter.get('/', async (req, res) => {
  const privado = req.query.canal === 'privadas';
  const pagina = z.coerce.number().int().min(1).max(100_000).default(1).parse(req.query.pagina);
  const where: Prisma.ConversaInternaWhereInput = {
    AND: [acesso(req.usuario!), { destino: privado ? null : { not: null } }],
  };
  const [topicos, total] = await Promise.all([
    prisma.conversaInterna.findMany({ where, select: { id: true, assunto: true, destino: true, atualizadaEm: true },
      orderBy: [{ atualizadaEm: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * 20, take: 20 }),
    prisma.conversaInterna.count({ where }),
  ]);
  res.json({ topicos, total });
});

comunicacaoRouter.post('/', async (req, res) => {
  const campos = z.object({
    assunto: z.string().trim().min(3).max(120), texto: textoSchema,
    referencia: z.object({ tipo: tipoSchema, codigo: z.string().trim().min(1).max(100) }).optional(),
  });
  const dados = z.discriminatedUnion('canal', [
    campos.extend({ canal: z.literal('setores'), destino: destinoSchema }),
    campos.extend({ canal: z.literal('privadas'), pessoas: z.array(z.string().uuid()).min(1).max(15) }),
  ]).parse(req.body);
  const ator = req.usuario!;
  if (dados.canal === 'privadas' && ator.impersonadoPor) throw new AppError('Use sua própria sessão para conversar em privado.', 403);
  const ref = dados.referencia && await porCodigo(dados.referencia.tipo, dados.referencia.codigo);
  if (dados.referencia && !ref) throw new AppError('Referência não encontrada. Confira o tombamento ou o número do chamado.', 422);
  const criado = await prisma.$transaction(async tx => {
    const pessoas = dados.canal === 'privadas' ? [...new Set(dados.pessoas.filter(id => id !== ator.sub))] : [];
    if (dados.canal === 'privadas') {
      const contas = await tx.usuario.findMany({ where: { id: { in: pessoas }, ativo: true, perfil: 'OPERADOR' }, select: pessoaCampos });
      if (!pessoas.length || contas.filter(p => areasInternas(p).length).length !== pessoas.length) {
        throw new AppError('Escolha pessoas ativas com acesso à Central Interna.', 422);
      }
    }
    const conversa = await tx.conversaInterna.create({ data: {
      assunto: dados.assunto, autorId: ator.sub, destino: dados.canal === 'setores' ? dados.destino : null,
      participantes: dados.canal === 'privadas' ? [ator.sub, ...pessoas] : [],
      referenciaTipo: ref?.tipo, referenciaId: ref?.id,
    } });
    const mensagem = await tx.mensagemInterna.create({ data: { conversaId: conversa.id, autorId: ator.sub, texto: dados.texto },
      select: mensagemCampos });
    await destinatarios(tx, conversa, ator.sub, mensagem.criadoEm);
    return conversa.id;
  });
  res.status(201).json({ id: criado });
});

comunicacaoRouter.get('/:id', async (req, res) => {
  const topico = await encontrar(req.params.id, req.usuario!);
  const [pessoas, ref] = await Promise.all([
    topico.destino ? [] : prisma.usuario.findMany({ where: { id: { in: topico.participantes } },
      select: { id: true, nome: true }, orderBy: [{ nome: 'asc' }, { id: 'asc' }] }),
    topico.referenciaTipo && topico.referenciaId ? referencia(topico.referenciaTipo, { id: topico.referenciaId }) : null,
  ]);
  res.json({ id: topico.id, assunto: topico.assunto, destino: topico.destino, pessoas, referencia: ref });
});

comunicacaoRouter.get('/:id/mensagens', async (req, res) => {
  const topico = await encontrar(req.params.id, req.usuario!);
  const depois = z.iso.datetime({ offset: true }).optional().parse(req.query.depois);
  const mensagens = await prisma.mensagemInterna.findMany({
    where: { conversaId: topico.id, ...(depois && { criadoEm: { gt: new Date(depois) } }) },
    select: mensagemCampos, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }], take: 500,
  });
  res.json(mensagens.reverse());
});

comunicacaoRouter.post('/:id/mensagens', async (req, res) => {
  const ator = req.usuario!;
  const topico = await encontrar(req.params.id, ator);
  const texto = textoSchema.parse(req.body?.texto);
  const mensagem = await prisma.$transaction(async tx => {
    const nova = await tx.mensagemInterna.create({ data: { conversaId: topico.id, autorId: ator.sub, texto }, select: mensagemCampos });
    await tx.conversaInterna.update({ where: { id: topico.id }, data: { atualizadaEm: new Date() } });
    await destinatarios(tx, topico, ator.sub, nova.criadoEm);
    return nova;
  });
  res.status(201).json(mensagem);
});

comunicacaoRouter.post('/:id/mensagens/lida', async (req, res) => {
  const topico = await encontrar(req.params.id, req.usuario!);
  const ate = new Date(z.iso.datetime({ offset: true }).parse(req.body?.ate));
  const agora = new Date();
  await prisma.avisoUsuario.updateMany({
    where: { usuarioId: req.usuario!.sub, tipo: TIPO_AVISO_INTERSETORIAL, href: caminho(topico), lidaEm: null,
      criadoEm: { lte: ate < agora ? ate : agora } },
    data: { lidaEm: agora },
  });
  res.status(204).end();
});
