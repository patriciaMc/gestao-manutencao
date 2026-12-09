import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch, acao } from './mock-fetch';

function entrarComo(perfil: string, caminho = '/manutencoes') {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', caminho);
  return {
    '/auth/me': {
      body: {
        id: '1',
        nome: 'Usuário Teste',
        email: 'conta-teste-1@example.org',
        matricula: '10001',
        perfil,
        unidadeId: perfil === 'UNIDADE' ? 'u1' : null,
        unidadeNome: perfil === 'UNIDADE' ? 'UBS Centro' : null,
      },
    },
  };
}

const manutencao = {
  id: 'm1',
  numero: 7,
  status: 'PENDENTE_APROVACAO',
  descricaoProblema: 'Não atinge a temperatura adequada',
  justificativa: 'Compromete a esterilização',
  motivoNegacao: null,
  orcamentoValor: null,
  orcamentoDescricao: null,
  laudoBaixa: null,
  confirmadoUnidade: false,
  confirmadoGestor: false,
  custoFinal: null,
  criadoEm: '2026-10-01T13:00:00.000Z',
  dataConclusao: null,
  equipamento: { id: 'e1', tombamento: '12345/2024', descricao: 'Autoclave', tipoEquipamento: { nome: 'Autoclave Vertical' } },
  unidade: { id: 'u1', nome: 'UBS Centro' },
  solicitante: { nome: 'Rodrigo' },
  contrato: null,
};

const contratoComItem = (extra: Record<string, unknown> = {}) => ({
  id: 'c1',
  numero: 'CONT-2026-001',
  prestador: { id: 'p1', nome: 'Tecnomed' },
  status: 'ATIVO',
  itens: [{ id: 'i1', saldo: 4500, servico: { id: 's1', nome: 'Serviço de manutenção' } }],
  ...extra,
});

