import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { GestaoMedicoes } from '../pages/GestaoMedicoes';
import { mockFetch } from './mock-fetch';

it('agrupa em centavos, mantém o acumulado ao filtrar uma medição e copia a visão selecionada', async () => {
  const contrato = { id: 'c1', numero: 'C-01', processoSei: 'SEI-001', prestadorId: 'p1', prestador: { nome: 'Alfa' } };
  const base = { conferidoMedicaoEm: '2026-12-05T10:00:00Z', unidade: { id: 'u1', nome: 'UBS Centro' }, contrato };
  mockFetch({ '/manutencoes/gestao-medicoes?tipo=CIVIL': { body: [
    { ...base, id: 'a', numero: 1, titulo: 'Reparo', centavos: 10, medicao: { id: 'm1', numero: '1', parcial: true } },
    { ...base, id: 'b', numero: 2, titulo: 'Porta', centavos: 20, medicao: { id: 'm1', numero: '1', parcial: true } },
    { ...base, id: 'c', numero: 3, titulo: 'Pintura', centavos: 50, medicao: { id: 'm2', numero: '2' } },
  ] } });
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  try {
    render(<MemoryRouter><GestaoMedicoes modalidade="CIVIL" /></MemoryRouter>);
    await screen.findByRole('option', { name: 'C-01' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Contrato' }), { target: { value: 'c1' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Medição' }), { target: { value: 'm1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Por unidade' }));
    const tabela = within(screen.getByRole('table'));
    expect(tabela.getAllByText('UBS Centro')).toHaveLength(1);
    expect(tabela.getAllByText(/0,30/)).toHaveLength(3);
    expect(screen.getByText(/0,80/)).toBeVisible();
    expect(screen.getByText('Total parcial da medição')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar para Planilha' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Medição 1 · Alfa\tUBS Centro\t0,30')));
    expect(writeText.mock.calls[0][0]).toContain('Processo SEI\tSEI-001');
    fireEvent.click(screen.getByRole('button', { name: 'Por chamado' }));
    expect(tabela.getByRole('link', { name: /MAN-0001/ })).toHaveAttribute('href', '/manutencoes/a?visao=medicao');
  } finally {
    vi.unstubAllGlobals();
  }
});

function baseEquipamentos() {
  const contrato = { id: 'c1', numero: 'AUD212-EQP', processoSei: 'SEI-FICTICIO-212-EQP', prestadorId: 'p1', prestador: { nome: 'Empresa fictícia' } };
  mockFetch({ '/manutencoes/gestao-medicoes?tipo=EQUIPAMENTO': { body: [10101, 20202, 30303, 40404].map((centavos, i) => ({
    id: `c-${i}`, numero: 16 + i, titulo: 'Reparo', centavos, contrato,
    conferidoMedicaoEm: '2026-12-07T12:00:00Z', unidade: { id: 'u1', nome: 'UBS de teste' },
    medicao: i < 3 ? { id: 'm1', numero: '1' } : { id: 'm2', numero: '2' },
  })) } });
}

function somarColunaDeValores(linhas: string[], separar: (linha: string) => string[]) {
  const linhasComColunas = linhas.map(separar);
  const cabecalho = linhasComColunas.findIndex(campos => campos.includes('Valor total (R$)'));
  expect(cabecalho).toBeGreaterThanOrEqual(0);
  const colunaValor = linhasComColunas[cabecalho].indexOf('Valor total (R$)');
  const celulas = linhasComColunas.slice(cabecalho + 1).map(linha => linha[colunaValor]).filter(Boolean);
  expect(celulas.every(valor => /^\d+,\d{2}$/.test(valor))).toBe(true);
  return celulas.reduce((soma, valor) => soma + Number(valor.replace(',', '')), 0);
}

