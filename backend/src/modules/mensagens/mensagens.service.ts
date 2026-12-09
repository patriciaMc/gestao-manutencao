import { randomUUID } from 'crypto';
import { EventEmitter } from 'node:events';
import { Perfil, Prisma, StatusManutencao, StatusSolicitacao } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { exigirModalidadePrestador, modalidadePrestador } from '../../lib/escopo-prestador';
import { exigirSetorDoChamado, setorDosChamados } from '../../lib/escopo-triagem';
import { numeroDaBusca } from '../../lib/numero';
import { codigoManutencao, codigoSolicitacao } from '../../services/avisos.service';
import { notificar } from '../../services/notificacao.service';
import type { AuthPayload } from '../../middlewares/auth';

export type ContextoChat = 'solicitacao' | 'manutencao';

export const LIMITE_TEXTO = 2000;
const LIMITE_LISTAGEM = 500;

// Quem participa da conversa: os mesmos perfis que enxergam a solicitação/manutenção
// na interface, respeitando a unidade quando o usuário é de Unidade.
const PERFIS: Record<ContextoChat, Perfil[]> = {
  solicitacao: [Perfil.OPERADOR, Perfil.UNIDADE, Perfil.GALPAO],
  manutencao: [Perfil.OPERADOR, Perfil.UNIDADE, Perfil.TERCEIRIZADA],
};

interface Acesso {
  emailUnidade: string | null;
  titulo: string;
  numero: number;
  setor: SetorChat;
  unidades: string[];
  prestadorId?: string;
}

type SetorChat = 'PATRIMONIO' | 'CIVIL' | 'EQUIPAMENTO';

async function verificarAcesso(usuario: AuthPayload, contexto: ContextoChat, id: string, canalPrestador = false): Promise<Acesso> {
  if (!PERFIS[contexto].includes(usuario.perfil)) {
    throw new AppError('Seu perfil não participa desta conversa.', 403);
  }
  if (contexto === 'solicitacao') {
    exigirSetorDoChamado(usuario, 'PATRIMONIO');
    const s = await prisma.solicitacao.findUnique({
      where: { id },
      select: { numero: true, unidadeOrigemId: true, unidadeDestinoId: true, unidadeOrigem: { select: { emailBase: true } } },
    });
    if (!s) throw new AppError('Solicitação não encontrada.', 404);
    if (usuario.perfil === Perfil.UNIDADE && s.unidadeOrigemId !== usuario.unidadeId && s.unidadeDestinoId !== usuario.unidadeId) {
      throw new AppError('Esta solicitação não envolve a sua unidade.', 403);
    }
    return { emailUnidade: s.unidadeOrigem?.emailBase ?? null, titulo: 'solicitação', numero: s.numero, setor: 'PATRIMONIO',
      unidades: [s.unidadeOrigemId, s.unidadeDestinoId].filter((unidade): unidade is string => Boolean(unidade)) };
  }
  const m = await prisma.manutencao.findUnique({
    where: { id },
    select: { numero: true, tipo: true, unidadeId: true, unidade: { select: { emailBase: true } }, contrato: { select: { prestadorId: true } } },
  });
  if (!m) throw new AppError('Manutenção não encontrada.', 404);
  exigirSetorDoChamado(usuario, m.tipo);
  exigirModalidadePrestador(usuario, m.tipo);
  if (
    usuario.perfil === Perfil.TERCEIRIZADA &&
    (!usuario.prestadorId || m.contrato?.prestadorId !== usuario.prestadorId)
  ) {
    throw new AppError('Esta manutenção não pertence a um contrato do seu prestador.', 403);
  }
  if (usuario.perfil === Perfil.UNIDADE && m.unidadeId !== usuario.unidadeId) {
    throw new AppError('Esta manutenção não pertence à sua unidade.', 403);
  }
  if (canalPrestador || usuario.perfil === Perfil.TERCEIRIZADA) {
    if (usuario.perfil !== Perfil.TERCEIRIZADA && !podeConversarComPrestador(usuario, m.tipo)) {
      throw new AppError('Esta conversa é restrita ao setor da manutenção e ao prestador.', 403);
    }
    if (!m.contrato?.prestadorId) throw new AppError('O chamado precisa ter um prestador vinculado.', 409);
    return { emailUnidade: null, titulo: 'manutenção', numero: m.numero, setor: m.tipo, unidades: [], prestadorId: m.contrato.prestadorId };
  }
  return { emailUnidade: m.unidade?.emailBase ?? null, titulo: 'manutenção', numero: m.numero, setor: m.tipo, unidades: [m.unidadeId] };
}

