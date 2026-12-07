import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { enderecoEquipamento } from '../utils/etiquetasInventario';
import { IconeQrCode } from './icons';

interface QrCodeEquipamentoProps {
  equipamentoId: string;
  tombamento: string;
  descricao: string;
  unidade: string;
  setor?: string | null;
}

// Ícone ao lado do tombamento: ao clicar, gera o QR Code do equipamento e abre a impressão da
// etiqueta (QR + tombamento + descrição + unidade). O QR é gerado no navegador e codifica o
// endereço do detalhe com o tombamento: quem ler precisa estar autenticado e ter permissão para ver o equipamento.
export function QrCodeEquipamento({ equipamentoId, tombamento, descricao, unidade, setor }: QrCodeEquipamentoProps) {
  const endereco = enderecoEquipamento(equipamentoId, tombamento);
  const [etiqueta, setEtiqueta] = useState<{ endereco: string; imagem: string } | null>(null);
  const imagem = etiqueta?.endereco === endereco ? etiqueta.imagem : null;
  const [imprimir, setImprimir] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [falha, setFalha] = useState(false);

  async function aoClicar() {
    setFalha(false);
    if (imagem) {
      setImprimir(true);
      return;
    }
    setGerando(true);
    try {
      const qr = await QRCode.toDataURL(endereco, { width: 640, margin: 4, errorCorrectionLevel: 'M' });
      setEtiqueta({ endereco, imagem: qr });
      setImprimir(true);
    } catch {
      setFalha(true);
    } finally {
      setGerando(false);
    }
  }

  // A etiqueta precisa estar renderizada e a imagem do QR decodificada antes de abrir o diálogo de
  // impressão; sem isso o navegador imprime o espaço do QR em branco.
  useEffect(() => {
    if (!imprimir || !imagem) return;
    let ativo = true;
    const el = document.querySelector<HTMLImageElement>('.qr-etiqueta-impressao img');
    void Promise.resolve(el?.decode?.())
      .catch(() => undefined)
      .then(() => {
        if (!ativo) return;
        window.print();
        setImprimir(false);
      });
    return () => {
      ativo = false;
    };
  }, [imprimir, imagem]);

  return (
    <>
      <button
        type="button"
        className="btn btn-outline qr-botao-destaque"
        onClick={aoClicar}
        disabled={gerando}
        aria-label="Imprimir etiqueta com QR Code"
        title="Imprimir etiqueta com QR Code"
      >
        <IconeQrCode /> {gerando ? 'Gerando…' : 'Imprimir QR Code'}
      </button>
      {falha && <span className="qr-erro" role="alert">Não foi possível gerar o QR Code.</span>}
      {imagem && (
        <div className="qr-etiqueta-impressao" aria-hidden>
          <img src={imagem} alt="" />
          <strong>Patrimônio {tombamento}</strong>
          <span>{descricao}</span>
          <span>{unidade}</span>
          <span>Sala / setor: {setor ?? 'Não informado'}</span>
        </div>
      )}
    </>
  );
}
