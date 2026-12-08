import type { TipoConta, Usuario } from '../types';

// Os ids são os de backend/src/lib/permissoes.ts (um teste do backend confere que são os mesmos); aqui ficam também grupos e rótulos.
export const GRUPOS_PERMISSOES = [
  {
    grupo: 'Manutenções',
    permissoes: [
      { id: 'MANUTENCAO_CONSULTAR', rotulo: 'Consultar chamados' },
      { id: 'MANUTENCAO_ESCREVER', rotulo: 'Escrever chamados' },
      { id: 'MANUTENCAO_TRIAR', rotulo: 'Triar chamados' },
      { id: 'MANUTENCAO_AVALIAR', rotulo: 'Realizar avaliação técnica' },
      { id: 'MANUTENCAO_VISTORIAR', rotulo: 'Registrar vistorias' },
      { id: 'MANUTENCAO_MEDICAO_PREPARAR', rotulo: 'Preparar medições' },
      { id: 'MANUTENCAO_MEDICAO_CONFERIR', rotulo: 'Conferir medições' },
      { id: 'MANUTENCAO_FISCALIZAR', rotulo: 'Fiscalizar' },
    ],
  },
  { grupo: 'Contratos', permissoes: [{ id: 'CONTRATOS_GERENCIAR', rotulo: 'Gerenciar contratos' },
    { id: 'CONTRATOS_FINANCEIRO_CONSULTAR', rotulo: 'Consultar dotações, empenhos e aditivos' }] },
  { grupo: 'Conversas', permissoes: [
    { id: 'CONVERSAS_CIVIL_RECEBER', rotulo: 'Receber mensagens de Manutenção Civil' },
    { id: 'CONVERSAS_EQUIPAMENTOS_RECEBER', rotulo: 'Receber mensagens de Manutenção de Equipamentos' },
  ] },
  { grupo: 'Atas', permissoes: [{ id: 'ATAS_GERENCIAR', rotulo: 'Gerenciar atas' }] },
  { grupo: 'Estoque', permissoes: [{ id: 'ESTOQUE_GERENCIAR', rotulo: 'Gerenciar estoque' }] },
  { grupo: 'Relatórios', permissoes: [{ id: 'RELATORIOS_VISUALIZAR', rotulo: 'Visualizar relatórios' }] },
  { grupo: 'Solicitações', permissoes: [{ id: 'SOLICITACOES_GERENCIAR', rotulo: 'Gerenciar solicitações' }] },
  { grupo: 'Inventário', permissoes: [{ id: 'INVENTARIO_GERENCIAR', rotulo: 'Gerenciar inventário' }] },
  { grupo: 'Projetos', permissoes: [{ id: 'PROJETOS_GERENCIAR', rotulo: 'Gerenciar projetos, PBAs e modelos de placas' }] },
  { grupo: 'Configurações', permissoes: [{ id: 'CONFIGURACOES_GERENCIAR', rotulo: 'Gerenciar configurações' }] },
  { grupo: 'Usuários', permissoes: [{ id: 'USUARIOS_ADMINISTRAR', rotulo: 'Administrar usuários e permissões' }] },
] as const;

export const ROTULO_TIPO_CONTA: Record<TipoConta, string> = {
  SAP: 'SAP', GESTOR: 'Gestor', ADMINISTRADOR: 'Administrador', TECNICO: 'Técnico', APOIO: 'Apoio', COORDENACAO: 'Coordenação',
  TRIAGEM_CIVIL: 'Triagem Civil',
  TRIAGEM_EQUIPAMENTOS: 'Triagem de Equipamentos',
  GESTOR_MANUTENCAO: 'Gestor do Setor de Manutenção',
  GESTOR_PATRIMONIO: 'Gestor de Patrimônio',
  TRIAGEM_PATRIMONIO: 'Triagem Patrimonial',
  ADMINISTRATIVO: 'Administrativo',
};

export type Permissao = (typeof GRUPOS_PERMISSOES)[number]['permissoes'][number]['id'];

// Só o Operador tem permissões (o backend é quem decide; aqui só se escondem controles). Vale uma das informadas.
export function pode(usuario: Pick<Usuario, 'perfil' | 'permissoes'> | null | undefined, ...permissoes: Permissao[]) {
  return usuario?.perfil === 'OPERADOR' && permissoes.some((p) => usuario.permissoes?.includes(p));
}

export function podeConsultarMedicao(usuario: Parameters<typeof pode>[0]) {
  return pode(usuario, 'MANUTENCAO_CONSULTAR') && pode(usuario,
    'MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR');
}