type ContaChat = Pick<AuthPayload, 'perfil' | 'tipoConta'> & { permissoes: readonly string[] };

function recebeMensagensDoSetor(usuario: ContaChat, tipo: SetorChat) {
  const setor = setorDosChamados(usuario);
  if (usuario.perfil !== Perfil.OPERADOR || (setor && setor !== tipo)) return false;
  if (tipo === 'PATRIMONIO') return usuario.permissoes.includes('SOLICITACOES_GERENCIAR');
  const permissao = tipo === 'CIVIL' ? 'CONVERSAS_CIVIL_RECEBER' : 'CONVERSAS_EQUIPAMENTOS_RECEBER';
  return usuario.permissoes.includes('MANUTENCAO_CONSULTAR') &&
    (usuario.permissoes.includes(permissao) || usuario.tipoConta === 'GESTOR_MANUTENCAO' ||
      (setor === tipo && usuario.permissoes.includes('MANUTENCAO_TRIAR')));
}

function podeConversarComPrestador(usuario: ContaChat, tipo: 'CIVIL' | 'EQUIPAMENTO') {
  const setor = setorDosChamados(usuario);
  return recebeMensagensDoSetor(usuario, tipo) || (usuario.perfil === Perfil.OPERADOR &&
    (!setor || setor === tipo) && usuario.permissoes.includes('MANUTENCAO_CONSULTAR') &&
    (usuario.permissoes.includes('MANUTENCAO_TRIAR') || usuario.permissoes.includes('MANUTENCAO_FISCALIZAR')));
}

function chaveMensagens(contexto: ContextoChat, id: string, prestadorId?: string) {
  return { ...chave(contexto, id), prestadorId: prestadorId ?? null };
}

export async function buscarChamados(usuario: AuthPayload, busca: string) {
  const out: Array<{ id: string; numero: number; titulo: string | null; contexto: ContextoChat; setor: string; canalPrestador?: boolean }> = [];
  const numeroSol = numeroDaBusca(busca, 'SOL');
  const numeroMan = numeroDaBusca(busca, 'MAN');
  if ((!numeroSol || numeroSol < 1) && (!numeroMan || numeroMan < 1)) {
    throw new AppError('Informe um número de chamado, como MAN-0001 ou SOL-0001.', 422);
  }
  const setor = setorDosChamados(usuario);
  const consultarSolicitacao = (!setor || setor === 'PATRIMONIO') && PERFIS.solicitacao.includes(usuario.perfil)
    && (usuario.perfil !== Perfil.OPERADOR || usuario.permissoes.includes('SOLICITACOES_GERENCIAR'));
  const consultarManutencao = setor !== 'PATRIMONIO' && PERFIS.manutencao.includes(usuario.perfil)
    && (usuario.perfil !== Perfil.OPERADOR || usuario.permissoes.some((p) =>
      ['MANUTENCAO_CONSULTAR', 'CONVERSAS_CIVIL_RECEBER', 'CONVERSAS_EQUIPAMENTOS_RECEBER'].includes(p)));
  const [sol, man] = await Promise.all([
    numeroSol && consultarSolicitacao ? prisma.solicitacao.findFirst({
      where: { numero: numeroSol, ...(usuario.perfil === Perfil.UNIDADE && {
        OR: [{ unidadeOrigemId: usuario.unidadeId ?? '' }, { unidadeDestinoId: usuario.unidadeId ?? '' }],
      }) }, select: { id: true, numero: true, titulo: true },
    }) : null,
    numeroMan && consultarManutencao && (usuario.perfil !== Perfil.TERCEIRIZADA || usuario.prestadorId) ? prisma.manutencao.findFirst({
      where: { numero: numeroMan,
        ...(usuario.perfil === Perfil.UNIDADE && { unidadeId: usuario.unidadeId ?? '' }),
        ...(usuario.perfil === Perfil.TERCEIRIZADA && { contrato: { prestadorId: usuario.prestadorId! }, tipo: modalidadePrestador(usuario) }),
        ...(usuario.perfil === Perfil.OPERADOR && {
          tipo: { in: (['CIVIL', 'EQUIPAMENTO'] as const).filter(tipo => (!setor || tipo === setor) &&
            (usuario.permissoes.includes('MANUTENCAO_CONSULTAR') ||
              usuario.permissoes.includes(tipo === 'CIVIL' ? 'CONVERSAS_CIVIL_RECEBER' : 'CONVERSAS_EQUIPAMENTOS_RECEBER'))) },
        }),
      }, select: { id: true, numero: true, titulo: true, tipo: true, contratoId: true },
    }) : null,
  ]);
  if (sol) out.push({ ...sol, contexto: 'solicitacao', setor: 'Patrimônio' });
  if (man) out.push({ id: man.id, numero: man.numero, titulo: man.titulo, contexto: 'manutencao',
    ...(man.contratoId && (usuario.perfil === Perfil.TERCEIRIZADA || podeConversarComPrestador(usuario, man.tipo)) && { canalPrestador: true }),
    setor: man.tipo === 'CIVIL' ? 'Manutenção Civil' : 'Manutenção de Equipamentos' });
  return out;
}

