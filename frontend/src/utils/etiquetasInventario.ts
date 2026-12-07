import QRCode from 'qrcode';
import type { Equipamento } from '../types';

export function enderecoEquipamento(id: string, tombamento: string) {
  return `${window.location.origin}/inventario/${encodeURIComponent(id)}?patrimonio=${encodeURIComponent(tombamento)}`;
}

export function localDaEtiqueta(item: Equipamento) {
  return {
    unidade: item.unidadeTemporaria?.nome ?? item.unidade.nome,
    setor: item.unidadeTemporaria ? null : item.setor?.nome,
  };
}

export async function gerarPdfEtiquetas(itens: readonly Equipamento[]) {
  const { PDFDocument, StandardFonts, PageSizes, rgb } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Etiquetas QR do inventário');
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const caracteres = new Set(normal.getCharacterSet());
  const [largura, altura] = PageSizes.A4;
  const margem = 28;
  const intervalo = 12;
  const larguraEtiqueta = (largura - 2 * margem - intervalo) / 2;
  const tamanhoQr = 88;
  const larguraTexto = larguraEtiqueta - tamanhoQr - 26;
  const preto = rgb(0, 0, 0);

  function quebrar(texto: string, fonte: typeof normal, tamanho: number, limite: number) {
    const legivel = Array.from(texto.normalize('NFC'), (letra) =>
      caracteres.has(letra.codePointAt(0)!) ? letra : '?').join('').replace(/\s+/g, ' ').trim();
    const linhas: string[] = [];
    let restante = legivel;
    while (restante && linhas.length < limite) {
      let fim = restante.length;
      const sufixo = linhas.length === limite - 1 ? '…' : '';
      while (fim > 1 && fonte.widthOfTextAtSize(restante.slice(0, fim) + (fim < restante.length ? sufixo : ''), tamanho) > larguraTexto) fim -= 1;
      if (fim < restante.length && !sufixo) {
        const espaco = restante.lastIndexOf(' ', fim);
        if (espaco > 0) fim = espaco;
      }
      linhas.push(restante.slice(0, fim).trimEnd() + (fim < restante.length ? sufixo : ''));
      restante = restante.slice(fim).trimStart();
    }
    return linhas;
  }

  let pagina = pdf.addPage(PageSizes.A4);
  let topo = altura - margem;
  for (let indice = 0; indice < itens.length; indice += 2) {
    const etiquetas = itens.slice(indice, indice + 2).map((item) => {
      const local = localDaEtiqueta(item);
      const linhas = [
        ...quebrar(`Patrimônio ${item.tombamento}`, negrito, 11, 2).map((texto) => ({ texto, fonte: negrito, tamanho: 11 })),
        ...[item.descricao?.trim() || item.tipoEquipamento.nome, local.unidade, `Sala / setor: ${local.setor ?? 'Não informado'}`]
          .flatMap((texto) => quebrar(texto, normal, 9, 4).map((linha) => ({ texto: linha, fonte: normal, tamanho: 9 }))),
      ];
      return { item, linhas };
    });
    const alturaEtiqueta = Math.max(tamanhoQr + 20, ...etiquetas.map(({ linhas }) => linhas.length * 12 + 18));
    if (topo - alturaEtiqueta < margem) {
      pagina = pdf.addPage(PageSizes.A4);
      topo = altura - margem;
    }
    for (const [coluna, { item, linhas }] of etiquetas.entries()) {
      const x = margem + coluna * (larguraEtiqueta + intervalo);
      const y = topo - alturaEtiqueta;
      pagina.drawRectangle({ x, y, width: larguraEtiqueta, height: alturaEtiqueta, borderWidth: 0.7, borderColor: rgb(0.6, 0.6, 0.6) });
      const { modules } = QRCode.create(enderecoEquipamento(item.id, item.tombamento), { errorCorrectionLevel: 'M' });
      const quietZone = 4;
      const passo = tamanhoQr / (modules.size + 2 * quietZone);
      for (let linha = 0; linha < modules.size; linha += 1) {
        for (let inicio = 0; inicio < modules.size;) {
          if (!modules.get(linha, inicio)) { inicio += 1; continue; }
          let fim = inicio + 1;
          while (fim < modules.size && modules.get(linha, fim)) fim += 1;
          pagina.drawRectangle({
            x: x + 8 + (inicio + quietZone) * passo,
            y: topo - 10 - (linha + quietZone + 1) * passo,
            width: (fim - inicio) * passo, height: passo, color: preto,
          });
          inicio = fim;
        }
      }
      linhas.forEach(({ texto, fonte, tamanho }, linha) =>
        pagina.drawText(texto, { x: x + tamanhoQr + 16, y: topo - 17 - linha * 12, font: fonte, size: tamanho, color: preto }));
    }
    topo -= alturaEtiqueta + intervalo;
  }
  return pdf.save();
}
