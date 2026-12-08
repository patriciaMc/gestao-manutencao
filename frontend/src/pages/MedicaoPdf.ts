import { intervaloMedicao, mesMedicao } from '../utils/periodosMedicao';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DocumentoMedicao } from './MedicaoPrestadorArquivos';
import { codigoManutencao } from '../utils/format';

/** Relatório A4 próprio do SGP; PDFs anexados/assinados nunca passam por esta função. */
export async function gerarPdfMedicao(documento: DocumentoMedicao) {
  const arquivo = await PDFDocument.create();
  const fonte = await arquivo.embedFont(StandardFonts.Helvetica);
  const bold = await arquivo.embedFont(StandardFonts.HelveticaBold);
  const azul = rgb(.10, .10, .10), verde = rgb(.20, .20, .20), suave = rgb(.95, .95, .95);
  const cinza = rgb(.36, .41, .46), borda = rgb(.83, .87, .89), branco = rgb(1, 1, 1);
  const margem = 40, largura = 515;
  const dinheiro = (v: number | null) => v === null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const data = (v: string | null) => v ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(v)) : 'Não informada';
  const limpar = (s: string) => Array.from(String(s).replace(/\s+/g, ' ')).map(c => {
    try { fonte.encodeText(c); return c; } catch { return '·'; }
  }).join('');
  function quebrar(texto: string, max: number, tamanho = 9, f = fonte) {
    const resultado: string[] = [];let linha = '';
    for (const palavra of limpar(texto).split(' ')) {
      const proxima = linha ? linha + ' ' + palavra : palavra;
      if (f.widthOfTextAtSize(proxima, tamanho) <= max) { linha = proxima;continue; }
      if (linha) resultado.push(linha);linha = '';
      for (const letra of palavra) {
        if (f.widthOfTextAtSize(linha + letra, tamanho) > max) { resultado.push(linha);linha = ''; }
        linha += letra;
      }
    }
    return [...resultado, linha];
  }
  const logo = documento.empresa.logoMedicao ? await (
    documento.empresa.logoMedicao.startsWith('data:image/png') ? arquivo.embedPng(documento.empresa.logoMedicao) : arquivo.embedJpg(documento.empresa.logoMedicao)
  ).catch(() => undefined) : undefined;
  let pagina = arquivo.addPage([595.28, 841.89]), y = 800;
  const texto = (s: string, x: number, topo: number, size = 9, forte = false, color = azul) => pagina.drawText(limpar(s), { x, y: topo, size, font: forte ? bold : fonte, color });
  function cabecalho(chamado: DocumentoMedicao['chamados'][number], continuacao = false) {
    pagina.drawRectangle({ x: margem, y: 799, width: 36, height: 4, color: verde });
    const nome = quebrar(documento.empresa.nome, logo ? 385 : largura, 13, bold);
    nome.forEach((s, i) => texto(s, margem, 777 - i * 16, 13, true));
    if (logo) { const d = logo.scaleToFit(90, 42);pagina.drawImage(logo, { ...d, x: 555 - d.width, y: 756 }); }
    const base = 756 - (nome.length - 1) * 16;
    if (documento.empresa.cnpj) texto(`CNPJ ${documento.empresa.cnpj}`, margem, base, 8, false, cinza);
    texto('RELATÓRIO DE SERVIÇOS E MEDIÇÃO', margem, base - 29, 15, true);
    texto(`Medição ${documento.numero}  ·  Emissão ${data(documento.emitidaEm)}${continuacao ? '  ·  Continuação' : ''}`, margem, base - 46, 9, false, cinza);
    if (documento.periodo) {
      texto(`Competência ${mesMedicao(documento.periodo.competencia)} · ${intervaloMedicao(documento.periodo)} · Emissão ${documento.emissao}`, margem, base - 59, 8, false, cinza);
    }
    const topo = base - (documento.periodo ? 76 : 63);
    pagina.drawRectangle({ x: margem, y: topo - 52, width: largura, height: 52, color: suave });
    pagina.drawRectangle({ x: margem, y: topo - 52, width: 4, height: 52, color: verde });
    texto('NÚMERO DO CHAMADO', 53, topo - 16, 8, true, cinza);
    texto(codigoManutencao(chamado.numero), 53, topo - 39, 21, true);
    y = topo - 72;
    const campos = [ ['UNIDADE / LOCAL', [chamado.unidade, chamado.local].filter(Boolean).join(' · ')], ['CONTRATO', chamado.contrato || 'Não informado'],
      ['ORDEM DE SERVIÇO', chamado.os === null ? 'Não informada' : `OS-${String(chamado.os).padStart(4, '0')}`], ['CONCLUSÃO DO ATENDIMENTO', data(chamado.encerradoEm)] ];
    for (let i = 0; i < campos.length; i += 2) {
      const alturas: number[] = [];
      for (let j = 0; j < 2; j++) {
        const x = margem + j * 265;texto(campos[i + j][0], x, y, 7, true, cinza);
        const linhas = quebrar(campos[i + j][1], 245, 9, bold);linhas.forEach((s, k) => texto(s, x, y - 15 - k * 12, 9, true));alturas.push(linhas.length * 12 + 23);
      }
      y -= Math.max(...alturas);
    }
    pagina.drawLine({ start: { x: margem, y: y + 3 }, end: { x: 555, y: y + 3 }, color: borda, thickness: .7 });y -= 17;
  }
  function nova(chamado: DocumentoMedicao['chamados'][number]) { pagina = arquivo.addPage([595.28, 841.89]);cabecalho(chamado, true); }
  const widths = [22, 38, 40, 160, 25, 35, 62, 62, 71];
  const recuoCelula = 4;
  function posicaoCelula(s: string, x: number, coluna: number, tamanho: number, forte = false) {
    const f = forte ? bold : fonte;
    return coluna >= 5
      ? x + widths[coluna] - recuoCelula - f.widthOfTextAtSize(limpar(s), tamanho)
      : x + recuoCelula;
  }
  function tabela() {
    texto('SERVIÇOS E MATERIAIS EXECUTADOS', margem, y, 10, true);y -= 12;
    pagina.drawRectangle({ x: margem, y: y - 28, width: largura, height: 28, color: azul });
    let x = margem;
    ['Item', 'Origem', 'Código', 'Descrição', 'Un.', 'Qtd.', 'Tabela (R$)', 'Aplicado (R$)', 'Total (R$)'].forEach((s, i) => { texto(s, posicaoCelula(s, x, i, 7, true), y - 17, 7, true, branco);x += widths[i]; });
    y -= 28;
  }
  for (const [indiceChamado, chamado] of documento.chamados.entries()) {
    if (indiceChamado) pagina = arquivo.addPage([595.28, 841.89]);
    cabecalho(chamado);
    if (chamado.relatorioExecucao?.trim()) {
      const linhas = chamado.relatorioExecucao.split(/\r?\n/).flatMap(s => quebrar(s, largura, 9));
      if (y < 110) nova(chamado);
      texto('ANOTAÇÃO DE EXECUÇÃO', margem, y, 10, true);y -= 20;
      for (const s of linhas) { if (y < 70) { nova(chamado);texto('ANOTAÇÃO DE EXECUÇÃO · CONTINUAÇÃO', margem, y, 10, true);y -= 20; }texto(s, margem, y, 9, false, cinza);y -= 13; }
      y -= 20;
    }
    if (y < 125) nova(chamado);
    tabela();
    chamado.linhas.forEach((linha, indice) => {
      const referencia = [linha.vigenciaPreco && `Vigência: ${linha.vigenciaPreco.split('-').reverse().join('/')}`,
        linha.referenciaPreco && `SEI: ${linha.referenciaPreco}`].filter(Boolean).join(' · ');
      const descricao = referencia ? `${linha.descricao}\n${referencia}` : linha.descricao;
      const origem = linha.origem === 'ORCAMENTO' ? 'Orçam.' : linha.origem === 'LICITACAO' ? 'Licitação' : linha.origem ?? '—';
      const valores = [String(indice + 1), origem, linha.codigo ?? '—', descricao,
        linha.unidade ?? '—', linha.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 }), dinheiro(linha.precoBase), dinheiro(linha.unitario), dinheiro(linha.total)];
      const celulas = valores.map((s, i) => quebrar(s, widths[i] - 2 * recuoCelula, 7.5, i === 8 ? bold : fonte));
      const totalLinhas = Math.max(...celulas.map(c => c.length));
      let inicio = 0;
      while (inicio < totalLinhas) {
        if (y < 100) { nova(chamado);tabela(); }
        const quantidade = Math.min(totalLinhas - inicio, Math.max(1, Math.floor((y - 85) / 10)));
        const altura = Math.max(28, quantidade * 10 + 12);
        pagina.drawRectangle({ x: margem, y: y - altura, width: largura, height: altura, color: indice % 2 ? branco : suave });
        let x = margem;
        celulas.forEach((linhas, i) => {
          linhas.slice(inicio, inicio + quantidade).forEach((s, k) => {
            texto(s, posicaoCelula(s, x, i, 7.5, i === 8), y - 14 - k * 10, 7.5, i === 8);
          });x += widths[i];
        });
        y -= altura;pagina.drawLine({ start: { x: margem, y }, end: { x: 555, y }, color: borda, thickness: .4 });inicio += quantidade;
      }
    });
    if (y < 150) nova(chamado);
    const subtotal = chamado.linhas.reduce((n, l) => n + l.total, 0);
    pagina.drawRectangle({ x: margem, y: y - 38, width: largura, height: 38, color: verde });
    texto(`TOTAL DO CHAMADO  ·  ${chamado.linhas.length} ${chamado.linhas.length === 1 ? 'item' : 'itens'}`, 52, y - 24, 9, true, branco);
    const valor = `R$ ${dinheiro(subtotal)}`;texto(valor, margem + largura - recuoCelula - bold.widthOfTextAtSize(valor, 14), y - 25, 14, true, branco);y -= 63;
    if (indiceChamado === documento.chamados.length - 1) {
      if (y < 230) nova(chamado);
      if (documento.chamados.length > 1) { texto(`TOTAL DA MEDIÇÃO: R$ ${dinheiro(documento.total)}`, margem, y, 12, true, verde);y -= 26; }
      pagina.drawLine({ start: { x: margem, y }, end: { x: 555, y }, color: borda, thickness: .7 });y -= 23;
      texto('RESPONSÁVEL TÉCNICO', margem, y, 8, true, cinza);y -= 16;
      for (const s of quebrar(`${documento.empresa.responsavelMedicao ?? 'Não informado'} · CREA ${documento.empresa.creaMedicao ?? 'Não informado'}`, largura, 10, bold)) { texto(s, margem, y, 10, true);y -= 13; }
      y -= 22;
      pagina.drawLine({ start: { x: margem, y }, end: { x: margem + 200, y }, color: borda, thickness: .7 });
      y -= 14;texto('Assinatura do responsável técnico', margem, y, 8, false, cinza);
      y -= 22;
      for (const s of quebrar(`Emissão registrada por ${documento.emitidoPor} em ${data(documento.emitidaEm)}.`, largura, 8)) { texto(s, margem, y, 8, false, cinza);y -= 11; }
    }
  }
  arquivo.getPages().forEach((p, i) => {
    p.drawLine({ start: { x: margem, y: 42 }, end: { x: 555, y: 42 }, color: borda, thickness: .5 });
    p.drawText(limpar(`Medição ${documento.numero} · Relatório de serviços`), { x: margem, y: 27, size: 8, font: fonte, color: cinza });
    p.drawText(`${i + 1} / ${arquivo.getPageCount()}`, { x: 523, y: 27, size: 8, font: fonte, color: cinza });
  });
  arquivo.setTitle(`Medição ${documento.numero} · Relatório de serviços`);arquivo.setAuthor(documento.empresa.nome);
  return arquivo.save();
}