async function avisarDestinatarios(tx: Prisma.TransactionClient, autor: AuthPayload, contexto: ContextoChat, id: string, acesso: Acesso, criadoEm: Date) {
  const veioDeFora = autor.perfil === Perfil.UNIDADE || autor.perfil === Perfil.TERCEIRIZADA;
  const where: Prisma.UsuarioWhereInput = veioDeFora ? { perfil: Perfil.OPERADOR }
    : acesso.prestadorId ? { perfil: Perfil.TERCEIRIZADA, prestadorId: acesso.prestadorId }
      : { perfil: Perfil.UNIDADE, unidadeId: { in: acesso.unidades } };
  const contas = await tx.usuario.findMany({
    where: { ...where, ativo: true, id: { not: autor.sub } },
    select: { id: true, perfil: true, tipoConta: true, permissoes: true },
  });
  const setor = acesso.setor;
  const destinatarios = contas.filter(conta => {
    if (veioDeFora) return recebeMensagensDoSetor(conta, setor);
    const modalidade = modalidadePrestador(conta);
    return !modalidade || modalidade === setor;
  });
  if (!destinatarios.length) return;
  const codigo = contexto === 'manutencao' ? codigoManutencao(acesso.numero) : codigoSolicitacao(acesso.numero);
  const titulo = autor.perfil === Perfil.UNIDADE ? 'Nova mensagem da unidade'
    : autor.perfil === Perfil.TERCEIRIZADA ? 'Nova resposta do prestador' : 'Nova mensagem do setor responsável';
  await tx.avisoUsuario.createMany({ data: destinatarios.map(conta => ({
    usuarioId: conta.id, tipo: 'MENSAGEM_CHAMADO', criadoEm, titulo, mensagem: `Há uma mensagem no chamado ${codigo}.`,
    href: `/conversas/${contexto}/${id}${acesso.prestadorId ? '?canal=prestador' : ''}`,
    ...chave(contexto, id),
  })) });
}

const eventosChat = new EventEmitter();
eventosChat.setMaxListeners(0);
const canalDaConversa = (contexto: ContextoChat, id: string) => `${contexto}:${id}`;

export async function assinarConversa(usuario: AuthPayload, contexto: ContextoChat, id: string, aoReceber: () => void, canalPrestador = false) {
  const acesso = await verificarAcesso(usuario, contexto, id, canalPrestador);
  const canal = canalDaConversa(contexto, id + (acesso.prestadorId ?? ''));
  eventosChat.on(canal, aoReceber);
  return () => { eventosChat.off(canal, aoReceber); };
}

const selecaoMensagem = {
  id: true,
  texto: true,
  criadoEm: true,
  autor: { select: { id: true, nome: true, perfil: true } },
} as const;

const chave = (contexto: ContextoChat, id: string) =>
  contexto === 'solicitacao' ? { solicitacaoId: id } : { manutencaoId: id };

