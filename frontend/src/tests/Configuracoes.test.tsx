import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';
import { recarregarNoInicio } from '../utils/navegacao';

// A troca de usuário recarrega a página; no jsdom só conferimos que o recarregamento foi pedido
vi.mock('../utils/navegacao', () => ({ recarregarNoInicio: vi.fn() }));

function usuarioLogado(perfil: string) {
  localStorage.setItem('sgp_token', 'token-teste');
  return {
    '/auth/me': {
      body: {
        id: '1',
        nome: 'Gestora Teste',
        email: 'gestora@joinville.sc.gov.br',
        matricula: '10001',
        perfil,
        unidadeId: null,
        unidadeNome: null,
      },
    },
  };
}

const outroUsuario = {
  id: 'u2',
  nome: 'Rodrigo Unidade',
  email: 'rodrigo@joinville.sc.gov.br',
  matricula: '10003',
  perfil: 'UNIDADE',
  unidadeId: 'un1',
  unidadeNome: 'UBS Centro',
  ativo: true,
};

describe('Configurações — entrar como outro usuário', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.mocked(recarregarNoInicio).mockClear();
  });

  // O "Entrar como" começa recolhido: abre o menu do usuário e depois a lista
  async function abrirMenuDoUsuario() {
    await userEvent.click(await screen.findByRole('button', { name: 'Menu do usuário' }));
    await userEvent.click(screen.getByRole('button', { name: 'Entrar Como' }));
    return screen.findByRole('group', { name: 'Entrar Como' });
  }

  const pessoa = (extra: Record<string, unknown>) => ({
    id: 'u2',
    nome: 'Rodrigo Unidade',
    perfil: 'UNIDADE',
    unidadeNome: 'UBS Centro',
    prestadorNome: null,
    proprio: false,
    ...extra,
  });

  it('quem está sem acesso não vê o "Entrar como" no menu do usuário', async () => {
    mockFetch({ ...usuarioLogado('SEM_ACESSO') });
    window.history.replaceState(null, '', '/');
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Menu do usuário' }));
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entrar Como' })).not.toBeInTheDocument();
  });

  it('o administrador entra como outro usuário pela lista do menu do usuário, com um clique', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/auth/impersonar/u2': {
        body: { token: 'token-u2', usuario: { ...outroUsuario } },
      },
      '/auth/impersonaveis': { body: [pessoa({})] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/');
    render(<App />);

    // recolhido: nada de lista nem de chamada à API até clicar em "Entrar como"
    await userEvent.click(await screen.findByRole('button', { name: 'Menu do usuário' }));
    const alternar = screen.getByRole('button', { name: 'Entrar Como' });
    expect(alternar).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Entrar como Rodrigo Unidade' })).not.toBeInTheDocument();
    expect(chamadas.some((c) => c.url.includes('/auth/impersonaveis'))).toBe(false);
    await userEvent.click(alternar);
    expect(alternar).toHaveAttribute('aria-expanded', 'true');
    const lista = await screen.findByRole('group', { name: 'Entrar Como' });
    expect(await within(lista).findByRole('button', { name: 'Entrar como Rodrigo Unidade' })).toBeInTheDocument();
    // clicar de novo recolhe
    await userEvent.click(alternar);
    expect(screen.queryByRole('button', { name: 'Entrar como Rodrigo Unidade' })).not.toBeInTheDocument();
    await userEvent.click(alternar);

    await userEvent.click(await within(await screen.findByRole('group', { name: 'Entrar Como' })).findByRole('button', { name: 'Entrar como Rodrigo Unidade' }));
    await waitFor(() =>
      expect(chamadas.some((c) => c.url.includes('/auth/impersonar/u2') && c.init?.method === 'POST')).toBe(true),
    );
    // trocar de usuário recarrega a aplicação para não sobrar estado do usuário anterior
    await waitFor(() => expect(recarregarNoInicio).toHaveBeenCalledTimes(1));

    // não existe mais "Redefinir usuário": o menu tem só "Entrar como" e "Sair"
    await userEvent.click(await screen.findByRole('button', { name: 'Menu do usuário' }));
    expect(screen.queryByRole('button', { name: /Redefinir usuário/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sair/ })).toBeInTheDocument();
  });

  it('a lista do menu busca por nome e o menu fecha com Escape devolvendo o foco', async () => {
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/auth/impersonaveis': { body: [pessoa({}), pessoa({ id: 'u4', nome: 'Carla Fiscal', perfil: 'OPERADOR', unidadeNome: null })] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/');
    render(<App />);

    const lista = await abrirMenuDoUsuario();
    await within(lista).findByRole('button', { name: 'Entrar como Carla Fiscal' });
    await userEvent.type(within(lista).getByRole('searchbox', { name: 'Buscar usuário' }), 'rodrigo');
    expect(within(lista).queryByRole('button', { name: 'Entrar como Carla Fiscal' })).not.toBeInTheDocument();
    expect(within(lista).getByRole('button', { name: 'Entrar como Rodrigo Unidade' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Entrar Como' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu do usuário' })).toHaveFocus();
  });

  it('a própria conta aparece primeiro na lista: desabilitada de início, e é o caminho de volta depois de assumir outro usuário', async () => {
    const meu = pessoa({ id: '1', nome: 'Gestora Teste', perfil: 'OPERADOR', unidadeNome: null, proprio: true });
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/auth/impersonaveis': { body: [meu, pessoa({})] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/');
    render(<App />);

    const lista = await abrirMenuDoUsuario();
    const botoes = await within(lista).findAllByRole('button');
    expect(botoes[0]).toHaveAccessibleName('Voltar para Gestora Teste');
    expect(botoes[0]).toBeDisabled();
    expect(within(lista).getByText('Conta atual')).toBeInTheDocument();
    expect(recarregarNoInicio).not.toHaveBeenCalled();
  });

  it('já dentro de outro usuário, "Voltar para" restaura o token do administrador sem chamar a API de impersonação', async () => {
    localStorage.setItem('sgp_token_mestre', 'token-do-administrador');
    const meu = pessoa({ id: '1', nome: 'Gestora Teste', perfil: 'OPERADOR', unidadeNome: null, proprio: true });
    const chamadas = mockFetch({
      ...usuarioLogado('UNIDADE'),
      '/auth/impersonaveis': { body: [meu, pessoa({})] },
    });
    window.history.replaceState(null, '', '/');
    render(<App />);

    const lista = await abrirMenuDoUsuario();
    const voltar = await within(lista).findByRole('button', { name: 'Voltar para Gestora Teste' });
    expect(voltar).toBeEnabled();
    expect(within(lista).getByText('Voltar à sua conta')).toBeInTheDocument();
    await userEvent.click(voltar);

    await waitFor(() => expect(recarregarNoInicio).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem('sgp_token_mestre')).toBeNull();
    expect(localStorage.getItem('sgp_token')).toBe('token-do-administrador');
    expect(chamadas.some((c) => c.url.includes('/auth/impersonar/'))).toBe(false);
  });

  it('já dentro de um usuário, a troca usa o token do administrador e não sobrescreve o token guardado', async () => {
    localStorage.setItem('sgp_token_mestre', 'token-do-gestor');
    const chamadas = mockFetch({
      ...usuarioLogado('UNIDADE'),
      '/auth/impersonar/u9': { body: { token: 'token-u9', usuario: { ...outroUsuario, id: 'u9' } } },
      '/auth/impersonaveis': { body: [pessoa({ id: 'u9', nome: 'Carla Fiscal', perfil: 'OPERADOR', unidadeNome: null })] },
    });
    window.history.replaceState(null, '', '/');
    render(<App />);

    const lista = await abrirMenuDoUsuario();
    await userEvent.click(await within(lista).findByRole('button', { name: 'Entrar como Carla Fiscal' }));
    await waitFor(() => expect(chamadas.some((c) => c.url.includes('/auth/impersonar/u9'))).toBe(true));
    const cabecalhos = chamadas
      .filter((c) => c.url.includes('/auth/impersonaveis') || c.url.includes('/auth/impersonar/u9'))
      .map((c) => (c.init?.headers as Record<string, string>).Authorization);
    expect(cabecalhos.every((h) => h === 'Bearer token-do-gestor')).toBe(true);
    expect(localStorage.getItem('sgp_token_mestre')).toBe('token-do-gestor');
  });

  it('se não conseguir entrar como o usuário, avisa no alerta nativo e não recarrega a página', async () => {
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/auth/impersonar/u2': { status: 404, body: { mensagem: 'Usuário não encontrado ou inativo.' } },
      '/auth/impersonaveis': { body: [pessoa({})] },
      '/dashboard/alertas': { body: [] },
    });
    vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    window.history.replaceState(null, '', '/');
    render(<App />);

    const lista = await abrirMenuDoUsuario();
    await userEvent.click(await within(lista).findByRole('button', { name: 'Entrar como Rodrigo Unidade' }));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Usuário não encontrado ou inativo.'));
    expect(recarregarNoInicio).not.toHaveBeenCalled();
  });

  it('qualquer perfil usa o "Entrar como"', async () => {
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/auth/impersonaveis': { body: [pessoa({})] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/');
    const gm = render(<App />);
    const lista = await abrirMenuDoUsuario();
    expect(await within(lista).findByRole('button', { name: 'Entrar como Rodrigo Unidade' })).toBeInTheDocument();
    gm.unmount();

    for (const perfil of ['UNIDADE', 'GALPAO', 'TERCEIRIZADA']) {
      localStorage.clear();
      mockFetch({ ...usuarioLogado(perfil), '/dashboard/alertas': { body: [] } });
      const outro = render(<App />);
      await userEvent.click(await screen.findByRole('button', { name: 'Menu do usuário' }));
      expect(screen.getByRole('button', { name: /Sair/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Entrar Como' })).toBeInTheDocument();
      outro.unmount();
    }
  });

  it('outros perfis não acessam a tela', async () => {
    mockFetch({
      ...usuarioLogado('UNIDADE'),
      '/usuarios': { body: [] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/configuracoes/usuarios');
    render(<App />);

    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(screen.queryByRole('button', { name: /Entrar como/ })).not.toBeInTheDocument();
  });
});

describe('Configurações — cadastros em páginas', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  const unidade = {
    id: 'un1',
    nome: 'UBS Centro',
    tipo: 'UBSF',
    endereco: 'Rua A, 10',
    emailBase: 'centro@joinville.sc.gov.br',
    responsavelId: 'u2',
    responsavel: { id: 'u2', nome: 'Rodrigo Unidade' },
    ativo: true,
  };

  it('lista usuários, filtra por status e mostra o submenu', async () => {
    const inativo = { ...outroUsuario, id: 'u3', nome: 'Paula Inativa', email: 'paula@joinville.sc.gov.br', ativo: false };
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/usuarios': { body: [outroUsuario, inativo] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/configuracoes/usuarios');
    render(<App />);

    expect(await screen.findByRole('link', { name: 'Editar usuário Rodrigo Unidade' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Catálogo patrimonial' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Todos/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Inativos' }));
    expect(screen.queryByRole('link', { name: 'Editar usuário Rodrigo Unidade' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar usuário Paula Inativa' })).toBeInTheDocument();
  });

  it('cadastra uma unidade em página própria', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/unidades': { body: [] },
      '/usuarios': { body: [outroUsuario] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/configuracoes/unidades/nova');
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Nome da Unidade'), 'UBS Aventureiro');
    await userEvent.selectOptions(screen.getByLabelText('Classificação da Unidade'), 'APOIO');
    await userEvent.type(screen.getByLabelText('Endereço'), 'Rua B, 20');
    await userEvent.type(screen.getByLabelText('E-mail'), 'aventureiro@joinville.sc.gov.br');
    await userEvent.selectOptions(await screen.findByLabelText('Responsável'), 'u2');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      const post = chamadas.find((c) => c.url.endsWith('/unidades') && c.init?.method === 'POST');
      expect(post).toBeTruthy();
      expect(JSON.parse(String(post!.init!.body))).toMatchObject({
        nome: 'UBS Aventureiro',
        tipo: 'UBSF',
        complexidade: 'APOIO',
        responsavelId: 'u2',
      });
    });
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument();
  });

  it('edita e exclui uma unidade com confirmação', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/unidades/un1': { body: {} },
      '/unidades': { body: [unidade] },
      '/usuarios': { body: [outroUsuario] },
      '/dashboard/alertas': { body: [] },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    window.history.replaceState(null, '', '/configuracoes/unidades/un1');
    render(<App />);

    expect(await screen.findByDisplayValue('UBS Centro')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() =>
      expect(chamadas.some((c) => c.url.endsWith('/unidades/un1') && c.init?.method === 'DELETE')).toBe(true),
    );
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument();
  });

  it('o status da unidade é um seletor Ativa/Inativa e vai no PATCH', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/unidades/un1': { body: {} },
      '/unidades': { body: [unidade] },
      '/usuarios': { body: [outroUsuario] },
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/configuracoes/unidades/un1');
    render(<App />);

    const status = await screen.findByRole('combobox', { name: 'Status' });
    expect(status).toHaveValue('ativo');
    await userEvent.selectOptions(status, 'inativo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      const patch = chamadas.find((c) => c.url.endsWith('/unidades/un1') && c.init?.method === 'PATCH');
      expect(patch).toBeTruthy();
      expect(JSON.parse(String(patch!.init!.body))).toMatchObject({ ativo: false });
    });
  });

  it('perfis sem acesso são redirecionados ao início', async () => {
    mockFetch({ ...usuarioLogado('UNIDADE'), '/dashboard/alertas': { body: [] } });
    window.history.replaceState(null, '', '/configuracoes/itens/tipos');
    render(<App />);

    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(screen.queryByRole('link', { name: 'Configurações' })).not.toBeInTheDocument();
  });
});

