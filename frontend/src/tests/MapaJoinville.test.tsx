import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MapaJoinville } from '../pages/relatorios/MapaJoinville';
import { mockFetch } from './mock-fetch';

const unidades = [
  { id: 'u1', nome: 'UBS Sul', tipo: 'UBSF', distrito: 'Sul', localizacao: { latitude: -26.25, longitude: -48.89 } },
  { id: 'u2', nome: 'UBS Norte', tipo: 'UBSF', distrito: 'Norte', localizacao: null },
];
const chamado = {
  id: 'chamado', numero: 41, titulo: 'Reparo da tomada', status: 'EM_EXECUCAO', tipo: 'CIVIL', equipamento: 'Consultório',
  setor: 'Consultório', categoria: 'Elétrica', custoFinal: 100, criadoEm: '2026-12-01T12:00:00Z',
  dataConclusao: null, slaVenceEm: '2022-01-02T00:00:00Z',
};
const segundoChamado = {
  ...chamado, id: 'outro', numero: 42, titulo: 'Troca de vedação', categoria: 'Hidráulica', custoFinal: null,
  slaVenceEm: null, status: 'CONCLUIDA', dataConclusao: '2026-12-02T12:00:00Z',
};

describe('Detalhamento gerencial no mapa', () => {
  it('abre pelo marcador, filtra pelo gráfico e aprofunda a comparação até o chamado', async () => {
    const consultas = mockFetch({
      '/unidades': { body: unidades },
      '/relatorios/manutencoes/mapa': { body: [{ unidadeId: 'u1', quantidade: 2, concluidos: 1, custo: 100 }] },
      '/relatorios/manutencoes': { body: { itens: [chamado, segundoChamado], truncado: false } },
    });
    render(<MemoryRouter initialEntries={['/relatorios/manutencao-civil?visao=mapa']}><MapaJoinville modalidade="CIVIL" /></MemoryRouter>);
    const ponto = await screen.findByRole('button', { name: 'UBS Sul, 2 chamados' });
    expect(consultas.some(({ url }) => url.includes('exportar=true'))).toBe(false);
    await userEvent.click(ponto);
    expect(await screen.findByRole('heading', { name: 'UBS Sul' })).toHaveFocus();
    expect(consultas.some(({ url }) => url.includes('unidadeId=u1&tipoManutencao=CIVIL&exportar=true'))).toBe(true);
    const categorias = await screen.findByRole('region', { name: 'Por Categoria' });
    await userEvent.click(within(categorias).getByRole('button', { name: /Elétrica/ }));
    expect(screen.getByRole('status')).toHaveTextContent('1 de 2');
    await userEvent.click(screen.getByRole('button', { name: 'Comparar Grupos' }));
    await userEvent.click(screen.getByRole('button', { name: 'Elétrica' }));
    expect(screen.getByRole('link', { name: 'MAN-0041' })).toHaveAttribute('href', '/manutencoes/chamado');
    expect(screen.queryByRole('link', { name: 'MAN-0042' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar Detalhes' }));
    expect(screen.queryByRole('heading', { name: 'UBS Sul' })).not.toBeInTheDocument();
    expect(ponto).toHaveFocus();
  });

  it('abre uma unidade sem ponto e mostra a conservação e o patrimônio na lista', async () => {
    mockFetch({
      '/unidades': { body: unidades },
      '/equipamentos/painel': { body: { porUnidade: [{ id: 'u2', quantidade: 1 }] } },
      '/equipamentos/relatorio-unidade': { body: { itens: [{
        id: 'bem', tombamento: 'P-18', descricao: 'Autoclave', status: 'ATIVO', estadoConservacao: 'REGULAR',
        dataAquisicao: '2026-06-05T00:00:00Z', valorAquisicao: 1500, emendaParlamentar: true,
        tipoEquipamento: { nome: 'Autoclave', categoria: { nome: 'Esterilização' } },
      }], truncado: false } },
    });
    render(<MemoryRouter><MapaJoinville /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /UBS Norte Sem ponto no mapa/ }));
    expect(await screen.findByRole('region', { name: 'Por Conservação' })).toHaveTextContent('Regular');
    await userEvent.click(screen.getByRole('button', { name: 'Registros' }));
    expect(screen.getByRole('link', { name: 'P-18' })).toHaveAttribute('href', '/inventario/bem');
    expect(screen.getByRole('table')).toHaveTextContent('05/06/2026');
  });
});