// `depois` permite à tela buscar só o que chegou desde a última mensagem recebida.
export async function listar(usuario: AuthPayload, contexto: ContextoChat, id: string, depois?: Date, canalPrestador = false) {
  const acesso = await verificarAcesso(usuario, contexto, id, canalPrestador);
  return prisma.mensagemChat.findMany({
    where: { ...chaveMensagens(contexto, id, acesso.prestadorId), ...(depois ? { criadoEm: { gt: depois } } : {}) },
    select: selecaoMensagem,
    orderBy: { criadoEm: 'asc' },
    take: LIMITE_LISTAGEM,
  });
}

export async function enviar(usuario: AuthPayload, contexto: ContextoChat, id: string, texto: string, canalPrestador = false) {
  const acesso = await verificarAcesso(usuario, contexto, id, canalPrestador);
  if (usuario.perfil === Perfil.TERCEIRIZADA) {
    const anterior = await prisma.mensagemChat.findFirst({
      where: { ...chaveMensagens(contexto, id, acesso.prestadorId), autor: { perfil: Perfil.OPERADOR } }, select: { id: true },
    });
    if (!anterior) throw new AppError('Aguarde uma mensagem do setor da manutenção para responder.', 403);
  }
  const mensagem = await prisma.$transaction(async tx => {
    const criada = await tx.mensagemChat.create({
      data: { ...chaveMensagens(contexto, id, acesso.prestadorId), autorId: usuario.sub, texto },
      select: selecaoMensagem,
    });
    await avisarDestinatarios(tx, usuario, contexto, id, acesso, criada.criadoEm);
    return criada;
  });
  eventosChat.emit(canalDaConversa(contexto, id + (acesso.prestadorId ?? '')));
  // Só o aviso (sem o conteúdo) vai por e-mail, e apenas quando quem escreveu não é a própria unidade
  if (!acesso.prestadorId && usuario.perfil !== Perfil.UNIDADE) {
    await notificar(
      acesso.emailUnidade,
      `Nova mensagem na ${acesso.titulo}`,
      `Há uma nova mensagem de ${usuario.nome} na ${acesso.titulo}. Acesse o sistema para ler e responder.`,
    );
  }
  return mensagem;
}

export interface ConversaResumo {
  contexto: ContextoChat;
  canalPrestador?: boolean;
  id: string;
  numero: number;
  titulo: string | null;
  tipoSolicitacao: string | null;
  item: string | null;
  unidade: string | null;
  setor: string;
  ultimaEm: Date;
  ultimoTexto: string;
  ultimoAutor: string;
  ultimoAutorPerfil?: Perfil;
  emAcompanhamento?: boolean;
  // Mensagens de outras pessoas que o usuário ainda não leu nesta conversa
  naoLidas: number;
}

const LIMITE_CONVERSAS = 50;

