import type { TipoManutencao } from '@prisma/client';
import { AppError } from '../errors/AppError';
import type { AuthPayload } from '../middlewares/auth';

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

export function exigirSetorTriagem(usuario: AuthPayload, setor: Setor) {
  const escopo = setorTriagem(usuario);
  if (escopo && setor !== escopo) throw new AppError('Este chamado pertence a outro setor de triagem.', 403);
}
