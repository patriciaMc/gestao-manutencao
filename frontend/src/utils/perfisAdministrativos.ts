import type { Usuario } from '../types';

const SETORES = {
  ADMINISTRATIVO_PATRIMONIO: { modulo: 'patrimonio', modalidade: null, nome: 'Patrimônio', relatorio: '/relatorios/visao-geral' },
  ADMINISTRATIVO_CIVIL: { modulo: 'civil', modalidade: 'CIVIL', nome: 'Civil', relatorio: '/relatorios/manutencao-civil' },
  ADMINISTRATIVO_EQUIPAMENTOS: { modulo: 'equipamentos', modalidade: 'EQUIPAMENTO', nome: 'Equipamentos', relatorio: '/relatorios/manutencao-equipamentos' },
} as const;

export function setorDaAdministracao(usuario: Pick<Usuario, 'perfil' | 'tipoConta'> | null | undefined) {
  if (usuario?.perfil !== 'OPERADOR') return null;
  const tipo = usuario.tipoConta;
  return tipo === 'ADMINISTRATIVO_PATRIMONIO' || tipo === 'ADMINISTRATIVO_CIVIL' || tipo === 'ADMINISTRATIVO_EQUIPAMENTOS'
    ? SETORES[tipo] : null;
}
