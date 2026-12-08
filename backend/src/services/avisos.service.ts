import { Perfil, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../errors/AppError';

type Cliente = Prisma.TransactionClient | typeof prisma;

export type DadosAviso = {
  tipo: string;
  titulo: string;
  mensagem: string;
  href?: string | null;
  solicitacaoId?: string | null;
  manutencaoId?: string | null;
};

export function codigoSolicitacao(numero: number) {
  return `SOL-${String(numero).padStart(4, '0')}`;
}

export function codigoManutencao(numero: number) {
  return `MAN-${String(numero).padStart(4, '0')}`;
}

export async function idsUsuariosPorPerfil(perfil: Perfil, cliente: Cliente = prisma) {
  const usuarios = await cliente.usuario.findMany({
    where: { ativo: true, perfil },
    select: { id: true },
  });
  return usuarios.map((u) => u.id);
}

export async function idsUsuariosDaUnidade(unidadeId: string, cliente: Cliente = prisma) {
  const usuarios = await cliente.usuario.findMany({
    where: { ativo: true, perfil: Perfil.UNIDADE, unidadeId },
    select: { id: true },
  });
  return usuarios.map((u) => u.id);
}

export async function idsUsuariosDoPrestador(prestadorId: string, cliente: Cliente = prisma) {
  const usuarios = await cliente.usuario.findMany({
    where: { ativo: true, perfil: Perfil.TERCEIRIZADA, prestadorId },
    select: { id: true },
  });
  return usuarios.map((u) => u.id);
}

/** Cria um aviso por destinatário. Idempotente ao conjunto vazio; falhas não revertem a mutação de domínio. */
export async function criarAvisos(usuarioIds: string[], dados: DadosAviso, cliente: Cliente = prisma) {
  const unicos = [...new Set(usuarioIds.filter(Boolean))];
  if (unicos.length === 0) return;
  try {
    await cliente.avisoUsuario.createMany({
      data: unicos.map((usuarioId) => ({
        usuarioId,
        tipo: dados.tipo,
        titulo: dados.titulo,
        mensagem: dados.mensagem,
        href: dados.href ?? null,
        solicitacaoId: dados.solicitacaoId ?? null,
        manutencaoId: dados.manutencaoId ?? null,
      })),
    });
  } catch (err) {
    console.error('Falha ao criar avisos in-app:', err);
  }
}

const avisoSelect = {
  id: true,
  tipo: true,
  titulo: true,
  mensagem: true,
  href: true,
  solicitacaoId: true,
  manutencaoId: true,
  lidaEm: true,
  criadoEm: true,
} as const;

export async function listarAvisos(usuarioId: string, apenasNaoLidas: boolean, limite = 10, escopo?: Prisma.AvisoUsuarioWhereInput) {
  const take = Math.min(Math.max(limite, 1), 50);
  const where = {
    ...escopo, usuarioId,
    ...(apenasNaoLidas ? { lidaEm: null } : {}),
  };
  const [itens, total] = await Promise.all([
    prisma.avisoUsuario.findMany({
      where,
      orderBy: { criadoEm: 'desc' },
      take,
      select: avisoSelect,
    }),
    prisma.avisoUsuario.count({ where }),
  ]);
  return { itens, total };
}

export async function marcarAvisoLido(usuarioId: string, avisoId: string, escopo?: Prisma.AvisoUsuarioWhereInput) {
  const where = { ...escopo, id: avisoId, usuarioId };
  const atualizado = await prisma.avisoUsuario.updateMany({
    where: { ...where, lidaEm: null },
    data: { lidaEm: new Date() },
  });
  if (atualizado.count === 0) {
    const existe = await prisma.avisoUsuario.findFirst({ where });
    if (!existe) throw new AppError('Aviso não encontrado.', 404);
  }
  return prisma.avisoUsuario.findFirstOrThrow({
    where,
    select: avisoSelect,
  });
}

export async function marcarTodosAvisosLidos(usuarioId: string, escopo?: Prisma.AvisoUsuarioWhereInput) {
  const resultado = await prisma.avisoUsuario.updateMany({
    where: { ...escopo, usuarioId, lidaEm: null },
    data: { lidaEm: new Date() },
  });
  return { marcados: resultado.count };
}

/** Remove avisos já lidos há mais de `dias` (padrão 90), para a tabela não crescer sem limite. */
export async function purgarAvisosLidos(dias = 90) {
  const limite = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const resultado = await prisma.avisoUsuario.deleteMany({
    where: { lidaEm: { not: null, lt: limite } },
  });
  return { removidos: resultado.count };
}

/** Motivo completo fica no chamado; no aviso da Home só um trecho curto. */
export function truncarMotivo(motivo: string, max = 200) {
  const texto = motivo.trim().replace(/\s+/g, ' ');
  if (texto.length <= max) return texto;
  return `${texto.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