async function abrirVisaoPorChamado() {
  baseEquipamentos();
  render(<MemoryRouter><GestaoMedicoes modalidade="EQUIPAMENTO" /></MemoryRouter>);
  await screen.findByRole('option', { name: 'AUD212-EQP' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Contrato' }), { target: { value: 'c1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Por chamado' }));
  expect(screen.getByText('Processo SEI SEI-FICTICIO-212-EQP')).toBeVisible();
  expect(within(screen.getByRole('table')).getAllByRole('link')).toHaveLength(4);
}

it('copia para o SEI uma base cuja coluna de valores soma cada chamado uma vez', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  try {
    await abrirVisaoPorChamado();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar para Planilha' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copiado: string = writeText.mock.calls[0][0];
    expect(copiado.split('\n')[0]).toContain('Valor total (R$)');
    expect(copiado).toContain('MAN-0016\tUBS de teste\tAUD212-EQP\tSEI-FICTICIO-212-EQP\tm1');
    expect(somarColunaDeValores(copiado.split(/\r?\n/), linha => linha.split('\t'))).toBe(101010);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('baixa CSV para o SEI com uma única contribuição por valor aprovado', async () => {
  const createObjectURL = vi.fn<(blob: Blob) => string>().mockReturnValue('blob:teste-csv');
  const URLOriginal = globalThis.URL;
  vi.stubGlobal('URL', class extends URLOriginal {
    static createObjectURL = createObjectURL;
    static revokeObjectURL() { /* sem URL real no teste */ }
  });
  const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {
    await abrirVisaoPorChamado();
    fireEvent.click(screen.getByRole('button', { name: 'Baixar CSV' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const [blob] = createObjectURL.mock.calls[0];
    const csv = await new Promise<string>((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result));
      leitor.onerror = () => reject(leitor.error);
      leitor.readAsText(blob);
    });
    expect(csv.split(/\r?\n/)[0]).toContain('Valor total (R$)');
    expect(csv).toContain('SEI-FICTICIO-212-EQP');
    expect(somarColunaDeValores(csv.split(/\r?\n/), linha =>
      [...linha.matchAll(/"((?:[^"]|"")*)"/g)].map(match => match[1].replaceAll('""', '"')),
    )).toBe(101010);
  } finally {
    clique.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('copia uma tabela HTML com o rateio fiscal e identifica os registros simulados', async () => {
  const contrato = {
    id: 'sim-placas', numero: '<img src=x>', processoSei: 'SIM-PLACAS',
    prestadorId: 'p1', prestador: { nome: 'Prestador de Teste' },
  };
  mockFetch({ '/manutencoes/gestao-medicoes?tipo=CIVIL': { body: [{
    id: 'placas', numero: 20, titulo: 'Placas de identificação', centavos: 10000, simulacao: true, contrato,
    conferidoMedicaoEm: '2026-11-19T12:00:00Z', unidade: { id: 'u1', nome: 'Unidade de Teste' },
    medicao: { id: 'm1', numero: '2', periodo: { id: 'p1', competencia: '2026-11' } },
    certificacao: {
      tipoDocumentoFiscal: 'Nota Fiscal', documentoFiscal: 'NF-SIM', dataEmissao: '2026-11-18', referenciaSei: 'CERT-SIM',
      empenhos: [
        { notaEmpenho: 'SIM-1', dotacao: 'D1', fonte: 'F1', centavos: 6000 },
        { notaEmpenho: 'SIM-2', dotacao: 'D2', fonte: 'F2', centavos: 4000 },
      ],
    },
  }] } });
  class ItemAreaTransferencia {
    constructor(readonly formatos: Record<string, Blob>) {}
  }
  const write = vi.fn<(itens: ItemAreaTransferencia[]) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal('ClipboardItem', ItemAreaTransferencia);
  vi.stubGlobal('navigator', { ...navigator, clipboard: { write } });
  try {
    render(<MemoryRouter><GestaoMedicoes modalidade="CIVIL" /></MemoryRouter>);
    await screen.findByText(/Simulação com dados fictícios/);
    fireEvent.click(screen.getByRole('button', { name: 'Certificação Fiscal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Tabela para o SEI' }));
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const formatos = write.mock.calls[0][0][0].formatos;
    expect(Object.keys(formatos)).toEqual(['text/html', 'text/plain']);
    const html = await new Promise<string>((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result));
      leitor.onerror = () => reject(leitor.error);
      leitor.readAsText(formatos['text/html']);
    });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.querySelector('p')?.textContent).toBe('Simulação · Dados Fictícios');
    expect(doc.querySelectorAll('thead th')).toHaveLength(15);
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(2);
    expect([...doc.querySelectorAll('tbody tr td:last-child')].map(td => td.textContent)).toEqual(['60,00', '40,00']);
    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelector('tbody tr td:nth-child(2)')?.textContent).toBe('<img src=x>');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('usa texto tabulado quando o navegador recusa a tabela formatada', async () => {
  const write = vi.fn().mockRejectedValue(new Error('Formato não permitido'));
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('ClipboardItem', class {});
  vi.stubGlobal('navigator', { ...navigator, clipboard: { write, writeText } });
  try {
    await abrirVisaoPorChamado();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Tabela para o SEI' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('AUD212-EQP\tSEI-FICTICIO-212-EQP');
    expect(writeText.mock.calls[0][0].split('\n')).toHaveLength(5);
  } finally {
    vi.unstubAllGlobals();
  }
});
