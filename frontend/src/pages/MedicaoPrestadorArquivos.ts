import { mesMedicao, type PeriodoMedicao, type ReferenciaMedicao } from '../utils/periodosMedicao';
import { codigoManutencao } from '../utils/format';
import type { RegimeMedicao } from '../types';

export type EmpresaMedicao = {
  nome: string; cnpj?: string | null; responsavelMedicao: string | null; creaMedicao: string | null; logoMedicao: string | null;
};
export type LinhaMedicao = {
  id?: string; itemSinapiId?: string; codigo: string | null; descricao: string; quantidade: number; unidade: string | null; origem: string | null;
  precoBase: number | null; desconto: number | null; unitario: number; total: number;
  quantidadeContratada?: number | null; referenciaPreco?: string | null; vigenciaPreco?: string | null;
};
export type ChamadoMedicao = {
  cronogramaConfigurado?: boolean; periodo?: PeriodoMedicao | null;
  regimeMedicao?: RegimeMedicao;
  regraSinapi?: string; orientacaoSinapi?: string | null; contratoId?: string;
  id: string; numero: number; titulo: string | null; medido?: boolean; osExecutada?: boolean; osAssinada?: boolean; contrato: string; unidade: string; local: string | null;
  os: number | null; relatorioExecucao?: string | null; encerradoEm: string | null; aprovada?: boolean; linhas: LinhaMedicao[];
};
export type DocumentoMedicao = {
  numero: string; periodo?: ReferenciaMedicao; emissao?: number; empresa: EmpresaMedicao; chamados: ChamadoMedicao[]; total: number; emitidaEm: string; emitidoPor: string;
};

const dinheiroArquivo = (valor: number | null) => valor === null ? '—' : valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const data = (iso: string | null) => iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso)) : '';
const codigo = (prefixo: string, numero: number | null) => numero === null ? '' : `${prefixo}-${String(numero).padStart(4, '0')}`;
export const origemMedicao = (origem: string | null) => origem === 'ORCAMENTO' ? 'Orçamento' : origem === 'LICITACAO' ? 'Licitação' : origem ?? '';

function baixar(nome: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function campoCsv(valor: string) {
  const seguro = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
  return '"' + seguro.replace(/"/g, '""') + '"';
}

function linhasArquivo(documento: DocumentoMedicao) {
  return documento.chamados.flatMap((chamado) => chamado.linhas.map((linha) => [
    data(chamado.encerradoEm), codigoManutencao(chamado.numero), codigo('OS', chamado.os),
    [chamado.unidade, chamado.local].filter(Boolean).join(' / '), origemMedicao(linha.origem),
    linha.codigo ?? '', linha.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 }), linha.unidade ?? '',
    linha.descricao, dinheiroArquivo(linha.precoBase), dinheiroArquivo(linha.unitario), dinheiroArquivo(linha.total),
    linha.quantidadeContratada?.toLocaleString('pt-BR') ?? '', linha.vigenciaPreco ?? '', linha.referenciaPreco ?? '',
  ]));
}

const colunas = ['Fechamento', 'Chamado', 'OS', 'Localização', 'Origem', 'Código', 'Qtd.', 'Un.', 'Descrição', 'Vlr. tabela', 'Vlr. aplicado', 'Total (R$)',
  'Qtd. contratada', 'Início da vigência do preço', 'Referência do preço no SEI'];
export async function baixarMedicao(documento: DocumentoMedicao, formato: 'pdf' | 'csv' | 'ambos') {
  const nomeSeguro = (valor: string) => valor.replace(/[^\p{L}\p{N}_.-]/gu, '-');
  const complemento = documento.periodo
    ? `-${nomeSeguro(documento.chamados[0]?.contrato ?? '')}-${documento.periodo.competencia}-emissao-${documento.emissao}`
    : '';
  const nome = `medicao-${nomeSeguro(documento.numero)}${complemento}`;
  const linhas = linhasArquivo(documento);
  if (formato !== 'csv') {
    const { gerarPdfMedicao } = await import('./MedicaoPdf');
    const bytes = await gerarPdfMedicao(documento);
    baixar(`${nome}.pdf`, new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
  }
  if (formato !== 'pdf') {
    const csv = [
      ['Medição', 'Empresa', 'CNPJ', 'Contrato', ...colunas, 'Responsável Técnico', 'CREA', ...(documento.periodo ? ['Competência', 'Início', 'Fechamento do período', 'Emissão'] : [])],
      ...linhas.map((linha) => [documento.numero, documento.empresa.nome, documento.empresa.cnpj ?? '',
        documento.chamados[0]?.contrato ?? '', ...linha, documento.empresa.responsavelMedicao ?? '', documento.empresa.creaMedicao ?? '',
        ...(documento.periodo ? [mesMedicao(documento.periodo.competencia), documento.periodo.inicio, documento.periodo.fechamento, String(documento.emissao)] : [])]),
      [...Array<string>(14).fill(''), 'Total da medição', dinheiroArquivo(documento.total)],
    ].map((linha) => linha.map(campoCsv).join(';')).join('\r\n');
    baixar(`${nome}.csv`, new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  }
}
