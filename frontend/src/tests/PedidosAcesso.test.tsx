import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('permite solicitar o perfil de prestador a partir de uma conta sem acesso', async () => {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitar-perfil');
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'solicitante', nome: 'Conta de Teste', email: 'teste@example.org', perfil: 'SEM_ACESSO' } },
    '/pedidos-acesso': (init) => init?.method === 'POST' ? { status: 201, body: {} } : {
      body: { catalogo: [{ area: 'Prestador', funcoes: [{ id: 'PRESTADOR', nome: 'Prestador', campos: ['empresa', 'contrato'] }] }], pedidos: [] },
    },
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Solicitar Perfil de Acesso' })).toBeVisible();
  await userEvent.selectOptions(await screen.findByLabelText('Área'), 'Prestador');
  expect(screen.getByLabelText('Perfil Solicitado')).toHaveValue('PRESTADOR');
  await userEvent.type(screen.getByLabelText('Empresa Prestadora'), 'Empresa teste');
  await userEvent.type(screen.getByLabelText('Número do Contrato'), '123/26');
  await userEvent.type(screen.getByLabelText('Justificativa'), 'Acompanhar chamados');
  await userEvent.click(screen.getByRole('button', { name: 'Enviar Solicitação' }));
  await waitFor(() => expect(chamadas.some(({ init }) => init?.method === 'POST')).toBe(true));
  expect(JSON.parse(String(chamadas.find(({ init }) => init?.method === 'POST')?.init?.body))).toEqual({
    funcao: 'PRESTADOR', empresa: 'Empresa teste', contrato: '123/26', justificativa: 'Acompanhar chamados',
  });
  expect(await screen.findByText('Solicitação enviada para análise.')).toBeVisible();
});
