import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

function operador(permissoes: string[]) {
  return {
    '/auth/me': {
      body: {
        id: '1',
        nome: 'Operadora Teste',
        email: 'op@joinville.sc.gov.br',
        matricula: '10001',
        perfil: 'OPERADOR',
        unidadeId: null,
        unidadeNome: null,
        permissoes,
      },
    },
    '/dashboard/alertas': { body: [] },
  };
}

function abrir(rota: string) {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', rota);
  return render(<App />);
}

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('Menu e rotas conforme as permissões do operador', () => {
  it('mostra no menu só as áreas liberadas', async () => {
    mockFetch({ ...operador(['ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR']) });
    abrir('/');
    const patrimonio = within(await screen.findByRole('group', { name: 'Patrimônio' }));
    await userEvent.click(patrimonio.getByRole('button', { name: 'Administração' }));
    const administracao = within(patrimonio.getByRole('group', { name: 'Administração' }));
    expect(administracao.getByRole('link', { name: 'Atas' })).toHaveAttribute('href', '/atas');
    expect(administracao.getByRole('link', { name: 'Relatórios' })).toBeInTheDocument();
    expect(administracao.queryByRole('link', { name: 'Conferência para Pagamento' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Contratos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Estoque' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Configurações' })).not.toBeInTheDocument();
  });

  it('apresenta o cadastro de prestadores em Contratos para quem só gerencia contratos', async () => {
    mockFetch({ ...operador(['CONTRATOS_GERENCIAR']), '/contratos': { body: [] } });
    abrir('/contratos');
    expect(await screen.findByRole('link', { name: 'Prestadores de Serviço' })).toHaveAttribute('href', '/contratos/prestadores');
    expect(screen.queryByRole('link', { name: 'Configurações' })).not.toBeInTheDocument();
  });

  it('endereço de uma área sem permissão volta ao início', async () => {
    mockFetch({ ...operador(['ATAS_GERENCIAR']), '/contratos': { body: [] } });
    abrir('/contratos');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
  });

  it('leva da conferência para as planilhas do SEI na modalidade escolhida', async () => {
    mockFetch({
      ...operador(['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR']),
      '/manutencoes/gestao-medicoes?tipo=CIVIL': { body: [] },
      '/manutencoes/gestao-medicoes?tipo=EQUIPAMENTO': { body: [] },
      '/manutencoes?tipo=EQUIPAMENTO': { body: [] },
    });
    abrir('/administracao/medicoes');
    expect(await screen.findByRole('heading', { name: 'Conferência para Pagamento · Civil' })).toBeVisible();
    const civil = within(screen.getByRole('group', { name: 'Civil' }));
    const administracao = within(civil.getByRole('group', { name: 'Administração' }));
    expect(administracao.getAllByRole('link').map(link => link.textContent)).toEqual(['Conferência para Pagamento']);
    expect(administracao.getByRole('link', { name: 'Conferência para Pagamento' })).toHaveAttribute('aria-current', 'page');

    const modalidades = within(screen.getByRole('navigation', { name: 'Modalidade da Conferência para Pagamento' }));
    await userEvent.click(modalidades.getByRole('link', { name: 'Equipamentos' }));
    const equipamentos = within(screen.getByRole('group', { name: 'Equipamentos' }));
    expect(within(equipamentos.getByRole('group', { name: 'Administração' }))
      .getByRole('link', { name: 'Conferência para Pagamento' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('link', { name: 'Conferir Medições' }));
    expect(await screen.findByRole('heading', { name: 'Conferir Medições · Equipamentos' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Planilhas para o SEI' }));
    expect(await screen.findByRole('heading', { name: 'Conferência para Pagamento · Equipamentos' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copiar Tabela para o SEI' })).toBeVisible();
  });

  it('restringe a conferência para pagamento à função de medição', async () => {
    const chamadas = mockFetch({ ...operador(['MANUTENCAO_CONSULTAR']) });
    abrir('/administracao/medicoes?etapa=conferencia');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(screen.queryByRole('link', { name: 'Conferência para Pagamento' })).not.toBeInTheDocument();
    expect(chamadas.some(({ url }) => url.includes('/manutencoes?tipo=') || url.includes('/manutencoes/gestao-medicoes'))).toBe(false);
  });

  it('sem nenhuma permissão, só a tela inicial', async () => {
    mockFetch({ ...operador([]) });
    abrir('/atas');
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(screen.queryByRole('link', { name: 'Atas' })).not.toBeInTheDocument();
  });
});

describe('Cadastro de usuário: permissões do operador', () => {
  const base = {
    ...operador(['USUARIOS_ADMINISTRAR']),
    '/usuarios/modelos-permissoes': { body: [] },
    '/usuarios': { body: [] },
    '/unidades': { body: [] },
    '/prestadores': { body: [] },
  };

  it('a seção de permissões só aparece para o perfil Operador', async () => {
    mockFetch(base);
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    expect(screen.queryByText('Permissões de Acesso')).not.toBeInTheDocument();
    await userEvent.selectOptions(perfil, 'GALPAO');
    expect(screen.queryByText('Permissões de Acesso')).not.toBeInTheDocument();
    await userEvent.selectOptions(perfil, 'OPERADOR');
    expect(screen.getByText('Permissões de Acesso')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Manutenção · Chamados'));
    for (const rotulo of ['Consultar Chamados', 'Abrir Chamados']) {
      expect(screen.getByRole('checkbox', { name: rotulo })).not.toBeChecked();
    }
    for (const nome of ['Planejamento', 'Orçamentos', 'Administração · Contratos', 'Administração · Atas', 'Administração · Monitoramento']) {
      expect(screen.getByRole('combobox', { name: nome })).toHaveValue('');
    }
    for (const [categoria, funcao] of [
      ['Manutenção · Triagem', 'Triar Chamados'],
      ['Estoque', 'Gerenciar Estoque'],
      ['Relatórios', 'Visualizar Relatórios'],
    ]) {
      const titulo = screen.getByText(categoria, { selector: 'summary strong' });
      expect(titulo.closest('details')).not.toHaveAttribute('open');
      await userEvent.click(titulo);
      expect(titulo.closest('details')).toHaveAttribute('open');
      expect(screen.getByRole('checkbox', { name: funcao })).not.toBeChecked();
    }
  });

  it('aplica um modelo interno editável e oferece apoio e coordenação para a unidade', async () => {
    mockFetch(base);
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    await userEvent.selectOptions(perfil, 'TECNICO');
    await userEvent.click(screen.getByText('Manutenção · Avaliação Técnica e Vistorias'));
    const avaliar = screen.getByRole('checkbox', { name: 'Realizar Avaliação Técnica' });
    expect(avaliar).toBeChecked();
    await userEvent.click(avaliar);
    expect(avaliar).not.toBeChecked();
    await userEvent.selectOptions(perfil, 'GESTOR');
    expect(screen.getByRole('checkbox', { name: 'Registrar Vistorias' })).toBeChecked();
    await userEvent.click(screen.getByText('Manutenção · Medição e Gestão'));
    expect(screen.getByRole('checkbox', { name: 'Conferir Medições' })).not.toBeChecked();
    await userEvent.selectOptions(perfil, 'UNIDADE');
    const atribuicao = screen.getByLabelText('Atribuição na Unidade');
    await userEvent.selectOptions(atribuicao, 'COORDENACAO');
    expect(atribuicao).toHaveValue('COORDENACAO');
    expect(within(atribuicao).getByRole('option', { name: 'Apoio' })).toBeInTheDocument();
    expect(screen.queryByText('Permissões de Acesso')).not.toBeInTheDocument();
  });

  it('cadastra o perfil SAP com os dados de identificação e acesso à fila de aprovação', async () => {
    const chamadas = mockFetch({ ...base, '/usuarios': init => init?.method === 'POST' ? { status: 201, body: { id: 'sap' } } : { body: [] } });
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    await userEvent.selectOptions(perfil, 'SAP');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar Sugestões de SAP' }));
    await userEvent.type(screen.getByLabelText('E-mail'), 'sap@exemplo.org');
    await userEvent.type(screen.getByLabelText('Matrícula'), '00027');
    await userEvent.type(screen.getByLabelText('IP Fixo para a Intranet'), '192.0.2.20');
    await userEvent.type(screen.getByLabelText('Número de Usuário da Prefeitura'), 'sap.pessoa');
    expect(screen.getByRole('link', { name: 'Solicitações de Perfil' })).toHaveAttribute('href', '/configuracoes/usuarios/pedidos-acesso');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(chamadas.some(c => c.init?.method === 'POST' && c.url.endsWith('/usuarios'))).toBe(true));
    const envio = chamadas.find(c => c.init?.method === 'POST' && c.url.endsWith('/usuarios'));
    expect(JSON.parse(String(envio?.init?.body))).toMatchObject({
      perfil: 'OPERADOR', tipoConta: 'SAP', matricula: '00027', ipFixo: '192.0.2.20', numeroUsuarioPrefeitura: 'sap.pessoa',
      permissoes: expect.arrayContaining(['USUARIOS_ADMINISTRAR', 'RELATORIOS_VISUALIZAR', 'CONTRATOS_GERENCIAR']),
    });
  });

  it('envia as permissões marcadas ao cadastrar', async () => {
    const chamadas = mockFetch({ ...base, '/usuarios': (init) => (init?.method === 'POST' ? { status: 201, body: { id: 'novo' } } : { body: [] }) });
    abrir('/configuracoes/usuarios/novo');
    const email = await screen.findByLabelText('E-mail');
    await waitFor(() => expect(email).toBeEnabled());
    await userEvent.type(email, 'nova@joinville.sc.gov.br');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'OPERADOR');
    await userEvent.click(screen.getByText('Manutenção · Triagem'));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Triar Chamados' }));
    await userEvent.click(screen.getByText('Relatórios', { selector: 'summary strong' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Visualizar Relatórios' }));
    await userEvent.click(screen.getByText('Relatórios', { selector: 'summary strong' }));
    expect(screen.getByText(/^2 de \d+ selecionadas$/)).toBeInTheDocument();
    await userEvent.click(screen.getByText('Relatórios', { selector: 'summary strong' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Visualizar Relatórios' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Administração · Atas' }), 'ATAS_GERENCIAR');
    expect(screen.getByText(/^2 de \d+ selecionadas$/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(chamadas.some((c) => c.init?.method === 'POST' && c.url.includes('/usuarios'))).toBe(true));
    const envio = chamadas.find((c) => c.init?.method === 'POST' && c.url.includes('/usuarios'))!;
    expect(JSON.parse(String(envio.init?.body))).toMatchObject({
      perfil: 'OPERADOR',
      permissoes: ['MANUTENCAO_TRIAR', 'ATAS_GERENCIAR'],
    });
  });

  it('salva, aplica e atualiza um modelo personalizado a partir da mesma tela', async () => {
    const chamadas = mockFetch({
      '/usuarios/modelos-permissoes/modelo-1': init => ({
        body: { id: 'modelo-1', ...JSON.parse(String(init?.body)) },
      }),
      ...base,
      '/usuarios/modelos-permissoes': init => init?.method === 'POST'
        ? { status: 201, body: { id: 'modelo-1', ...JSON.parse(String(init.body)) } }
        : { body: [] },
    });
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    await userEvent.selectOptions(perfil, 'OPERADOR');
    await userEvent.click(screen.getByText('Manutenção · Chamados'));
    const chamados = within(screen.getByRole('group', { name: 'Manutenção · Chamados' }));
    await userEvent.click(chamados.getByRole('button', { name: 'Marcar Categoria' }));
    await userEvent.click(screen.getByText('Relatórios', { selector: 'summary strong' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Visualizar Relatórios' }));
    const planejamento = screen.getByRole('combobox', { name: 'Planejamento' });
    const orcamentos = screen.getByRole('combobox', { name: 'Orçamentos' });
    await userEvent.selectOptions(planejamento, 'PLANEJAMENTO_CONSULTAR');
    await userEvent.selectOptions(orcamentos, 'ORCAMENTOS_EDITAR');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar como Modelo' }));
    await userEvent.type(screen.getByLabelText('Nome do Modelo'), 'Chamados e Relatórios');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar Modelo' }));
    expect(await screen.findByText('Modelo Chamados e Relatórios salvo.')).toBeVisible();
    const criacao = chamadas.find(chamada => chamada.init?.method === 'POST')!;
    expect(criacao.url).toMatch(/modelos-permissoes$/);
    expect(JSON.parse(String(criacao.init?.body))).toEqual({
      nome: 'Chamados e Relatórios',
      permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'RELATORIOS_VISUALIZAR', 'PLANEJAMENTO_CONSULTAR', 'ORCAMENTOS_EDITAR'],
    });

    await userEvent.click(chamados.getByRole('button', { name: 'Limpar Categoria' }));
    expect(screen.getByRole('checkbox', { name: 'Visualizar Relatórios' })).toBeChecked();
    await userEvent.selectOptions(planejamento, '');
    await userEvent.selectOptions(orcamentos, 'ORCAMENTOS_CONSULTAR');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar Modelo' }));
    expect(planejamento).toHaveValue('PLANEJAMENTO_CONSULTAR');
    expect(orcamentos).toHaveValue('ORCAMENTOS_EDITAR');
    expect(screen.getByRole('checkbox', { name: 'Consultar Chamados' })).toBeChecked();
    await userEvent.selectOptions(planejamento, 'PLANEJAMENTO_EDITAR');
    await userEvent.selectOptions(orcamentos, 'ORCAMENTOS_CONSULTAR');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Abrir Chamados' }));
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar com a Seleção' }));
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar Modelo' }));
    expect(await screen.findByText('Modelo Chamados e Relatórios salvo.')).toBeVisible();
    const atualizacao = chamadas.find(chamada => chamada.init?.method === 'PATCH')!;
    expect(atualizacao.url).toMatch(/modelos-permissoes\/modelo-1$/);
    expect(JSON.parse(String(atualizacao.init?.body)).permissoes).toEqual(['MANUTENCAO_CONSULTAR', 'RELATORIOS_VISUALIZAR', 'PLANEJAMENTO_EDITAR', 'ORCAMENTOS_CONSULTAR']);
    expect(chamadas.some(chamada => chamada.init?.method === 'POST' && chamada.url.endsWith('/usuarios'))).toBe(false);
  });

  it('na edição carrega as permissões do operador e não as envia para outros perfis', async () => {
    const op = { id: 'u9', nome: 'Op Nove', email: 'nove@j.sc.gov.br', matricula: '9', perfil: 'OPERADOR', unidadeId: null, ativo: true, permissoes: ['ESTOQUE_GERENCIAR'] };
    const gal = { id: 'u8', nome: 'Gal Oito', email: 'oito@j.sc.gov.br', matricula: '8', perfil: 'GALPAO', unidadeId: 'un1', ativo: true, permissoes: [] };
    mockFetch({ ...base, '/usuarios': { body: [op, gal] }, '/unidades': { body: [{ id: 'un1', nome: 'UBS', tipo: 'UBSF', ativo: true }] } });
    abrir('/configuracoes/usuarios/u9');
    await userEvent.click(await screen.findByText('Estoque', { selector: 'summary strong' }));
    expect(screen.getByRole('checkbox', { name: 'Gerenciar Estoque' })).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Administração · Atas' })).toHaveValue('');
  });
});

describe('Detalhe da manutenção conforme as permissões do operador', () => {
  const chamado = {
    id: 'm1',
    numero: 7,
    tipo: 'EQUIPAMENTO',
    status: 'PENDENTE_APROVACAO',
    descricaoProblema: 'Não atinge a temperatura adequada',
    criadoEm: '2026-10-01T13:00:00.000Z',
    confirmadoUnidade: false,
    confirmadoGestor: false,
    equipamento: { id: 'e1', tombamento: '12345/2024', descricao: 'Autoclave', tipoEquipamento: { nome: 'Autoclave Vertical' } },
    unidade: { id: 'u1', nome: 'UBS Centro' },
    solicitante: { nome: 'Rodrigo' },
    contrato: null,
  };
  const rotas = (permissoes: string[]) => ({
    ...operador(permissoes),
    '/manutencoes/m1/historico': { body: [] },
    '/manutencoes/m1/trajetoria': { body: [] },
    '/manutencoes/m1': { body: chamado },
    '/contratos': { body: [] },
  });

  it('quem só consulta vê o chamado, mas sem aprovar nem negar', async () => {
    mockFetch(rotas(['MANUTENCAO_CONSULTAR']));
    abrir('/manutencoes/m1');
    expect(await screen.findByText('Não atinge a temperatura adequada')).toBeInTheDocument();
    // sem nenhuma ação disponível o menu nem aparece
    expect(screen.queryByRole('button', { name: 'Ações' })).not.toBeInTheDocument();
  });

  it('quem tria vê aprovar e negar', async () => {
    mockFetch(rotas(['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR']));
    abrir('/manutencoes/m1');
    await userEvent.click(await screen.findByRole('button', { name: 'Ações' }));
    expect(await screen.findByRole('menuitem', { name: 'Aprovar chamado' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Negar chamado' })).toBeInTheDocument();
  });
});
