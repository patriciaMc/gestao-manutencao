import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { PaineisOS } from '../components/OrdemServicoCivil';
import { api } from '../api/client';
import type { Manutencao } from '../types';
vi.mock('../api/client', () => ({ api: { post: vi.fn() } }));
function Local() { const l = useLocation(); return <p data-testid="destino">{l.pathname}{l.search}</p>; }
it('separa datas e horas, valida a ordem e encaminha à medição somente após salvar', async () => {
  vi.mocked(api.post).mockResolvedValue({});
  render(<MemoryRouter initialEntries={['/manutencoes/m1']}><Local /><PaineisOS m={{ id: 'm1' } as Manutencao} painel="executado" fechar={vi.fn()} executar={async f => { await f(); }} ocupado={false} /></MemoryRouter>);
  const botao = screen.getByRole('button', { name: 'Marcar Como Executado' });
  expect(botao).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Data de entrada *'), { target: { value: '2026-12-04' } });
  fireEvent.change(screen.getByLabelText('Hora de entrada *'), { target: { value: '23:00' } });
  fireEvent.change(screen.getByLabelText('Data de saída *'), { target: { value: '2026-12-04' } });
  fireEvent.change(screen.getByLabelText('Hora de saída *'), { target: { value: '22:00' } });
  expect(screen.getByRole('alert')).toHaveTextContent('depois da entrada');
  fireEvent.change(screen.getByLabelText('Data de saída *'), { target: { value: '2026-12-05' } });
  await userEvent.selectOptions(screen.getByLabelText('Resultado *'), 'TOTAL');
  await userEvent.type(screen.getByLabelText('O Que Foi Resolvido ou Ficou Pendente? *'), 'Serviço concluído.');
  expect(botao).toBeEnabled();
  await userEvent.click(botao);
  await waitFor(() => expect(screen.getByTestId('destino')).toHaveTextContent('/medicao/prestador?executado=m1'));
  expect(api.post).toHaveBeenCalledWith('/manutencoes/m1/registrar-retorno', { entradaEm: new Date('2026-12-04T23:00').toISOString(), saidaEm: new Date('2026-12-05T22:00').toISOString(), resultado: 'TOTAL', observacao: 'Serviço concluído.' });
});
