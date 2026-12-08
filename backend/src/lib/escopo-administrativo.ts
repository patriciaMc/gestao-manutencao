import type { Prisma, TipoManutencao } from '@prisma/client';
import { AppError } from '../errors/AppError';
import type { AuthPayload } from '../middlewares/auth';
import { coberturaContrato } from './escopo-prestador';

type SetorAdministrativo = TipoManutencao | 'PATRIMONIO';
type Conta = Pick<AuthPayload, 'perfil' | 'tipoConta'>;

export function setorAdministrativo(usuario: Conta): SetorAdministrativo | null {
  if (usuario.perfil !== 'OPERADOR') return null;
  switch (usuario.tipoConta) {
    case 'ADMINISTRATIVO_PATRIMONIO': return 'PATRIMONIO';
    case 'ADMINISTRATIVO_CIVIL': return 'CIVIL';
    case 'ADMINISTRATIVO_EQUIPAMENTOS': return 'EQUIPAMENTO';
    default: return null;
  }
}

export function atasDoSetor(usuario: Conta): Prisma.AtaWhereInput {
  const setor = setorAdministrativo(usuario);
  return setor ? { modalidade: setor === 'PATRIMONIO' ? null : setor } : {};
}

// Os instrumentos de ambas as modalidades têm saldo e acompanhamento compartilhados.
export function contratosDoSetor(usuario: Conta): Prisma.ContratoWhereInput {
  const setor = setorAdministrativo(usuario);
  if (!setor) return {};
  if (setor === 'PATRIMONIO') return { id: { in: [] } };
  return {
    AND: [coberturaContrato(setor), { NOT: coberturaContrato(setor === 'CIVIL' ? 'EQUIPAMENTO' : 'CIVIL') }],
  };
}

export function exigirSetorAdministrativo(usuario: Conta, setor: SetorAdministrativo) {
  const escopo = setorAdministrativo(usuario);
  if (escopo && escopo !== setor) throw new AppError('Esta operação pertence a outro setor administrativo.', 403);
}
