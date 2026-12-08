import type { Prisma, TipoManutencao } from '@prisma/client';
import { AppError } from '../errors/AppError';
import type { AuthPayload } from '../middlewares/auth';

export function modalidadePrestador(usuario: Pick<AuthPayload, 'perfil' | 'tipoConta'>): TipoManutencao | undefined {
  if (usuario.perfil !== 'TERCEIRIZADA') return;
  if (usuario.tipoConta === 'PRESTADOR_CIVIL') return 'CIVIL';
  if (usuario.tipoConta === 'PRESTADOR_EQUIPAMENTOS') return 'EQUIPAMENTO';
}

export function exigirModalidadePrestador(usuario: AuthPayload, tipo: TipoManutencao) {
  const modalidade = modalidadePrestador(usuario);
  if (modalidade && modalidade !== tipo) throw new AppError('Esta operação pertence a outra modalidade de manutenção.', 403);
}

export function coberturaContrato(tipo: TipoManutencao): Prisma.ContratoWhereInput {
  return { OR: [{ itens: { some: { modalidade: tipo } } }, { manutencoes: { some: { tipo } } }] };
}

export function contratoDoPerfilPrestador(usuario: AuthPayload): Prisma.ContratoWhereInput {
  const tipo = modalidadePrestador(usuario);
  return { prestadorId: usuario.prestadorId ?? '', ...(tipo && coberturaContrato(tipo)) };
}