describe('Manutenções', () => {
  it('lista as manutenções e abre o detalhe em página própria com histórico recolhido', async () => {
    mockFetch({
      ...entrarComo('OPERADOR'),
      '/manutencoes/m1/historico-triagem': {
        body: { total: 1, mesmaCategoria: true, chamados: [{
          id: 'anterior', numero: 5, titulo: 'Revisão anterior', descricaoProblema: 'Verificação do aparelho',
          status: 'CONCLUIDA', criadoEm: '2026-09-20T13:00:00.000Z',
        }] },
      },
      '/manutencoes/m1/historico': {
        body: [
          { id: 'abertura', acao: 'ABRIR_MANUTENCAO', criadoEm: '2026-10-01T13:00:00.000Z', usuario: 'Rodrigo' },
          { id: 'l1', acao: 'CONFIRMAR_RETORNO_MANUTENCAO', criadoEm: '2026-10-02T13:00:00.000Z', usuario: 'Ana', perfil: 'UNIDADE' },
        ],
      },
      '/manutencoes/m1': { body: manutencao },
      '/manutencoes': { body: [manutencao] },
      '/contratos': { body: [] },
    });
    render(<App />);

    // A manutenção é um tipo de solicitação: a antiga rota abre a lista de Solicitações já filtrada
    expect(await screen.findByRole('heading', { name: 'Solicitações' })).toBeInTheDocument();
    expect(await screen.findByText('Pendente Aprovação')).toBeInTheDocument();
    expect(screen.getByText('1 solicitação')).toBeInTheDocument();
    expect(screen.getByText('Manutenção', { selector: '.cartao-tipo .inventario-data' })).toBeInTheDocument();
    expect(screen.getByText('MAN-0007')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Ver manutenção de Autoclave Vertical' }));
    expect(await screen.findByRole('heading', { name: 'Autoclave Vertical' })).toBeInTheDocument();
    // Informações: o nome do equipamento em cima e o tombamento embaixo
    const informacoes = screen.getByRole('heading', { name: 'Informações da Manutenção' }).closest('section') as HTMLElement;
    expect(within(informacoes).getByText('Item').nextElementSibling).toHaveTextContent('Autoclave Vertical12345/2024');
    expect(screen.getByLabelText('Número MAN-0007')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Não atinge a temperatura adequada')).toBeInTheDocument();

    const lateral = await screen.findByRole('complementary', { name: 'Histórico de chamados da unidade na mesma categoria' });
    expect(await within(lateral).findByRole('link', { name: 'MAN-0005 · Revisão anterior' })).toHaveAttribute('href', '/manutencoes/anterior');
    expect(within(lateral).getByText('1 de 1 na mesma categoria')).toBeInTheDocument();

    const historico = await screen.findByRole('region', { name: 'Histórico do Chamado' });
    expect(within(historico).getByText('Manutenção solicitada')).not.toBeVisible();
    await userEvent.click(within(historico).getByRole('button', { name: 'Expandir histórico' }));
    expect(within(historico).getByText('Manutenção solicitada')).toBeVisible();
    expect(within(historico).getByText('Retorno confirmado pela unidade')).toBeInTheDocument();
  });

  it('a lista e o detalhe mostram o número e o título do pedido, sem repetir o nome do equipamento', async () => {
    const comTitulo = { ...manutencao, titulo: 'Autoclave da sala 2 não aquece' };
    mockFetch({
      ...entrarComo('OPERADOR'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: comTitulo },
      '/manutencoes': { body: [comTitulo] },
      '/contratos': { body: [] },
    });
    render(<App />);

    const link = await screen.findByRole('link', { name: 'Ver manutenção de Autoclave da sala 2 não aquece' });
    expect(link).toHaveTextContent('Autoclave da sala 2 não aquece');
    expect(screen.getByText('MAN-0007')).toBeInTheDocument();
    // só número e título: o nome do equipamento não aparece na lista
    expect(screen.queryByText('Autoclave Vertical')).not.toBeInTheDocument();

    await userEvent.click(link);
    expect(await screen.findByRole('heading', { name: 'Autoclave da sala 2 não aquece' })).toBeInTheDocument();
    expect(screen.getByLabelText('Número MAN-0007')).toBeInTheDocument();
  });

  it('o detalhe mostra o item de contrato só pelo nome do serviço', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': {
        body: {
          ...manutencao,
          contrato: { id: 'c1', numero: 'CONT-2026-001', prestador: { nome: 'Tecnomed' } },
          contratoItem: {
            id: 'i1',
            valor: '9000',
            servico: { nome: 'Serviço de manutenção' },
          },
        },
      },
      '/contratos': { body: [] },
    });
    render(<App />);

    const informacoes = (await screen.findByRole('heading', { name: 'Informações da Manutenção' })).closest('section')!;
    expect(within(informacoes).getByText('Serviço de manutenção')).toBeInTheDocument();
    expect(within(informacoes).queryByText(/Manutenção preventiva/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Localização' })).not.toBeInTheDocument();
    expect(within(informacoes).getByText('Unidade')).toBeInTheDocument();
  });

  it('sem título, a lista e o detalhe seguem usando o nome do equipamento', async () => {
    mockFetch({
      ...entrarComo('OPERADOR'),
      '/manutencoes': { body: [{ ...manutencao, titulo: null }] },
      '/contratos': { body: [] },
    });
    render(<App />);
    expect(await screen.findByRole('link', { name: 'Ver manutenção de Autoclave Vertical' })).toBeInTheDocument();
  });

  it('erro ao aprovar aparece no alerta nativo do navegador', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/aprovar': { status: 422, body: { mensagem: 'O item de contrato não tem saldo disponível.' } },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: manutencao },
      '/contratos': { body: [contratoComItem()] },
    });
    render(<App />);

    await acao('Aprovar chamado');
    await userEvent.selectOptions(await screen.findByLabelText('Item do Contrato'), 'i1');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Aprovação' }));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('O item de contrato não tem saldo disponível.'));
    expect(window.alert).toHaveBeenCalledTimes(1);
  });

  it('aprovar exige o item de contrato: sem escolha não confirma, sem item elegível avisa', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: manutencao },
      '/contratos': {
        body: [
          contratoComItem(),
          // sem saldo aparece (o saldo não bloqueia a triagem); contrato expirado não
          contratoComItem({ id: 'c2', numero: 'CONT-X', itens: [{ id: 'i2', saldo: 0, servico: { id: 's2', nome: 'Sem saldo' } }] }),
          contratoComItem({ id: 'c3', numero: 'CONT-Y', status: 'EXPIRADO' }),
        ],
      },
    });
    render(<App />);

    await acao('Aprovar chamado');
    const seletor = await screen.findByLabelText('Item do Contrato');
    expect(screen.queryByRole('option', { name: /Selecionar depois/ })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Sem saldo/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /CONT-Y/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: /Serviço de manutenção/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Confirmar Aprovação' })).toBeDisabled();
    await userEvent.selectOptions(seletor, 'i1');
    expect(screen.getByRole('button', { name: 'Confirmar Aprovação' })).toBeEnabled();
    expect(chamadas.some((c) => c.url.endsWith('/aprovar'))).toBe(false);
  });

  it('sem nenhum item elegível a aprovação não pode ser confirmada', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: manutencao },
      '/contratos': { body: [] },
    });
    render(<App />);

    await acao('Aprovar chamado');
    expect(await screen.findByText(/Nenhum item de contrato disponível/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar Aprovação' })).toBeDisabled();
  });

  it('gestor aprova escolhendo um item de contrato (serviço), não o contrato', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/aprovar': { body: {} },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: manutencao },
      '/contratos': { body: [contratoComItem()] },
    });
    render(<App />);

    await acao('Aprovar chamado');
    expect(screen.queryByLabelText('Contrato da terceirizada')).not.toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText('Item do Contrato'), 'i1');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Aprovação' }));

    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/aprovar'))).toBe(true));
    const post = chamadas.find((c) => c.url.endsWith('/manutencoes/m1/aprovar'));
    expect(JSON.parse(String(post?.init?.body))).toEqual({ contratoItemId: 'i1' });
  });

  it('negar exige o motivo e o envia', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/negar': { body: {} },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: manutencao },
      '/contratos': { body: [] },
    });
    render(<App />);

    await acao('Negar chamado');
    const confirmar = await screen.findByRole('button', { name: 'Confirmar Negação' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo da Negação *'), 'Fora de garantia');
    await userEvent.click(confirmar);

    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/negar'))).toBe(true));
    const post = chamadas.find((c) => c.url.endsWith('/manutencoes/m1/negar'));
    expect(JSON.parse(String(post?.init?.body))).toEqual({ motivo: 'Fora de garantia' });
  });

  it('a Unidade abre a manutenção pelo formulário de solicitação (tipo Manutenção) e volta à lista', async () => {
    const chamadas = mockFetch({
      ...entrarComo('UNIDADE', '/solicitacoes'),
      '/manutencoes': (init) => (init?.method === 'POST' ? { status: 201, body: { id: 'novo' } } : { body: [] }),
      '/solicitacoes': { body: [] },
      '/equipamentos': {
        body: [
          { id: 'e1', tombamento: '12345/2024', tipoEquipamento: { nome: 'Autoclave Vertical', categoriaId: 'esterilizacao', grupoChamado: 'EQUIPAMENTO' }, unidade: { id: 'u1', nome: 'UBS Centro' } },
          { id: 'e9', tombamento: '99999', tipoEquipamento: { nome: 'Emprestado' }, unidade: { id: 'u9', nome: 'Outra UBS' } },
        ],
      },
      '/unidades': { body: [] },
      '/categorias': { body: [{ id: 'esterilizacao', nome: 'Esterilização', perguntasChamado: ['O visor indica erro?'], tipos: [] }] },
    });
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: 'Nova Solicitação Patrimonial' }));
    const tipo = await screen.findByLabelText('Tipo');
    expect(within(tipo).getByRole('option', { name: 'Manutenção' })).toBeInTheDocument();
    await userEvent.selectOptions(tipo, 'MANUTENCAO');
    const enviar = screen.getByRole('button', { name: 'Enviar' });
    expect(enviar).toBeDisabled();

    // só os itens da própria unidade (o emprestado de outra unidade não aparece)
    await userEvent.click(await screen.findByRole('button', { name: 'Buscar por Setor e Categoria' }));
    await userEvent.selectOptions(await screen.findByLabelText('Categoria do Equipamento'), 'esterilizacao');
    await screen.findByRole('option', { name: /12345\/2024/ });
    expect(screen.queryByRole('option', { name: /99999/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Equipamento *'), 'e1');
    expect(screen.getByRole('heading', { name: 'Esterilização · Equipamento · Autoclave Vertical' })).toBeVisible();
    await userEvent.type(screen.getByLabelText('O visor indica erro?'), 'E02');
    await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Não aquece');
    expect(screen.queryByLabelText('Justificativa *')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
    // vem marcado que o item está na unidade; desmarcar bloqueia o envio
    const naUnidade = screen.getByRole('switch', { name: /O item está na minha unidade/ });
    expect(naUnidade).toBeChecked();
    await userEvent.click(naUnidade);
    expect(enviar).toBeDisabled();
    await userEvent.click(naUnidade);
    expect(enviar).toBeDisabled();
    const foto = new File(['imagem de teste'], 'autoclave.png', { type: 'image/png' });
    await userEvent.upload(document.querySelector<HTMLInputElement>('#equipamento-fotos')!, foto);
    expect(enviar).toBeEnabled();
    await userEvent.click(enviar);

    expect(await screen.findByRole('heading', { name: 'Solicitações' })).toBeInTheDocument();
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/manutencoes'));
    const dados = post?.init?.body as FormData;
    expect(dados.get('equipamentoId')).toBe('e1');
    expect(dados.get('titulo')).toBe('Autoclave Vertical — Não aquece');
    expect(dados.get('descricaoProblema')).toBe('Não aquece');
    expect(dados.get('respostasEquipamento')).toBe(JSON.stringify([
      { pergunta: 'O visor indica erro?', resposta: 'E02' },
    ]));
    expect(dados.getAll('fotos')).toEqual([foto]);
    // nenhuma solicitação (SOL-) é criada: a manutenção segue o próprio fluxo
    expect(chamadas.some((c) => c.init?.method === 'POST' && c.url.endsWith('/solicitacoes'))).toBe(false);
  });

  it('o bloco de confirmação do retorno some depois que o seu lado confirmou', async () => {
    const aguardando = { ...manutencao, status: 'AGUARDANDO_RETORNO', confirmadoGestor: false, confirmadoUnidade: false };
    let atual = aguardando;
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/confirmar-retorno': () => {
        atual = { ...aguardando, confirmadoGestor: true };
        return { body: {} };
      },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': () => ({ body: atual }),
      '/contratos': { body: [] },
    });
    render(<App />);

    await acao('Confirmar retorno');
    await userEvent.selectOptions(await screen.findByLabelText('Estado do Equipamento Pós-manutenção'), 'OTIMO');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Retorno' }));

    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/confirmar-retorno'))).toBe(true));
    const post = chamadas.find((c) => c.url.endsWith('/manutencoes/m1/confirmar-retorno'));
    expect(JSON.parse(String(post?.init?.body))).toEqual({ estadoPosManutencao: 'OTIMO' });
    // Nada mais a fazer para este perfil: o bloco inteiro sai da tela
    await waitFor(() => expect(screen.queryByLabelText('Estado do Equipamento Pós-manutenção')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Confirmar Retorno' })).not.toBeInTheDocument();
    // A confirmação fica registrada no card de informações
    expect(screen.getByText('Confirmação do Administrador').nextElementSibling).toHaveTextContent('Confirmado');
  });

  it('o Administrador não abre manutenção: o tipo não é oferecido nem pela rota antiga', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/nova'),
      '/manutencoes': { body: [] },
      '/solicitacoes': { body: [] },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
    });
    render(<App />);
    const tipo = await screen.findByLabelText('Tipo');
    expect(tipo).toHaveValue('');
    expect(within(tipo).queryByRole('option', { name: 'Manutenção' })).not.toBeInTheDocument();
  });

  it('oferece nova tentativa quando a lista falha', async () => {
    let falhar = true;
    mockFetch({
      ...entrarComo('OPERADOR'),
      '/manutencoes': () => (falhar ? { status: 500, body: { mensagem: 'Falha' } } : { body: [manutencao] }),
    });
    render(<App />);
    expect(await screen.findByText('Não foi possível carregar as solicitações.')).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma solicitação encontrada')).not.toBeInTheDocument();
    falhar = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar Novamente' }));
    expect(await screen.findByText('Pendente Aprovação')).toBeInTheDocument();
  });

  describe('lista unificada de Solicitações', () => {
    const solicitacao = {
      id: 's1',
      numero: 3,
      titulo: 'Consultório novo',
      tipo: 'AMPLIACAO',
      status: 'PENDENTE_APROVACAO',
      criadoEm: '2026-10-05T10:00:00.000Z',
      unidadeOrigem: { id: 'u1', nome: 'UBS Centro' },
      equipamento: null,
      tipoEquipamento: { id: 't1', nome: 'Autoclave', codigo: 'AUT' },
    };
    const maisNova = { ...manutencao, id: 'm2', numero: 8, titulo: 'Geladeira parou', criadoEm: '2026-10-09T10:00:00.000Z' };

    it('junta solicitações e manutenções, da mais recente para a mais antiga, e não tem mais o item Manutenções no menu', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/solicitacoes'),
        '/solicitacoes': { body: [solicitacao] },
        '/manutencoes': { body: [maisNova] },
      });
      render(<App />);

      await screen.findByText('Geladeira parou');
      const linhas = screen.getAllByRole('row').slice(1);
      expect(linhas[0]).toHaveTextContent('MAN-0008');
      expect(linhas[1]).toHaveTextContent('SOL-0003');
      expect(within(linhas[0]).getByRole('link', { name: 'Ver manutenção de Geladeira parou' })).toHaveAttribute('href', '/manutencoes/m2');
      expect(screen.getByText('2 solicitações')).toBeInTheDocument();
      const menu = within(screen.getByRole('navigation', { name: 'Navegação principal' }));
      expect(menu.queryByRole('link', { name: 'Manutenções' })).not.toBeInTheDocument();
      const patrimonio = within(menu.getByRole('group', { name: 'Patrimônio' }));
      await userEvent.click(patrimonio.getByRole('button', { name: 'Solicitações' }));
      expect(patrimonio.getByRole('link', { name: 'Buscar Chamados' })).toHaveAttribute('href', '/solicitacoes?modulo=patrimonio#buscar-chamados');
    });

    it('o tipo Manutenção consulta só as manutenções, e um status de solicitação não consulta o lado das manutenções', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/solicitacoes'),
        '/solicitacoes': { body: [solicitacao] },
        '/manutencoes': { body: [maisNova] },
      });
      render(<App />);
      await screen.findByText('Geladeira parou');

      await userEvent.click(screen.getByRole('button', { name: 'Todas' }));
      await userEvent.click(screen.getByRole('menuitemradio', { name: 'Manutenção' }));
      await waitFor(() => expect(screen.queryByText('Consultório novo')).not.toBeInTheDocument());
      expect(chamadas.filter((c) => c.url.includes('/solicitacoes')).length).toBe(1); // só a consulta inicial

      await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
      const status = screen.getByRole('combobox', { name: 'Filtrar por status' });
      expect(within(status).getByRole('option', { name: 'Em Andamento' })).toBeInTheDocument();
      expect(within(status).queryByRole('option', { name: 'Reservado' })).not.toBeInTheDocument();
    });

    it('a terceirizada só vê manutenções e não consulta solicitações', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/solicitacoes'),
        '/manutencoes': { body: [maisNova] },
      });
      render(<App />);
      await screen.findByText('Geladeira parou');
      expect(screen.queryByRole('link', { name: 'Nova Solicitação Patrimonial' })).not.toBeInTheDocument();
      expect(chamadas.some((c) => c.url.includes('/solicitacoes'))).toBe(false);
      await userEvent.click(screen.getByRole('button', { name: 'Todas' }));
      const itens = screen.getAllByRole('menuitemradio').map((i) => i.textContent?.trim());
      expect(itens).toEqual(['Todas', 'Manutenção']);
      const menu = within(screen.getByRole('navigation', { name: 'Navegação principal' }));
      expect(within(menu.getByRole('group', { name: 'Manutenção' })).getByRole('link', { name: 'Civil' })).toBeInTheDocument();
      expect(menu.queryByRole('button', { name: /^Solicitações$/ })).not.toBeInTheDocument();
      expect(menu.queryByRole('link', { name: 'Manutenções' })).not.toBeInTheDocument();
    });

    it('o Galpão continua só com solicitações e não consulta manutenções', async () => {
      const chamadas = mockFetch({
        ...entrarComo('GALPAO', '/solicitacoes'),
        '/solicitacoes': { body: [solicitacao] },
      });
      render(<App />);
      await screen.findByText('Consultório novo');
      expect(chamadas.some((c) => c.url.includes('/manutencoes'))).toBe(false);
    });
  });

  describe('alerta de orçamento alto (50% do preço de referência)', () => {
    const comOrcamento = (orcamento: string, preco: string | null) => ({
      ...manutencao,
      status: 'ORCAMENTO_REGISTRADO',
      orcamentoValor: orcamento,
      equipamento: { ...manutencao.equipamento, tipoEquipamento: { nome: 'Autoclave', preco } },
    });
    const abrir = (corpo: unknown) => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: corpo },
        '/contratos': { body: [] },
      });
      render(<App />);
    };

    it('a partir de 50% o administrador vê o alerta de manutenção não sugerida, sem bloquear a decisão', async () => {
      abrir(comOrcamento('5000', '10000'));
      const alerta = await screen.findByRole('alert');
      expect(alerta).toHaveTextContent('Manutenção Não Sugerida');
      expect(alerta).toHaveTextContent(/50%/);
      expect(alerta).toHaveTextContent(/10\.000,00/);
      await userEvent.click(screen.getByRole('button', { name: 'Ações' }));
      expect(screen.getByRole('menuitem', { name: 'Aprovar Orçamento' })).toBeEnabled();
      expect(screen.getByRole('menuitem', { name: 'Rejeitar Orçamento' })).toBeEnabled();
    });

    it('abaixo de 50%, sem preço de referência ou fora da etapa de decisão não há alerta', async () => {
      abrir(comOrcamento('4999', '10000'));
      await screen.findByRole('button', { name: 'Ações' });
      expect(screen.queryByText('Manutenção Não Sugerida')).not.toBeInTheDocument();
    });

    it('sem preço de referência cadastrado não há alerta', async () => {
      abrir(comOrcamento('9000', null));
      await screen.findByRole('button', { name: 'Ações' });
      expect(screen.queryByText('Manutenção Não Sugerida')).not.toBeInTheDocument();
    });
  });

  describe('perfil Terceirizada', () => {
    const doContrato = {
      ...manutencao,
      contrato: { id: 'c1', numero: 'CONT-2026-001', prestador: { nome: 'Tecnomed' } },
      orcamentoValor: '1000',
    };

    it('em execução o Administrador não tem as ações de reparo: não emite baixa nem marca retorno', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: { ...doContrato, status: 'EM_EXECUCAO' } },
        '/contratos': { body: [] },
      });
      render(<App />);

      await screen.findByRole('heading', { name: /Autoclave|Não atinge|MAN/ });
      for (const nome of ['Emitir laudo de baixa', 'Equipamento retornou', 'Finalizar']) {
        expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument();
      }
    });

    it('o Administrador não tem o formulário de orçamento: é só da terceirizada', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: { ...doContrato, status: 'AGUARDANDO_ORCAMENTO' } },
        '/contratos': { body: [] },
      });
      render(<App />);

      await screen.findByRole('heading', { name: /Autoclave|Não atinge|MAN/ });
      expect(screen.queryByLabelText('Valor do Orçamento (R$) *')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Registrar Orçamento' })).not.toBeInTheDocument();
      // com o chamado na terceirizada, o Administrador não troca o item nem nega
      expect(screen.queryByRole('button', { name: 'Trocar item' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Negar chamado' })).not.toBeInTheDocument();
    });

    it('lança o orçamento e não vê as ações de decisão do gestor', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1/orcamento': { body: {} },
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: { ...doContrato, status: 'AGUARDANDO_ORCAMENTO' } },
      });
      render(<App />);

      await acao('Registrar orçamento');
      await userEvent.type(await screen.findByLabelText('Valor do Orçamento (R$) *'), '850');
      await userEvent.click(screen.getByRole('button', { name: 'Registrar Orçamento' }));
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/orcamento'))).toBe(true));
      const post = chamadas.find((c) => c.url.endsWith('/manutencoes/m1/orcamento'));
      expect(JSON.parse(String(post?.init?.body))).toEqual({ valor: 850 });
      expect(screen.queryByRole('button', { name: /Aprovar|Negar|baixa/i })).not.toBeInTheDocument();
      // dados de contrato do gestor não são buscados
      expect(chamadas.some((c) => c.url.endsWith('/contratos'))).toBe(false);
    });

    it('confirma o fim do reparo com o custo final', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1/registrar-retorno': { body: {} },
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: { ...doContrato, status: 'EM_EXECUCAO' } },
      });
      render(<App />);

      await acao('Finalizar');
      await userEvent.type(await screen.findByLabelText('Custo Final (R$)'), '900');
      expect(screen.queryByRole('button', { name: 'Emitir laudo de baixa' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Finalizar' }));
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/registrar-retorno'))).toBe(true));
      const post = chamadas.find((c) => c.url.endsWith('/registrar-retorno'));
      expect(JSON.parse(String(post?.init?.body))).toEqual({ custoFinal: 900 });
    });

    it('vê o contrato como o gestor, só que bloqueado, com valor e saldo dos itens', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/contratos'),
        '/contratos': {
          body: [
            {
              id: 'c1',
              numero: 'CONT-2026-001',
              prestadorId: 'p1',
              prestador: { id: 'p1', nome: 'Tecnomed' },
              objeto: 'Manutenção de autoclaves',
              valorTotal: '9000',
              status: 'ATIVO',
              vigenciaInicio: '2026-01-01T00:00:00.000Z',
              vigenciaFim: '2026-12-31T00:00:00.000Z',
              ativo: true,
              itens: [
                {
                  id: 'i1',
                  servicoId: 's1',
                  valor: '9000',
                  saldo: 6500,
                  servico: { id: 's1', nome: 'Serviço de manutenção' },
                },
              ],
            },
          ],
        },
      });
      render(<App />);

      expect(screen.queryByRole('link', { name: 'Novo Contrato' })).not.toBeInTheDocument();
      await userEvent.click(await screen.findByRole('link', { name: 'Ver contrato CONT-2026-001' }));
      expect(await screen.findByRole('heading', { name: 'Contrato CONT-2026-001' })).toBeInTheDocument();
      expect(await screen.findByLabelText('Número do Contrato')).toBeDisabled();
      expect(screen.getByLabelText('Prestador de Serviço')).toHaveDisplayValue('Tecnomed');
      expect(screen.getByLabelText('Tipo de Serviço')).toBeDisabled();
      expect(screen.getByLabelText('Tipo de Serviço')).toHaveDisplayValue('Serviço de manutenção');
      expect(screen.queryByLabelText('Escopo')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Valor do item (R$)')).toBeDisabled();
      expect(screen.getByLabelText('Saldo do item (R$)').getAttribute('value')).toMatch(/6\.500,00/);
      for (const nome of ['Salvar', 'Excluir', '+ Adicionar item']) {
        expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument();
      }
      expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
      // não busca os cadastros dos gestores
      expect(chamadas.some((c) => /prestadores|servicos-contrato/.test(c.url))).toBe(false);
    });
  });
  describe('bloqueio na triagem', () => {
    it('bloquear pede o motivo e envia ao backend', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/bloquear': { body: { ...manutencao, status: 'BLOQUEADO' } },
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: manutencao },
        '/contratos': { body: [] },
      });
      render(<App />);

      await acao('Bloquear chamado');
      const confirmar = await screen.findByRole('button', { name: 'Confirmar Bloqueio' });
      expect(confirmar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Motivo do Bloqueio *'), 'Aguardando a diretoria');
      await userEvent.click(confirmar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/bloquear'))).toBe(true));
      const envio = chamadas.find((c) => c.url.endsWith('/bloquear'));
      expect(JSON.parse(String(envio?.init?.body))).toEqual({ motivo: 'Aguardando a diretoria' });
    });

    it('chamado bloqueado mostra o motivo e oferece desbloquear', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/desbloquear': { body: manutencao },
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: { ...manutencao, status: 'BLOQUEADO', motivoBloqueio: 'Aguardando a diretoria' } },
        '/contratos': { body: [] },
      });
      render(<App />);

      expect(await screen.findByText('Aguardando a diretoria')).toBeInTheDocument();
      await acao('Desbloquear chamado');
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/desbloquear'))).toBe(true));
    });

    it('quem não tem MANUTENCAO_TRIAR não vê Bloquear', async () => {
      mockFetch({
        '/auth/me': {
          body: { id: '1', nome: 'Op', email: 'conta-teste-2@example.org', matricula: '1', perfil: 'OPERADOR', permissoes: ['MANUTENCAO_CONSULTAR'] },
        },
        '/manutencoes/m1/historico': { body: [] },
        '/manutencoes/m1': { body: manutencao },
        '/contratos': { body: [] },
      });
      localStorage.setItem('sgp_token', 'token-teste');
      window.history.replaceState(null, '', '/manutencoes/m1');
      render(<App />);

      await screen.findByRole('heading', { name: /MAN-0007|Autoclave/ }).catch(() => screen.findAllByText('Autoclave Vertical', { exact: false }));
      expect(screen.queryByRole('button', { name: 'Ações' })).not.toBeInTheDocument();
    });
  });

  it('filtro "sem interação" pede só os chamados sem mensagem nem mudança de status', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/solicitacoes'),
      '/solicitacoes': { body: [] },
      '/manutencoes': { body: [manutencao] },
    });
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: 'Filtrar' }));
    await userEvent.click(await screen.findByLabelText(/Chamados sem interação/));

    await waitFor(() => expect(chamadas.some((c) => c.url.includes('/manutencoes?') && c.url.includes('semInteracao=true'))).toBe(true));
    // solicitações não têm esse conceito: a última consulta delas veio antes do filtro
    const depois = chamadas.slice(chamadas.findIndex((c) => c.url.includes('semInteracao=true')));
    expect(depois.some((c) => c.url.includes('/solicitacoes?'))).toBe(false);
  });
});

