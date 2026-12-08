import type { Usuario } from '../types';

const SETORES_TRIAGEM = {
  TRIAGEM_CIVIL: { modulo: 'civil', modalidade: 'CIVIL', titulo: 'Triagem Civil', fila: '/solicitacoes?tipo=TRIAGEM_CIVIL' },
  TRIAGEM_EQUIPAMENTOS: {
    modulo: 'equipamentos', modalidade: 'EQUIPAMENTO', titulo: 'Triagem de Equipamentos', fila: '/solicitacoes?tipo=TRIAGEM_EQUIPAMENTOS',
  },
  TRIAGEM_PATRIMONIO: { modulo: 'patrimonio', modalidade: null, titulo: 'Triagem Patrimonial', fila: '/solicitacoes/triagem' },
} as const;

export function setorDaTriagem(usuario: Pick<Usuario, 'perfil' | 'tipoConta'> | null | undefined) {
  if (usuario?.perfil !== 'OPERADOR') return null;
  const tipo = usuario.tipoConta;
  if (tipo === 'TRIAGEM_CIVIL' || tipo === 'TRIAGEM_EQUIPAMENTOS' || tipo === 'TRIAGEM_PATRIMONIO') {
    return SETORES_TRIAGEM[tipo];
  }
  return null;
}
