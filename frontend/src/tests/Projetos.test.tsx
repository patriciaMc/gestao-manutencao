import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { App } from '../App';
import { Projetos } from '../pages/projetos/Projetos';
import { mockFetch } from './mock-fetch';

const unidade = { id: 'u1', nome: 'UBS de teste' };
const pba = { id: 'pba1', titulo: 'Planta aprovada', referencia: 'PBA 06', data: '2026-12-07' };
const itens = [
  { tipoEquipamento: { id: 'cadeira', codigo: '1', nome: 'Cadeira odontológica', categoria: { nome: 'Odontologia' } }, minimo: 1, aprovado: 2, inventario: 3 },
  { tipoEquipamento: { id: 'luz', codigo: '2', nome: 'Refletor', categoria: { nome: 'Periféricos' } }, minimo: 1, aprovado: 2, inventario: 0 },
  { tipoEquipamento: { id: 'longarina', codigo: '3', nome: 'Longarina', categoria: { nome: 'Mobiliário' } }, minimo: 2, aprovado: 4, inventario: 3 },
];
const comparacao = itens.map(({ aprovado, ...item }) => ({ ...item, maximo: null, planta: aprovado }));
const pbaCompleta = { documento: pba, completo: true, legado: false, totalSetores: 1, setoresConferidos: 1 };

afterEach(() => localStorage.clear());

function simularOperador(permissoes: string[]) {
  localStorage.setItem('sgp_token', 'token-teste');
  return mockFetch({
    '/auth/me': { body: { id: 'operador', nome: 'Operador de Teste', perfil: 'OPERADOR', permissoes } },
    '/conversas': { body: [] },
    '/projetos/unidades/u1/conferencia-setores': { body: { setores: [], inventario: [], documentosGestao: [], chamados: [] } },
    '/projetos/unidades/u1': { body: { ...unidade, documentosGestao: [pba], padraoPba: null } },
    '/unidades/u1/gestao': { body: { ...unidade, tipo: 'UBSF', dadosGestao: null, setores: [], documentosGestao: [] } },
    '/unidades': { body: [unidade] },
  });
}

it('abre o endereço antigo de PBA em Projetos e conserva a unidade ao voltar para os dados', async () => {
  window.history.replaceState(null, '', '/projetos/pbas?unidade=u1#historico');
  simularOperador(['PROJETOS_GERENCIAR']);
  render(<App />);

  const titulo = await screen.findByRole('heading', { name: 'Gestão de Informações das Unidades' });
  const navegacao = within(await within(titulo.closest('header')!).findByRole('navigation', { name: 'Seções da Gestão de Informações' }));
  expect(location.pathname).toBe('/manutencao/unidades/projetos/pbas');
  expect(location.search).toBe('?unidade=u1');
  expect(location.hash).toBe('#historico');
  expect(navegacao.getByRole('link', { name: 'Projetos' })).toHaveAttribute('aria-current', 'page');
  const lateral = within(screen.getByRole('navigation', { name: 'Navegação principal' }));
  expect(lateral.getByRole('link', { name: 'Gestão de Informações das Unidades' })).toHaveAttribute('aria-current', 'page');
  expect(lateral.queryByRole('link', { name: 'Projetos' })).not.toBeInTheDocument();
  await userEvent.click(navegacao.getByRole('link', { name: 'Dados das Unidades' }));
  expect(await screen.findByRole('heading', { name: unidade.nome })).toBeVisible();
  const secoes = within(screen.getByRole('navigation', { name: 'Seções da Gestão de Informações' }));
  expect(secoes.getByRole('link', { name: 'Dados das Unidades' })).toHaveAttribute('aria-current', 'page');
  expect(secoes.getByRole('link', { name: 'Projetos' })).toHaveAttribute('href', '/manutencao/unidades/projetos?unidade=u1');
  await userEvent.click(secoes.getByRole('link', { name: 'Projetos' }));
  expect(await screen.findByRole('combobox', { name: 'Unidade' })).toHaveValue('u1');
});

