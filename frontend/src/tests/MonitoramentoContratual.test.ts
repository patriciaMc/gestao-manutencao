import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { calcularMonitoramento, normalizarDecimal } from '../pages/monitoramento/dados';
import { importarMonitoramento } from '../pages/monitoramento/importar';

const namespaces = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const celula = (ref: string, valor: string) => `<c r="${ref}" t="inlineStr"><is><t>${valor}</t></is></c>`;
const linha = (n: number, campos: Record<string, string>) => `<row r="${n}">${Object.entries(campos)
  .map(([coluna, valor]) => celula(coluna + n, valor)).join('')}</row>`;
const planilha = (...linhas: string[]) => '<worksheet><sheetData>' + linhas.join('') + '</sheetData></worksheet>';

function arquivo(itens: string) {
  const guias = ['Itens de Contrato', 'Itens de Empenho', 'Notas', 'Certificação (Modelo)', 'Rateio'];
  const vinculos = guias.map((_, i) => `<Relationship Id="rId${i}" Target="worksheets/sheet${i}.xml"/>`).join('');
  const livro = guias.map((nome, i) => `<sheet name="${nome}" r:id="rId${i}" ${i === 4 ? 'state="hidden"' : ''}/>`).join('');
  const arquivos = {
    'xl/workbook.xml': strToU8(`<workbook ${namespaces}><sheets>${livro}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<Relationships>${vinculos}</Relationships>`),
    'xl/worksheets/sheet0.xml': strToU8(itens),
    'xl/worksheets/sheet1.xml': strToU8(planilha(linha(2, { C: 'Num', D: 'Item' }),
      linha(4, { A: 'CTR', B: '001', C: 'EMP-1', D: '1', F: '10', G: '2', J: '0,25' }))),
    'xl/worksheets/sheet2.xml': strToU8(planilha(linha(1, { A: 'Empenho', B: 'Item' }),
      linha(2, { A: 'EMP-1', B: '1', C: 'NF-1', D: '0,5', E: '10', H: 'Ajuste registrado manualmente' }))),
    'xl/worksheets/sheet3.xml': strToU8(planilha(linha(1, { A: 'Unidade', B: 'Descrição Serviço' }),
      linha(2, { A: 'UBS Fictícia', B: 'Reparo', C: 'Dezembro', D: '2026', F: '2', G: '0,25', H: '10' }),
      linha(3, { D: 'Total', E: '4,50' }), linha(4, { A: 'Enviada para conferência.' }))),
    'xl/worksheets/sheet4.xml': strToU8(planilha(linha(1, { A: 'aba oculta' }))),
  };
  return zipSync(arquivos);
}

describe('Importação do modelo de monitoramento', () => {
  it('lê as quatro abas, ignora cabeçalhos e linhas em branco e preserva as anotações', () => {
    const entrada = arquivo(planilha(linha(1, { A: 'PRAZO CONTRATUAL 01/01/2026 A 31/12/2026' }),
      linha(2, { C: 'Item', I: 'Resumo Material/Serviço' }),
      linha(4, { A: 'CTR', C: '1', E: 'h', F: '3,75', G: '10', I: 'Serviço Fictício' }),
      linha(5, { A: 'CTR', H: '0' })));
    const { dados, avisos } = importarMonitoramento(entrada);
    expect(dados.itens).toHaveLength(1);
    expect(dados.itens[0]).toMatchObject({ linha: 4, campos: { item: '1', descricao: 'Serviço Fictício', quantidade: '3.75' } });
    expect(dados.empenhos[0].campos.dotacao).toBe('001');
    expect(dados.notas).toHaveLength(1);
    expect(dados.certificacoes).toHaveLength(1);
    expect(dados.observacoes).toContain('Ajuste registrado manualmente');
    expect(dados.observacoes).toContain('Enviada para conferência.');
    expect(dados.observacoes).not.toContain('aba oculta');
    expect(avisos).toHaveLength(1);
    const calculos = calcularMonitoramento(dados);
    expect(calculos.itens[0]).toMatchObject({ total: 3750n, empenhado: 2000n, anulado: 250n, aEmpenhar: 2000n });
    expect(calculos.empenhos[0]).toMatchObject({ utilizado: 500n, saldo: 1250n });
    expect(calculos.certificacoes[0].total).toBe(450n);
    dados.empenhos.push(dados.empenhos[0]);
    expect(calcularMonitoramento(dados).vinculosParaConferir).toBe(1);
    expect(calcularMonitoramento(dados).empenhos.every(item => item.utilizado === null)).toBe(true);
  });

  it('valida valores brasileiros e mantém o arredondamento em centavos', () => {
    expect(normalizarDecimal('1.234,56')).toBe('1234.56');
    expect(normalizarDecimal('1.2,3')).toBeUndefined();
    const { dados } = importarMonitoramento(arquivo(planilha(linha(1, { C: '1', F: '0.5', G: '0.01' }))));
    expect(calcularMonitoramento(dados).itens[0].total).toBe(1n);
  });
});
