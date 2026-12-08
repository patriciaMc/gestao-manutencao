import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

it('na Unidade, filtra as solicitações patrimoniais por prioridade pela lista de consulta', async () => {
  const unidadeOrigem = { id: 'unidade-1', nome: 'UBS Âmbar' };
  const pedidos = [1, 2, 3, null].map((prioridadeTriagem, indice) => ({
    id: `pedido-${indice}`, numero: indice + 1, titulo: `Solicitação ${indice + 1}`,
    tipo: 'AMPLIACAO', status: indice === 1 ? 'CONCLUIDA' : 'PENDENTE_APROVACAO',
    criadoEm: '2026-12-07T12:00:00Z', prioridadeTriagem, unidadeOrigem,
  }));
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'unidade', nome: 'Unidade Teste', perfil: 'UNIDADE', unidadeId: unidadeOrigem.id } },
    '/solicitacoes?': { body: pedidos },
  });
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitacoes?modulo=patrimonio#buscar-chamados');
  render(<App />);

  const p2 = await screen.findByRole('button', { name: 'P2 · 1' });
  const tabela = screen.getByRole('table', { name: 'Solicitações da seleção atual' });
  expect(within(tabela).getByText('P2')).toBeVisible();
  await userEvent.click(p2);
  expect(p2).toHaveAttribute('aria-pressed', 'true');
  expect(within(tabela).getByRole('link', { name: 'SOL-0002' })).toBeVisible();
  expect(within(tabela).queryByRole('link', { name: 'SOL-0001' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Revisar/ })).not.toBeInTheDocument();
  expect(chamadas.some(({ url }) => url.endsWith('/solicitacoes/triagem'))).toBe(false);
  await userEvent.click(p2);
  expect(within(tabela).getByRole('link', { name: 'SOL-0001' })).toBeVisible();
});

it('mantém a rota P3 na próxima página e volta à primeira página ao filtrar', async () => {
  const solicitacoes = Array.from({ length: 13 }, (_, indice) => ({
    id: `sol-${indice + 1}`,
    numero: indice + 1,
    titulo: `Pedido de teste ${indice + 1}`,
    tipo: 'AMPLIACAO',
    criadoEm: '2026-12-07T12:00:00Z',
    prioridadeTriagem: indice === 12 ? null : indice === 0 ? 1 : 3,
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

  const prioridades = screen.getByRole('group', { name: 'Prioridades da Triagem' });
  expect(prioridades).toBeVisible();
  expect(within(prioridades).getAllByRole('button')).toHaveLength(4);
  await userEvent.click(screen.getByRole('button', { name: 'P3 · 11' }));
  expect(screen.getByRole('button', { name: 'P3 · 11' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'P1 · 1' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'P2 · 0' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Sem Classificação · 1' })).toBeVisible();
  expect(screen.getByText('Página 1 de 2')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Revisar SOL-0001' })).not.toBeInTheDocument();

  await userEvent.type(screen.getByRole('textbox', { name: 'Buscar Solicitação' }), '0002');
  expect(screen.getByRole('link', { name: 'Revisar SOL-0002' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'P3 · 1' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Página 1 de 1')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Limpar Filtros' }));
  expect(screen.getByRole('link', { name: 'Revisar SOL-0001' })).toBeVisible();

  const semCadastro = screen.getByRole('button', { name: 'Sem Classificação · 1' });
  await userEvent.click(semCadastro);
  expect(screen.getByRole('link', { name: 'Revisar SOL-0013' })).toBeVisible();
  expect(screen.getAllByRole('link', { name: /Revisar SOL-/ })).toHaveLength(1);
  await userEvent.click(semCadastro);
  expect(semCadastro).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('link', { name: 'Revisar SOL-0001' })).toBeVisible();
});
