import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

function entrarComo(perfil: string, caminho: string) {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', caminho);
  return {
    '/auth/me': {
      body: {
        id: '1',
        nome: 'Usuário Teste',
        email: 'teste@joinville.sc.gov.br',
        matricula: '10001',
        perfil,
        unidadeId: null,
        unidadeNome: null,
      },
    },
    '/dashboard/alertas': { body: [] },
  };
}

const daqui = (dias: number) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString();

const ataAtiva = {
  id: 'a1',
  numero: '045/2026',
  fornecedor: 'MedEquip',
  descricao: 'Ata de registro de preços',
  valorTotal: '100000',
  saldo: '5000',
  vencimento: daqui(200),
  unidadeEspecifica: null,
  ativo: true,
};
const ataVencida = { ...ataAtiva, id: 'a2', numero: '010/2025', fornecedor: 'Velha SA', saldo: '90000', vencimento: daqui(-10) };

const contrato = {
  id: 'c1',
  numero: 'CONT-2026-001',
  prestadorId: 'pr1',
  prestador: { id: 'pr1', nome: 'Tecnomed' },
  objeto: 'Manutenção de autoclaves',
  valorTotal: '12000',
  status: 'ATIVO',
  itens: [
    {
      id: 'i1',
      servicoId: 'sv1',
      valor: '12000',
      servico: { id: 'sv1', nome: 'Serviço de manutenção preventiva e corretiva' },
      saldo: 12000,
    },
  ],
  vigenciaInicio: '2026-01-01T00:00:00.000Z',
  vigenciaFim: '2026-12-31T00:00:00.000Z',
  ativo: true,
};

const prestadores = [{ id: 'pr1', nome: 'Tecnomed', cnpj: null, telefone: null, email: null, _count: { contratos: 1 } }];
const servicos = [
  { id: 'sv1', nome: 'Serviço de manutenção preventiva e corretiva', descricao: null, _count: { itens: 1 } },
  { id: 'sv2', nome: 'Serviço de calibração', descricao: null, _count: { itens: 0 } },
];
const catalogos = {
  '/prestadores': { body: prestadores },
  '/servicos-contrato': { body: servicos },
};

afterEach(() => vi.restoreAllMocks());

describe('Atas', () => {
  it('lista com situação e saldo baixo e filtra pela visualização', async () => {
    mockFetch({ ...entrarComo('OPERADOR', '/atas'), '/atas': { body: [ataAtiva, ataVencida] } });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Atas' })).toBeInTheDocument();
    expect(await screen.findByText('045/2026')).toBeInTheDocument();
    expect(screen.getByText('Saldo baixo')).toBeInTheDocument();
    expect(screen.getByText('2 atas')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Todas' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Vencidas' }));
    expect(screen.getByText('010/2025')).toBeInTheDocument();
    expect(screen.queryByText('045/2026')).not.toBeInTheDocument();
  });

  it('cadastra uma ata em página própria e volta à lista com a confirmação', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/atas'),
      '/prestadores/catalogo': { body: prestadores },
      '/atas': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', tipo: 'UBSF' }] },
    });
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: 'Nova ata' }));
    expect(await screen.findByRole('heading', { name: 'Nova ata' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const salvar = screen.getByRole('button', { name: 'Salvar' });
    expect(salvar).toBeDisabled();

    await waitFor(() => expect(screen.getByLabelText('Fornecedor do cadastro')).toBeEnabled());
    await userEvent.type(screen.getByLabelText('Número da ata'), '099/2026');
    await userEvent.selectOptions(screen.getByLabelText('Fornecedor do cadastro'), 'pr1');
    await userEvent.type(screen.getByLabelText('Processo SEI'), '2026.000099');
    expect(screen.getByRole('option', { name: 'Tecnomed' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Valor total (R$)'), '5000');
    await userEvent.type(screen.getByLabelText('Vencimento'), '2027-01-31');
    await userEvent.click(salvar);

    expect(await screen.findByRole('heading', { name: 'Atas' })).toBeInTheDocument();
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/atas'));
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      numero: '099/2026',
      prestadorId: 'pr1',
      processoSei: '2026.000099',
      valorTotal: 5000,
      vencimento: '2027-01-31',
      unidadeEspecificaId: null,
    });
  });

  it('edita uma ata mantendo o número fixo', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/atas/a1'),
      '/atas/a1': { body: {} },
      '/prestadores/catalogo': { body: prestadores },
      '/atas': { body: [ataAtiva] },
      '/unidades': { body: [] },
    });
    render(<App />);

    const numero = await screen.findByLabelText('Número da ata');
    await waitFor(() => expect(numero).toHaveValue('045/2026'));
    expect(numero).toBeDisabled();
    const fornecedor = screen.getByLabelText('Fornecedor do cadastro');
    await userEvent.selectOptions(fornecedor, 'pr1');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('heading', { name: 'Atas' })).toBeInTheDocument();
    const patch = chamadas.find((c) => c.init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.init?.body))).toMatchObject({ prestadorId: 'pr1', valorTotal: 100000 });
  });

  it('só o Administrador acessa atas: Unidade não vê o menu nem a tela', async () => {
    mockFetch({ ...entrarComo('UNIDADE', '/atas'), '/atas': { body: [ataAtiva] } });
    render(<App />);
    await screen.findByRole('heading', { name: /bem-vindo/i });
    expect(screen.queryByRole('heading', { name: 'Atas' })).not.toBeInTheDocument();
    const menu = within(screen.getByRole('navigation'));
    expect(menu.queryByRole('link', { name: 'Atas' })).not.toBeInTheDocument();
    expect(menu.queryByRole('link', { name: 'Contratos' })).not.toBeInTheDocument();
  });

});

