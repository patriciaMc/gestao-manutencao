import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

function autenticarComo(perfil: string) {
  localStorage.setItem('sgp_token', 'token-teste');
  return {
    '/auth/me': {
      body: {
        id: '1',
        nome: 'Usuária Teste',
        email: 'teste@joinville.sc.gov.br',
        matricula: '10003',
        perfil,
        unidadeId: null,
        unidadeNome: null,
      },
    },
  };
}

const rotasBase = {
  '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro' }] },
  '/categorias': {
    body: [{ id: 'c1', nome: 'Mobiliário', tipos: [
      { id: 't1', nome: 'Cadeira', codigo: 'CAD-1', nomesAlternativos: ['Assento de teste'] },
      { id: 't2', nome: 'Banco de Teste', codigo: '' },
    ] }],
  },
  '/dashboard/alertas': { body: [] },
};

function abrirCadastro() {
  window.history.replaceState(null, '', '/inventario/novo');
  render(<App />);
}

describe('Novo equipamento (UC02)', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('abre uma página própria, cadastra e volta ao inventário com confirmação', async () => {
    const chamadas = mockFetch({
      ...autenticarComo('OPERADOR'),
      ...rotasBase,
      '/equipamentos': (init) =>
        init?.method === 'POST' ? { status: 201, body: { id: 'eq-9' } } : { body: [] },
    });
    abrirCadastro();
    expect(await screen.findByRole('heading', { name: 'Novo Equipamento' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const cadastrar = screen.getByRole('button', { name: 'Salvar' });
    expect(cadastrar).toBeDisabled();

    await waitFor(() => expect(screen.getByLabelText(/unidade de destino/i)).toBeEnabled());
    expect(screen.getByRole('option', { name: 'Banco de Teste' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/número de tombamento/i), '999/2026');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar opções de Tipo de Equipamento' }), 'Assento de teste');
    expect(screen.getByRole('option', { name: 'Cadeira (CAD-1)' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tipo de Equipamento' }), 't1');
    await userEvent.selectOptions(screen.getByLabelText(/unidade de destino/i), 'u1');
    await userEvent.type(screen.getByLabelText('Valor de Aquisição (R$)'), '1500.25');
    await userEvent.click(cadastrar);

    expect(await screen.findByRole('heading', { name: 'Inventário' })).toBeInTheDocument();

    const post = chamadas.find((c) => c.init?.method === 'POST');
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      tombamento: '999/2026',
      tipoEquipamentoId: 't1',
      unidadeId: 'u1',
      dataAquisicao: null,
      valorAquisicao: 1500.25,
    });
  });

  it('mostra o erro da API e permanece na página', async () => {
    mockFetch({
      ...autenticarComo('OPERADOR'),
      ...rotasBase,
      '/equipamentos': (init) =>
        init?.method === 'POST'
          ? { status: 409, body: { mensagem: 'Tombamento já cadastrado.' } }
          : { body: [] },
    });
    abrirCadastro();
    await screen.findByRole('heading', { name: 'Novo Equipamento' });
    await waitFor(() => expect(screen.getByLabelText(/unidade de destino/i)).toBeEnabled());
    await userEvent.type(screen.getByLabelText(/número de tombamento/i), '1/2026');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tipo de Equipamento' }), 't1');
    await userEvent.selectOptions(screen.getByLabelText(/unidade de destino/i), 'u1');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Tombamento já cadastrado.'));
    expect(screen.getByRole('heading', { name: 'Novo Equipamento' })).toBeInTheDocument();
  });
});