it('arquiva uma anotação técnica sem sair do histórico do chamado', async () => {
  const nota = {
    id: 'nota-1', texto: 'Conferir a instalação elétrica.', compartilhada: false, arquivadaEm: null,
    criadoEm: '2026-10-02T13:00:00.000Z', autor: { id: '1', nome: 'Usuário Teste' },
  };
  const arquivadaEm = '2026-10-03T13:00:00.000Z';
  let arquivada = false;
  mockFetch({
    ...entrarComo('OPERADOR', '/manutencoes/m1'),
    '/avaliacao-tecnica/m1/anotacoes/nota-1': (init) => {
      expect(init?.method).toBe('PATCH');
      expect(JSON.parse(String(init?.body))).toEqual({ arquivada: true, compartilhada: true });
      arquivada = true;
      return { body: { ...nota, arquivadaEm, compartilhada: true } };
    },
    '/avaliacao-tecnica/m1/anotacoes': () => ({ body: arquivada ? [] : [nota] }),
    '/manutencoes/m1/historico': () => ({ body: arquivada ? [{
      id: 'anotacao-nota-1', acao: 'ANOTACAO_TECNICA_ARQUIVADA', textoAnotacao: nota.texto,
      criadoEm: arquivadaEm, usuario: nota.autor.nome,
    }] : [] }),
    '/manutencoes/m1': { body: manutencao },
    '/contratos': { body: [] },
  });
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: 'Expandir histórico' }));
  const historico = screen.getByRole('region', { name: 'Histórico do Chamado' });
  await userEvent.click(await within(historico).findByRole('button', { name: 'Arquivar no Histórico do Chamado' }));
  expect(await within(historico).findByText('Anotação técnica arquivada · acesso restrito')).toBeVisible();
  expect(within(historico).getByText(nota.texto)).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Anotações e pareceres' })).not.toBeInTheDocument();
});

