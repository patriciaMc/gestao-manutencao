import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SinapiMaisUsados } from '../components/SinapiMaisUsados';
import { MedicaoPrestador } from '../pages/MedicaoPrestador';
import { mockFetch } from './mock-fetch';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ usuario: { id: 'u', prestadorId: 'p', perfil: 'TERCEIRIZADA' } }),
}));

const atual = { id: 'item-atual', codigo: '88', descricao: 'Adaptador atualizado', tipo: 'INSUMO',
  unidade: 'UN', referencia: 'atual', tabelaPreco: { origem: 'SINAPI', nome: 'Tabela atual' } } as const;
const favorito = { codigo: '88', descricao: 'Adaptador antigo' };
const rotaFavoritos = '/sinapi/favoritos?contratoId=c';
const rotaCodigo = '/sinapi?manutencaoId=m&codigo=88&origem=SINAPI';

afterEach(() => localStorage.clear());

it('cadastra um código a partir do menu Medição sem precisar abrir um chamado', async () => {
  let salvo = false;
  const chamadas = mockFetch({
    '/medicao-prestador': { body: { empresa: { nome: 'Empresa teste' }, chamados: [], medicoes: [] } },
    '/contratos': { body: [{ id: 'c', numero: 'C-01', itens: [{ modalidade: 'CIVIL' }] }] },
    '/sinapi?contratoId=c&busca=88&origem=SINAPI': { body: [atual] },
    [rotaFavoritos]: () => ({ body: salvo ? [atual] : [] }),
    '/sinapi/favoritos': () => { salvo = true; return { body: atual }; },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador']}><MedicaoPrestador /></MemoryRouter>);
  await userEvent.click(screen.getByRole('link', { name: 'Cadastrar Códigos SINAPI Mais Usados' }));
  await userEvent.type(await screen.findByRole('combobox', { name: 'Código ou Descrição' }), '88');
  await userEvent.click(await screen.findByRole('option', { name: /88.*Adaptador/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Cadastrar Código Selecionado' }));
  expect(await screen.findByText('Código 88 salvo no contrato.')).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Remover Código 88' })).toBeVisible();
  const gravacao = chamadas.find(c => c.init?.method === 'PUT');
  expect(JSON.parse(String(gravacao?.init?.body))).toEqual({ contratoId: 'c', itemId: 'item-atual' });
});

it('resolve código salvo no catálogo atual do chamado em vez de reutilizar preço antigo', async () => {
  mockFetch({ [rotaFavoritos]: { body: [favorito] }, [rotaCodigo]: { body: [atual] } });
  const selecionar = vi.fn();
  render(<SinapiMaisUsados chamadoId="m" contratoId="c" contrato="C-01" selecionar={selecionar} />);
  await userEvent.click(screen.getByRole('button', { name: 'Consultar Códigos Mais Usados' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Usar Código 88' }));
  expect(selecionar).toHaveBeenCalledWith(atual);
});

it('não escolhe uma referência automaticamente quando duas tabelas vigentes possuem o código', async () => {
  mockFetch({ [rotaFavoritos]: { body: [favorito] }, [rotaCodigo]: { body: [atual, { ...atual, id: 'outra-tabela' }] } });
  const selecionar = vi.fn();
  render(<SinapiMaisUsados chamadoId="m" contratoId="c" contrato="C-01" selecionar={selecionar} />);
  await userEvent.click(screen.getByRole('button', { name: 'Consultar Códigos Mais Usados' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Usar Código 88' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Há mais de uma referência vigente');
  expect(selecionar).not.toHaveBeenCalled();
});
