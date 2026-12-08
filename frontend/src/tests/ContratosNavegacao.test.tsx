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
  abrir('/contratos?modalidade=CIVIL', ['CONTRATOS_GERENCIAR', 'ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'RELATORIOS_VISUALIZAR']);
  const civil = within(menu().getByRole('group', { name: 'Civil' }));
  const grupoCivil = within(civil.getByRole('group', { name: 'Administração' }));
  expect(grupoCivil.getByRole('link', { name: 'Contratos' })).toHaveAttribute('aria-current', 'page');
  expect(grupoCivil.getByRole('link', { name: 'Atas' })).toHaveAttribute('href', '/atas?modalidade=CIVIL');
  expect(menu().queryByRole('link', { name: 'Monitoramento de Contratos e Atas' })).toBeNull();
  expect(screen.getByRole('combobox', { name: 'Modalidade' })).toHaveValue('CIVIL');
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Contratos', 'Atas', 'Monitoramento', 'Relatórios']);

  await userEvent.click(secoes().getByRole('link', { name: 'Monitoramento' }));
  expect(screen.getByRole('heading', { name: 'Acompanhamento de Instrumentos' })).toBeVisible();
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('aria-current', 'page');
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('href', '/monitoramento?modalidade=CIVIL');
  await userEvent.click(secoes().getByRole('link', { name: 'Relatórios' }));
  expect(screen.getByRole('heading', { name: 'Painel do Relatório' })).toBeVisible();
  expect(secoes().getByRole('link', { name: 'Relatórios' })).toHaveAttribute('aria-current', 'page');
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).not.toHaveAttribute('aria-current');
});

it('mostra só o monitoramento no setor de quem pode acompanhar instrumentos', async () => {
  abrir('/monitoramento/atas/a1?modalidade=EQUIPAMENTO', ['MONITORAMENTO_CONTRATUAL_EDITAR']);
  const equipamentos = within(menu().getByRole('group', { name: 'Equipamentos' }));
  const contrato = within(equipamentos.getByRole('group', { name: 'Administração' }));
  expect(contrato.getAllByRole('link').map(link => link.textContent)).toEqual(['Monitoramento']);
  expect(contrato.getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('href', '/monitoramento?modalidade=EQUIPAMENTO');
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Monitoramento']);
  expect(menu().queryByRole('link', { name: 'Buscar chamados de equipamentos' })).toBeNull();

  await userEvent.click(menu().getByRole('button', { name: 'Expandir opções de Civil' }));
  const civil = within(menu().getByRole('group', { name: 'Civil' }));
  await userEvent.click(civil.getByRole('button', { name: 'Administração' }));
  await userEvent.click(civil.getByRole('link', { name: 'Monitoramento' }));
  expect(secoes().getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('href', '/monitoramento?modalidade=CIVIL');
});

it('oferece a seção de contratos ao técnico com permissão de consulta de chamados', () => {
  abrir('/contratos', ['CONTRATOS_CONSULTAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR']);
  expect(secoes().getAllByRole('link').map(link => link.textContent)).toEqual(['Contratos']);
});

it('preserva o acesso patrimonial enquanto o operador transita de Atas para Monitoramento', async () => {
  abrir('/atas', ['CONTRATOS_GERENCIAR', 'ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'RELATORIOS_VISUALIZAR']);
  const patrimonio = within(menu().getByRole('group', { name: 'Patrimônio' }));
  const administracao = within(patrimonio.getByRole('group', { name: 'Administração' }));
  expect(administracao.getAllByRole('link').map(link => link.textContent)).toEqual(['Atas', 'Monitoramento', 'Relatórios']);
  expect(administracao.getByRole('link', { name: 'Atas' })).toHaveAttribute('aria-current', 'page');
  await userEvent.click(administracao.getByRole('link', { name: 'Monitoramento' }));
  expect(administracao.getByRole('link', { name: 'Monitoramento' }))
    .toHaveAttribute('href', '/monitoramento?tipo=atas&modalidade=PATRIMONIO');
  expect(administracao.getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('aria-current', 'page');
  expect(secoes().queryByRole('link', { name: 'Contratos' })).toBeNull();
});

it('mantém a navegação interna fora da área do prestador', () => {
  abrir('/contratos?modalidade=EQUIPAMENTO', [], 'TERCEIRIZADA');
  expect(menu().queryByRole('link', { name: 'Contratos e Atas' })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Seções de Contratos e Atas' })).toBeNull();
});
