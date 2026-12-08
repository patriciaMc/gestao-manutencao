import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

it('mantém a rota P3 na próxima página e volta à primeira página ao filtrar', async () => {
  const solicitacoes = Array.from({ length: 12 }, (_, indice) => ({
    id: `sol-${indice + 1}`,
    numero: indice + 1,
    titulo: `Pedido de teste ${indice + 1}`,
    tipo: 'AMPLIACAO',
    criadoEm: '2026-12-07T12:00:00Z',
    prioridadeTriagem: indice === 0 ? 1 : 3,
    unidadeOrigem: { id: 'unidade-1', nome: 'UBS Âmbar', distrito: 'Norte' },
  }));
  mockFetch({
    '/auth/me': { body: { id: 'operador', nome: 'Operador', perfil: 'OPERADOR', unidadeId: null } },
    '/solicitacoes/triagem': { body: solicitacoes },
  });
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitacoes/triagem');
  render(<App />);

  expect(await screen.findByRole('link', { name: 'Revisar SOL-0001' })).toHaveAttribute('href', '/solicitacoes/sol-1');
  expect(screen.getByText('Página 1 de 2')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
  expect(screen.getByText('Página 2 de 2')).toBeVisible();
  expect(screen.getByRole('columnheader', { name: 'P3 · Norte' })).toBeVisible();

  await userEvent.click(screen.getByRole('button', { name: 'Todas · 12' }));
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'P3 · 11' }));
  expect(screen.getByText('Página 1 de 2')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Revisar SOL-0001' })).not.toBeInTheDocument();

  await userEvent.type(screen.getByRole('textbox', { name: 'Buscar Solicitação' }), '0002');
  expect(screen.getByRole('link', { name: 'Revisar SOL-0002' })).toBeVisible();
  expect(screen.getByText('Página 1 de 1')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Limpar Filtros' }));
  expect(screen.getByRole('link', { name: 'Revisar SOL-0001' })).toBeVisible();
});
