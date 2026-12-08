import { strFromU8, unzipSync } from 'fflate';
import { ABAS, COLUNAS, OBRIGATORIO, VAZIO, normalizarDecimal, type Aba, type Dados, type Linha } from './dados';

const NAMESPACES = [
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  'http://purl.oclc.org/ooxml/officeDocument/relationships',
];

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

function filhos(elemento: Document | Element, nome: string) {
  return [...elemento.getElementsByTagNameNS('*', nome)];
}

function resultadoXml(arquivo: Uint8Array | undefined) {
  if (!arquivo) throw new Error('O arquivo está incompleto. Abra a planilha no Excel e salve uma nova cópia em XLSX.');
  const texto = strFromU8(arquivo);
  if (texto.includes('<!DOCTYPE')) throw new Error('Estrutura XML incompatível com a planilha de monitoramento.');
  const xml = new DOMParser().parseFromString(texto, 'application/xml');
  if (filhos(xml, 'parsererror').length) throw new Error('A planilha contém uma aba XML inválida.');
  return xml;
}

function textoRico(elemento: Element) {
  return filhos(elemento, 't').filter(t => t.parentElement?.localName !== 'rPh')
    .map(t => t.textContent ?? '').join('');
}

function guiaPeloNome(nome: string): Aba | undefined {
  const chave = normalizar(nome);
  if (/^itens de (contrato|ata)$/.test(chave)) return 'itens';
  if (chave === 'itens de empenho') return 'empenhos';
  if (chave === 'notas' || chave === 'notas fiscais') return 'notas';
  if (/^certificacao(?:\s|$)/.test(chave)) return 'certificacoes';
  return undefined;
}

function extrairLinhas(xml: Document, textos: string[]) {
  return filhos(xml, 'row').map((row) => {
    const colunas = new Map<string, string>();
    for (const celula of filhos(row, 'c')) {
      const coluna = celula.getAttribute('r')?.match(/^[A-Z]{1,3}/)?.[0];
      const tipo = celula.getAttribute('t');
      const valor = filhos(celula, 'v')[0]?.textContent ?? '';
      if (!coluna || tipo === 'e') continue;
      const texto = tipo === 's' ? (valor ? textos[Number(valor)] ?? '' : '')
        : tipo === 'inlineStr' ? textoRico(celula)
          : valor && (!tipo || tipo === 'n') && /^[-+]?\d+\.0+$/.test(valor) ? valor.split('.')[0] : valor;
      if (texto.trim()) colunas.set(coluna, texto.trim());
    }
    return { numero: Number(row.getAttribute('r')), colunas };
  });
}

function linhaDeDados(aba: Aba, colunas: Map<string, string>) {
  const texto = (letra: string) => normalizar(colunas.get(letra) ?? '');
  if (aba === 'itens') return Boolean(texto('C')) && texto('C') !== 'item';
  if (aba === 'empenhos') return Boolean(texto('C')) && !['num', 'numero', 'numero do empenho'].includes(texto('C')) && texto('D') !== 'item';
  if (aba === 'notas') return Boolean(texto('A') && texto('B')) && !(texto('A') === 'empenho' && texto('B') === 'item');
  return Boolean(texto('A') && (texto('B') || texto('E'))) && texto('A') !== 'unidade' && !/^total\b/.test(texto('A'));
}