describe('Prestadores de serviço e serviços de contrato', () => {
  it('cadastro na ficha do prestador cria a conta com o modelo escolhido', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/usuarios/prestador/pr1': (init) => init?.method === 'POST' ? { status: 201, body: { id: 'u3' } } : { body: [] },
      '/prestadores': { body: [{ id: 'pr1', nome: 'TecSaúde Ltda.' }] },
    });
    window.history.replaceState(null, '', '/configuracoes/servicos/prestadores/pr1');
    render(<App />);
    expect(await screen.findByText('Nenhum usuário cadastrado ainda.')).toBeVisible();
    expect(window.location.pathname).toBe('/contratos/prestadores/pr1');
    expect(screen.queryByLabelText('E-mail do Usuário')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar Usuário' }));
    await userEvent.selectOptions(await screen.findByLabelText('Tipo da Conta'), 'PRESTADOR_CIVIL');
    await userEvent.type(screen.getByLabelText('Nome do Usuário'), 'Técnico Exemplo');
    await userEvent.type(screen.getByLabelText('Senha Provisória'), 'Senha-ficticia-exemplo');
    await userEvent.type(screen.getByLabelText('E-mail do Usuário'), 'tecnico@exemplo.org');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar Usuário' }));
    expect(await screen.findByText('Conta de terceiros cadastrada.')).toBeVisible();
    const post = chamadas.find((item) => item.url.endsWith('/usuarios/prestador/pr1') && item.init?.method === 'POST');
    expect(JSON.parse(String(post?.init?.body))).toEqual({
      email: 'tecnico@exemplo.org', nome: 'Técnico Exemplo', senha: 'Senha-ficticia-exemplo', tipoConta: 'PRESTADOR_CIVIL',
    });
  });

  it('abre a área de contratos sem mostrar os dados contratuais na ficha do prestador', async () => {
    mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/prestadores': { body: [{ id: 'pr1', nome: 'TecSaúde Ltda.', _count: { contratos: 1 } }] },
      '/contratos': { body: [] },
    });
    window.history.replaceState(null, '', '/contratos/prestadores/pr1');
    render(<App />);

    const bloco = await screen.findByRole('region', { name: 'Contratos e Serviços' });
    const link = within(bloco).getByRole('link', { name: 'Ver Contratos do Prestador' });
    expect(link).toHaveAttribute('href', '/contratos?prestadorId=pr1');
    expect(within(bloco).getAllByRole('link')).toHaveLength(2);
    await userEvent.click(link);
    expect(await screen.findByRole('heading', { name: 'Contratos' })).toBeVisible();
  });

  it('mostra as três opções civis e continua direto para o orçamento após salvar prestador e contrato', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/prestadores': (init) => init?.method === 'POST'
        ? { status: 201, body: { id: 'pr1', nome: 'Empresa Teste' } }
        : { body: [{ id: 'pr1', nome: 'Empresa Teste', categoriasCivisIds: ['cat-1'] }] },
      '/servicos-contrato': { body: [{ id: 'sv1', nome: 'Manutenção predial' }] },
      '/categorias-civis': { body: [{ id: 'cat-1', nome: 'Hidráulica' }, { id: 'cat-2', nome: 'Elétrica' }] },
      '/categorias': { body: [] },
      '/contratos/c1/precos': { body: [] },
      '/contratos': (init) => init?.method === 'POST' ? { status: 201, body: { id: 'c1' } } : { body: [] },
    });
    window.history.replaceState(null, '', '/contratos/prestadores/novo');
    render(<App />);
    await userEvent.type(await screen.findByLabelText('Nome da Empresa'), 'Empresa Teste');
    await userEvent.selectOptions(screen.getByLabelText('Modalidade'), 'EQUIPAMENTO');
    expect(screen.getByRole('button', { name: 'Cadastrar Categorias' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Cadastrar SINAPI' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cadastrar orçamento' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Modalidade'), 'CIVIL');
    expect(screen.getByRole('button', { name: 'Cadastrar SINAPI' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cadastrar Itens do Contrato' })).toBeEnabled();
    await userEvent.click(await screen.findByRole('button', { name: 'Selecionar Todas as Categorias Civis' }));
    expect(screen.getByRole('checkbox', { name: 'Hidráulica' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Elétrica' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar Listagem' }));
    expect(screen.queryByRole('checkbox', { name: 'Hidráulica' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar Listagem' }));
    expect(screen.getByRole('checkbox', { name: 'Hidráulica' })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Elétrica' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar orçamento' }));
    expect(await screen.findByRole('heading', { name: 'Novo Contrato' })).toBeVisible();
    expect(screen.getByLabelText('Modalidade')).toHaveValue('CIVIL');
    await userEvent.selectOptions(screen.getByLabelText('Origem dos Dados do Item'), 'CATALOGO');
    await screen.findByRole('option', { name: 'Hidráulica' });
    expect(screen.getByLabelText('Prestador de Serviço')).toHaveValue('pr1');
    await userEvent.type(screen.getByLabelText('Número do Contrato'), 'CONT-TESTE');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Manutenção predial');
    const objeto = screen.getByRole('region', { name: 'Objeto do Contrato' });
    for (const nome of ['Manutenção corretiva', 'Manutenção preventiva', 'Fornecimento de insumos',
      'Fornecimento de peças', 'Fornecimento de mão de obra']) {
      await userEvent.click(within(objeto).getByRole('checkbox', { name: nome }));
    }
    await userEvent.type(screen.getByLabelText('Início da Vigência'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Término da Vigência'), '2027-12-31');
    await userEvent.selectOptions(screen.getByLabelText('Categoria do Item'), 'cat-1');
    await userEvent.selectOptions(screen.getByLabelText('Tipo de Serviço'), 'sv1');
    await userEvent.type(screen.getByLabelText('Valor do item (R$)'), '100');
    expect(screen.getByRole('link', { name: 'Cadastrar Itens do Contrato' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cadastrar SINAPI' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Novo Tipo de Serviço' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar orçamento' }));
    expect(await screen.findByRole('heading', { name: 'SINAPI e Orçamentos' })).toBeVisible();
    expect(screen.getByLabelText('Origem dos Preços')).toHaveValue('ORCAMENTO');
    const post = chamadas.find((item) => item.url.endsWith('/contratos') && item.init?.method === 'POST');
    const postPrestador = chamadas.find((item) => item.url.endsWith('/prestadores') && item.init?.method === 'POST');
    expect(JSON.parse(String(postPrestador?.init?.body))).toMatchObject({ categoriasCivisIds: ['cat-1'], manutencaoPredial: true });
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({ prestadorId: 'pr1', escopoServicos: ['CORRETIVA', 'PREVENTIVA', 'INSUMOS', 'PECAS', 'MAO_DE_OBRA'], itens: [{ modalidade: 'CIVIL', categoriaId: 'cat-1' }] });
  });

  it('cadastra um prestador em página própria', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/prestadores': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/contratos/prestadores/novo');
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Nome da Empresa'), 'TecSaúde Ltda.');
    await userEvent.type(screen.getByLabelText('CNPJ'), '12345678000190');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      const post = chamadas.find((c) => c.url.endsWith('/prestadores') && c.init?.method === 'POST');
      expect(JSON.parse(String(post!.init!.body))).toMatchObject({
        nome: 'TecSaúde Ltda.',
        categoriasCivisIds: [],
        categoriasEquipamentosIds: [],
        cnpj: '12345678000190',
        telefone: null,
        email: null,
      });
    });
    expect(await screen.findByRole('heading', { name: 'Prestadores de Serviço' })).toBeInTheDocument();
  });

  it('cadastra um tipo de serviço pela lista de prestadores em Contratos', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/servicos-contrato': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/contratos/prestadores');
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: 'Tipos de Serviço' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Novo Tipo de Serviço' }));
    await userEvent.type(
      await screen.findByLabelText('Nome do Tipo de Serviço'),
      'Serviço de manutenção preventiva e corretiva',
    );
    // Por padrão o tipo de serviço não exige avaliação técnica; aqui o operador marca que exige
    const avaliacao = screen.getByLabelText('Necessita Avaliação Técnica');
    expect(avaliacao).toHaveValue('nao');
    await userEvent.selectOptions(avaliacao, 'sim');
    // e que o chamado civil desse serviço só segue com orçamento prévio
    const orcamento = screen.getByLabelText('Exige Orçamento Prévio');
    expect(orcamento).toHaveValue('nao');
    await userEvent.selectOptions(orcamento, 'sim');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      const post = chamadas.find((c) => c.url.endsWith('/servicos-contrato') && c.init?.method === 'POST');
      expect(JSON.parse(String(post!.init!.body))).toMatchObject({
        nome: 'Serviço de manutenção preventiva e corretiva',
        descricao: null,
        exigeAvaliacaoTecnica: true,
        exigeOrcamentoPrevio: true,
      });
    });
    expect(await screen.findByRole('heading', { name: 'Tipos de Serviço' })).toBeInTheDocument();
  });

  it('usuário terceirizado exige o prestador de serviço', async () => {
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      '/unidades': { body: [] },
      '/usuarios/prestadores-vinculo': {
        body: [{ id: 'pr1', nome: 'TecSaúde', cnpj: null, telefone: null, email: null, modalidades: ['CIVIL'] }],
      },
      '/usuarios': (init) => (init?.method === 'POST' ? { status: 201, body: {} } : { body: [] }),
      '/dashboard/alertas': { body: [] },
    });
    window.history.replaceState(null, '', '/configuracoes/usuarios/novo');
    render(<App />);

    await userEvent.type(await screen.findByLabelText('E-mail'), 'tec@tecsaude.com.br');
    expect(screen.queryByLabelText('Empresa Conforme o Contrato')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'TERCEIRIZADA');
    await screen.findByRole('option', { name: 'TecSaúde' });
    await userEvent.selectOptions(screen.getByLabelText('Empresa Conforme o Contrato'), 'pr1');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      const post = chamadas.find((c) => c.url.endsWith('/usuarios') && c.init?.method === 'POST');
      expect(JSON.parse(String(post!.init!.body))).toMatchObject({ perfil: 'TERCEIRIZADA', prestadorId: 'pr1' });
    });
  });

  it.each([
    ['tipo de serviço', '/configuracoes/servicos/tipos/sv1', '/servicos-contrato', 'Nome do tipo de serviço', 'Tipos de serviço'],
    ['prestador', '/contratos/prestadores/pr1', '/prestadores', 'Nome da empresa', 'Prestadores de serviço'],
  ])('edita e exclui um %s com confirmação e volta à lista', async (_nome, caminho, rota, rotuloCampo, tituloLista) => {
    const id = caminho.split('/').at(-1)!;
    const item = { id, nome: 'Cadastro X', descricao: null, cnpj: null, telefone: null, email: null, cobrePreventiva: true, cobreCorretiva: true, _count: { itens: 0, contratos: 0 } };
    const chamadas = mockFetch({
      ...usuarioLogado('OPERADOR'),
      [`${rota}/${id}`]: { body: {} },
      [rota]: { body: [item] },
      '/dashboard/alertas': { body: [] },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    window.history.replaceState(null, '', caminho);
    render(<App />);

    const campo = await screen.findByLabelText(rotuloCampo);
    await waitFor(() => expect(campo).toHaveValue('Cadastro X'));
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Cadastro Y');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      const patch = chamadas.find((c) => c.init?.method === 'PATCH' && c.url.endsWith(`${rota}/${id}`));
      expect(JSON.parse(String(patch!.init!.body))).toMatchObject({ nome: 'Cadastro Y' });
    });
    expect(await screen.findByRole('heading', { name: tituloLista })).toBeInTheDocument();

    window.history.replaceState(null, '', caminho);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('"Cadastro X"'));
    await waitFor(() => expect(chamadas.some((c) => c.init?.method === 'DELETE' && c.url.endsWith(`${rota}/${id}`))).toBe(true));
  });

  it('um cadastro inexistente mostra o aviso e não permite salvar', async () => {
    mockFetch({ ...usuarioLogado('OPERADOR'), '/prestadores': { body: [] }, '/dashboard/alertas': { body: [] } });
    window.history.replaceState(null, '', '/contratos/prestadores/nao-existe');
    render(<App />);
    expect(await screen.findByText('Cadastro não encontrado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });
});
