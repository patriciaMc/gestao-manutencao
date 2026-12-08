import type { TipoConta, Usuario } from '../types';

// Os ids são os de backend/src/lib/permissoes.ts (um teste do backend confere que são os mesmos); aqui ficam também grupos e rótulos.
export const GRUPOS_PERMISSOES = [
  {
    grupo: 'Manutenções',
    permissoes: [
      { id: 'MANUTENCAO_CONSULTAR', rotulo: 'Consultar Chamados' },
      { id: 'MANUTENCAO_ESCREVER', rotulo: 'Abrir Chamados' },
      { id: 'MANUTENCAO_TRIAR', rotulo: 'Triar Chamados' },
      { id: 'MANUTENCAO_AVALIAR', rotulo: 'Realizar Avaliação Técnica' },
      { id: 'MANUTENCAO_VISTORIAR', rotulo: 'Registrar Vistorias' },
      { id: 'MANUTENCAO_MEDICAO_PREPARAR', rotulo: 'Preparar Medições' },
      { id: 'MANUTENCAO_MEDICAO_CONFERIR', rotulo: 'Conferir Medições' },
      { id: 'MANUTENCAO_FISCALIZAR', rotulo: 'Fiscalizar' },
    ],
  },
  { grupo: 'Contratos', permissoes: [{ id: 'CONTRATOS_GERENCIAR', rotulo: 'Gerenciar Contratos' },
    { id: 'CONTRATOS_FINANCEIRO_CONSULTAR', rotulo: 'Consultar Dotações, Empenhos e Aditivos' }] },
  { grupo: 'Monitoramento', permissoes: [
    { id: 'MONITORAMENTO_CONTRATUAL_EDITAR', rotulo: 'Acompanhar e Migrar Planilhas de Contratos e Atas' },
  ] },
  { grupo: 'Conversas', permissoes: [
    { id: 'CONVERSAS_CIVIL_RECEBER', rotulo: 'Receber Mensagens de Manutenção Civil' },
    { id: 'CONVERSAS_EQUIPAMENTOS_RECEBER', rotulo: 'Receber Mensagens de Manutenção de Equipamentos' },
  ] },
  { grupo: 'Atas', permissoes: [{ id: 'ATAS_GERENCIAR', rotulo: 'Gerenciar Atas' }] },
  { grupo: 'Estoque', permissoes: [{ id: 'ESTOQUE_GERENCIAR', rotulo: 'Gerenciar Estoque' }] },
  { grupo: 'Relatórios', permissoes: [{ id: 'RELATORIOS_VISUALIZAR', rotulo: 'Visualizar Relatórios' }] },
  { grupo: 'Solicitações', permissoes: [{ id: 'SOLICITACOES_GERENCIAR', rotulo: 'Gerenciar Solicitações Patrimoniais' }] },
  { grupo: 'Inventário', permissoes: [
    { id: 'INVENTARIO_GERENCIAR', rotulo: 'Gerenciar Inventário' },
    { id: 'PADRONIZACAO_GERENCIAR', rotulo: 'Definir Padronização Patrimonial' },
  ] },
  { grupo: 'Projetos', permissoes: [
    { id: 'PROJETOS_GERENCIAR', rotulo: 'Registrar PBAs e Gerenciar Projetos e Placas' },
    { id: 'PBA_CONFERIR_ITENS', rotulo: 'Conferir Itens da PBA por Setor' },
  ] },
  { grupo: 'Gestão PDCA e Ringi', permissoes: [
    { id: 'GOVERNANCA_GERIR', rotulo: 'Gerir Casos, Ciclos e Regras do Setor' },
    { id: 'GOVERNANCA_ATESTAR', rotulo: 'Registrar Diagnóstico e Atestar Tecnicamente' },
    { id: 'GOVERNANCA_VALIDAR', rotulo: 'Validar Orçamentos e Condições' },
    { id: 'GOVERNANCA_AUTORIZAR', rotulo: 'Autorizar Decisões do Ringi' },
  ] },
  { grupo: 'Configurações', permissoes: [{ id: 'CONFIGURACOES_GERENCIAR', rotulo: 'Gerenciar Configurações' }] },
  { grupo: 'Usuários', permissoes: [{ id: 'USUARIOS_ADMINISTRAR', rotulo: 'Administrar Usuários e Permissões' }] },
  { grupo: 'Planejamento', permissoes: [
    { id: 'PLANEJAMENTO_CONSULTAR', rotulo: 'Consultar Cronogramas' },
    { id: 'PLANEJAMENTO_EDITAR', rotulo: 'Editar Cronogramas' },
  ] },
  { grupo: 'Orçamentos', permissoes: [
    { id: 'ORCAMENTOS_CONSULTAR', rotulo: 'Consultar Orçamentos' },
    { id: 'ORCAMENTOS_EDITAR', rotulo: 'Editar Orçamentos' },
  ] },
  { grupo: 'Contratos', permissoes: [{ id: 'CONTRATOS_CONSULTAR', rotulo: 'Consultar Contratos' }] },
  { grupo: 'Atas', permissoes: [{ id: 'ATAS_CONSULTAR', rotulo: 'Consultar Atas' }] },
  { grupo: 'Monitoramento', permissoes: [{ id: 'MONITORAMENTO_CONTRATUAL_CONSULTAR', rotulo: 'Consultar Monitoramento' }] },
] as const;

export const ROTULO_TIPO_CONTA: Record<TipoConta, string> = {
  SAP: 'SAP', GESTOR: 'Gestor', ADMINISTRADOR: 'Administrador', TECNICO: 'Técnico', APOIO: 'Apoio', COORDENACAO: 'Coordenação',
  TRIAGEM_CIVIL: 'Triagem Civil',
  TRIAGEM_EQUIPAMENTOS: 'Triagem de Equipamentos',
  GESTOR_MANUTENCAO: 'Gestor do Setor de Manutenção',
  GESTOR_PATRIMONIO: 'Gestor de Patrimônio',
  TRIAGEM_PATRIMONIO: 'Triagem Patrimonial',
  ADMINISTRATIVO: 'Administrativo',
  ADMINISTRATIVO_PATRIMONIO: 'Administrativo de Patrimônio',
  ADMINISTRATIVO_CIVIL: 'Administrativo de Manutenção Civil',
  ADMINISTRATIVO_EQUIPAMENTOS: 'Administrativo de Equipamentos',
  DESENVOLVEDOR: 'Desenvolvedor',
  PROJETOS_PBA: 'Projetos e PBA',
  PRESTADOR_CIVIL: 'Prestador Civil',
  PRESTADOR_EQUIPAMENTOS: 'Prestador de Equipamentos',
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

export function podeGerenciarCatalogo(usuario: Pick<Usuario, 'perfil' | 'tipoConta'> | null | undefined) {
  return usuario?.perfil === 'OPERADOR' && ['GESTOR', 'GESTOR_PATRIMONIO', 'DESENVOLVEDOR'].includes(usuario.tipoConta ?? '');
}

export const PERMISSOES_GOVERNANCA = ['GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR'] as const;
