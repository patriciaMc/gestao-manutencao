const ACOES_CONTRATO = [
  { id: 'ITENS', rotulo: 'Cadastrar itens do contrato' },
  { id: 'CATEGORIAS', rotulo: 'Cadastrar categorias' },
  { id: 'SINAPI', rotulo: 'Cadastrar SINAPI' },
  { id: 'ORCAMENTO', rotulo: 'Cadastrar orçamento' },
] as const;

export function acoesContrato(civil: boolean, predial = true) {
  return ACOES_CONTRATO.filter(({ id }) => id === 'ITENS' || id === 'CATEGORIAS' ||
    (civil && (id !== 'SINAPI' || predial)));
}

export function novoContratoDoPrestador(prestadorId: string, modalidade: string, etapa?: string) {
  const parametros = new URLSearchParams({ prestadorId, modalidade });
  if (etapa === 'SINAPI' || etapa === 'ORCAMENTO') parametros.set('precos', etapa);
  const secao = etapa === 'CATEGORIAS' ? '#ct-categorias' : etapa === 'ITENS' ? '#ct-itens-titulo' : '';
  return `/contratos/novo?${parametros}${secao}`;
}

export function listaContratosDoPrestador(prestadorId: string) {
  return `/contratos?${new URLSearchParams({ prestadorId })}`;
}
