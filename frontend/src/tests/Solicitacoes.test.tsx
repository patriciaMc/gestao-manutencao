import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { acao, mockFetch } from './mock-fetch';

const me = {
  '/auth/me': {
    body: {
      id: '1',
      nome: 'Operador de Teste',
      email: 'unidade@example.org',
      matricula: 'TESTE-01',
      perfil: 'UNIDADE',
      unidadeId: 'u1',
      unidadeNome: 'UBS Centro',
    },
  },
};

describe('Solicitações (UC10/UC13/UC16)', () => {
  it('separa as filas de triagem por modalidade e usa o número próprio', async () => {
    localStorage.setItem('sgp_token', 'token-teste');
    const base = { unidade: { id: 'u1', nome: 'UBS Centro' }, tipo: 'CIVIL', status: 'PENDENTE_APROVACAO' };
    const reparo = { ...base, id: 'm1', numero: 1, titulo: 'Reparo elétrico', criadoEm: '2026-05-01', categoriaCivil: { nome: 'Elétrica' } };
    const vazamento = { ...base, id: 'm2', numero: 2, titulo: 'Reparo no corredor', criadoEm: '2026-05-02', descricaoProblema: 'Vazamento contínuo' };
    const ar = { ...base, id: 'm3', numero: 3, titulo: 'Reparo do aparelho', tipo: 'EQUIPAMENTO', status: 'AVALIADO', criadoEm: '2026-05-03', equipamento: { descricao: 'Ar-condicionado' } };
    const chamadas = mockFetch({
      '/auth/me': { body: { ...me['/auth/me'].body, perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'MANUTENCAO_ESCREVER'] } },
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro' }] },
      '/solicitacoes': { body: [] },
      '/manutencoes?tipo=CIVIL&status=PENDENTE_APROVACAO': { body: [reparo, vazamento] },
      '/manutencoes?tipo=CIVIL&status=AVALIADO': { body: [] },
      '/manutencoes?tipo=EQUIPAMENTO&status=PENDENTE_APROVACAO': { body: [] },
      '/manutencoes?tipo=EQUIPAMENTO&status=AVALIADO': { body: [ar] },
      '/manutencoes': { body: [reparo, vazamento, ar] },
    });
    render(<App />);
    const submenus = await screen.findByRole('group', { name: 'Submódulos de Manutenção' });
    expect(within(submenus).getByRole('link', { name: 'Civil' })).toHaveAttribute('href', '/solicitacoes?modulo=civil');
    expect(within(submenus).getByRole('link', { name: 'Equipamentos' })).toHaveAttribute('href', '/solicitacoes?modulo=equipamentos');
    await userEvent.click(within(submenus).getByRole('button', { name: 'Expandir opções de Civil' }));
    await userEvent.click(within(submenus).getByRole('link', { name: 'Triagem Civil' }));
    await screen.findByText('Vazamento contínuo');
    expect(screen.getByRole('link', { name: 'Abrir chamado civil' })).toHaveAttribute(
      'href', '/solicitacoes/nova?tipo=MANUTENCAO&natureza=CIVIL',
    );
    expect(screen.queryByRole('link', { name: /nova triagem/i })).not.toBeInTheDocument();
    const tabela = screen.getByRole('table', { name: 'Solicitações da seleção atual' });
    expect(within(tabela).getAllByText(/^MAN-/).map((el) => el.textContent)).toEqual(['MAN-0002', 'MAN-0001']);
    await userEvent.type(screen.getByRole('textbox', { name: 'Buscar Chamados' }), 'eletrica centro');
    expect(within(tabela).getByText('MAN-0001')).toBeInTheDocument();
    expect(within(tabela).queryByText('MAN-0002')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole('textbox', { name: 'Buscar Chamados' }));
    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'Elétrica');
    expect(within(tabela).queryByText('MAN-0002')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Situação' })).toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText('Unidade'), 'u1');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'CONCLUIDA');
    await userEvent.type(screen.getByRole('textbox', { name: 'Buscar Chamados' }), 'MAN-0001');
    await waitFor(() => expect(chamadas.some(({ url }) =>
      url.endsWith('/manutencoes?unidadeId=u1&tipo=CIVIL&status=CONCLUIDA'),
    )).toBe(true));
    await userEvent.click(screen.getByRole('button', { name: 'Limpar Filtros' }));
    expect(screen.getByLabelText('Unidade')).toHaveValue('');
    expect(screen.getByLabelText('Status')).toHaveValue('');
    await userEvent.click(within(submenus).getByRole('button', { name: 'Expandir opções de Equipamentos' }));
    await userEvent.click(within(submenus).getByRole('link', { name: 'Triagem Equipamentos' }));
    expect(await within(tabela).findByText('MAN-0003')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir chamado de equipamentos' })).toHaveAttribute(
      'href', '/solicitacoes/nova?modulo=equipamentos&tipo=MANUTENCAO&natureza=EQUIPAMENTO',
    );
    expect(screen.queryByRole('link', { name: /nova triagem/i })).not.toBeInTheDocument();
    expect(within(tabela).queryByText('MAN-0002')).not.toBeInTheDocument();
    expect(chamadas.some(({ url }) => url.endsWith('/manutencoes?tipo=EQUIPAMENTO&status=AVALIADO'))).toBe(true);
  });

  it('unidade cria solicitação de ampliação pelo catálogo de tipos', async () => {
    localStorage.setItem('sgp_token', 'token-teste');
    window.history.replaceState(null, '', '/solicitacoes/nova?modulo=patrimonio');
    const chamadas = mockFetch({
      ...me,
      '/solicitacoes/layouts-elegiveis': { body: [
        { id: 'layout-1', titulo: 'Ampliação do consultório', origem: 'PROJETOS', processoSei: '26.0.000123-4' },
      ] },
      '/solicitacoes': (init) =>
        init?.method === 'POST'
          ? {
              status: 201,
              body: { ids: ['nova'] },
            }
          : { body: [] },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': {
        body: [
          {
            id: 'c1',
            nome: 'Esterilização',
            tipos: [{ id: '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b6', codigo: 'AUT-V75', nome: 'Autoclave Vertical 75L', categoriaId: 'c1' }],
          },
        ],
      },
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Nova Solicitação Patrimonial' })).toBeVisible();
    expect(screen.getByLabelText('Unidade Solicitante')).toHaveValue('UBS Centro');
    expect(screen.queryByLabelText('Título da Solicitação')).not.toBeInTheDocument();

    // Tipo escolhido num seletor na própria página; o formulário aparece abaixo
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Tipo de Solicitação' }),
      'AMPLIACAO',
    );

    // Formulário do tipo escolhido — Ampliação aceita múltiplos itens
    // numa lista repetível (feedback do cliente 17/08). O item é escolhido
    // num <select> agrupado por categoria, como nos demais formulários.
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Tipo de Item' })).toBeInTheDocument(),
    );
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Tipo de Item' }),
      '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b6',
    );
    await userEvent.type(
      screen.getByPlaceholderText(/Explique o motivo/),
      'Ampliação da capacidade de esterilização',
    );
    // o título é obrigatório: sem ele o envio fica bloqueado
    expect(screen.getByRole('button', { name: 'Enviar Solicitação' })).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Título da Solicitação' }), '  Esterilização da UBS Centro  ');
    await userEvent.selectOptions(screen.getByLabelText(/ambiente de uso/i), 'ADMINISTRATIVO');
    await userEvent.click(screen.getByRole('radio', { name: /sem impacto assistencial/i }));
    expect(screen.getByRole('button', { name: 'Enviar Solicitação' })).toBeDisabled();
    await userEvent.click(screen.getByText('Dados Complementares'));
    await userEvent.selectOptions(screen.getByLabelText('Alteração de Layout'), 'layout-1');
    expect(screen.getByLabelText(/número do processo sei/i)).toHaveValue('26.0.000123-4');
    expect(screen.getByRole('button', { name: 'Enviar Solicitação' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Enviar Solicitação' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Solicitações Patrimoniais' })).toBeInTheDocument();
    });
    const post = chamadas.find(
      (c) => c.url.includes('/solicitacoes') && c.init?.method === 'POST',
    );
    expect(post).toBeDefined();
    const corpo = JSON.parse(String(post!.init!.body));
    expect(corpo.tipo).toBe('AMPLIACAO');
    expect(corpo.processoSei).toBe('26.0.000123-4');
    expect(corpo.layout).toEqual({ id: 'layout-1', origem: 'PROJETOS' });
    expect(corpo.titulo).toBe('Esterilização da UBS Centro');
    expect(corpo.itens).toEqual([
      { tipoEquipamentoId: '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b6', quantidade: 1 },
    ]);
    expect(corpo.origemRecurso).toBeUndefined();
  });

  it('a lista mostra o número e o título da solicitação, sem repetir o nome do item', async () => {
    localStorage.setItem('sgp_token', 'token-teste');
    mockFetch({
      ...me,
      '/manutencoes': { body: [] },
      '/solicitacoes': {
        body: [
          {
            id: 's9',
            numero: 9,
            titulo: 'Consultório novo da UBS Norte',
            tipo: 'AMPLIACAO',
            status: 'PENDENTE_APROVACAO',
            justificativa: 'Novo consultório',
            quantidade: 1,
            anexoUrl: null,
            criadoEm: '2026-05-02T10:00:00.000Z',
            unidadeOrigem: { id: 'u1', nome: 'UBS Norte' },
            unidadeDestino: null,
            equipamento: null,
            tipoEquipamento: { id: 't1', nome: 'Autoclave Vertical', codigo: 'AUT-1' },
            criadoPor: { nome: 'Solicitante de Teste' },
          },
        ],
      },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
    });
    render(<App />);
    await waitFor(() => expect(screen.getByText(/bem-vindo/i)).toBeInTheDocument());
    await userEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: /solicitações/i }));
    expect(await screen.findByRole('link', { name: 'Ver solicitação de Consultório novo da UBS Norte' })).toBeInTheDocument();
    expect(screen.getByText('SOL-0009')).toBeInTheDocument();
    expect(screen.queryByText('Autoclave Vertical')).not.toBeInTheDocument();
  });

  it('lista solicitações com tipo e status', async () => {
    localStorage.setItem('sgp_token', 'token-teste');
    mockFetch({
      ...me,
      '/manutencoes': { body: [] },
      '/solicitacoes': {
        body: [
          {
            id: 's1',
            tipo: 'CESSAO_USO',
            status: 'PENDENTE_APROVACAO',
            justificativa: 'UBS Centro necessita de um equipamento adicional',
            motivoNegacao: null,
            quantidade: null,
            origemRecurso: null,
            anexoUrl: null,
            entidadeExternaNome: 'Hospital Regional',
            dataRetornoPrevista: null,
            automatica: false,
            criadoEm: '2026-05-02T10:00:00.000Z',
            valorVinculado: null,
            unidadeOrigem: { id: 'u1', nome: 'UBS Sul' },
            unidadeDestino: null,
            equipamento: { id: 'e1', tombamento: '12348/2023', descricao: 'Autoclave Vertical 21L' },
            tipoEquipamento: null,
            ata: null,
            criadoPor: { nome: 'Solicitante Fictício' },
          },
        ],
      },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
    });
    render(<App />);
    await waitFor(() => expect(screen.getByText(/bem-vindo/i)).toBeInTheDocument());
    await userEvent.click(
      within(screen.getByRole('navigation')).getByRole('link', { name: /solicitações/i }),
    );
    await waitFor(() => {
      expect(screen.getAllByText('Cessão de Uso').length).toBeGreaterThan(0);
      expect(screen.queryByText('#12348/2023')).not.toBeInTheDocument();
      expect(screen.getAllByText('Pendente Aprovação').length).toBeGreaterThan(0);
    });
  });
});