function extrairAba(xml: Document, textos: string[], aba: Aba, avisos: string[], observacoes: string[]) {
  const linhas: Linha[] = [];
  let vigencia: string | undefined;
  for (const { numero, colunas } of extrairLinhas(xml, textos)) {
    if (aba === 'itens' && /^prazo (contratual|da ata)\b/i.test(colunas.get('A') ?? '')) {
      vigencia = colunas.get('A');
      continue;
    }
    if (aba === 'certificacoes' && colunas.size === 1 && colunas.has('A')) {
      observacoes.push(`Certificação, linha ${numero} · ${colunas.get('A')}`);
    }
    if (aba === 'notas') {
      const anotacoes = [...colunas].filter(([letra]) => ['J', 'K', 'L', 'M', 'N'].includes(letra));
      if (anotacoes.length) observacoes.push(`Notas, linha ${numero} · ${anotacoes.map(([, texto]) => texto).join(' | ')}`);
    }
    if (!linhaDeDados(aba, colunas)) continue;
    const campos: Record<string, string> = {};
    if (aba === 'itens' && vigencia) campos.vigencia = vigencia;
    for (const { chave, excel, tipo, rotulo } of COLUNAS[aba]) {
      const valor = excel ? colunas.get(excel) : undefined;
      if (!valor) continue;
      if (tipo === 'texto') campos[chave] = valor;
      else {
        const decimal = normalizarDecimal(valor, true);
        if (decimal !== undefined) campos[chave] = decimal;
        else {
          avisos.push(`${ABAS[aba]}, linha ${numero} · ${rotulo} foi preservado nas observações.`);
          observacoes.push(`${ABAS[aba]}, linha ${numero} · ${rotulo} · ${valor}`);
        }
      }
    }
    if (aba === 'itens' && !campos.descricao && campos.resumo) campos.descricao = campos.resumo;
    if (OBRIGATORIO[aba].some(chave => !campos[chave])) {
      avisos.push(`${ABAS[aba]}, linha ${numero} · linha incompleta preservada nas observações.`);
      observacoes.push(`${ABAS[aba]}, linha ${numero} · ${[...colunas.values()].join(' | ')}`);
      continue;
    }
    linhas.push({ linha: numero, campos });
  }
  if (linhas.length > 500) throw new Error(`${ABAS[aba]} tem mais de 500 registros. Divida a planilha por instrumento.`);
  return linhas;
}

export function importarMonitoramento(bytes: Uint8Array) {
  if (bytes.length > 5 * 1024 * 1024) throw new Error('Selecione um arquivo XLSX de até 5 MB.');
  let tamanho = 0;
  const arquivos = unzipSync(bytes, { filter: (item) => {
    if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(item.name)) return false;
    tamanho += item.originalSize;
    if (tamanho > 16 * 1024 * 1024) throw new Error('O conteúdo expandido da planilha excede 16 MB.');
    return true;
  } });
  const livro = resultadoXml(arquivos['xl/workbook.xml']);
  const vinculos = new Map(filhos(resultadoXml(arquivos['xl/_rels/workbook.xml.rels']), 'Relationship')
    .filter(relacao => relacao.getAttribute('TargetMode') !== 'External')
    .map(relacao => [relacao.getAttribute('Id'), relacao.getAttribute('Target')]));
  const textos = arquivos['xl/sharedStrings.xml']
    ? filhos(resultadoXml(arquivos['xl/sharedStrings.xml']), 'si').map(textoRico) : [];
  const dados: Dados = { ...VAZIO };
  const avisos: string[] = [];
  const observacoes: string[] = [];
  const encontradas = new Set<Aba>();
  for (const guia of filhos(livro, 'sheet')) {
    const aba = guiaPeloNome(guia.getAttribute('name') ?? '');
    if (!aba || ['hidden', 'veryHidden'].includes(guia.getAttribute('state') ?? '')) continue;
    if (encontradas.has(aba)) throw new Error(`Mais de uma aba corresponde a ${ABAS[aba]}.`);
    const id = NAMESPACES.map(ns => guia.getAttributeNS(ns, 'id')).find(Boolean) ?? null;
    const alvo = vinculos.get(id);
    const caminho = alvo?.startsWith('/') ? alvo.slice(1) : 'xl/' + alvo;
    dados[aba] = extrairAba(resultadoXml(arquivos[caminho]), textos, aba, avisos, observacoes);
    encontradas.add(aba);
  }
  if (!encontradas.size || !encontradas.has('itens')) {
    throw new Error('Use o modelo de monitoramento com a aba Itens de Contrato ou Itens de Ata.');
  }
  for (const aba of Object.keys(ABAS) as Aba[]) {
    if (!encontradas.has(aba)) avisos.push(`A aba ${ABAS[aba]} está ausente.`);
  }
  dados.observacoes = observacoes.join('\n');
  if (dados.observacoes.length > 25_000) throw new Error('A planilha tem mais de 25 mil caracteres em observações.');
  return { dados, avisos };
}
