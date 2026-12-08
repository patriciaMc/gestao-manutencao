import type { Usuario } from '../types';

export function setorDoPrestador(usuario: Pick<Usuario, 'perfil' | 'tipoConta'> | null | undefined) {
  if (usuario?.perfil !== 'TERCEIRIZADA') return null;
  if (usuario.tipoConta === 'PRESTADOR_CIVIL') return { modulo: 'civil', modalidade: 'CIVIL' } as const;
  if (usuario.tipoConta === 'PRESTADOR_EQUIPAMENTOS') return { modulo: 'equipamentos', modalidade: 'EQUIPAMENTO' } as const;
  return null;
}