// Quais conversas o usuário enxerga na lista e conta como "não lidas". O acesso direto a uma conversa
// (pelo botão Conversar do pedido) segue a regra de `verificarAcesso`; aqui é só a listagem.
//  - Unidade: as da própria unidade.
//  - Galpão: as solicitações que enxerga.
//  - Administradores: só as em que estão envolvidos — escreveram nela, criaram o
//    pedido ou decidiram o pedido. Enquanto um pedido está pendente e sem decisão, ele é uma fila: todos
//    os administradores o enxergam.
function filtrosDeVisibilidade(usuario: AuthPayload) {
  const uid = usuario.sub;
  const unidadeId = usuario.unidadeId ?? '';
  const ehUnidade = usuario.perfil === Perfil.UNIDADE;
  const ehGestor = usuario.perfil === Perfil.OPERADOR;
  const setor = setorDosChamados(usuario);

  const solicitacao: Prisma.SolicitacaoWhereInput | null = (!setor || setor === 'PATRIMONIO') && PERFIS.solicitacao.includes(usuario.perfil)
    ? {
        mensagens: { some: {} },
        ...(ehUnidade ? { OR: [{ unidadeOrigemId: unidadeId }, { unidadeDestinoId: unidadeId }] } : {}),
        ...(ehGestor
          ? {
              OR: [
                { mensagens: { some: { autorId: uid } } },
                { criadoPorId: uid },
                { decididoPorId: uid },
                ...(recebeMensagensDoSetor(usuario, 'PATRIMONIO') ? [{ mensagens: { some: { autor: { perfil: Perfil.UNIDADE } } } }] : []),
                ...(usuario.perfil === Perfil.OPERADOR
                  ? [{ status: StatusSolicitacao.PENDENTE_APROVACAO, decididoPorId: null }]
                  : []),
              ],
            }
          : {}),
      }
    : null;

  const manutencao: Prisma.ManutencaoWhereInput | null = setor !== 'PATRIMONIO' && usuario.perfil !== Perfil.TERCEIRIZADA && PERFIS.manutencao.includes(usuario.perfil)
    ? {
        ...(setor && { tipo: setor }),
        mensagens: { some: { prestadorId: null } },
        ...(ehUnidade ? { unidadeId } : {}),
        ...(ehGestor
          ? {
              OR: [
                { mensagens: { some: { autorId: uid, prestadorId: null } } },
                { solicitanteId: uid },
                { decididoPorId: uid },
                { conferidoMedicaoPorId: uid },
                ...(['CIVIL', 'EQUIPAMENTO'] as const).filter(tipo => recebeMensagensDoSetor(usuario, tipo))
                  .map(tipo => ({ tipo, mensagens: { some: { prestadorId: null, autor: { perfil: Perfil.UNIDADE } } } })),
                ...(usuario.perfil === Perfil.OPERADOR
                  ? [{ status: StatusManutencao.PENDENTE_APROVACAO, decididoPorId: null }]
                  : []),
              ],
            }
          : {}),
      }
    : null;

  return { solicitacao, manutencao };
}

// Mensagens de outras pessoas mais novas que a última leitura do usuário (ou todas, se nunca leu), por conversa.
async function naoLidasPorConversa(uid: string, solicitacaoIds: string[], manutencaoIds: string[]) {
  const mapa = new Map<string, number>();
  const contar = async (contexto: ContextoChat, ids: string[]) => {
    if (ids.length === 0) return;
    const coluna = Prisma.raw(contexto === 'solicitacao' ? '"solicitacao_id"' : '"manutencao_id"');
    const linhas = await prisma.$queryRaw<{ id: string; n: number }[]>(Prisma.sql`
      SELECT m.${coluna} AS id, COUNT(*)::int AS n
      FROM "mensagem_chat" m
      LEFT JOIN "conversa_leitura" l ON l."usuario_id" = ${uid} AND l.${coluna} = m.${coluna}
      WHERE m."prestador_id" IS NULL AND m.${coluna} IN (${Prisma.join(ids)})
        AND m."autor_id" <> ${uid}
        AND (l."lida_ate" IS NULL OR m."criado_em" > l."lida_ate")
      GROUP BY m.${coluna}
    `);
    for (const { id, n } of linhas ?? []) mapa.set(`${contexto}:${id}`, n);
  };
  await Promise.all([contar('solicitacao', solicitacaoIds), contar('manutencao', manutencaoIds)]);
  return mapa;
}

