import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InventarioPainel, type ResumoInventario } from '../pages/InventarioPainel';
import { mockFetch } from './mock-fetch';
const filtros = { busca: '', unidadeId: '', categoriaId: '', tipoEquipamentoId: '', status: '' };
const resumo: ResumoInventario = { total: 26, ativos: 24, emManutencao: 2, unidades: 1, categorias: 1, familias: 1, porUnidade: [{ id: 'u', nome: 'UBSF Centro', quantidade: 26 }], porCategoria: [{ id: 'c', nome: 'Climatização', quantidade: 26 }], porFamilia: [{ id: 't', nome: 'Ar-condicionado', quantidade: 26 }], atualizadoEm: '2026-11-17T13:00:00Z' };
describe('Painel gerencial do inventário', () => {
  it('consulta critérios combinados, mostra total completo e permite filtrar pelos grupos', async () => {
    const chamadas = mockFetch({ '/equipamentos/painel': { body: resumo } });
    const selecionar = vi.fn();
    render(<InventarioPainel filtros={{ ...filtros, unidadeId: 'u', categoriaId: 'c', tipoEquipamentoId: 't', busca: 'Ar' }} selecionar={selecionar} />);
    await screen.findByText('itens correspondem à seleção atual.', { exact: false });
    expect(chamadas[0].url).toContain('busca=Ar&unidadeId=u&categoriaId=c&tipoEquipamentoId=t');
    await userEvent.click(within(screen.getByRole('region', { name: 'Itens por categoria' })).getByRole('button'));
    expect(selecionar).toHaveBeenCalledWith('categoriaId', 'c');
    expect(screen.getByText('24 ativos · 2 em manutenção')).toBeInTheDocument();
  });
  it('distingue falha de carregamento de resultado vazio e permite tentar outra vez', async () => {
    let falhar = true;
    mockFetch({ '/equipamentos/painel': () => falhar ? { status: 500, body: { mensagem: 'Falha temporária' } } : { body: { ...resumo, total: 0, porUnidade: [], porCategoria: [], porFamilia: [] } } });
    render(<InventarioPainel filtros={filtros} selecionar={() => undefined} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha temporária');
    falhar = false; await userEvent.click(screen.getByRole('button', { name: 'Atualizar Painel' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(await screen.findAllByText('Nenhum item nesta seleção.')).toHaveLength(3);
  });
});

it('combina os filtros visíveis da página e limpa o tipo de item ao trocar de categoria', async () => {
  const { App } = await import('../App');
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/inventario');
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'usuario', nome: 'Operador', perfil: 'OPERADOR', unidadeId: null } },
    '/equipamentos/painel': { body: resumo },
    '/equipamentos': { body: [] },
    '/unidades': { body: [{ id: 'u', nome: 'UBSF Centro' }] },
    '/categorias': { body: [{ id: 'c', nome: 'Climatização', tipos: [{ id: 't', nome: 'Ar-condicionado', categoriaId: 'c' }] }] },
  });
  render(<App />);
  await screen.findByRole('option', { name: 'Climatização' });
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por unidade' }), 'u');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por categoria' }), 'c');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por tipo de item' }), 't');
  await userEvent.type(screen.getByRole('textbox', { name: 'Buscar equipamentos' }), 'Ar');
  await waitFor(() => expect(chamadas.some(c => c.url.includes('/equipamentos/painel?busca=Ar&unidadeId=u&categoriaId=c&tipoEquipamentoId=t'))).toBe(true));
  expect(chamadas.some(c => c.url.endsWith('/equipamentos?busca=Ar&unidadeId=u&categoriaId=c&tipoEquipamentoId=t'))).toBe(true);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por categoria' }), '');
  expect(screen.getByRole('combobox', { name: 'Filtrar por tipo de item' })).toHaveValue('');
});

it('mostra o painel no relatório para quem tem permissão de consulta', async () => {
  const { App } = await import('../App');
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/relatorios/inventario');
  mockFetch({
    '/auth/me': { body: { id: 'gestor', nome: 'Gestor', perfil: 'OPERADOR', permissoes: ['RELATORIOS_VISUALIZAR'] } },
    '/equipamentos/painel': { body: resumo },
    '/equipamentos': { body: [] },
    '/unidades': { body: [] },
    '/categorias': { body: [] },
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Relatórios de Patrimônio' })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: 'Itens por Unidade' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Itens por categoria' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Itens por tipo de item' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Novo Equipamento' })).not.toBeInTheDocument();
});

