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
  const tabela = within(await screen.findByRole('table'));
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
