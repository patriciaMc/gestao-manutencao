export type Pba = { id: string; titulo: string; referencia: string | null; data: string };
export type TipoItem = { id: string; codigo: string; nome: string; categoria: { nome: string } };
export type Quantitativo = { tipoEquipamento: TipoItem; minimo: number; aprovado: number; inventario: number };
export type PadraoPba = { documento: Pba; versao: number; itens: Quantitativo[] };
export type ItemPatrimonial = { tipoEquipamento: TipoItem; minimo: number; maximo: number | null };
export type LinhaComparacao = { tipoEquipamento: TipoItem; minimo: number | null; maximo: number | null; planta: number | null; inventario: number };
export type PbaConsolidada = { documento: Pba | null; completo: boolean; legado: boolean; totalSetores: number; setoresConferidos: number; setoresFora?: number };
export const SITUACOES_LAYOUT = { EM_ESTUDO: 'Em estudo', EM_REVISAO: 'Em revisão', CONCLUIDO: 'Concluído' };
export type LayoutProjeto = {
  id: string; titulo: string; descricao: string; processoSei: string | null; pba: Pba | null;
  situacao: keyof typeof SITUACOES_LAYOUT;
};
export type UnidadeProjeto = {
  id: string; nome: string; endereco: string | null; padraoPba: PadraoPba | null;
  documentosGestao: Pba[];
  padronizacaoPatrimonial?: { versao: number; itens: ItemPatrimonial[] } | null;
  pba?: PbaConsolidada;
  comparacao?: LinhaComparacao[];
  tiposSemPadrao: number; registrosLayout?: LayoutProjeto[];
  programacoesManutencao?: {
    id: string; titulo: string; processoSei: string | null; modalidade: string | null;
    dataPrevista: string; concluidaEm: string | null; canceladaEm: string | null;
  }[];
};
export const APLICACOES_PLACAS = { GERAL: 'Todas as unidades', VILA_SAUDE: 'Vila da Saúde', PADRAO: 'Identidade padrão' };
export type ModeloPlaca = { id: string; titulo: string; aplicacao: keyof typeof APLICACOES_PLACAS; revisao: string; criadoEm: string };
export const dataPba = (data: string) => data.slice(0, 10).split('-').reverse().join('/');
export const arquivoPba = (unidadeId: string, id: string) => `/unidades/${unidadeId}/gestao/documentos/${id}`;
