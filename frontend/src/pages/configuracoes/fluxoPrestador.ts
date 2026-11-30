const ACOES_CONTRATO = [
  { id: 'ITENS', rotulo: 'Cadastrar itens do contrato' },
  { id: 'CATEGORIAS', rotulo: 'Cadastrar categorias' },
  { id: 'SINAPI', rotulo: 'Cadastrar SINAPI' },
  { id: 'ORCAMENTO', rotulo: 'Cadastrar orçamento' },
] as const;

export function acoesContrato(civil: boolean) {
  return civil ? ACOES_CONTRATO : ACOES_CONTRATO.filter(({ id }) => id === 'ITENS' || id === 'CATEGORIAS');
}

export function novoContratoDoPrestador(prestadorId: string, modalidade: string, etapa?: string) {
  const parametros = new URLSearchParams({ prestadorId, modalidade });
  if (etapa === 'SINAPI' || etapa === 'ORCAMENTO') parametros.set('precos', etapa);
  const secao = etapa === 'CATEGORIAS' ? '#ct-categorias' : etapa === 'ITENS' ? '#ct-itens-titulo' : '';
  return `/contratos/novo?${parametros}${secao}`;
}

export function cadastroDoContrato(id: string, etapa: typeof ACOES_CONTRATO[number]['id']) {
  const rota = `/contratos/${id}`;
  if (etapa === 'CATEGORIAS') return `${rota}#ct-categorias`;
  if (etapa === 'ITENS') return `${rota}#ct-itens-titulo`;
  return `${rota}/precos?origem=${etapa}`;
}