describe('Contratos', () => {
  it('lista os contratos e filtra por status', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/contratos'),
      ...catalogos,
      '/contratos': { body: [contrato, { ...contrato, id: 'c2', numero: 'CONT-2025-009', status: 'EXPIRADO' }] },
    });
    render(<App />);

    expect(await screen.findByText('CONT-2026-001')).toBeInTheDocument();
    expect(screen.getByText('2 contratos')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Todos' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Expirado' }));
    expect(screen.getByText('CONT-2025-009')).toBeInTheDocument();
    expect(screen.queryByText('CONT-2026-001')).not.toBeInTheDocument();
  });

  it('agrupa contratos por prestador e mantém saldo, uso e vencimento', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/contratos'),
      '/contratos': {
        body: [
          { ...contrato, itens: [{ ...contrato.itens[0], saldo: 3000 }] },
          { ...contrato, id: 'c9', numero: 'CONT-ANTIGO', valorTotal: '500', itens: [] },
        ],
      },
    });
    render(<App />);

    const linha = (await screen.findByRole('link', { name: 'Editar contrato CONT-2026-001' })).closest('tr')!;
    const grupo = linha.closest('tbody')!;
    expect(within(grupo).getByRole('button', { name: /Tecnomed/ })).toHaveAttribute('aria-expanded', 'true');
    expect(within(grupo).getByRole('link', { name: 'Editar contrato CONT-ANTIGO' })).toBeInTheDocument();
    expect(within(linha).getByRole('link', { name: 'Aditivos' })).toHaveAttribute('href', '/contratos/c1/financeiro?aba=aditivos');
    expect(within(linha).getByRole('link', { name: 'Empenhos' })).toHaveAttribute('href', '/contratos/c1/financeiro?aba=empenhos');
    expect(within(linha).getByRole('link', { name: 'Dotações' })).toHaveAttribute('href', '/contratos/c1/financeiro?aba=dotacoes');
    expect(within(linha).getByText(/12\.000,00/)).toBeInTheDocument();
    expect(within(linha).getByText(/3\.000,00/)).toBeInTheDocument();
    expect(within(linha).getByLabelText('75% do saldo utilizado')).toBeInTheDocument();
    expect(within(linha).getByText(/\d{2}\/12\/2026/)).toBeInTheDocument();
    expect(within(linha).getByText('Ativo')).toBeInTheDocument();
    // contrato antigo, sem itens: sem saldo nem uso
    const antigo = screen.getByRole('link', { name: 'Editar contrato CONT-ANTIGO' }).closest('tr')!;
    expect(within(antigo).getAllByText('—')).toHaveLength(2);
    await userEvent.click(within(grupo).getByRole('button', { name: /Tecnomed/ }));
    expect(screen.queryByRole('link', { name: 'Editar contrato CONT-2026-001' })).not.toBeInTheDocument();
  });

  it('abre o financeiro diretamente na aba de dotações', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/contratos/c1/financeiro?aba=dotacoes'),
      '/contratos/c1/financeiro': { body: {
        numero: contrato.numero, inicio: '2026-01-01', fim: '2026-12-31', vigente: true, ativo: true,
        total: 1200000, saldo: 1200000, saldoMigracao: 1200000, solicitado: 0, empenhado: 0, anulado: 0,
        dotacoes: [], empenhos: [], anulacoes: [], aditivos: [],
      } },
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Dotações' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dotações' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('cadastra um contrato em página própria', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/contratos'),
      ...catalogos,
      '/contratos': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
    });
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: 'Novo contrato' }));
    expect(await screen.findByRole('heading', { name: 'Novo contrato' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Número do contrato'), 'CONT-2026-777');
    await screen.findByRole('option', { name: 'Tecnomed' });
    await userEvent.selectOptions(screen.getByLabelText('Origem dos dados do item'), 'CATALOGO');
    await screen.findByRole('option', { name: 'Serviço de calibração' });
    await userEvent.selectOptions(screen.getByLabelText('Prestador de serviço'), 'pr1');
    expect(screen.queryByLabelText('Tipo de contrato')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Condições de pagamento')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Observações')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Equipamento')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Descrição'), 'Calibração anual');
    await userEvent.selectOptions(screen.getByLabelText('Tipo de serviço'), 'sv1');
    await userEvent.type(screen.getByLabelText('Valor do item (R$)'), '1500.50');
    await userEvent.click(screen.getByRole('button', { name: '+ Adicionar item' }));
    const linha2 = screen.getByRole('group', { name: 'Item 2' });
    await userEvent.type(within(linha2).getByLabelText('Tipo de serviço'), 'Inspeção de bombas');
    await userEvent.selectOptions(within(linha2).getByLabelText('Modalidade'), 'CIVIL');
    await userEvent.type(within(linha2).getByLabelText('Categoria do item'), 'Casa de bombas');
    await userEvent.type(within(linha2).getByLabelText('Valor do item (R$)'), '500');
    expect(screen.getByText(/2\.000,50/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Início da vigência'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Término da vigência'), '2026-12-31');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('heading', { name: 'Contratos' })).toBeInTheDocument();
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/contratos'));
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      numero: 'CONT-2026-777',
      status: 'ATIVO',
      prestadorId: 'pr1',
      itens: [{ servicoId: 'sv1', valor: 1500.5 }, { nomeServicoManual: 'Inspeção de bombas', categoriaManual: 'Casa de bombas', modalidade: 'CIVIL', valor: 500 }],
    });
    expect(JSON.parse(String(post?.init?.body))).not.toHaveProperty('tipo');
  });

  it('cadastra um valor global sem exigir valor por item', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/contratos/novo'),
      ...catalogos,
      '/prestadores': { body: prestadores.map((p) => p.id === 'pr1' ? { ...p, categoriasCivisIds: ['hidraulica'] } : p) },
      '/categorias-civis': { body: [{ id: 'hidraulica', nome: 'Hidráulica' }, { id: 'eletrica', nome: 'Elétrica' }] },
      '/categorias': { body: [] },
      '/contratos': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
    });
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Número do contrato'), 'GLOBAL-01');
    await screen.findByRole('option', { name: 'Tecnomed' });
    await userEvent.selectOptions(screen.getByLabelText('Prestador de serviço'), 'pr1');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Manutenção predial');
    await userEvent.type(screen.getByLabelText('Início da vigência'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Término da vigência'), '2026-12-31');
    await userEvent.selectOptions(screen.getByLabelText('Como o valor está definido no contrato?'), 'GLOBAL');
    expect(screen.queryByLabelText('Valor do item (R$)')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Valor global do contrato (R$)'), '15000');
    await screen.findByText('Categorias preenchidas com o cadastro do prestador.');
    const painel = screen.getByRole('region', { name: 'Valor global e referências de preço' });
    expect(within(painel).queryByLabelText('Tipo de serviço')).not.toBeInTheDocument();
    expect(within(painel).queryByLabelText('Categoria do item')).not.toBeInTheDocument();
    expect(within(painel).queryByRole('button', { name: '+ Adicionar item' })).not.toBeInTheDocument();
    expect(within(painel).getByRole('button', { name: 'Cadastrar SINAPI' })).toBeEnabled();
    expect(within(painel).getByRole('button', { name: 'Cadastrar orçamento' })).toBeEnabled();
    expect(within(painel).getByRole('checkbox', { name: 'Hidráulica' })).toBeChecked();
    await userEvent.click(within(painel).getByRole('checkbox', { name: 'Elétrica' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await screen.findByRole('heading', { name: 'Contratos' });
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/contratos'));
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      valorGlobal: 15000,
      itens: [
        { somenteCobertura: true, categoriaId: 'hidraulica', corretiva: true, valor: 0 },
        { somenteCobertura: true, categoriaId: 'eletrica', corretiva: true, valor: 0 },
      ],
    });
  });

  it('preenche automaticamente o contrato global com as categorias ativas do prestador', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/contratos/novo?prestadorId=pr1&modalidade=CIVIL#ct-categorias'),
      '/prestadores': { body: prestadores.map((p) => p.id === 'pr1'
        ? { ...p, categoriasCivisIds: ['hidraulica', 'eletrica', 'inativa'], categoriasEquipamentosIds: ['odonto'] }
        : p) },
      '/categorias-civis': { body: [{ id: 'hidraulica', nome: 'Hidráulica' }, { id: 'eletrica', nome: 'Elétrica' }] },
      '/categorias': { body: [{ id: 'odonto', nome: 'Odontologia' }] },
      '/contratos': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
    });
    render(<App />);

    await screen.findByText('Categorias preenchidas com o cadastro do prestador.');
    expect(screen.queryByLabelText('Categoria do item')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Número do contrato'), 'GLOBAL-02');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Manutenção civil');
    await userEvent.type(screen.getByLabelText('Início da vigência'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Término da vigência'), '2026-12-31');
    await userEvent.type(screen.getByLabelText('Valor global do contrato (R$)'), '15000');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/contratos'));
      const dados = JSON.parse(String(post?.init?.body));
      expect(dados.itens.map((item: { categoriaId: string }) => item.categoriaId)).toEqual(['hidraulica', 'eletrica']);
    });
  });

  it('mostra só as referências de preço no contrato civil global de manutenção predial', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/contratos/novo?prestadorId=pr1&modalidade=CIVIL&precos=SINAPI'),
      '/prestadores': { body: prestadores.map((p) => ({ ...p, manutencaoPredial: true, categoriasCivisIds: ['hidraulica'] })) },
      '/categorias-civis': { body: [{ id: 'hidraulica', nome: 'Hidráulica' }] },
      '/categorias': { body: [] },
    });
    render(<App />);

    const painel = await screen.findByRole('region', { name: 'Valor global e referências de preço' });
    await within(painel).findByText('Categorias preenchidas com o cadastro do prestador.');
    expect(within(painel).getByRole('button', { name: 'Cadastrar SINAPI' })).toBeEnabled();
    expect(within(painel).queryByLabelText('Categoria do item')).not.toBeInTheDocument();
    expect(within(painel).queryByRole('button', { name: '+ Adicionar categoria de cobertura' })).not.toBeInTheDocument();
  });

  it('o Administrador exclui, e com confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/contratos/c1'),
      ...catalogos,
      '/contratos/c1': { body: {} },
      '/contratos': { body: [contrato] },
    });
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(window.confirm).toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Contratos' })).toBeInTheDocument();
    expect(chamadas.some((c) => c.init?.method === 'DELETE' && c.url.endsWith('/contratos/c1'))).toBe(true);
  });
});