const pedido = {
  id: 's1', numero: 12, tipo: 'AMPLIACAO', status: 'PENDENTE_APROVACAO',
  justificativa: 'Ampliar atendimento', quantidade: 2, origemRecurso: 'REGULAR',
  automatica: false, criadoEm: '2026-05-02T10:00:00.000Z',
  unidadeOrigem: { id: 'u1', nome: 'UBS Centro' },
  tipoEquipamento: { id: 't1', nome: 'Autoclave de teste', codigo: 'AUT' },
};

async function selecionarVisualizacao(rotulo: string) {
  const seletor = screen.getByRole('button', { name: /^(Todas|Ampliação|Substituição|Empréstimo|Recolhimento|Cessão de Uso)$/ });
  await userEvent.click(seletor);
  await userEvent.click(screen.getByRole('menuitemradio', { name: rotulo }));
}

async function abrirFiltros() {
  const botao = screen.getByRole('button', { name: 'Filtrar' });
  if (botao.getAttribute('aria-expanded') !== 'true') await userEvent.click(botao);
}

function abrirLista(rotas: Parameters<typeof mockFetch>[0], perfil = 'UNIDADE') {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitacoes');
  const chamadas = mockFetch({
    '/auth/me': { body: { ...me['/auth/me'].body, perfil } },
    // A lista de Solicitações também traz as manutenções (perfis que as enxergam)
    ...(perfil === 'GALPAO' ? {} : { '/manutencoes': { body: [] } }),
    ...rotas,
  });
  render(<App />);
  return chamadas;
}

