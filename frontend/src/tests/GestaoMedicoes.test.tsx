import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { GestaoMedicoes } from '../pages/GestaoMedicoes';
import { mockFetch } from './mock-fetch';

it('agrupa em centavos, mantém o acumulado ao filtrar uma medição e copia a visão selecionada', async () => {
  const contrato = { id: 'c1', numero: 'C-01', processoSei: 'SEI-001', prestadorId: 'p1', prestador: { nome: 'Alfa' } };
  const base = { conferidoMedicaoEm: '2026-12-05T10:00:00Z', unidade: { id: 'u1', nome: 'UBS Centro' }, contrato };
  mockFetch({ '/manutencoes/gestao-medicoes?tipo=CIVIL': { body: [
    { ...base, id: 'a', numero: 1, titulo: 'Reparo', centavos: 10, medicao: { id: 'm1', numero: '1' } },
    { ...base, id: 'b', numero: 2, titulo: 'Porta', centavos: 20, medicao: { id: 'm1', numero: '1' } },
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
    fireEvent.click(screen.getByRole('button', { name: 'Copiar para planilha' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Medição 1 · Alfa\tUBS Centro\t0,30')));
    expect(writeText.mock.calls[0][0]).toContain('Processo SEI\tSEI-001');
    fireEvent.click(screen.getByRole('button', { name: 'Por chamado' }));
    expect(tabela.getByRole('link', { name: /MAN-0001/ })).toHaveAttribute('href', '/manutencoes/a?visao=medicao');
  } finally {
    vi.unstubAllGlobals();
  }
});
