import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ContratosLayout, FiltroModalidadeContratual } from '../components/ContratosLayout';
import { Layout } from '../components/Layout';
import type { Permissao } from '../utils/permissoes';

const sessao = vi.hoisted(() => ({ permissoes: [] as Permissao[], perfil: 'OPERADOR' }));
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ usuario: { id: 'u1', nome: 'Operador de Teste', ...sessao } }),
}));
vi.mock('../hooks/useConversas', () => ({ useConversas: () => ({}), useNaoLidas: () => 0 }));

function abrir(caminho: string, permissoes: Permissao[], perfil = 'OPERADOR') {
  sessao.perfil = perfil;
  sessao.permissoes = permissoes;
  render(<MemoryRouter initialEntries={[caminho]}>
    <Routes>
      <Route element={<Layout />}>
        <Route element={<ContratosLayout />}>
          <Route path="/contratos/*" element={<FiltroModalidadeContratual />} />
          <Route path="/atas" element={<FiltroModalidadeContratual atas />} />
          <Route path="/monitoramento/*" element={<h2>Acompanhamento de Instrumentos</h2>} />
          <Route path="/relatorios/:relatorio" element={<h2>Painel do Relatório</h2>} />
        </Route>
      </Route>
    </Routes>
  </MemoryRouter>);
}

const menu = () => within(screen.getByRole('navigation', { name: 'Navegação principal' }));
const secoes = () => within(screen.getByRole('navigation', { name: 'Seções de Contratos e Atas' }));

it('mantém um módulo ativo ao alternar entre monitoramento e relatórios', async () => {
  abrir('/contratos?modalidade=CIVIL', ['CONTRATOS_GERENCIAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR']);
  expect(menu().getByRole('link', { name: 'Contratos e Atas' })).toHaveAttribute('aria-current', 'location');
  expect(menu().queryByRole('link', { name: 'Monitoramento de Contratos e Atas' })).toBeNull();
  expect(screen.getByRole('combobox', { name: 'Modalidade' })).toHaveValue('CIVIL');
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Contratos', 'Atas', 'Monitoramento', 'Relatórios']);

  await userEvent.click(secoes().getByRole('link', { name: 'Monitoramento' }));
  expect(screen.getByRole('heading', { name: 'Acompanhamento de Instrumentos' })).toBeVisible();
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('aria-current', 'page');
  await userEvent.click(secoes().getByRole('link', { name: 'Relatórios' }));
  expect(screen.getByRole('heading', { name: 'Painel do Relatório' })).toBeVisible();
  expect(secoes().getByRole('link', { name: 'Relatórios' })).toHaveAttribute('aria-current', 'page');
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).not.toHaveAttribute('aria-current');
});

it('dá entrada direta ao monitoramento para quem só tem a função de acompanhar instrumentos', () => {
  abrir('/monitoramento/atas/a1', ['MONITORAMENTO_CONTRATUAL_EDITAR']);
  expect(menu().getByRole('link', { name: 'Contratos e Atas' })).toHaveAttribute('href', '/monitoramento');
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Monitoramento']);
});

it('oferece a seção de contratos ao técnico com permissão de consulta de chamados', () => {
  abrir('/contratos', ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR']);
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Contratos']);
});

it('mantém a navegação interna fora da área do prestador', () => {
  abrir('/contratos?modalidade=EQUIPAMENTO', [], 'TERCEIRIZADA');
  expect(menu().queryByRole('link', { name: 'Contratos e Atas' })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Seções de Contratos e Atas' })).toBeNull();
});
