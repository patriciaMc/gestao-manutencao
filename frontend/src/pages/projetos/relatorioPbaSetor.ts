import type { Pba } from './dados';
import { referenciasPorAmbiente } from './referenciasPorAmbiente';

export type TipoItemPba = { id: string; nome: string; codigo: string; nomesAlternativos?: string[] };
export type SetorPba = {
  id: string; nome: string; nomeLevantamento: string | null; ambienteReferencia: string | null;
  pbaOficial: Pba | null; nomePbaPendente?: boolean; foraPbaDocumentoId?: string | null; versaoPba: number; processoSeiPba: string | null; chamadoPlacaPbaId: string | null;
  itensPba: { quantidade: number; tipoEquipamento: TipoItemPba; itemReferencia: string | null }[];
};

export type ConferenciaSetores = {
  id: string; nome: string; tipo: string; setores: SetorPba[]; documentosGestao: Pba[];
  inventario: { setorId: string | null; tipoEquipamento: TipoItemPba; quantidade: number }[];
  chamados: { id: string; numero: number; adequacaoPlaca: { nomeSolicitado: string | null };
    fotos: string[]; setores: { setorId: string }[] }[];
};

type LinhaComparacao = {
  id: string; item: string; planta: number | null; inventario: number | null;
  sugerido: number | null; excedente: number | null; situacao: string;
};

export function compararSetores(dados: ConferenciaSetores, filtro: string) {
  return dados.setores.filter(setor => !filtro || filtro === setor.id).flatMap(setor => {
    const referencias = new Map(referenciasPorAmbiente.find(item => item.ambiente === setor.ambienteReferencia)?.itens ?? []);
    const bens = new Map(dados.inventario.filter(bem => bem.setorId === setor.id).map(bem => [bem.tipoEquipamento.id, bem]));
    const itens = setor.itensPba.map<LinhaComparacao>(item => {
      const inventario = bens.get(item.tipoEquipamento.id)?.quantidade ?? 0;
      bens.delete(item.tipoEquipamento.id);
      const sugerido = item.itemReferencia ? referencias.get(item.itemReferencia) ?? null : null;
      if (item.itemReferencia && sugerido !== null) referencias.delete(item.itemReferencia);
      const situacaoInventario = inventario === item.quantidade ? 'Conforme a Planta'
        : inventario > item.quantidade ? `Sobram ${inventario - item.quantidade}` : `Faltam ${item.quantidade - inventario}`;
      return { id: item.tipoEquipamento.id, item: item.tipoEquipamento.nome, planta: item.quantidade,
        inventario, sugerido, excedente: setor.pbaOficial ? Math.max(0, inventario - item.quantidade) : null,
        situacao: sugerido !== null && sugerido !== item.quantidade
          ? `${situacaoInventario} · Planta difere da sugestão` : situacaoInventario };
    });
    for (const bem of bens.values()) itens.push({
      id: bem.tipoEquipamento.id, item: bem.tipoEquipamento.nome, planta: null, inventario: bem.quantidade,
      sugerido: null, excedente: null, situacao: setor.pbaOficial ? 'Só no Inventário' : 'PBA Pendente',
    });
    for (const [item, sugerido] of referencias) itens.push({
      id: `manual:${item}`, item, planta: null, inventario: null, sugerido, excedente: null, situacao: 'Sugestão sem Vínculo',
    });
    return itens.map(item => ({ ...item, setor: setor.nome, setorId: setor.id, pba: setor.pbaOficial?.referencia ?? '' }));
  });
}
