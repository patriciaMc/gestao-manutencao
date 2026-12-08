import { useState } from 'react';

type Celula = string | number | null;
type Linhas = Celula[][];

function escapar(valor: Celula) {
  // XML 1.0 rejeita estes caracteres de controle.
  // eslint-disable-next-line no-control-regex
  return String(valor ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (caractere) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[caractere] ?? caractere));
}

function baixarExcel(nome: string, linhas: Linhas) {
  const linhasXml = linhas.map((linha) => '<Row>' + linha.map((valor) =>
    `<Cell><Data ss:Type="${typeof valor === 'number' ? 'Number' : 'String'}">${escapar(valor)}</Data></Cell>`,
  ).join('') + '</Row>').join('');
  const xml = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'
    + '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
    + `<Worksheet ss:Name="Relatório"><Table>${linhasXml}</Table></Worksheet></Workbook>`;
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/vnd.ms-excel' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nome}.xml`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function baixarCsv(nome: string, linhas: Linhas) {
  const csv = linhas.map((linha) => linha.map((valor) => {
    const celula = String(valor ?? '');
    const segura = typeof valor === 'string' && /^(?:[\s\uFEFF]*[=+@-]|[\t\r\n])/.test(celula) ? "'" + celula : celula;
    return '"' + segura.replace(/"/g, '""') + '"';
  }).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nome}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function imprimir(janela: Window, titulo: string, [cabecalho, ...registros]: Linhas, identificacao: string[]) {
  const doc = janela.document;
  doc.title = titulo;
  doc.documentElement.lang = 'pt-BR';
  const css = doc.createElement('style');
  css.textContent = '@page{size:landscape;margin:12mm} body{font:12px Arial,sans-serif;color:#222} table{border-collapse:collapse;width:100%} th,td{border:1px solid #aaa;text-align:left;padding:6px;overflow-wrap:anywhere} th{background:#eee} tr{break-inside:avoid}';
  doc.head.append(css);
  const heading = doc.createElement('h1');
  heading.textContent = titulo;
  const tabela = doc.createElement('table');
  const primeiraLinha = tabela.createTHead().insertRow();
  for (const coluna of cabecalho) {
    const th = doc.createElement('th');
    th.scope = 'col';
    th.textContent = String(coluna);
    primeiraLinha.append(th);
  }
  const corpo = tabela.createTBody();
  for (const registro of registros) {
    const linha = corpo.insertRow();
    for (const valor of registro) linha.insertCell().textContent = String(valor ?? '');
  }
  const detalhes = identificacao.map((texto) => {
    const paragrafo = doc.createElement('p');
    paragrafo.textContent = texto;
    return paragrafo;
  });
  doc.body.replaceChildren(heading, ...detalhes, tabela);
  janela.focus();
  janela.print();
}

export function ExportarRelatorio({ titulo, nome, colunas, obterLinhas, desabilitado, usarCsv = false, identificacao = [], somentePdf = false, rotuloPdf = 'Emitir PDF', destacarPdf = false }: {
  titulo: string;
  nome: string;
  colunas: string[];
  obterLinhas: () => Linhas | Promise<Linhas>;
  desabilitado?: boolean;
  usarCsv?: boolean;
  identificacao?: string[];
  somentePdf?: boolean;
  rotuloPdf?: string;
  destacarPdf?: boolean;
}) {
  const [exportando, setExportando] = useState(false);
  const [erro, setErro] = useState('');

  async function exportar(formato: 'pdf' | 'excel') {
    const janela = formato === 'pdf' ? window.open('about:blank', '_blank') : null;
    if (formato === 'pdf' && !janela) {
      setErro('Permita a abertura de uma nova janela para salvar o PDF.');
      return;
    }
    if (janela) {
      janela.opener = null;
      janela.document.body.textContent = 'Preparando relatório…';
    }
    setErro('');
    setExportando(true);
    try {
      const linhas = [colunas, ...await obterLinhas()];
      if (janela) imprimir(janela, titulo, linhas, identificacao);
      else if (usarCsv) baixarCsv(nome, linhas);
      else baixarExcel(nome, linhas);
    } catch (e) {
      janela?.close();
      setErro(e instanceof Error ? e.message : 'Não foi possível exportar o relatório.');
    } finally {
      setExportando(false);
    }
  }

  const pdf = <button className="btn btn-primary" type="button" disabled={desabilitado || exportando} onClick={() => void exportar('pdf')}>{rotuloPdf}</button>;
  const planilha = !somentePdf && <button className={`btn ${destacarPdf ? 'btn-outline' : 'btn-primary'}`} type="button"
    disabled={desabilitado || exportando} onClick={() => void exportar('excel')}>{usarCsv ? 'Exportar CSV' : 'Exportar para Excel'}</button>;

  return <div className="inventario-lista-acoes relatorio-exportacao">
    {destacarPdf ? <>{planilha}{pdf}</> : <>{pdf}{planilha}</>}
    {erro && <span role="alert">{erro}</span>}
  </div>;
}
