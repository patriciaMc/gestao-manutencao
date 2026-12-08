import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { ConferenciaMedicao, emConferenciaMedicao } from '../components/ConferenciaMedicao';
import type { Manutencao } from '../types';
import { mockFetch } from './mock-fetch';
const m = { id: 'm1', tipo: 'CIVIL', status: 'AGUARDANDO_MEDICAO', ordemServico: { documentos: [], relatorioExecucao: '' } } as unknown as Manutencao;
it('restringe a visão ao setor com permissões de consulta e medição', () => {
 const operador = { perfil: 'OPERADOR' as const, permissoes: ['MANUTENCAO_CONSULTAR','MANUTENCAO_MEDICAO_CONFERIR'] };
 expect(emConferenciaMedicao(operador, m, '')).toBe(true);
 expect(emConferenciaMedicao({ ...operador, permissoes: ['MANUTENCAO_CONSULTAR'] }, m, '?visao=medicao')).toBe(false);
 expect(emConferenciaMedicao({ perfil: 'UNIDADE', permissoes: [] }, m, '?visao=medicao')).toBe(false);
 expect(emConferenciaMedicao(operador, { ...m, status: 'PENDENTE_APROVACAO' }, '')).toBe(false);
 expect(emConferenciaMedicao(operador, { ...m, status: 'CONCLUIDA' }, '?visao=medicao')).toBe(true);
});
it('mostra pendências sem afirmar que a assinatura está validada', async () => {
 mockFetch({ '/manutencoes/m1/conferencia-medicao': { body: { documento: null, temPdfAssinado: false } } });
 render(<ConferenciaMedicao m={m} />);
 expect(await screen.findByText('O prestador ainda não emitiu uma medição para este chamado.')).toBeVisible();
 expect(screen.getByText('Aguardando PDF da medição assinado.')).toBeVisible();
 expect(screen.getByText(/recebimento do arquivo não valida/)).toBeVisible();
 expect(screen.queryByRole('button', { name: 'Baixar CSV da medição' })).not.toBeInTheDocument();
});

it('mostra os registros emitidos pelo prestador apenas para o chamado em conferência', async () => {
  const linha = { codigo: '244', descricao: 'Peça lançada', quantidade: 2, unidade: 'un', unitario: 12, total: 24 };
  mockFetch({ '/manutencoes/m1/conferencia-medicao': { body: {
    documento: {
      numero: '8', emitidoPor: 'Prestador Teste', total: 48, emitidaEm: '2026-12-03T12:00:00Z',
      chamados: [
        { id: 'm1', relatorioExecucao: 'Reparo registrado na emissão', linhas: [linha] },
        { id: 'm2', linhas: [{ ...linha, descricao: 'Peça de outro chamado' }] },
      ],
    },
    temPdfAssinado: false,
  } } });
  render(<ConferenciaMedicao m={{ ...m, descricaoProblema: 'Vazamento no consultório' }} />);
  expect(await screen.findByText('Peça lançada')).toBeVisible();
  expect(screen.getByText(/registrados no sistema por Prestador Teste/)).toBeVisible();
  expect(screen.getByText('Reparo registrado na emissão')).toBeVisible();
  expect(screen.getByText('Vazamento no consultório')).toBeVisible();
  expect(screen.queryByText('Peça de outro chamado')).not.toBeInTheDocument();
});

it('só aprova o valor do chamado com justificativa e envia a versão revisada', async () => {
  const aoConferir = vi.fn();
  const documento = {
    numero: '8', total: 120, emitidaEm: '2026-12-03T12:00:00Z', empresa: { nome: 'Empresa fictícia' },
    chamados: [{ id: 'm1', linhas: [{ codigo: '244', descricao: 'Peça', quantidade: 1, unidade: 'un', unitario: 50, total: 50 }] }],
  };
  const chamadas = mockFetch({
    '/manutencoes/m1/autorizar-medicao': { body: {} },
    '/manutencoes/m1/conferencia-medicao': { body: { medicaoId: 'versao-atual', documento, temPdfAssinado: false,
      revisaoDocumentos: 'revisao-vigente', relatorioExecucao: 'Reparo no consultório',
      osAssinada: { id: 'anexo-os', arquivo: '/uploads/laudos/ficticio.pdf', enviadoEm: documento.emitidaEm } } },
  });
  render(<ConferenciaMedicao aoConferir={aoConferir} m={{
    ...m, custoFinal: '30',
    ordemServico: { ...m.ordemServico!, relatorioExecucao: 'Reparo no consultório', documentos: [{
      tipo: 'OS_ASSINADA', id: 'anexo-os', arquivo: '/uploads/laudos/ficticio.pdf', enviadoEm: documento.emitidaEm,
      recusadoEm: null, motivoRecusa: null,
    }] },
  }} />);
  const justificativa = await screen.findByRole('textbox', { name: 'Justificativa da Diferença' });
  const aprovar = screen.getByRole('button', { name: 'Aprovar Medição' });
  expect(aprovar).toBeDisabled();
  expect(screen.getAllByText(/50,00/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/120,00/)).not.toBeInTheDocument();
  fireEvent.change(justificativa, { target: { value: 'Peça extra comprovada no relatório.' } });
  fireEvent.click(aprovar);
  await waitFor(() => expect(aoConferir).toHaveBeenCalledTimes(1));
  expect(JSON.parse(String(chamadas.find(r => r.url.endsWith('/autorizar-medicao'))?.init?.body))).toEqual({
    medicaoId: 'versao-atual', revisaoDocumentos: 'revisao-vigente', justificativa: 'Peça extra comprovada no relatório.',
  });
});
