import { useState } from 'react';
import { gerarPdfEtiquetas } from '../utils/etiquetasInventario';
import type { Equipamento } from '../types';
import { IconeQrCode } from './icons';

export function ExportarEtiquetasInventario({ itens, desabilitado }: {
  itens: readonly Equipamento[];
  desabilitado: boolean;
}) {
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');

  async function gerar() {
    if (gerando || desabilitado || !itens.length) return;
    setGerando(true);
    setErro('');
    try {
      const dados = await gerarPdfEtiquetas(itens);
      const url = URL.createObjectURL(new Blob([new Uint8Array(dados)], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'etiquetas-qr-inventario.pdf';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErro('Não foi possível gerar o PDF de etiquetas.');
    } finally {
      setGerando(false);
    }
  }

  return <>
    <button type="button" className="btn btn-outline qr-botao-destaque"
      onClick={() => void gerar()} disabled={desabilitado || gerando || !itens.length}
      title="Inclui todos os itens que correspondem aos filtros, em todas as páginas">
      <IconeQrCode /> {gerando ? 'Gerando PDF…' : 'Gerar etiquetas QR em PDF'}
    </button>
    {erro && <span role="alert">{erro}</span>}
  </>;
}