it('abre o submódulo Civil com somente chamados de manutenção civil', async () => {
  const chamadas = mockFetch({
    ...entrarComo('UNIDADE', '/solicitacoes?modulo=civil'),
    '/manutencoes?tipo=CIVIL': { body: [{ ...manutencao, tipo: 'CIVIL', titulo: 'Reparo civil' }] },
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Manutenção Civil' })).toBeInTheDocument();
  expect(await screen.findByText('Reparo civil')).toBeInTheDocument();
  expect(chamadas.some(({ url }) => url.includes('/solicitacoes?'))).toBe(false);
});

it('habilita equipamentos da unidade somente após escolher a categoria', async () => {
  const itens = [
    { ...manutencao.equipamento, unidade: manutencao.unidade, status: 'ATIVO',
      tipoEquipamento: { id: 'tipo-autoclave', nome: 'Autoclave', categoriaId: 'odonto', categoria: { nome: 'Odontológicos' } } },
    { id: 'e2', tombamento: '55555/2025', unidade: manutencao.unidade, status: 'ATIVO',
      tipoEquipamento: { id: 'tipo-elevador', nome: 'Elevador', categoriaId: 'vertical', categoria: { nome: 'Transporte vertical' } } },
  ];
  const chamadas = mockFetch({
    ...entrarComo('UNIDADE', '/'),
    '/equipamentos?unidadeId=u1': { body: itens },
    '/equipamentos': { body: itens },
    '/manutencoes': (init) => init?.method === 'POST' ? { status: 201, body: { id: 'm1' } } : { body: [] },
    '/unidades': { body: [] },
    '/categorias': { body: [] },
  });
  render(<App />);
  const painel = await screen.findByRole('region', { name: 'Abrir Chamado' });
  expect(within(painel).getByRole('link', { name: /Patrimônio/ })).toHaveAttribute('href', '/solicitacoes/nova?modulo=patrimonio');
  expect(within(painel).getByRole('link', { name: /Manutenção Civil/ })).toHaveAttribute('href', '/solicitacoes/nova?modulo=civil&tipo=MANUTENCAO&natureza=CIVIL');
  expect(within(painel).getByRole('link', { name: /Inventário da unidade/ })).toHaveAttribute('href', '/inventario');
  await userEvent.click(within(painel).getByRole('link', { name: /Manutenção de Equipamentos/ }));
  expect(screen.queryByLabelText('O que você precisa?')).not.toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Buscar por Setor e Categoria' }));
  expect(screen.getByLabelText('Equipamento *')).toBeDisabled();
  const categoria = await screen.findByLabelText('Categoria do Equipamento');
  await userEvent.selectOptions(categoria, 'vertical');
  expect(await screen.findByRole('option', { name: /55555\/2025/ })).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: /12345\/2024/ })).not.toBeInTheDocument();
  await userEvent.selectOptions(categoria, 'odonto');
  expect(screen.queryByLabelText('Tipo de Equipamento')).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: /55555\/2025/ })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Natureza')).not.toBeInTheDocument();
  await screen.findByRole('option', { name: /12345\/2024/ });
  await userEvent.selectOptions(screen.getByLabelText('Equipamento *'), 'e1');
  await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Revisão necessária.');
  await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  await screen.findByRole('heading', { name: 'Manutenção de Equipamentos' });
  const chamada = chamadas.find((item) => item.url.endsWith('/manutencoes') && item.init?.method === 'POST');
  expect(JSON.parse(String(chamada?.init?.body))).toEqual({
    equipamentoId: 'e1', titulo: 'Autoclave — Revisão necessária.', descricaoProblema: 'Revisão necessária.',
  });
  expect(chamadas.some((item) => item.url.includes('/programacoes-manutencao'))).toBe(false);
});

it('recolhe o menu e mantém o atalho de Conversas disponível', async () => {
  mockFetch(entrarComo('UNIDADE', '/'));
  render(<App />);
  const recolher = await screen.findByRole('button', { name: 'Recolher menu lateral' });
  await userEvent.click(recolher);
  const expandir = screen.getByRole('button', { name: 'Expandir menu lateral' });
  expect(expandir).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('link', { name: 'Abrir Central de Comunicação' })).toHaveAttribute('href', '/conversas');
  await userEvent.click(expandir);
  expect(screen.getByRole('button', { name: 'Recolher menu lateral' })).toHaveAttribute('aria-expanded', 'true');
});
