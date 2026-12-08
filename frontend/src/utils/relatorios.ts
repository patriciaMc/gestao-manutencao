export type OpcaoRelatorio = 'visao-geral' | 'inventario' | 'manutencoes' | 'manutencao-civil' | 'manutencao-equipamentos' | 'quantitativos' | 'qualitativos' | 'emprestimos' | 'cessoes' | 'ampliacao';

// Cada relatório é um submenu de "Relatórios" na navegação lateral (rota própria).
export const SUBMENUS_RELATORIOS: Array<{ valor: OpcaoRelatorio; rotulo: string }> = [
  {
    valor: 'visao-geral',
    rotulo: 'Visão Geral',
  },
  { valor: 'quantitativos', rotulo: 'Relatórios Quantitativos' },
  { valor: 'qualitativos', rotulo: 'Relatórios Qualitativos' },
  { valor: 'manutencoes', rotulo: 'Todas as Manutenções' },
  { valor: 'inventario', rotulo: 'Dashboard de Patrimônio' },
  { valor: 'emprestimos', rotulo: 'Empréstimos' },
  { valor: 'cessoes', rotulo: 'Cessões de Uso' },
  { valor: 'manutencao-civil', rotulo: 'Dashboard de Manutenção Civil' },
  { valor: 'ampliacao', rotulo: 'Ampliação' },
  { valor: 'manutencao-equipamentos', rotulo: 'Dashboard de Equipamentos' },
];

export const RELATORIOS_PATRIMONIAIS = ['visao-geral', 'ampliacao', 'emprestimos', 'cessoes', 'manutencoes'] as const;

export const ehRelatorioPatrimonial = (valor?: string) =>
  valor === 'inventario' || RELATORIOS_PATRIMONIAIS.some((relatorio) => relatorio === valor);

export const RELATORIO_PADRAO: OpcaoRelatorio = 'visao-geral';

export const caminhoRelatorio = (valor: OpcaoRelatorio) => `/relatorios/${valor}`;

export function diasDesde(iso: string | null): number | null {
  if (!iso) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000)));
}
