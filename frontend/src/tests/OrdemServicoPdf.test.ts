import { carregarFotoOS } from '../components/FotosOrdemServico';
import { it, expect, vi } from 'vitest';
import { PDFDocument, PDFName, PDFDict, PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import { gerarPdfOrdemServico } from '../components/OrdemServicoPdf';
import type { Manutencao } from '../types';
vi.mock('../components/FotosOrdemServico', () => ({ carregarFotoOS: vi.fn() }));
const m = { id: 'm1', numero: 10, unidade: { nome: 'UBSF Teste' }, descricaoProblema: 'Vazamento', status: 'EM_EXECUCAO',
  ordemServico: { id: 'os1', numero: 3, equipe: 'Equipe', dataPrevista: '2026-12-04', escopo: 'Reparar tubulação' } } as Manutencao;
it('gera PDF da OS existente com QR de conferência, sem abrir impressão ou alterar o chamado', async () => {
  const qr = vi.spyOn(QRCode, 'toDataURL');
  const antes = JSON.stringify(m);
  const bytes = await gerarPdfOrdemServico(m, 'https://sgp-teste-60487.web.app');
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getTitle()).toBe('OS-0003 · MAN-0010');
  expect(pdf.getPageCount()).toBe(2);
  expect(qr).toHaveBeenCalledWith('https://sgp-teste-60487.web.app/manutencoes/m1?conferirOS=os1', expect.any(Object));
  expect(JSON.stringify(m)).toBe(antes);
});
it('mantém textos extensos em frente e verso com resumo sinalizado e exige OS gerada', async () => {
  const bytes = await gerarPdfOrdemServico({ ...m, descricaoProblema: 'Descrição muito extensa do serviço. '.repeat(500) }, 'https://teste.local');
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  await expect(gerarPdfOrdemServico({ ...m, ordemServico: null }, 'https://teste.local')).rejects.toThrow('Gere a ordem');
});

it('inclui fotos sem duplicatas e problemas adicionais em frente e verso; recusa geração incompleta', async () => {
  const png = await QRCode.toDataURL('foto de teste');
  const bytesFoto = Uint8Array.from(atob(png.split(',')[1]), c => c.charCodeAt(0));
  vi.mocked(carregarFotoOS).mockResolvedValue({ bytes: bytesFoto, formato: 'png' });
  const comFotos = { ...m, fotos: ['/uploads/solicitacoes/a.png', '/uploads/solicitacoes/a.png'],
    problemasExtras: [{ fotos: ['/uploads/solicitacoes/b.png'] }] } as Manutencao;
  const pdf = await PDFDocument.load(await gerarPdfOrdemServico(comFotos, 'https://teste.local'));
  expect(carregarFotoOS).toHaveBeenCalledTimes(2);
  expect(pdf.getPageCount()).toBe(2);
  const imagens = pdf.getPages()[0].node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict);
  expect(imagens?.keys()).toHaveLength(3); // QR + duas fotos efetivamente incorporadas
  vi.mocked(carregarFotoOS).mockRejectedValueOnce(new Error('Sem acesso'));
  await expect(gerarPdfOrdemServico(comFotos, 'https://teste.local')).rejects.toThrow('Não foi possível incluir');
});

it('identifica o patrimônio no PDF de Equipamentos e aponta o QR para o chamado', async () => {
  const desenhar = vi.spyOn(PDFPage.prototype, 'drawText');
  const qr = vi.spyOn(QRCode, 'toDataURL');
  try {
    await gerarPdfOrdemServico({ ...m, tipo: 'EQUIPAMENTO',
      equipamento: { id: 'e1', tombamento: 'PAT-036', descricao: 'Eletrocardiógrafo' },
    }, 'https://teste.local');
    expect(desenhar.mock.calls.map(([texto]) => texto).join(' ')).toContain('PAT-036 · Eletrocardiógrafo');
    expect(qr).toHaveBeenLastCalledWith('https://teste.local/manutencoes/m1', expect.any(Object));
  } finally {
    desenhar.mockRestore();
    qr.mockRestore();
  }
});
