type Quantitativo = { tipoEquipamentoId: string; quantidade: number };
type Setor = { pbaOficialId: string | null; foraPbaDocumentoId: string | null; itensPba: Quantitativo[] };
type Legado = { documentoId: string; itens: { tipoEquipamentoId: string; aprovado: number }[] };

export function consolidarPba(documentoId: string | undefined, setores: Setor[], legado: Legado | null) {
  const conferidos = documentoId ? setores.filter(setor => setor.pbaOficialId === documentoId && setor.foraPbaDocumentoId !== documentoId) : [];
  const setoresFora = documentoId ? setores.filter(setor => setor.foraPbaDocumentoId === documentoId).length : 0;
  const itens = new Map<string, number>();
  const consolidadoAnterior = !conferidos.length && !setoresFora && legado?.documentoId === documentoId ? legado : null;
  for (const { tipoEquipamentoId, quantidade } of conferidos.flatMap(setor => setor.itensPba)) {
    itens.set(tipoEquipamentoId, (itens.get(tipoEquipamentoId) ?? 0) + quantidade);
  }
  for (const item of consolidadoAnterior?.itens ?? []) itens.set(item.tipoEquipamentoId, item.aprovado);
  return {
    itens, totalSetores: setores.length, setoresConferidos: conferidos.length, setoresFora,
    completo: Boolean(consolidadoAnterior) || (conferidos.length > 0 && conferidos.length + setoresFora === setores.length),
    legado: Boolean(consolidadoAnterior),
  };
}