it('preserva a ficha para o Patrimônio e restringe o acesso direto a Projetos', async () => {
  window.history.replaceState(null, '', '/manutencao/unidades/projetos?unidade=u1');
  const chamadas = simularOperador(['INVENTARIO_GERENCIAR']);
  render(<App />);

  const acesso = await screen.findByRole('link', { name: 'Gestão de Informações das Unidades' });
  expect(location.pathname).toBe('/');
  await userEvent.click(acesso);
  expect(await screen.findByRole('heading', { name: 'Unidades Cadastradas' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Projetos' })).not.toBeInTheDocument();
  expect(chamadas.some(({ url }) => url.includes('/projetos/'))).toBe(false);
});

it('sinaliza sobras e faltas na consulta de inventário e permite filtrar sem editar itens', async () => {
  mockFetch({
    '/projetos/unidades/u1': { body: {
      ...unidade, documentosGestao: [pba], comparacao, pba: pbaCompleta,
    } },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?unidade=u1']}><Projetos patrimonio /></MemoryRouter>);
  const tabela = within(await screen.findByRole('table', { name: 'Comparação da padronização, PBA e inventário' }));
  expect(tabela.getByText('1 acima da PBA')).toBeVisible();
  expect(tabela.getByText('Abaixo do mínimo · faltam 1')).toBeVisible();
  expect(tabela.getByText('Dentro do Padrão')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Editar Quantitativos' })).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'excesso');
  expect(tabela.getByText('Cadeira odontológica')).toBeVisible();
  expect(tabela.queryByText('Longarina')).not.toBeInTheDocument();
});

it('mostra o progresso da conferência e soma só o excedente com quantitativo aprovado', async () => {
  const setor = { nomeLevantamento: null, ambienteReferencia: null, versaoPba: 1, processoSeiPba: null, chamadoPlacaPbaId: null };
  const [cadeira, refletor, longarina] = itens.map(item => item.tipoEquipamento);
  mockFetch({
    '/projetos/unidades/u1/conferencia-setores': { body: {
      ...unidade, documentosGestao: [pba], chamados: [],
      setores: [
        { ...setor, id: 's1', nome: 'Consultório', pbaOficial: pba, itensPba: [
          { tipoEquipamento: cadeira, quantidade: 2, itemReferencia: null },
          { tipoEquipamento: refletor, quantidade: 5, itemReferencia: null },
        ] },
        { ...setor, id: 's2', nome: 'Recepção', pbaOficial: null, itensPba: [] },
        { ...setor, id: 's3', nome: 'Almoxarifado', pbaOficial: pba, itensPba: [
          { tipoEquipamento: cadeira, quantidade: 0, itemReferencia: null },
        ] },
      ],
      inventario: [
        { setorId: 's1', tipoEquipamento: cadeira, quantidade: 5 },
        { setorId: 's1', tipoEquipamento: longarina, quantidade: 8 },
        { setorId: 's2', tipoEquipamento: cadeira, quantidade: 6 },
        { setorId: 's3', tipoEquipamento: cadeira, quantidade: 1 },
        { setorId: null, tipoEquipamento: cadeira, quantidade: 7 },
      ],
    } },
    '/projetos/unidades/u1': { body: { ...unidade, documentosGestao: [pba], padraoPba: null, tiposSemPadrao: 0 } },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/inventario/padronizacao?unidade=u1']}><Projetos patrimonio /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('link', { name: 'Conferência e Excedentes' }));
  const tabela = within(await screen.findByRole('table', { name: 'Padronização por Setor' }));
  const resumo = screen.getByLabelText('Resumo da Conferência');
  expect(within(resumo).getByText('Setores Conferidos').nextElementSibling).toHaveTextContent('2');
  expect(within(resumo).getByText('Setores Pendentes').nextElementSibling).toHaveTextContent('1');
  expect(within(resumo).getByText('Bens Excedentes').nextElementSibling).toHaveTextContent('4');
  expect(screen.getByText(/7 bens sem setor vinculado/)).toBeVisible();
  expect(tabela.getByRole('row', { name: /Recepção.*Pendente de Conferência/ })).toBeVisible();
  expect(tabela.getByRole('row', { name: /Consultório.*Conferido por Projetos/ })).toBeVisible();
  expect(tabela.getAllByRole('row', { name: /Cadeira odontológica/ }).map(linha =>
    within(linha).getAllByRole('cell').at(-1)?.textContent)).toEqual(['3', '—', '1']);
  expect(tabela.getByText('Sem Quantitativo na PBA')).toBeVisible();
  const filtro = screen.getByRole('combobox', { name: 'Situação da Conferência' });
  await userEvent.selectOptions(filtro, 'pendentes');
  expect(tabela.getByRole('row', { name: /Recepção.*Pendente de Conferência/ })).toBeVisible();
  expect(tabela.queryByText('Consultório')).not.toBeInTheDocument();
  await userEvent.selectOptions(filtro, 'excedentes');
  expect(tabela.getAllByRole('rowheader', { name: 'Cadeira odontológica' })).toHaveLength(2);
  expect(tabela.queryByText('Refletor')).not.toBeInTheDocument();
  expect(tabela.queryByText('Longarina')).not.toBeInTheDocument();
  expect(tabela.queryByText('Recepção')).not.toBeInTheDocument();
});

it('traz tipos do inventário para preencher a planta por setor e exige digitar as quantidades', async () => {
  const cadeira = itens[0].tipoEquipamento;
  const chamadas = mockFetch({
    '/projetos/unidades/u1/setores/s1/pba': { status: 204, body: null },
    '/projetos/unidades/u1/conferencia-setores': { body: { ...unidade, documentosGestao: [pba], chamados: [],
      setores: [{ id: 's1', nome: 'Consultório', pbaOficial: null, versaoPba: 0, itensPba: [] }],
      inventario: [{ setorId: 's1', tipoEquipamento: cadeira, quantidade: 3 }] } },
    '/projetos/catalogo': { body: itens.map(item => item.tipoEquipamento) },
    '/unidades': { body: [unidade] },
  });
  render(<MemoryRouter initialEntries={['/manutencao/unidades/projetos?unidade=u1']}><Projetos /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: 'Preencher Consultório' }));
  await userEvent.click(screen.getByRole('button', { name: 'Trazer Itens do Inventário do Setor (1)' }));
  const campo = screen.getByRole('spinbutton', { name: 'Quantidade de Cadeira odontológica' });
  expect(campo).toBeRequired();
  expect(campo).toHaveValue(null);
  await userEvent.type(campo, '2');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar Conferência' }));
  expect(await screen.findByText('Itens de Consultório salvos.')).toBeVisible();
  const envio = chamadas.find(({ init }) => init?.method === 'PUT')!;
  expect(JSON.parse(String(envio.init?.body))).toMatchObject({ documentoId: 'pba1',
    itens: [{ tipoEquipamentoId: 'cadeira', quantidade: 2 }] });
});

it('o gestor define o padrão mesmo sem PBA e exclui os valores da planta do envio', async () => {
  window.history.replaceState(null, '', '/inventario/padronizacao?unidade=u1');
  localStorage.setItem('sgp_token', 'token-teste');
  const chamadas = mockFetch({
    '/auth/me': { body: { id: 'gestor', nome: 'Gestor de Teste', perfil: 'OPERADOR', permissoes: ['PADRONIZACAO_GERENCIAR'] } },
    '/projetos/unidades/u1/padronizacao': { status: 204, body: null },
    '/projetos/unidades/u1': { body: { ...unidade, documentosGestao: [], comparacao: [] } },
    '/projetos/catalogo': { body: itens.map(item => item.tipoEquipamento) },
    '/unidades': { body: [unidade] },
  });
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: 'Definir Padronização' }));
  await screen.findByRole('option', { name: 'Refletor · 2' });
  await userEvent.selectOptions(screen.getByLabelText('Tipo de Item'), 'luz');
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Item' }));
  await userEvent.type(screen.getByRole('spinbutton', { name: 'Mínimo de Refletor' }), '2');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar Padronização' }));
  expect(await screen.findByText('Padronização salva.')).toBeVisible();
  const envio = chamadas.find(({ init }) => init?.method === 'PUT')!;
  expect(JSON.parse(String(envio.init?.body))).toEqual({ versao: 0, itens: [{ tipoEquipamentoId: 'luz', minimo: 2, maximo: null }] });
});

it('consulta a proposta por ambiente sem alterar os quantitativos aprovados da unidade', async () => {
  const chamadas = mockFetch({
    '/projetos/unidades/u1': { body: {
      ...unidade, documentosGestao: [pba], comparacao, pba: pbaCompleta,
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
  expect(screen.queryByRole('table', { name: 'Comparação da padronização, PBA e inventário' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Comparar com o Inventário' }));
  expect(await screen.findByText('1 acima da PBA')).toBeVisible();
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
  expect(await screen.findByText('Padronização patrimonial pendente nesta unidade.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Conferir PBA em Projetos' })).toHaveAttribute('href', '/manutencao/unidades/projetos?unidade=u1');
  expect(screen.getByText('PBA aprovada pendente.')).toBeVisible();
});
