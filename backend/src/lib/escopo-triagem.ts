import type { TipoManutencao } from '@prisma/client';
import { AppError } from '../errors/AppError';
import type { AuthPayload } from '../middlewares/auth';
import { setorAdministrativo } from './escopo-administrativo';

type Setor = TipoManutencao | 'PATRIMONIO';

export function setorTriagem(usuario: Pick<AuthPayload, 'perfil' | 'tipoConta'>): Setor | null {
  if (usuario.perfil !== 'OPERADOR') return null;
  switch (usuario.tipoConta) {
    case 'TRIAGEM_CIVIL': return 'CIVIL';
    case 'TRIAGEM_EQUIPAMENTOS': return 'EQUIPAMENTO';
    case 'TRIAGEM_PATRIMONIO': return 'PATRIMONIO';
    default: return null;
  }
}

export function exigirSetorDoChamado(usuario: AuthPayload, setor: Setor) {
  const escopo = setorDosChamados(usuario);
  if (escopo && setor !== escopo) throw new AppError('Este chamado pertence a outro setor.', 403);
}

export function setorDosChamados(usuario: Pick<AuthPayload, 'perfil' | 'tipoConta'>): Setor | null {
  return setorTriagem(usuario) ?? setorAdministrativo(usuario);
}
