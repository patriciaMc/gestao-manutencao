import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { CronogramaDeMedicao } from '../components/CronogramaDeMedicao';
import { mockFetch } from './mock-fetch';

it('cadastra uma competência com datas independentes e mostra o período salvo', async () => {
  const periodo = { id: 'p1', numero: 4, competencia: '2026-12', inicio: '2026-11-16', fechamento: '2026-12-19', _count: { emissoes: 0 } };
  let periodos: typeof periodo[] = [];
  const chamadas = mockFetch({
    '/contratos/c1/periodos-medicao': (init) => {
      if (init?.method === 'PUT') {
        periodos = [periodo];
        return { body: periodo };
      }
      return { body: periodos };
    },
  });
  render(<CronogramaDeMedicao contratoId="c1" podeEditar />);
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar período' }));
  fireEvent.change(screen.getByLabelText('Competência'), { target: { value: periodo.competencia } });
  fireEvent.change(screen.getByLabelText('Número da medição'), { target: { value: '4' } });
  fireEvent.change(screen.getByLabelText('Data de início'), { target: { value: periodo.inicio } });
  fireEvent.change(screen.getByLabelText('Data de fechamento'), { target: { value: periodo.fechamento } });
  await userEvent.click(screen.getByRole('button', { name: 'Salvar período' }));
  expect(await screen.findByText('19/12/2026')).toBeVisible();
  const envio = chamadas.find((c) => c.init?.method === 'PUT');
  expect(JSON.parse(String(envio?.init?.body))).toEqual({
    competencia: periodo.competencia, numero: 4, inicio: periodo.inicio, fechamento: periodo.fechamento,
  });
});
