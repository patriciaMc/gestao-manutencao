import { it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { gerarPdfMedicao } from '../pages/MedicaoPdf';
import type { DocumentoMedicao } from '../pages/MedicaoPrestadorArquivos';
const documento: DocumentoMedicao = { numero: '2', emitidaEm: '2026-12-04T12:00:00Z', emitidoPor: 'Prestador Teste', total: 64.5,
 empresa: { nome: 'Prestador de demonstração', responsavelMedicao: 'Técnico Teste', creaMedicao: 'SC 123', logoMedicao: null },
 chamados: [{ id: 'm1', numero: 15, titulo: 'Vedação da torneira', contrato: 'C-2026', unidade: 'UBSF Jardim Âmbar', local: 'Consultório', os: 2, encerradoEm: null,
 relatorioExecucao: 'Vedação substituída e funcionamento testado.', linhas: [{ id: 'l1', codigo: '244', descricao: 'Revisão da vedação da torneira', quantidade: 3, unidade: 'UN', origem: 'SINAPI', precoBase: 13.46, desconto: 0, unitario: 21.5, total: 64.5 }] }] };
it('gera A4 vertical e mantém tabela, relato curto e assinatura na mesma página', async () => {
 const bytes = await gerarPdfMedicao(documento);const pdf = await PDFDocument.load(bytes);
 expect(pdf.getPageCount()).toBe(1);expect(pdf.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
 expect(pdf.getTitle()).toContain('Medição 2');
});
it('pagina tabelas extensas e relatos longos sem falhar com caracteres fora da fonte', async () => {
 const chamado = documento.chamados[0];
 const bytes = await gerarPdfMedicao({ ...documento, chamados: [{ ...chamado, relatorioExecucao: ('Verificação técnica 🛠️\n').repeat(120), linhas: Array.from({ length: 100 }, () => ({ ...chamado.linhas[0], descricao: 'Serviço de manutenção '.repeat(12) })) }] });
 const pdf = await PDFDocument.load(bytes);expect(pdf.getPageCount()).toBeGreaterThan(3);
 expect(pdf.getPages().every(p => p.getHeight()===841.89)).toBe(true);
});