it('pagina solicitações e abre o detalhe em página própria pelo teclado', async () => {
  const lista = Array.from({ length: 12 }, (_, i) => ({
    ...pedido, id: `s${i}`, tipoEquipamento: { ...pedido.tipoEquipamento, nome: `Item ${i + 1}` },
  }));
  abrirLista({
    '/solicitacoes/s10': { body: lista[10] },
    '/solicitacoes': { body: lista },
  });
  await screen.findByText('Item 1');
  expect(screen.queryByText('Item 11')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
  expect(screen.getByText('Item 11')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled();
  const detalhes = screen.getByRole('link', { name: 'Ver solicitação de Item 11' });
  detalhes.focus();
  await userEvent.keyboard('{Enter}');
  expect(await screen.findByRole('heading', { name: 'Item 11' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Ampliar atendimento')).toBeInTheDocument();
  // sem tombamento (ampliação), o apoio é o código do tipo do item
  const informacoes = screen.getByRole('heading', { name: 'Informações da Solicitação' }).closest('section') as HTMLElement;
  expect(within(informacoes).getByText('Item').nextElementSibling).toHaveTextContent(`Item 11${pedido.tipoEquipamento.codigo}`);
});

it('gestor aprova a solicitação pela página de detalhe e permanece nela', async () => {
  let aprovada = false;
  const chamadas = abrirLista({
    '/solicitacoes/s1/aprovar': () => {
      aprovada = true;
      return { body: {} };
    },
    '/solicitacoes/s1': () => ({
      body: aprovada ? { ...pedido, status: 'RESERVADO' } : pedido,
    }),
    '/solicitacoes': { body: [pedido] },
  }, 'OPERADOR');
  expect(await screen.findByText('SOL-0012')).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  expect(await screen.findByLabelText('Número SOL-0012')).toBeInTheDocument();
  await acao('Aprovar solicitação');
  await userEvent.selectOptions(screen.getByLabelText(/prioridade/i), '1');
  await userEvent.click(screen.getByRole('button', { name: /confirmar aprovação/i }));

  await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/solicitacoes/s1/aprovar'))).toBe(true));
  const post = chamadas.find((c) => c.url.endsWith('/solicitacoes/s1/aprovar'));
  expect(JSON.parse(String(post?.init?.body))).toEqual({ prioridade: 1 });
  expect(screen.getByRole('heading', { name: 'Autoclave de teste' })).toBeInTheDocument();
});

it('refina pseudo-status de recolha e limpa status incompatível ao mudar de tipo', async () => {
  const patrimonio = { ...pedido, id: 'p', tipo: 'RECOLHA', status: 'AGUARDANDO_ENTREGA' };
  const branet = { ...patrimonio, id: 'b', pedidoEntregaRegistradoEm: '2026-05-04T10:00:00.000Z',
    tipoEquipamento: { ...pedido.tipoEquipamento, nome: 'Item Branet' } };
  const chamadas = abrirLista({
    '/solicitacoes?tipo=RECOLHA&status=AGUARDANDO_ENTREGA': { body: [patrimonio, branet] },
    '/solicitacoes': { body: [patrimonio, branet] },
  });
  await screen.findByText('Item Branet');
  await selecionarVisualizacao('Recolhimento');
  await abrirFiltros();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por status' }), 'AGUARDANDO_RECOLHA_BRANET');
  await waitFor(() => expect(screen.queryByText('Autoclave de teste')).not.toBeInTheDocument());
  expect(screen.getByText('Item Branet')).toBeInTheDocument();
  expect(chamadas.some((c) => c.url.endsWith('tipo=RECOLHA&status=AGUARDANDO_ENTREGA'))).toBe(true);
  await selecionarVisualizacao('Empréstimo');
  await abrirFiltros();
  expect(screen.getByRole('combobox', { name: 'Filtrar por status' })).toHaveValue('');
  expect(screen.queryByRole('option', { name: 'Aguardando Recolhimento (Branet)' })).not.toBeInTheDocument();
});

it('filtra disponibilidade para reserva e preserva restrição de criação do galpão', async () => {
  abrirLista({ '/solicitacoes': { body: [
    { ...pedido, status: 'AGUARDANDO_DISPONIBILIDADE', disponivelParaReserva: true },
    { ...pedido, id: 's2', status: 'AGUARDANDO_DISPONIBILIDADE', disponivelParaReserva: false,
      tipoEquipamento: { ...pedido.tipoEquipamento, nome: 'Sem estoque' } },
  ] } }, 'GALPAO');
  await screen.findByText('Sem estoque');
  expect(screen.queryByRole('link', { name: /nova solicitação/i })).not.toBeInTheDocument();
  await abrirFiltros();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por status' }), 'DISPONIVEL_PARA_RESERVA');
  await waitFor(() => expect(screen.queryByText('Sem estoque')).not.toBeInTheDocument());
  expect(screen.getByText('Autoclave de teste')).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por status' }), '');
  await screen.findByText('Sem estoque');
});

it('oferece nova tentativa quando a consulta falha', async () => {
  let falhar = true;
  abrirLista({ '/solicitacoes': () => falhar
    ? { status: 500, body: { mensagem: 'Falha temporária' } }
    : { body: [pedido] } });
  await screen.findByText('Não foi possível carregar as solicitações.');
  expect(screen.queryByText('Nenhuma solicitação encontrada')).not.toBeInTheDocument();
  falhar = false;
  await userEvent.click(screen.getByRole('button', { name: 'Tentar Novamente' }));
  await screen.findByText('Autoclave de teste');
});

it('gestor ajusta o tombamento, o formulário fecha e a confirmação aparece', async () => {
  let tombamento = '90001';
  const validacao = () => ({
    ...pedido,
    status: 'AGUARDANDO_VALIDACAO',
    recebimentoOk: false,
    observacaoRecebimento: 'Divergência de patrimônio: esperado 11, informado 90001.',
    itensGerados: [{ id: '3f2b8a0e-6c1d-4a39-9f43-5d7a1c2e9b10', descricao: 'Autoclave', tombamento }],
  });
  const chamadas = abrirLista({
    '/solicitacoes/s1/ajustar-tombamento': (init) => {
      tombamento = JSON.parse(String(init?.body)).itens[0].tombamento;
      return { body: {} };
    },
    '/solicitacoes/s1': () => ({ body: validacao() }),
    '/solicitacoes': { body: [validacao()] },
  }, 'OPERADOR');
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  await acao('Ajustar tombamento');
  const campo = screen.getByRole('textbox', { name: 'Tombamento do item 1' });
  await userEvent.clear(campo);
  await userEvent.type(campo, '11');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar Ajuste' }));

  await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/ajustar-tombamento'))).toBe(true));
  const patch = chamadas.find((c) => c.url.endsWith('/ajustar-tombamento'));
  expect(JSON.parse(String(patch?.init?.body)).itens[0]).toMatchObject({ tombamento: '11' });
  // O painel fecha e a ação segue disponível no menu, com os dados recarregados
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar Ajuste' })).not.toBeInTheDocument());
  await userEvent.click(await screen.findByRole('button', { name: 'Ações' }));
  expect(await screen.findByRole('menuitem', { name: 'Ajustar tombamento' })).toBeInTheDocument();
});

it('Patrimônio autoriza a inclusão vinculada ao layout com justificativa', async () => {
  const detalhe = { ...pedido, tipo: 'AMPLIACAO', prioridadeTriagem: 2, processoSei: '26.0.000123-4',
    layoutProjetoId: 'layout-1', layoutProjeto: { titulo: 'Ampliação do consultório' } };
  const chamadas = abrirLista({
    '/solicitacoes/s1/conferencia-layout': { body: {
      aprovado: 1, temPba: true, inventario: 1, comprometido: 0, projetado: 2, exigeExcecao: true,
    } },
    '/solicitacoes/s1/aprovar': { body: {} },
    '/solicitacoes/s1': { body: detalhe },
    '/solicitacoes': { body: [detalhe] },
  }, 'OPERADOR');
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  expect(await screen.findByText('26.0.000123-4')).toBeInTheDocument();
  await acao('Aprovar solicitação');
  const autorizar = await screen.findByRole('checkbox', { name: /autorizar inclusão fora do padrão/i });
  expect(screen.getByRole('button', { name: 'Autorizar e aprovar' })).toBeDisabled();
  await userEvent.click(autorizar);
  const motivo = 'Incluir um equipamento no novo consultório.';
  await userEvent.type(screen.getByRole('textbox', { name: /justificativa da autorização/i }), motivo);
  await userEvent.click(screen.getByRole('button', { name: 'Autorizar e aprovar' }));
  await waitFor(() => expect(chamadas.find((chamada) => chamada.url.endsWith('/aprovar'))?.init?.body)
    .toBe(JSON.stringify({ motivoExcecaoLayout: motivo })));
});

it('empréstimo é aprovado com um clique, sem segunda confirmação', async () => {
  let aprovada = false;
  const emprestimo = { ...pedido, tipo: 'EMPRESTIMO', tipoEquipamento: null,
    equipamento: { id: 'e1', tombamento: '555', descricao: 'Monitor', tipoEquipamento: { nome: 'Monitor' } } };
  const chamadas = abrirLista({
    '/solicitacoes/s1/aprovar': () => {
      aprovada = true;
      return { body: {} };
    },
    '/solicitacoes/s1': () => ({ body: aprovada ? { ...emprestimo, status: 'AGUARDANDO_SAIDA' } : emprestimo }),
    '/solicitacoes': { body: [emprestimo] },
  }, 'OPERADOR');
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Monitor' }));
  // Informações: o nome do item em cima e o tombamento embaixo
  const informacoes = (await screen.findByRole('heading', { name: 'Informações da Solicitação' })).closest('section') as HTMLElement;
  const item = within(informacoes).getByText('Item').nextElementSibling as HTMLElement;
  expect(item).toHaveTextContent('Monitor555');
  await acao('Aprovar solicitação');

  await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/solicitacoes/s1/aprovar') && c.init?.method === 'POST')).toBe(true));
  expect(chamadas.some((c) => c.url.endsWith('/solicitacoes/s1/aprovar') && c.init?.method === 'POST')).toBe(true);
  expect(screen.queryByRole('button', { name: 'Confirmar Aprovação' })).not.toBeInTheDocument();
});

it('mostra o histórico da solicitação com ação, autor e data, e avisa se não carregar', async () => {
  const detalhe = { ...pedido, status: 'RESERVADO' };
  abrirLista({
    '/solicitacoes/s1/historico': {
      body: [
        { id: 'abertura', acao: 'ABRIR_SOLICITACAO', criadoEm: '2026-10-01T13:00:00.000Z', usuario: 'Operador de Teste' },
        { id: 'l1', acao: 'APROVAR_SOLICITACAO', criadoEm: '2026-10-02T12:30:00.000Z', usuario: 'Samuel' },
        { id: 'l2', acao: 'CONFIRMAR_RECEBIMENTO_ITEM', criadoEm: '2026-10-03T12:30:00.000Z', usuario: null, recebimentoOk: false },
      ],
    },
    '/solicitacoes/s1': { body: detalhe },
    '/solicitacoes': { body: [detalhe] },
  });
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  const secao = await screen.findByRole('region', { name: 'Histórico' });
  // Começa recolhido
  const alternar = within(secao).getByRole('button', { name: 'Expandir histórico' });
  expect(alternar).toHaveAttribute('aria-expanded', 'false');
  expect(within(secao).getByText('Solicitação aberta')).not.toBeVisible();
  await userEvent.click(alternar);
  expect(within(secao).getByRole('button', { name: 'Recolher histórico' })).toHaveAttribute('aria-expanded', 'true');
  expect(within(secao).getByText('Solicitação aberta')).toBeInTheDocument();
  expect(within(secao).getByText(/Operador de Teste ·/)).toBeInTheDocument();
  expect(within(secao).getByText('Solicitação aprovada')).toBeInTheDocument();
  expect(within(secao).getByText(/Samuel ·/)).toBeInTheDocument();
  expect(within(secao).getByText('Recebimento confirmado com divergência')).toBeInTheDocument();
  const itens = within(secao).getAllByRole('listitem');
  expect(itens).toHaveLength(3);
  expect(itens[0]).toHaveTextContent('Solicitação aberta');
});

it('mantém a página funcionando quando o histórico falha', async () => {
  abrirLista({
    '/solicitacoes/s1/historico': { status: 500, body: { mensagem: 'erro' } },
    '/solicitacoes/s1': { body: pedido },
    '/solicitacoes': { body: [pedido] },
  });
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  expect(await screen.findByText('Não foi possível carregar o histórico.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Autoclave de teste' })).toBeInTheDocument();
});

it('reservado: o gestor lança no Branet por um painel aberto pelo menu Ações', async () => {
  const reservado = { ...pedido, status: 'RESERVADO', quantidade: 1 };
  const chamadas = abrirLista({
    '/solicitacoes/s1/lancar-branet': { body: {} },
    '/solicitacoes/s1': { body: reservado },
    '/solicitacoes': { body: [reservado] },
  }, 'OPERADOR');
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  await acao('Lançar no Branet');
  const lancar = screen.getByRole('button', { name: 'Lançar no Branet' });
  expect(lancar).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Número do Pedido *'), 'PED-9');
  await userEvent.type(screen.getByLabelText('Tombamento do item 1'), '777');
  await userEvent.type(screen.getByLabelText('Descrição do item 1'), 'Autoclave');
  await userEvent.click(lancar);
  await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/solicitacoes/s1/lancar-branet'))).toBe(true));
  expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/lancar-branet'))!.init!.body))).toEqual({
    numeroPedidoBranet: 'PED-9',
    itens: [{ tombamento: '777', descricao: 'Autoclave' }],
  });
});

it('empréstimo: a unidade de origem confirma a saída direto pelo menu, sem painel', async () => {
  const aguardandoSaida = { ...pedido, tipo: 'EMPRESTIMO', status: 'AGUARDANDO_SAIDA', tipoEquipamento: null,
    equipamento: { id: 'e1', tombamento: '555', descricao: 'Monitor', tipoEquipamento: { nome: 'Monitor' } } };
  const chamadas = abrirLista({
    '/solicitacoes/s1/confirmar-saida': { body: {} },
    '/solicitacoes/s1': { body: aguardandoSaida },
    '/solicitacoes': { body: [aguardandoSaida] },
  });
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Monitor' }));
  await acao('Confirmar saída');
  await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/solicitacoes/s1/confirmar-saida') && c.init?.method === 'POST')).toBe(true));
});

it('sem nenhuma ação disponível para o perfil, o menu Ações nem aparece', async () => {
  abrirLista({
    '/solicitacoes/s1': { body: pedido },
    '/solicitacoes': { body: [pedido] },
  });
  await userEvent.click(await screen.findByRole('link', { name: 'Ver solicitação de Autoclave de teste' }));
  expect(await screen.findByLabelText('Número SOL-0012')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ações' })).not.toBeInTheDocument();
});

it('abre pelo sino a conversa com nova mensagem do chamado', async () => {
  localStorage.setItem('sgp_token', 'token-teste');
  mockFetch({
    ...me,
    '/conversas/nao-lidas': { body: { total: 1 } },
    '/conversas': { body: [{
      contexto: 'manutencao', id: 'm1', numero: 1, titulo: 'Vazamento',
      naoLidas: 1, ultimoAutor: 'Técnica', ultimoTexto: 'Visita confirmada.',
      ultimaEm: '2026-05-01T09:00:00Z',
    }] },
    '/manutencoes/m1/mensagens': { body: [{
      id: 'msg-1', texto: 'Visita confirmada.', criadoEm: '2026-05-01T09:00:00Z',
      autor: { id: 'tecnica', nome: 'Técnica', perfil: 'OPERADOR' },
    }] },
  });
  render(<App />);
  await userEvent.click(await screen.findByLabelText('Notificações do chat (1 não lidas)'));
  const alerta = await within(screen.getByText('Mensagens Não Lidas', { selector: 'strong' }).parentElement!)
    .findByRole('link', { name: /MAN-0001.*Vazamento/ });
  expect(alerta).toHaveAttribute('href', '/conversas/manutencao/m1');
  await userEvent.click(alerta);
  expect(await screen.findByText('Visita confirmada.', { exact: true })).toBeVisible();
});

it('combina SLA civil, prestador e situação', async () => {
  const base = { tipo: 'CIVIL', status: 'AGUARDANDO_EXECUCAO', criadoEm: '2026-05-01', unidade: { id: 'u1', nome: 'UBS Centro' } };
  const contrato = { id: 'c1', prestadorId: 'p1', prestador: { nome: 'Equipe Alfa' } };
  abrirLista({ '/solicitacoes': { body: [] }, '/manutencoes': { body: [
    { ...base, id: 'm1', numero: 1, titulo: 'Prazo vencido Alfa', slaCivilVenceEm: '2000-01-01', contrato },
    { ...base, id: 'm2', numero: 2, titulo: 'No prazo Alfa', slaCivilVenceEm: '2099-01-01', contrato },
    { ...base, id: 'm3', numero: 3, titulo: 'Prazo vencido Beta', slaCivilVenceEm: '2000-01-01',
      contrato: { ...contrato, prestadorId: 'p2', prestador: { nome: 'Equipe Beta' } } },
    { ...base, id: 'm4', numero: 4, titulo: 'Serviço programado', slaCivilIniciadoEm: '2026-05-01', contrato },
  ] } });
  const tabela = await screen.findByRole('table', { name: 'Solicitações da seleção atual' });
  await within(tabela).findByText('Prazo vencido Alfa');
  await userEvent.selectOptions(screen.getByLabelText('SLA Civil'), 'vencido');
  await userEvent.selectOptions(screen.getByLabelText('Prestador'), 'p1');
  expect(within(tabela).getByText('Prazo vencido Alfa')).toBeVisible();
  expect(within(tabela).queryByText('Prazo vencido Beta')).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), 'vencidos');
  expect(within(tabela).getByText('Prazo vencido Alfa')).toBeVisible();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Situação' }), '');
  await userEvent.selectOptions(screen.getByLabelText('SLA Civil'), 'programado');
  expect(within(tabela).getByText('Serviço programado')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Limpar Filtros' }));
  expect(within(tabela).getByText('No prazo Alfa')).toBeVisible();
});


it('filtra os chamados pelo card de SLA vencido na lista civil', async () => {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitacoes?modulo=civil');
  const base = { tipo: 'CIVIL', status: 'AGUARDANDO_EXECUCAO', criadoEm: '2026-05-01', unidade: { id: 'u1', nome: 'UBS Centro' } };
  mockFetch({
    ...me,
    '/manutencoes': { body: [
      { ...base, id: 'm1', numero: 1, titulo: 'Chamado vencido', slaCivilVenceEm: '2000-01-01' },
      { ...base, id: 'm2', numero: 2, titulo: 'Chamado no prazo', slaCivilVenceEm: '2099-01-01' },
    ] },
  });
  render(<App />);
  const painel = await screen.findByRole('region', { name: 'Painel de SLA Civil' });
  const tabela = await screen.findByRole('table', { name: 'Solicitações da seleção atual' });
  await within(tabela).findByText('Chamado no prazo');
  const prazos = within(painel).getByRole('region', { name: 'Prazos de Atendimento' });
  await userEvent.click(within(prazos).getByRole('button', { name: /^Vencido/ }));
  expect(within(tabela).getByText('Chamado vencido')).toBeVisible();
  expect(within(tabela).queryByText('Chamado no prazo')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Buscar Chamados' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Buscar chamados civis' }));
  expect(screen.queryByRole('region', { name: 'Painel de SLA Civil' })).not.toBeInTheDocument();
  expect(within(tabela).getByText('Chamado vencido')).toBeVisible();
  await userEvent.click(screen.getByRole('link', { name: 'Ver Painel de SLA' }));
  expect(screen.getByRole('region', { name: 'Painel de SLA Civil' })).toBeVisible();
});