async function conversasComPrestador(usuario: AuthPayload, limite: number) {
  const prestador = usuario.perfil === Perfil.TERCEIRIZADA && usuario.prestadorId;
  const tipos = (['CIVIL', 'EQUIPAMENTO'] as const).filter((tipo) => podeConversarComPrestador(usuario, tipo));
  if (!prestador && !tipos.length) return [];
  const modalidade = modalidadePrestador(usuario);
  const filtroTipo = modalidade ? Prisma.sql`AND m."tipo"::text = ${modalidade}` : Prisma.empty;
  const acesso = prestador ? Prisma.sql`c."prestador_id" = ${prestador} ${filtroTipo}`
    : Prisma.sql`m."tipo"::text IN (${Prisma.join(tipos)})`;
  return (await prisma.$queryRaw<ConversaResumo[]>`
    SELECT 'manutencao' AS contexto, true AS "canalPrestador", m.id, m.numero, m.titulo,
      NULL AS "tipoSolicitacao", m."local_afetado" AS item, u.nome AS unidade,
      CASE WHEN m.tipo = 'CIVIL' THEN 'Manutenção Civil' ELSE 'Manutenção de Equipamentos' END AS setor,
      ultima."criado_em" AS "ultimaEm", ultima.texto AS "ultimoTexto", autor.nome AS "ultimoAutor", autor.perfil AS "ultimoAutorPerfil",
      COALESCE(m."solicitante_id" = ${usuario.sub} OR m."decidido_por_id" = ${usuario.sub}
        OR m."conferido_medicao_por_id" = ${usuario.sub}, false) AS "emAcompanhamento",
      (SELECT COUNT(*)::int FROM "mensagem_chat" msg WHERE msg."manutencao_id" = m.id
        AND msg."prestador_id" = c."prestador_id" AND msg."autor_id" <> ${usuario.sub}
        AND (l."lida_prestador_ate" IS NULL OR msg."criado_em" > l."lida_prestador_ate")) AS "naoLidas"
    FROM "manutencao" m JOIN "contrato" c ON c.id = m."contrato_id"
    JOIN "unidade" u ON u.id = m."unidade_id"
    JOIN LATERAL (SELECT msg."criado_em", msg.texto, msg."autor_id" FROM "mensagem_chat" msg
      WHERE msg."manutencao_id" = m.id AND msg."prestador_id" = c."prestador_id"
      ORDER BY msg."criado_em" DESC, msg.id DESC LIMIT 1) ultima ON TRUE
    JOIN "usuario" autor ON autor.id = ultima."autor_id"
    LEFT JOIN "conversa_leitura" l ON l."usuario_id" = ${usuario.sub} AND l."manutencao_id" = m.id
    WHERE ${acesso} ORDER BY ultima."criado_em" DESC LIMIT ${limite}
  `) ?? [];
}

// Conversas com ao menos uma mensagem que o usuário pode ver, da mais recente para a mais antiga.
export async function listarConversas(usuario: AuthPayload): Promise<ConversaResumo[]> {
  const ultimas = {
    mensagens: { where: { prestadorId: null }, orderBy: { criadoEm: 'desc' as const }, take: 1, select: { texto: true, criadoEm: true, autor: { select: { nome: true, perfil: true } } } },
  };
  const filtros = filtrosDeVisibilidade(usuario);

  const [solicitacoes, manutencoes, prestadores] = await Promise.all([
    filtros.solicitacao
      ? prisma.solicitacao.findMany({
          where: filtros.solicitacao,
          select: {
            id: true,
            numero: true,
            titulo: true,
            tipo: true,
            criadoPorId: true, decididoPorId: true,
            unidadeOrigem: { select: { nome: true } },
            equipamento: { select: { descricao: true } },
            tipoEquipamento: { select: { nome: true } },
            ...ultimas,
          },
          take: 200,
        })
      : [],
    filtros.manutencao
      ? prisma.manutencao.findMany({
          where: filtros.manutencao,
          select: {
            id: true,
            numero: true,
            titulo: true,
            solicitanteId: true, decididoPorId: true, conferidoMedicaoPorId: true,
            unidade: { select: { nome: true } },
            localAfetado: true,
            tipo: true,
            equipamento: { select: { descricao: true } },
            ...ultimas,
          },
          take: 200,
        })
      : [],
    conversasComPrestador(usuario, LIMITE_CONVERSAS),
  ]);

  const naoLidas = await naoLidasPorConversa(
    usuario.sub,
    solicitacoes.map((s) => s.id),
    manutencoes.map((m) => m.id),
  );

  const resumo = (m: { texto: string; criadoEm: Date; autor: { nome: string; perfil: Perfil } } | undefined) => ({
    ultimaEm: m?.criadoEm ?? new Date(0),
    ultimoTexto: m?.texto ?? '',
    ultimoAutor: m?.autor.nome ?? '',
    ultimoAutorPerfil: m?.autor.perfil,
  });

  return [
    ...prestadores,
    ...solicitacoes.map((s) => ({
      contexto: 'solicitacao' as const,
      id: s.id,
      numero: s.numero,
      titulo: s.titulo,
      tipoSolicitacao: s.tipo as string,
      item: s.tipoEquipamento?.nome ?? s.equipamento?.descricao ?? null,
      unidade: s.unidadeOrigem?.nome ?? null,
      setor: 'Patrimônio',
      ...resumo(s.mensagens[0]),
      emAcompanhamento: s.criadoPorId === usuario.sub || s.decididoPorId === usuario.sub,
      naoLidas: naoLidas.get(`solicitacao:${s.id}`) ?? 0,
    })),
    ...manutencoes.map((m) => ({
      contexto: 'manutencao' as const,
      id: m.id,
      numero: m.numero,
      titulo: m.titulo,
      tipoSolicitacao: null,
      item: m.equipamento?.descricao ?? m.localAfetado ?? null,
      unidade: m.unidade?.nome ?? null,
      setor: m.tipo === 'CIVIL' ? 'Manutenção Civil' : 'Manutenção de Equipamentos',
      ...resumo(m.mensagens[0]),
      emAcompanhamento: [m.solicitanteId, m.decididoPorId, m.conferidoMedicaoPorId].includes(usuario.sub),
      naoLidas: naoLidas.get(`manutencao:${m.id}`) ?? 0,
    })),
  ]
    .sort((a, b) => b.ultimaEm.getTime() - a.ultimaEm.getTime())
    .slice(0, LIMITE_CONVERSAS);
}