it('mostra a lista e os filtros sem consultar o painel para o perfil Unidade', async () => {
  const { App } = await import('../App');
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/inventario');
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'unidade', nome: 'Unidade Teste', perfil: 'UNIDADE', unidadeId: 'u' } },
    '/equipamentos': { body: [] },
    '/unidades': { body: [] },
    '/categorias': { body: [] },
  });
  render(<App />);
  expect(await screen.findByRole('table', { name: 'Bens patrimoniais da seleção atual' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Filtrar por categoria' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Inventário em Números' })).not.toBeInTheDocument();
  expect(chamadas.some(({ url }) => url.includes('/equipamentos/painel'))).toBe(false);
});

it('agrupa os atalhos do Patrimônio e destaca a página atual', async () => {
  const { App } = await import('../App');
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/inventario');
  mockFetch({
    '/auth/me': { body: { id: 'op', nome: 'Operador', perfil: 'OPERADOR',
      permissoes: ['CONFIGURACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR'] } },
    '/equipamentos/painel': { body: resumo },
    '/equipamentos': { body: [] },
    '/unidades': { body: [] },
    '/categorias': { body: [] },
  });

  render(<App />);
  const patrimonio = within(await screen.findByRole('group', { name: 'Patrimônio' }));
  const inventario = within(patrimonio.getByRole('group', { name: 'Inventário' }));
  expect(inventario.getByRole('link', { name: 'Equipamentos' })).toHaveAttribute('aria-current', 'page');
  expect(inventario.getByRole('link', { name: 'Importar em Lote' })).toHaveAttribute('href', '/inventario/importar');
  expect(inventario.queryByRole('link', { name: 'Unidades' })).not.toBeInTheDocument();

  const cadastros = patrimonio.getByRole('button', { name: 'Cadastros' });
  expect(cadastros).toHaveAttribute('aria-expanded', 'false');
  cadastros.focus();
  await userEvent.keyboard('{Enter}');
  const atalhos = within(patrimonio.getByRole('group', { name: 'Cadastros' }));
  expect(atalhos.getByRole('link', { name: 'Unidades' })).toHaveAttribute('href', '/configuracoes/unidades');
  expect(atalhos.getByRole('link', { name: 'Catálogo Patrimonial' })).toHaveAttribute('href', '/configuracoes/itens');

  await userEvent.click(patrimonio.getByRole('button', { name: 'Solicitações' }));
  expect(patrimonio.getByRole('link', { name: 'Triagem' })).toHaveAttribute('href', '/solicitacoes/triagem');
  await userEvent.click(patrimonio.getByRole('button', { name: 'Administração' }));
  const administracao = within(patrimonio.getByRole('group', { name: 'Administração' }));
  expect(administracao.getByRole('link', { name: 'Atas' })).toHaveAttribute('href', '/atas');
  expect(administracao.getByRole('link', { name: 'Relatórios' })).toHaveAttribute('href', '/relatorios/inventario?visao=dashboard');
  localStorage.clear();
});

it('importa o CSV do e-Pública pela lista do Inventário com a permissão correspondente', async () => {
  const { App } = await import('../App');
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/inventario');
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'op', nome: 'Operador', perfil: 'OPERADOR', permissoes: ['INVENTARIO_GERENCIAR'] } },
    '/equipamentos/painel': { body: resumo },
    '/equipamentos': { body: [] },
    '/unidades': { body: [] },
    '/categorias': { body: [] },
    '/importacao/csv': { body: { importados: 1, conflitos: [] } },
  });
  const alerta = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
  try {
    render(<App />);
    const botao = await screen.findByRole('button', { name: 'Importar arquivo CSV' });
    const seletor = document.querySelector<HTMLInputElement>('#inventario-arquivo-csv')!;
    const abrir = vi.spyOn(seletor, 'click');
    await userEvent.click(botao);
    expect(abrir).toHaveBeenCalledOnce();
    const arquivo = new File(['tombamento,descricao,tipo_codigo,unidade,estado_conservacao\n1,Monitor,MON,UBS Centro,BOM'], 'inventario.csv', { type: 'text/csv' });
    await userEvent.upload(seletor, arquivo);
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Importação concluída: 1 equipamentos importados.'));
    const envio = chamadas.find(item => item.url.endsWith('/importacao/csv') && item.init?.method === 'POST');
    expect((envio?.init?.body as FormData).get('arquivo')).toEqual(arquivo);
  } finally {
    alerta.mockRestore();
    localStorage.clear();
  }
});
