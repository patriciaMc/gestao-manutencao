import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PrecoOrcamento } from '../pages/orcamentos/PrecoOrcamento';
import { lojaVazia, type RegistroOrcamento } from '../pages/orcamentos/dados';
import { mockFetch } from './mock-fetch';

const registro: RegistroOrcamento = {
  id: 'cotacao-1', manutencaoId: 'chamado-1', status: 'APROVADO', enviadoEm: '2026-12-08', enviadoPor: 'Prestador de teste',
  decisao: { indice: 0, parecer: 'Conferido', autor: 'Fiscal de teste', data: '2026-12-08' },
  manutencao: { id: 'chamado-1', numero: 1, titulo: 'Reparo', unidade: { nome: 'Unidade fictícia' } },
  dados: { descricao: 'Registro fictício', unidade: 'UN', quantidade: '1', justificativa: '',
    independentes: false, equivalentes: false, lojas: [{ ...lojaVazia(), preco: '120.91' }, lojaVazia(), lojaVazia()] },
};

it('registra o preço aprovado com código, vigência e referência no SEI', async () => {
  const atualizar = vi.fn();
  const chamadas = mockFetch({ '/orcamentos/cotacao-1/publicar-preco': { body: { id: 'referencia-1' } } });
  render(<PrecoOrcamento registro={registro} podePublicar atualizar={atualizar} />);
  fireEvent.click(screen.getByText('Registrar Preço no Contrato'));
  expect(screen.getByLabelText('Descrição do Item')).toHaveValue('Registro fictício');
  expect(screen.getByLabelText('Preço Unitário (R$)')).toHaveValue(120.91);
  fireEvent.change(screen.getByLabelText('Código do Orçamento'), { target: { value: 'ORC-01' } });
  fireEvent.change(screen.getByLabelText('Data de Publicação no SEI'), { target: { value: '2026-12-08' } });
  fireEvent.change(screen.getByLabelText('Referência do Comunicado SEI'), { target: { value: 'SEI FICTÍCIO' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar Preço' }));
  await waitFor(() => expect(atualizar).toHaveBeenCalledTimes(1));
  expect(JSON.parse(String(chamadas[0].init?.body))).toEqual({
    codigo: 'ORC-01', descricao: 'Registro fictício', unidade: 'UN', preco: 120.91,
    dataPublicacao: '2026-12-08', referenciaSei: 'SEI FICTÍCIO',
  });
});

it('mostra a vigência publicada ao prestador sem oferecer alteração', () => {
  const publicada = { ...registro, tabelaPublicada: {
    id: 'referencia', dataBase: '2026-12-08', validaAte: '2027-03-07', referenciaSei: 'SEI FICTÍCIO',
    itens: [{ codigo: 'ORC-01', descricao: 'Registro fictício', unidade: 'UN', preco: 120.91 }],
  } };
  const { rerender } = render(<PrecoOrcamento registro={registro} podePublicar={false} atualizar={vi.fn()} />);
  expect(screen.queryByText('Registrar Preço no Contrato')).not.toBeInTheDocument();
  rerender(<PrecoOrcamento registro={publicada} podePublicar={false} atualizar={vi.fn()} />);
  expect(screen.getByText('Vigência de 08/12/2026 a 07/03/2027 · Comunicado SEI FICTÍCIO')).toBeVisible();
});
