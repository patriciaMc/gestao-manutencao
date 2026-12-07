import { baixarArquivoProtegido } from '../api/client';

/** Usa o mesmo download autenticado das fotos do chamado, sem enviar token a URLs externas. */
export async function carregarFotoOS(caminho: string): Promise<{ bytes: Uint8Array; formato: 'png' | 'jpg' }> {
  if (!caminho.startsWith('/uploads/solicitacoes/')) throw new Error('Caminho de foto do chamado inválido.');
  const url = await baixarArquivoProtegido(caminho);
  try {
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error('Não foi possível ler a foto.');
    const blob = await resposta.blob();
    if (blob.type === 'image/png' || blob.type === 'image/jpeg') {
      return { bytes: new Uint8Array(await blob.arrayBuffer()), formato: blob.type === 'image/png' ? 'png' : 'jpg' };
    }
    if (!blob.type.startsWith('image/')) throw new Error('O anexo não é uma imagem.');
    // WebP e demais imagens aceitas pelo navegador são convertidas para uso no PDF.
    const imagem = new Image();
    await new Promise<void>((resolve, reject) => { imagem.onload = () => resolve(); imagem.onerror = () => reject(new Error('Não foi possível carregar a imagem.')); imagem.src = url; });
    const escala = Math.min(1, 1200 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
    const contexto = canvas.getContext('2d');
    if (!contexto) throw new Error('Não foi possível preparar a imagem para o PDF.');
    contexto.fillStyle = '#fff'; contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    const convertido = await fetch(canvas.toDataURL('image/jpeg', .85));
    return { bytes: new Uint8Array(await convertido.arrayBuffer()), formato: 'jpg' };
  } finally { URL.revokeObjectURL(url); }
}
