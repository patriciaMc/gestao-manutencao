export const ACOES_CIVIL = [
  { id: 'ITENS', rotulo: 'Cadastrar itens do contrato' },
  { id: 'SINAPI', rotulo: 'Cadastrar SINAPI' },
  { id: 'ORCAMENTO', rotulo: 'Cadastrar orçamentos' },
] as const;

export function novoContratoDoPrestador(prestadorId: string, modalidade: string, etapa?: string) {
  const parametros = new URLSearchParams({ prestadorId, modalidade });
  if (etapa === 'SINAPI' || etapa === 'ORCAMENTO') parametros.set('precos', etapa);
  return `/contratos/novo?${parametros}`;
}