// Total de mensagens não lidas e de conversas com não lidas (alimenta os indicadores da interface).
export async function contarNaoLidas(usuario: AuthPayload) {
  const filtros = filtrosDeVisibilidade(usuario);
  const [solicitacoes, manutencoes, prestadores] = await Promise.all([
    filtros.solicitacao ? prisma.solicitacao.findMany({ where: filtros.solicitacao, select: { id: true }, take: 500 }) : [],
    filtros.manutencao ? prisma.manutencao.findMany({ where: filtros.manutencao, select: { id: true }, take: 500 }) : [],
    conversasComPrestador(usuario, 500),
  ]);
  const mapa = await naoLidasPorConversa(
    usuario.sub,
    solicitacoes.map((s) => s.id),
    manutencoes.map((m) => m.id),
  );
  let total = 0;
  for (const n of mapa.values()) total += n;
  const naoLidasPrestadores = prestadores.filter((conversa) => conversa.naoLidas > 0);
  for (const conversa of naoLidasPrestadores) total += conversa.naoLidas;
  return { total, conversas: mapa.size + naoLidasPrestadores.length };
}

// Marca a conversa como lida até `ate` (a data da última mensagem que a pessoa viu). Só avança: uma
// leitura mais antiga nunca desfaz uma mais nova, e o upsert é atômico mesmo com abas concorrentes.
export async function marcarLida(usuario: AuthPayload, contexto: ContextoChat, id: string, ate: Date, canalPrestador = false) {
  const acesso = await verificarAcesso(usuario, contexto, id, canalPrestador);
  const agora = new Date();
  const lidaAte = ate.getTime() > agora.getTime() ? agora : ate;
  const coluna = Prisma.raw(contexto === 'solicitacao' ? '"solicitacao_id"' : '"manutencao_id"');
  const colunaData = Prisma.raw(acesso.prestadorId ? '"lida_prestador_ate"' : '"lida_ate"');
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "conversa_leitura" ("id", "usuario_id", ${coluna}, "lida_ate"${acesso.prestadorId ? Prisma.sql`, ${colunaData}` : Prisma.empty})
    VALUES (${randomUUID()}, ${usuario.sub}, ${id}, (${acesso.prestadorId ? new Date(0) : lidaAte}::timestamptz AT TIME ZONE 'UTC')${acesso.prestadorId
      ? Prisma.sql`, (${lidaAte}::timestamptz AT TIME ZONE 'UTC')` : Prisma.empty})
    ON CONFLICT ("usuario_id", ${coluna})
    DO UPDATE SET ${colunaData} = GREATEST("conversa_leitura".${colunaData}, EXCLUDED.${colunaData})
  `);
  await prisma.avisoUsuario.updateMany({
    where: {
      usuarioId: usuario.sub, tipo: 'MENSAGEM_CHAMADO', lidaEm: null, criadoEm: { lte: lidaAte },
      href: `/conversas/${contexto}/${id}${acesso.prestadorId ? '?canal=prestador' : ''}`,
    },
    data: { lidaEm: agora },
  });
}
