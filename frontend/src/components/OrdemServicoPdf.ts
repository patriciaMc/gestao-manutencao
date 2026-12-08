import { carregarFotoOS } from './FotosOrdemServico';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import type { Manutencao } from '../types';
import { codigoManutencao, formatarData } from '../utils/format';

/** Gera um arquivo PDF da OS existente; não cria outra OS nem abre a impressão. */
export async function gerarPdfOrdemServico(m: Manutencao, origem: string) {
  const os = m.ordemServico;
  if (!os) throw new Error('Gere a ordem de serviço antes de baixar o arquivo.');
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const azul = rgb(.10, .23, .35), cinza = rgb(.40, .44, .48), borda = rgb(.80, .83, .86);
  const codigo = `OS-${String(os.numero).padStart(4, '0')}`;
  const chamado = codigoManutencao(m.numero);
  const url = new URL(`/manutencoes/${encodeURIComponent(m.id)}`, origem);
  if (m.tipo !== 'EQUIPAMENTO') url.searchParams.set('conferirOS', os.id);
  const qr = await pdf.embedPng(await QRCode.toDataURL(url.href, { width: 300, margin: 4 }));
  const caminhosFotos = [...new Set([...(m.fotos ?? []), ...(m.problemasExtras ?? []).flatMap(p => p.fotos ?? [])])]
    .filter(caminho => !/\.pdf(?:[?#]|$)/i.test(caminho));
  const fotos = [];
  for (const caminho of caminhosFotos) {
    try {
      const foto = await carregarFotoOS(caminho);
      fotos.push(foto.formato === 'png' ? await pdf.embedPng(foto.bytes) : await pdf.embedJpg(foto.bytes));
    } catch { throw new Error('Não foi possível incluir uma das fotos na OS. Confira os anexos do chamado e tente novamente.'); }
  }
  const pagina = pdf.addPage([595.28, 841.89]);
  const limpar = (valor: string) => Array.from(String(valor).replace(/\s+/g, ' ')).map(c => {
    try { normal.encodeText(c); return c; } catch { return ' '; }
  }).join('');
  function texto(valor: string, x: number, topo: number, size = 10, forte = false) {
    pagina.drawText(limpar(valor), { x, y: topo, size, font: forte ? negrito : normal, color: azul });
  }
  function quebrar(valor: string, tamanho: number) {
    const linhas: string[] = []; let linha = '';
    for (const palavra of limpar(valor || 'Não informado').split(' ')) {
      const proxima = linha ? `${linha} ${palavra}` : palavra;
      if (normal.widthOfTextAtSize(proxima, tamanho) <= 505) { linha = proxima; continue; }
      if (linha) linhas.push(linha);
      linha = '';
      for (const letra of palavra) {
        if (normal.widthOfTextAtSize(linha + letra, tamanho) > 505) { linhas.push(linha); linha = ''; }
        linha += letra;
      }
    }
    if (linha) linhas.push(linha);
    return linhas;
  }
  // Cabeçalho compacto e dados em duas colunas deixam espaço para as fotos.
  pagina.drawRectangle({ x: 32, y: 727, width: 531, height: 91, color: azul });
  const branco = rgb(1, 1, 1);
  pagina.drawText('Gestão Patrimonial', { x: 46, y: 807, size: 7, font: normal, color: branco });
  pagina.drawText('ORDEM DE SERVIÇO', { x: 46, y: 791, size: 16, font: negrito, color: branco });
  pagina.drawText(codigo, { x: 46, y: 765, size: 20, font: negrito, color: branco });
  pagina.drawText(`NÚMERO DO CHAMADO: ${chamado}`, { x: 46, y: 743, size: 11, font: negrito, color: branco });
  pagina.drawRectangle({ x: 468, y: 737, width: 78, height: 72, color: branco });
  pagina.drawImage(qr, { x: 475, y: 741, width: 64, height: 64 });
  const diaISO = /^(\d{4})-(\d{2})-(\d{2})/.exec(os.dataPrevista);
  const diaPrevisto = diaISO ? `${diaISO[3]}/${diaISO[2]}/${diaISO[1]}` : formatarData(os.dataPrevista);
  const campos = [
    ['UNIDADE', m.unidade.nome],
    m.tipo === 'EQUIPAMENTO'
      ? ['PATRIMÔNIO / EQUIPAMENTO', [m.equipamento?.tombamento, m.equipamento?.descricao].filter(Boolean).join(' · ')]
      : ['LOCAL / CATEGORIA', [m.localAfetado, m.categoriaCivil?.nome].filter(Boolean).join(' · ')],
    ['PRESTADOR', m.contrato?.prestador.nome ?? 'Não informado'], ['EQUIPE / VISITA', `${os.equipe} · ${diaPrevisto}`],
  ];
  campos.forEach(([rotulo, valor], i) => {
    const x = i % 2 ? 307 : 40, topo = 708 - Math.floor(i / 2) * 56;
    texto(rotulo, x, topo, 8, true);
    let linha = ''; const linhas: string[] = [];
    for (const palavra of limpar(valor || 'Não informado').split(' ')) {
      if (normal.widthOfTextAtSize(`${linha} ${palavra}`.trim(), 9) > 240 && linha) { linhas.push(linha); linha = palavra; }
      else linha = `${linha} ${palavra}`.trim();
    }
    if (linha) linhas.push(linha);
    linhas.slice(0, 2).forEach((l, j) => texto(l, x, topo - 17 - j * 12, 9));
  });
  const blocos = [
    { titulo: 'DESCRIÇÃO DO CHAMADO', valor: m.descricaoProblema },
    ...(os.anotacaoEquipe ? [{ titulo: 'OBSERVAÇÃO PARA A EQUIPE', valor: os.anotacaoEquipe }] : []),
    ...(os.observacaoExecucao ? [{ titulo: 'REGISTRO DA EXECUÇÃO', valor: os.observacaoExecucao }] : []),
  ];
  const alturaDisponivel = fotos.length ? 145 : 300;
  let tamanho = 10;
  let linhas = blocos.map(b => quebrar(b.valor, tamanho));
  const altura = () => blocos.length * 29 + linhas.reduce((n, l) => n + l.length * (tamanho + 3), 0);
  while (altura() > alturaDisponivel && tamanho > 8) { tamanho -= .5; linhas = blocos.map(b => quebrar(b.valor, tamanho)); }
  let abreviado = false;
  const maxPorBloco = Math.max(1, Math.floor((alturaDisponivel / blocos.length - 29) / (tamanho + 3)));
  linhas = linhas.map(l => { if (l.length <= maxPorBloco) return l; abreviado = true; return [...l.slice(0, maxPorBloco - 1), l[maxPorBloco - 1].slice(0, -4) + '...']; });
  let y = 590;
  blocos.forEach((b, i) => {
    pagina.drawRectangle({ x: 40, y: y - 5, width: 515, height: 19, color: rgb(.94, .96, .98) });
    texto(b.titulo, 47, y, 9, true); y -= 21;
    for (const linha of linhas[i]) { texto(linha, 43, y, tamanho); y -= tamanho + 3; }
    y -= 8;
  });
  if (fotos.length) {
    const tituloFotosY = Math.max(430, y - 12);
    pagina.drawRectangle({ x: 40, y: tituloFotosY - 5, width: 515, height: 19, color: rgb(.94, .96, .98) });
    texto('Fotos do chamado', 47, tituloFotosY, 9, true);
    const colunas = fotos.length <= 4 ? Math.min(2, fotos.length) : Math.ceil(Math.sqrt(fotos.length * 2));
    const fileiras = Math.ceil(fotos.length / colunas);
    const topoFotos = tituloFotosY - 14;
    const larguraCelula = 515 / colunas, alturaCelula = (topoFotos - 266) / fileiras;
    fotos.forEach((foto, i) => {
      const dimensoes = foto.scaleToFit(larguraCelula - 12, alturaCelula - 14);
      const esquerda = 40 + (i % colunas) * larguraCelula;
      const topo = topoFotos - Math.floor(i / colunas) * alturaCelula;
      pagina.drawImage(foto, { x: esquerda + (larguraCelula - dimensoes.width) / 2, y: topo - dimensoes.height, ...dimensoes });
      texto(`Foto ${i + 1}`, esquerda + 6, topo - alturaCelula + 3, 7);
    });
  }
  if (abreviado) texto('Texto resumido nesta folha. Consulte o conteúdo completo no chamado pelo QR Code.', 43, 255, 8);
  pagina.drawRectangle({ x: 40, y: 226, width: 515, height: 20, color: rgb(.94, .96, .98) });
  texto('Preenchimento em campo', 47, 232, 9, true);
  texto('Entrada: ____/____/________ ____:____     Saída: ____/____/________ ____:____', 43, 210, 9);
  texto('Serviços realizados / observações:', 43, 188, 9, true);
  for (const topo of [167, 146, 125]) pagina.drawLine({ start: { x: 43, y: topo }, end: { x: 550, y: topo }, color: borda });
  texto('Responsável da unidade: __________________________________________', 43, 90, 9);
  texto('Responsável da equipe: ___________________________________________', 43, 64, 9);
  pagina.drawText(`${codigo} · ${chamado} · Frente · 1/2`, { x: 40, y: 30, size: 8, font: normal, color: cinza });
  const verso = pdf.addPage([595.28, 841.89]);
  const escreverVerso = (valor: string, x: number, topo: number, size = 9, forte = false) =>
    verso.drawText(limpar(valor), { x, y: topo, size, font: forte ? negrito : normal, color: azul });
  escreverVerso('REGISTRO MANUAL DO ATENDIMENTO', 40, 800, 15, true);
  escreverVerso(`${codigo} · NÚMERO DO CHAMADO: ${chamado}`, 40, 777, 12, true);
  quebrar(`Unidade: ${m.unidade.nome}`, 9).slice(0, 2).forEach((linha, i) => escreverVerso(linha, 40, 755 - i * 12));
  quebrar(`Equipe: ${os.equipe}`, 9).slice(0, 2).forEach((linha, i) => escreverVerso(linha, 40, 725 - i * 12));
  escreverVerso('Preencha os materiais e serviços realizados, indicando cada sala ou setor atendido.', 40, 691, 9);
  const larguras = [24, 180, 38, 28, 100, 145];
  const titulos = ['Item', 'Material / serviço realizado', 'Qtd.', 'Un.', 'Sala / setor', 'Observação / outros itens'];
  const topoTabela = 672, alturaCabecalho = 26, alturaLinha = 27, quantidadeLinhas = 14;
  const baseTabela = topoTabela - alturaCabecalho - quantidadeLinhas * alturaLinha;
  verso.drawRectangle({ x: 40, y: topoTabela - alturaCabecalho, width: 515, height: alturaCabecalho, color: rgb(.94, .96, .98) });
  let x = 40;
  larguras.forEach((largura, i) => {
    escreverVerso(titulos[i], x + 4, topoTabela - 17, 8, true);
    verso.drawLine({ start: { x, y: topoTabela }, end: { x, y: baseTabela }, color: borda, thickness: .6 });
    x += largura;
  });
  verso.drawLine({ start: { x: 555, y: topoTabela }, end: { x: 555, y: baseTabela }, color: borda, thickness: .6 });
  verso.drawLine({ start: { x: 40, y: topoTabela }, end: { x: 555, y: topoTabela }, color: borda, thickness: .6 });
  for (let i = 0; i <= quantidadeLinhas; i++) {
    const topo = topoTabela - alturaCabecalho - i * alturaLinha;
    verso.drawLine({ start: { x: 40, y: topo }, end: { x: 555, y: topo }, color: borda, thickness: .6 });
    if (i < quantidadeLinhas) escreverVerso(String(i + 1), 46, topo - 17, 8);
  }
  escreverVerso('Observações gerais / serviços em mais de uma sala / pendências:', 40, 245, 9, true);
  for (const linhaY of [225, 203, 181, 159]) verso.drawLine({ start: { x: 40, y: linhaY }, end: { x: 555, y: linhaY }, color: borda, thickness: .6 });
  escreverVerso('Atendimento em mais de uma sala?  [  ] Sim   [  ] Não. Identifique as salas na tabela.', 40, 136, 9);
  escreverVerso('Resultado:  [  ] Executado totalmente   [  ] Parcial   [  ] Não executado', 40, 111, 9);
  escreverVerso('Responsável pelo preenchimento: __________________________  Data: ____/____/________', 40, 80, 9);
  escreverVerso(`${codigo} · ${chamado} · Verso · 2/2`, 40, 30, 8);
  const emitidaEm = os.geradaEm && !Number.isNaN(Date.parse(os.geradaEm))
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(os.geradaEm))
    : 'Não registrada';
  for (const folha of pdf.getPages()) {
    folha.drawText(limpar(`Gestão Patrimonial · Emissão: ${emitidaEm}`), { x: 40, y: 17, size: 6, font: normal, color: cinza });
  }
  pdf.setTitle(`${codigo} · ${chamado}`);
  return pdf.save();
}

export async function baixarOrdemServico(m: Manutencao) {
  const bytes = await gerarPdfOrdemServico(m, window.location.origin);
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `OS-${String(m.ordemServico!.numero).padStart(4, '0')}-${codigoManutencao(m.numero)}.pdf`;
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** Abre o PDF da mesma OS para impressão, mantendo uma opção de download. */
export async function abrirImpressaoOrdemServico(m: Manutencao) {
  const bytes = await gerarPdfOrdemServico(m, window.location.origin);
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
  const anterior = document.activeElement as HTMLElement | null;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'os-impressao-preview';
  dialogo.setAttribute('aria-label', 'Impressão da ordem de serviço');
  const topo = document.createElement('div');
  topo.className = 'os-impressao-acoes';
  const titulo = document.createElement('strong');
  titulo.textContent = `Ordem de serviço · ${codigoManutencao(m.numero)}`;
  const imprimir = document.createElement('button');
  imprimir.className = 'btn btn-primary'; imprimir.textContent = 'Imprimir OS';
  const baixar = document.createElement('a');
  baixar.className = 'btn btn-outline'; baixar.textContent = 'Baixar PDF'; baixar.href = url;
  baixar.download = `OS-${String(m.ordemServico!.numero).padStart(4, '0')}-${codigoManutencao(m.numero)}.pdf`;
  const fechar = document.createElement('button');
  fechar.className = 'btn btn-outline'; fechar.textContent = 'Fechar'; fechar.onclick = () => dialogo.close();
  const aviso = document.createElement('p'); aviso.setAttribute('role', 'status');
  aviso.textContent = 'PDF pronto. Caso a impressão não abra automaticamente, clique em Imprimir OS ou Baixar PDF.';
  const quadro = document.createElement('iframe');
  quadro.title = 'PDF da ordem de serviço'; quadro.src = url;
  const iniciarImpressao = () => {
    try { quadro.contentWindow?.focus(); quadro.contentWindow?.print(); }
    catch { aviso.textContent = 'Use Baixar PDF para abrir o arquivo e imprimir no leitor de PDF.'; }
  };
  imprimir.onclick = iniciarImpressao;
  quadro.onload = () => window.setTimeout(() => { if (dialogo.isConnected) iniciarImpressao(); }, 400);
  topo.append(titulo, imprimir, baixar, fechar); dialogo.append(topo, aviso, quadro);
  dialogo.addEventListener('close', () => { URL.revokeObjectURL(url); dialogo.remove(); anterior?.focus(); }, { once: true });
  document.body.append(dialogo); dialogo.showModal();
}
