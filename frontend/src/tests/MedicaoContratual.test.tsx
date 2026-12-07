import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

it('consulta a medição de equipamentos no contrato selecionado', async () => {
  localStorage.setItem('sgp_token', 'sessao-teste');
  window.history.replaceState(null, '', '/medicao/equipamentos?contratoId=cont-1');
  const contrato = { id: 'cont-1', numero: 'EQ-01', prestador: { nome: 'Prestador de teste' } };
  const chamado = { id: 'm1', numero: 33, titulo: 'Revisão da autoclave', tipo: 'EQUIPAMENTO', status: 'CONCLUIDA',
    custoFinal: '125.50', unidade: { id: 'u1', nome: 'UBS Centro' }, contrato };
  mockFetch({
    '/auth/me': { body: { id: 'op', nome: 'Fiscal', perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_CONFERIR'] } },
    '/manutencoes?tipo=EQUIPAMENTO': { body: [chamado,
      { ...chamado, id: 'm2', titulo: 'Chamado de outro contrato', contrato: { ...contrato, id: 'cont-2' } },
      { ...chamado, id: 'm3', titulo: 'Chamado em execução', status: 'EM_EXECUCAO' },
    ] },
  });
  render(<App />);
  const link = await screen.findByRole('link', { name: /MAN-0033.*Revisão da autoclave/ });
  expect(link).toHaveAttribute('href', '/manutencoes/m1?visao=medicao');
  expect(screen.queryByText(/Chamado de outro contrato|Chamado em execução/)).not.toBeInTheDocument();
});

it('pede a escolha do prestador antes de mostrar os chamados civis e limita os contratos', async () => {
  localStorage.setItem('sgp_token', 'sessao-teste');
  window.history.replaceState(null, '', '/medicao/civil');
  const chamado = { tipo: 'CIVIL', status: 'AGUARDANDO_MEDICAO', unidade: { nome: 'UBS Centro' } };
  mockFetch({
    '/auth/me': { body: { id: 'op', nome: 'Fiscal', perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_CONFERIR'] } },
    '/manutencoes?tipo=CIVIL': { body: [
      { ...chamado, id: 'm1', numero: 31, titulo: 'Reparo hidráulico', contrato: { id: 'c1', numero: 'C-01', prestadorId: 'p1', prestador: { nome: 'Alfa' } } },
      { ...chamado, id: 'm2', numero: 32, titulo: 'Reparo da porta', conferidoMedicaoEm: '2026-12-05T11:00:00Z', contrato: { id: 'c2', numero: 'C-02', prestadorId: 'p2', prestador: { nome: 'Beta' } } },
    ] },
  });
  render(<App />);
  await screen.findByRole('option', { name: 'Alfa' });
  expect(screen.queryByText('Reparo hidráulico')).not.toBeInTheDocument();
  const prestador = screen.getByRole('combobox', { name: 'Prestador' });
  const contrato = screen.getByRole('combobox', { name: 'Contrato' });
  expect(contrato).toBeDisabled();
  fireEvent.change(prestador, { target: { value: 'p1' } });
  expect(screen.getByRole('link', { name: /Reparo hidráulico/ })).toHaveAttribute('href', '/manutencoes/m1?visao=medicao');
  expect(screen.queryByText('Reparo da porta')).not.toBeInTheDocument();
  expect(within(contrato).queryByRole('option', { name: /C-02/ })).not.toBeInTheDocument();
  fireEvent.change(contrato, { target: { value: 'c1' } });
  fireEvent.change(prestador, { target: { value: 'p2' } });
  expect(contrato).toHaveValue('');
  expect(screen.getByRole('link', { name: /Reparo da porta/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Aguardando conferência/ }));
  expect(screen.queryByRole('link', { name: /Reparo da porta/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Conferidos/ }));
  expect(screen.getByRole('link', { name: /Reparo da porta/ })).toBeVisible();
});
