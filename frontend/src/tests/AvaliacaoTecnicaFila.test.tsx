import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

it('aplica a navegação do SGP e permite compartilhar, arquivar e desarquivar anotações', async () => {
  localStorage.setItem('sgp_token', 'sessao-teste');
  window.history.replaceState(null, '', '/avaliacao-tecnica/agenda?tipo=CIVIL');
  const chamado = {
    id: 'm1', numero: 8, tipo: 'CIVIL', titulo: 'Revisar instalação', status: 'AGUARDANDO_VISTORIA',
    unidade: { id: 'u1', nome: 'UBS Centro' }, vistoriaAgendadaEm: null, solicitante: { nome: 'Unidade' }, criadoEm: '2026-11-24T13:00:00Z',
  };
  const autor = { id: 'tecnica', nome: 'Técnica' };
  let texto = '';
  let compartilhada = false;
  let arquivadaEm: string | null = null;
  const nota = () => ({ id: 'n1', autor, texto, compartilhada, arquivadaEm, criadoEm: '2026-11-24T13:00:00Z' });
  const chamadas = mockFetch({
    '/auth/me': { body: { ...autor, perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR'] } },
    '/unidades': { body: [chamado.unidade] },
    '/avaliacao-tecnica/m1/anotacoes/n1': (init) => {
      const acao = JSON.parse(String(init?.body));
      if ('compartilhada' in acao) compartilhada = acao.compartilhada;
      if ('arquivada' in acao) arquivadaEm = acao.arquivada ? '2026-11-24T14:00:00Z' : null;
      return { body: nota() };
    },
    '/avaliacao-tecnica/m1/anotacoes?arquivo=arquivadas': () => ({ body: arquivadaEm ? [nota()] : [] }),
    '/avaliacao-tecnica/m1/anotacoes': (init) => {
      if (init?.method !== 'POST') return { body: texto && !arquivadaEm ? [nota()] : [] };
      texto = JSON.parse(String(init.body)).texto;
      return { status: 201, body: nota() };
    },
    '/manutencoes/m1/historico': { body: [] },
    '/manutencoes/m1': { body: chamado },
    '/avaliacao-tecnica?': { body: { itens: [chamado], total: 1, porPagina: 25 } },
  });
  const { container } = render(<App />);
  expect(await screen.findByRole('heading', { name: 'Agenda de visitas · Civil' })).toBeInTheDocument();
  expect(container.querySelector('.app-shell--gestao')).not.toBeNull();
  const sub = screen.getByRole('group', { name: 'Submódulos de Manutenção' });
  expect(within(sub).getByRole('link', { name: 'Agenda de visitas civil' })).toHaveClass('sidebar-sublink', 'active');
  expect(within(sub).getByRole('link', { name: 'Avaliação técnica de equipamentos' }))
    .toHaveAttribute('href', '/avaliacao-tecnica?tipo=EQUIPAMENTO');
  expect(screen.getByLabelText('Data prevista')).toBeInTheDocument();
  expect(screen.getByLabelText('Situação')).toHaveValue('pendentes');
  expect(await screen.findByLabelText('Responsável pela visita')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('link', { name: /MAN-0008/ }));
  await userEvent.click(await screen.findByRole('button', { name: 'Expandir histórico' }));
  expect(screen.getByRole('checkbox', { name: 'Compartilhar com a equipe técnica' })).not.toBeChecked();
  await userEvent.type(screen.getByLabelText('Anotação técnica'), 'Levar multímetro.');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }));
  const salvar = chamadas.find((chamada) => chamada.init?.method === 'POST');
  expect(JSON.parse(String(salvar?.init?.body))).toEqual({ texto: 'Levar multímetro.', compartilhada: false });
  await userEvent.click(await screen.findByRole('button', { name: 'Compartilhar com a equipe' }));
  expect(await screen.findByText(/Compartilhada com a equipe/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Arquivar no histórico do chamado' }));
  expect(await screen.findByText('Nenhuma anotação ativa.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Arquivadas' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Desarquivar' }));
  expect(await screen.findByText('Nenhuma anotação arquivada.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ativas' }));
  expect(await screen.findByText(/Compartilhada com a equipe/)).toBeInTheDocument();
});
