import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

it('consulta a medição de equipamentos no contrato selecionado', async () => {
  localStorage.setItem('sgp_token', 'sessao-teste');
  window.history.replaceState(null, '', '/medicao/equipamentos?contratoId=cont-1');
  const contrato = { id: 'cont-1', numero: 'EQ-01', prestador: { nome: 'Prestador de teste' } };
  const chamado = { id: 'm1', numero: 33, titulo: 'Revisão da autoclave', tipo: 'EQUIPAMENTO', status: 'CONCLUIDA',
    custoFinal: '125.50', unidade: { id: 'u1', nome: 'UBS Centro' }, contrato };
  mockFetch({
    '/auth/me': { body: { id: 'op', nome: 'Fiscal', perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_CONFERIR'] } },
    '/manutencoes?tipo=EQUIPAMENTO': { body: [chamado,
      { ...chamado, id: 'm2', titulo: 'Chamado de outro contrato', contrato: { ...contrato, id: 'cont-2' } },
      { ...chamado, id: 'm3', titulo: 'Chamado em execução', status: 'EM_EXECUCAO' },
    ] },
  });
  render(<App />);
  const link = await screen.findByRole('link', { name: /MAN-0033.*Revisão da autoclave/ });
  expect(link).toHaveAttribute('href', '/manutencoes/m1');
  expect(screen.queryByText(/Chamado de outro contrato|Chamado em execução/)).not.toBeInTheDocument();
});
