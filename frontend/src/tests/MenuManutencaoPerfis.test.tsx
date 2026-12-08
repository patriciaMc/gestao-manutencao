import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

function abrir(rota: string) {
  const chamadas = mockFetch({
    '/auth/me': { body: {
      id: 'operador', nome: 'Operador de Teste', perfil: 'OPERADOR', email: 'operador@example.org', unidadeId: null,
    } },
    '/usuarios': { body: [] },
    '/unidades': { body: [
      { id: 'galpao-ativo', nome: 'Galpão de Teste', tipo: 'GALPAO', ativo: true },
      { id: 'galpao-inativo', nome: 'Galpão Desativado', tipo: 'GALPAO', ativo: false },
      { id: 'unidade', nome: 'Unidade de Teste', tipo: 'UBSF', ativo: true },
    ] },
    '/prestadores': { body: [] },
    '/solicitacoes': { body: [] },
    '/manutencoes': { body: [] },
    '/medicao': { body: [] },
  });
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', rota);
  render(<App />);
  return chamadas;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('Menu de Manutenção e modelos de acesso', () => {
  it.each(['civil', 'equipamentos'])('organiza a navegação de %s e abre o grupo da rota atual', async modalidade => {
    abrir(`/medicao/${modalidade}`);
    const menu = within(await screen.findByRole('group', { name: 'Submódulos de Manutenção' }));
    const grupo = menu.getByRole('group', { name: 'Orçamentos e Medição' });
    expect(within(grupo).getByRole('link', { name: 'Medição' })).toHaveAttribute('aria-current', 'page');
    expect(menu.getByRole('button', { name: 'Planejamento' })).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(menu.getByRole('button', { name: 'Planejamento' }));
    expect(menu.getByRole('group', { name: 'Planejamento' })).toHaveTextContent('Agenda de Visitas');
    expect(menu.getByRole('group', { name: 'Chamados' })).toHaveTextContent('Triagem');
  });

  it('ajusta as permissões iniciais de um modelo de triagem', async () => {
    const chamadas = abrir('/configuracoes/usuarios/novo');
    const email = await screen.findByLabelText('E-mail');
    await waitFor(() => expect(email).toBeEnabled());
    await userEvent.type(email, 'triagem@example.org');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'TRIAGEM_EQUIPAMENTOS');
    await userEvent.click(screen.getByText('Manutenção · Chamados'));
    expect(screen.getByRole('checkbox', { name: 'Abrir Chamados' })).toBeChecked();
    await userEvent.click(screen.getByText('Conversas', { selector: 'summary strong' }));
    expect(screen.getByRole('checkbox', { name: 'Receber Mensagens de Manutenção Civil' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Abrir Chamados' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      const envio = chamadas.find(chamada => chamada.url.endsWith('/usuarios') && chamada.init?.method === 'POST');
      expect(envio).toBeDefined();
      expect(JSON.parse(String(envio?.init?.body))).toMatchObject({
        perfil: 'OPERADOR', tipoConta: 'TRIAGEM_EQUIPAMENTOS',
        permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'CONVERSAS_EQUIPAMENTOS_RECEBER'],
      });
    });
  });

  it('permite vincular o Operador de Galpão apenas a um galpão ativo', async () => {
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    await userEvent.selectOptions(perfil, 'GALPAO');
    const campo = within(screen.getByLabelText('Galpão', { exact: true }));
    expect(campo.getByRole('option', { name: 'Galpão de Teste' })).toBeInTheDocument();
    expect(campo.queryByRole('option', { name: 'Galpão Desativado' })).not.toBeInTheDocument();
    expect(campo.queryByRole('option', { name: 'Unidade de Teste' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Permissões de Acesso' })).not.toBeInTheDocument();
  });
});