it('mostra apenas os indicadores disponíveis no painel de equipamentos', async () => {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', '/solicitacoes?modulo=equipamentos');
  mockFetch({
    ...me,
    '/manutencoes': { body: [
      { id: 'm1', numero: 1, tipo: 'EQUIPAMENTO', titulo: 'Reparo da autoclave', status: 'AGUARDANDO_EXECUCAO',
        criadoEm: '2026-05-01', unidade: { id: 'u1', nome: 'UBS Centro' } },
    ] },
  });
  render(<App />);
  const painel = await screen.findByRole('region', { name: 'Painel de SLA de Equipamentos' });
  const semPrazo = within(painel).getByRole('button', { name: /^Sem SLA definido/ });
  await waitFor(() => expect(semPrazo).toBeEnabled());
  expect(semPrazo).toHaveTextContent('1');
  expect(within(painel).getByText('Os chamados de equipamentos ainda não têm prazo de SLA configurado.')).toBeVisible();
  expect(within(painel).queryByRole('button', { name: /^Vencido/ })).not.toBeInTheDocument();
  expect(within(painel).queryByRole('button', { name: /^No prazo/ })).not.toBeInTheDocument();
  expect(within(painel).getByRole('button', { name: 'Emitir PDF' })).toBeEnabled();
  await userEvent.click(semPrazo);
  expect(semPrazo).toHaveAttribute('aria-pressed', 'true');
});
