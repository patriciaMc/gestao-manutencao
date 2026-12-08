import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { Projetos } from '../pages/projetos/Projetos';
import { mockFetch } from './mock-fetch';

const unidade = { id: 'u1', nome: 'UBS de teste' };
const pba = { id: 'pba1', titulo: 'Planta aprovada', referencia: 'PBA 06', data: '2026-12-07' };
const itens = [
  { tipoEquipamento: { id: 'cadeira', codigo: '1', nome: 'Cadeira odontológica', categoria: { nome: 'Odontologia' } }, minimo: 1, aprovado: 2, inventario: 3 },
  { tipoEquipamento: { id: 'luz', codigo: '2', nome: 'Refletor', categoria: { nome: 'Periféricos' } }, minimo: 1, aprovado: 2, inventario: 0 },
  { tipoEquipamento: { id: 'longarina', codigo: '3', nome: 'Longarina', categoria: { nome: 'Mobiliário' } }, minimo: 2, aprovado: 4, inventario: 3 },
];

it('sinaliza sobras e faltas na consulta de inventário e permite filtrar sem editar itens', async () => {
  mockFetch({
    '/projetos/unidades/u1': { body: {
      ...unidade, documentosGestao: [pba], tiposSemPadrao: 0, padraoPba: { documento: pba, versao: 1, itens },
    } },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?unidade=u1']}><Projetos patrimonio /></MemoryRouter>);
  const tabela = within(await screen.findByRole('table', { name: 'Comparação da PBA com o inventário' }));
  expect(tabela.getByText('Acima do aprovado · +1')).toBeVisible();
  expect(tabela.getByText('Abaixo do mínimo · faltam 1')).toBeVisible();
  expect(tabela.getByText('Dentro do previsto')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Editar Quantitativos' })).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'excesso');
  expect(tabela.getByText('Cadeira odontológica')).toBeVisible();
  expect(tabela.queryByText('Longarina')).not.toBeInTheDocument();
});

it('abre a edição de quantitativos com a PBA referenciada e tipos do catálogo', async () => {
  mockFetch({
    '/projetos/unidades/u1': { body: { ...unidade, documentosGestao: [pba], tiposSemPadrao: 0, padraoPba: null } },
    '/projetos/catalogo': { body: itens.map(item => item.tipoEquipamento) },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/projetos?unidade=u1']}><Projetos /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: 'Cadastrar Quantitativos' }));
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'PBA Aprovada de Referência' }), 'pba1');
  await screen.findByRole('option', { name: 'Refletor · 2' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tipo de Item' }), 'luz');
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Item' }));
  expect(screen.getByRole('spinbutton', { name: 'Aprovado na PBA para Refletor' })).toBeRequired();
  expect(screen.getByRole('spinbutton', { name: 'Mínimo de Refletor' })).toHaveValue(null);
});

it('consulta a proposta por ambiente sem alterar os quantitativos aprovados da unidade', async () => {
  const chamadas = mockFetch({
    '/projetos/unidades/u1': { body: {
      ...unidade, documentosGestao: [pba], tiposSemPadrao: 0, padraoPba: { documento: pba, versao: 1, itens },
    } },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?unidade=u1']}><Projetos patrimonio /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('link', { name: 'Referência da Proposta' }));
  await userEvent.selectOptions(screen.getByLabelText('Ambiente da Proposta'), 'Consultório Odontológico');
  const proposta = within(screen.getByRole('table', { name: 'Quantitativos sugeridos por ambiente' }));
  const caneta = proposta.getByRole('row', { name: /Caneta de Alta Rotação/ });
  expect(within(caneta).getByRole('cell', { name: '12' })).toBeVisible();
  await userEvent.type(screen.getByLabelText('Buscar Item na Proposta'), 'baixa rotacao');
  expect(proposta.getByRole('row', { name: /Caneta de Baixa Rotação/ })).toBeVisible();
  expect(proposta.queryByRole('row', { name: /Caneta de Alta Rotação/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Comparação da PBA com o inventário' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Comparar com o Inventário' }));
  expect(await screen.findByText('Acima do aprovado · +1')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Unidade' })).toHaveValue('u1');
  expect(chamadas.some(chamada => chamada.init?.method === 'PUT')).toBe(false);
});

it('consulta a proposta sem selecionar uma unidade e explica a divergência das longarinas', async () => {
  const chamadas = mockFetch({});
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?visao=referencia']}><Projetos patrimonio /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent(/25 ambientes/);
  expect(screen.queryByRole('combobox', { name: 'Unidade' })).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText('Ambiente da Proposta'), 'Espera Externa');
  expect(screen.getByText(/9 a 12 assentos/)).toHaveTextContent('30 a 40 assentos');
  expect(chamadas).toHaveLength(0);
});

it('orienta o cadastro em Projetos quando a unidade ainda não tem quantitativos', async () => {
  mockFetch({
    '/projetos/unidades/u1': { body: { ...unidade, documentosGestao: [pba], tiposSemPadrao: 2, padraoPba: null } },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?unidade=u1']}>
    <Projetos patrimonio podeAcessarProjetos />
  </MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Quantitativos Pendentes' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Abrir em Projetos' })).toHaveAttribute('href', '/projetos?unidade=u1');
  expect(screen.getByText('2 tipos de item do inventário estão sem quantitativo cadastrado.')).toBeVisible();
});
