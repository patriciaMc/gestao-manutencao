import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { mockFetch, acao } from './mock-fetch';

function entrarComo(perfil: string, caminho: string) {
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
        prestadorId: perfil === 'TERCEIRIZADA' ? 'p1' : null,
      },
    },
    '/conversas': { body: [] },
    '/dashboard/alertas': { body: [] },
  };
}

const linha = (extra: Record<string, unknown> = {}) => ({
  id: 'l1',
  tipo: 'SERVICO',
  descricao: 'Impermeabilização da laje',
  unidadeMedida: 'm²',
  quantidade: '10',
  valorUnitario: '50',
  codigoSinapi: '99001',
  precoSinapi: '56.82',
  descontoPercentual: '12',
  criadoEm: '2026-10-02T13:00:00.000Z',
  ...extra,
});

const civil = (extra: Record<string, unknown> = {}) => ({
  id: 'm1',
  numero: 12,
  tipo: 'CIVIL',
  titulo: 'Infiltração na recepção',
  status: 'PENDENTE_APROVACAO',
  descricaoProblema: 'Mancha de umidade no teto',
  localAfetado: 'Recepção',
  categoriaCivilId: 'cat-infiltracao',
  categoriaCivil: { id: 'cat-infiltracao', nome: 'Infiltração' },
  fotos: [],
  motivoNegacao: null,
  orcamentoValor: null,
  orcamentoDescricao: null,
  laudoBaixa: null,
  confirmadoUnidade: false,
  confirmadoGestor: false,
  custoFinal: null,
  criadoEm: '2026-10-01T13:00:00.000Z',
  dataConclusao: null,
  equipamento: null,
  unidade: { id: 'u1', nome: 'UBS Centro' },
  solicitante: { nome: 'Rodrigo' },
  contrato: null,
  linhasRelatorio: [],
  ...extra,
});

const contrato = (saldo = 4500) => ({
  id: 'c1',
  numero: 'CONT-2026-001',
  prestador: { id: 'p1', nome: 'Predial Ltda' },
  status: 'ATIVO',
  itens: [
    {
      id: 'i1',
      saldo,
      servico: { id: 's1', nome: 'Manutenção predial' },
    },
  ],
});

const historico = { '/manutencoes/m1/historico': { body: [] } };

const ordem = (extra: Record<string, unknown> = {}) => ({
  id: 'os1',
  numero: 3,
  equipe: 'João e Pedro',
  dataPrevista: '2026-11-10T00:00:00.000Z',
  escopo: 'Refazer a calha do bloco B',
  geradaEm: '2026-11-06T10:00:00.000Z',
  entradaEm: null,
  saidaEm: null,
  resultado: null,
  observacaoExecucao: null,
  executadaEm: null,
  documentos: [],
  ...extra,
});

// Tipos de problema cadastrados (o mais específico vem antes: o mock casa pelo primeiro trecho que aparece na URL)
const categorias = [
  {
    id: 'cat-infiltracao',
    nome: 'Infiltração',
    ativo: true,
    ordem: 3,
    perguntas: [
      { id: 'pg1', texto: 'A infiltração é contínua?', tipo: 'OPCOES', opcoes: ['Sim', 'Não'], obrigatoria: true, ordem: 0, ativo: true },
      { id: 'pg2', texto: 'Observação sobre o local', tipo: 'TEXTO', opcoes: [], obrigatoria: false, ordem: 1, ativo: true },
    ],
  },
  { id: 'cat-eletrica', nome: 'Elétrica', ativo: true, ordem: 2, perguntas: [] },
];

afterEach(() => localStorage.clear());

describe('Manutenção civil', () => {
  it('registra dedetização executada com reforço ainda pendente', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas/nova?modalidade=CIVIL&categoria=DEDETIZA%C3%87%C3%83O'),
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/programacoes-manutencao?': { body: { itens: [], total: 0, porPagina: 25 } },
      '/programacoes-manutencao/dedetizacao': { body: {} },
      '/categorias-civis': { body: [] },
    });
    render(<App />);
    const data = await screen.findByLabelText('Data de UBS Centro');
    fireEvent.change(data, { target: { value: '2027-01-18' } });
    await userEvent.selectOptions(screen.getByLabelText('Período de UBS Centro'), 'Manhã');
    expect(screen.queryByLabelText('Data do Reforço')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Executada' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Necessário' }));
    expect(screen.getByLabelText('Data do Reforço')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Executado' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Programação salva.')).toBeInTheDocument();
    const pedido = chamadas.find((c) => c.url.endsWith('/dedetizacao'));
    expect(JSON.parse(String(pedido?.init?.body))).toMatchObject({ feito: true, reforco: { feito: false } });
  });

  it('adiciona unidade à planilha de calhas e salva a metragem linear', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas/nova?modalidade=CIVIL&categoria=CALHAS'),
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/programacoes-manutencao?': { body: { itens: [], total: 0, porPagina: 25 } },
      '/programacoes-manutencao/calhas/lote': { body: [{ id: 'c1', unidade: { id: 'u1' }, dataPrevista: '2027-01-18', prestadoresPrevistos: ['Empresa Norte'] }] },
      '/programacoes-manutencao/prestadores-preventiva': { body: [{ id: 'p1', nome: 'Empresa Norte' }] },
      '/categorias-civis': { body: [] },
    });
    render(<App />);
    const adicionar = await screen.findByRole('button', { name: 'Adicionar Unidade' });
    await waitFor(() => expect(adicionar).toBeEnabled());
    expect(screen.queryByLabelText('Unidade da linha')).not.toBeInTheDocument();
    await userEvent.click(adicionar);
    expect(screen.getByRole('columnheader', { name: 'Metragem (m)' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Unidade da linha'), 'u1');
    await userEvent.type(screen.getByLabelText('Metragem de UBS Centro'), '18.5');
    fireEvent.change(screen.getByLabelText('Data prevista de UBS Centro'), { target: { value: '2027-01-18' } });
    await userEvent.selectOptions(screen.getByLabelText('Período de UBS Centro'), 'TARDE');
    await userEvent.selectOptions(screen.getByLabelText('Prestador de UBS Centro'), 'p1');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar Programações' }));
    await screen.findByText('Programação salva.');
    expect(screen.getByText('Empresa Norte')).toBeInTheDocument();
    const pedido = chamadas.find((c) => c.url.endsWith('/calhas/lote'));
    expect(JSON.parse(String(pedido?.init?.body))).toEqual({ itens: [
      { unidadeId: 'u1', data: '2027-01-18', metragem: 18.5, periodo: 'TARDE', situacao: 'PROGRAMADA', prestadorId: 'p1' },
    ] });
  });

  it('salva a planilha de roçada com metragem e período e disponibiliza o PDF', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas/nova?modalidade=CIVIL&categoria=RO%C3%87ADA'),
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/programacoes-manutencao?': { body: { itens: [], total: 0, porPagina: 25 } },
      '/programacoes-manutencao/rocada/lote': { body: [] },
      '/categorias-civis': { body: [] },
    });
    render(<App />);
    const metragem = await screen.findByLabelText('Metragem de UBS Centro');
    await waitFor(() => expect(metragem).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar Linha' }));
    expect(screen.getByLabelText('Metragem de nova linha')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remover linha de nova linha' }));
    expect(screen.queryByLabelText('Metragem de nova linha')).not.toBeInTheDocument();
    await userEvent.type(metragem, '120');
    fireEvent.change(screen.getByLabelText('Data prevista de UBS Centro'), { target: { value: '2027-01-18' } });
    await userEvent.selectOptions(screen.getByLabelText('Período de UBS Centro'), 'MANHA');
    const situacao = screen.getByLabelText('Situação de UBS Centro');
    expect(situacao).toHaveValue('PROGRAMADA');
    await userEvent.selectOptions(situacao, 'CONCLUIDA');
    expect(screen.getByRole('button', { name: 'Gerar Calendário em PDF' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar Programações' }));
    expect(await screen.findByText('Programação salva.')).toBeInTheDocument();
    expect(screen.getByText('Concluída')).toBeInTheDocument();
    const pedido = chamadas.find((c) => c.url.endsWith('/rocada/lote'));
    expect(JSON.parse(String(pedido?.init?.body))).toEqual({ itens: [{ unidadeId: 'u1', metragem: 120, data: '2027-01-18', periodo: 'MANHA', situacao: 'CONCLUIDA' }] });
  });

  it('abre a lista de hidrantes antes de mostrar o formulário de cadastro', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes?modalidade=CIVIL'),
      '/unidades': { body: [] },
      '/programacoes-manutencao?': { body: { itens: [{
        id: 'p1', titulo: 'Teste hidrostático', modalidade: 'CIVIL',
        unidade: { nome: 'UBS Centro' }, dataPrevista: '2026-12-09', concluidaEm: '2026-12-09',
      }], total: 1, porPagina: 25 } },
      '/programacoes-manutencao/prestadores-preventiva': { body: [] },
    });
    render(<App />);
    await userEvent.click(await screen.findByRole('link', { name: /Inspeção de Hidrantes e Teste Hidrostático/ }));
    expect(await screen.findByText(/UBS Centro · Civil/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Data do Último Teste')).not.toBeInTheDocument();
    expect(chamadas.some((c) => c.url.includes('situacao=todas') && c.url.includes('titulo='))).toBe(true);
    await userEvent.click(screen.getByRole('link', { name: 'Adicionar Programação' }));
    expect(await screen.findByLabelText('Data do Último Teste')).toBeInTheDocument();
  });

  it('coloca a inspeção dentro de Preventivas e gera o calendário dessa modalidade', async () => {
    const mes = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
    const registro = { id: 'p1', titulo: 'Inspeção da cobertura', modalidade: 'CIVIL', unidade: { nome: 'UBS Centro' }, dataPrevista: mes + '-09' };
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes?modalidade=CIVIL'),
      '/unidades': { body: [] },
      '/programacoes-manutencao?': { body: { itens: [registro], total: 1, porPagina: 25 } },
    });
    render(<App />);

    const preventiva = (await screen.findByRole('heading', { name: 'Preventivas' })).closest('a')!;
    const layout = screen.getByRole('heading', { name: 'Alterações de Layout' }).closest('a')!;
    expect(layout).toHaveAttribute('href', expect.stringContaining('/programacoes/layout?'));
    expect(screen.queryByRole('link', { name: 'Gerar Calendário' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Limpeza de Reservatórios de Água/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Inspeção de Hidrantes e Teste Hidrostático/ })).toBeInTheDocument();
    expect(screen.queryByText('Inspeção da cobertura')).not.toBeInTheDocument();
    await userEvent.click(preventiva);
    const gerarCalendario = await screen.findByRole('link', { name: 'Gerar Calendário' });
    expect(screen.queryByRole('link', { name: /Limpeza de Reservatórios de Água/ })).not.toBeInTheDocument();
    await userEvent.click(gerarCalendario);
    const calendario = await screen.findByRole('region', { name: 'Calendário mensal' });
    expect(screen.getByRole('link', { name: 'Preparar E-mail' })).toHaveAttribute('href', expect.stringContaining('mailto:?subject='));
    const evento = within(calendario).getByRole('link', { name: /Inspeção da cobertura/ });
    expect(chamadas.some((c) => c.url.includes('tipo=PREVENTIVA') && c.url.includes('mes=' + mes))).toBe(true);
    await userEvent.click(evento);
    await userEvent.click(await screen.findByRole('button', { name: 'Ações' }));
    expect(screen.getByRole('menuitem', { name: 'Gerar Chamado Preventivo' })).toBeInTheDocument();
  });

  it('filtra categorias da alteração de layout e conserva a seleção ao recolher', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/layout/nova?modalidade=CIVIL'),
      '/categorias-civis': { body: [{ id: 'cat', nome: 'Elétrica', ativo: true }] },
      '/unidades': { body: [] },
    });
    render(<App />);
    const gatilho = await screen.findByText('Categorias de Serviço Necessárias *');
    const painel = gatilho.closest('details')!;
    expect(painel).not.toHaveAttribute('open');
    await userEvent.click(gatilho);
    const busca = screen.getByRole('searchbox');
    await userEvent.type(busca, 'eletrica');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Elétrica' }));
    await userEvent.click(gatilho);
    expect(painel).not.toHaveAttribute('open');
    expect(within(painel.querySelector('summary')!).getByText('Elétrica')).toBeInTheDocument();
    await userEvent.click(gatilho);
    expect(screen.getByRole('checkbox', { name: 'Elétrica' })).toBeChecked();
  });

  it('permite ocultar os dados e iniciar a medição pelo detalhe do chamado', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/medicao-prestador/chamado/m1/precificar': { body: {
        codigo: '88264', descricao: 'Eletricista', quantidade: 2, unidade: 'h', origem: 'SINAPI',
        precoBase: 30, desconto: 0, unitario: 30, total: 60,
      } },
      '/medicao-prestador': { body: { empresa: { nome: 'Empresa Teste' }, medicoes: [], chamados: [
        { id: 'm1', numero: 12, unidade: 'UBS Centro', contrato: 'C1', linhas: [
          { id: 'linha-existente', descricao: 'Serviço registrado', quantidade: 1, unitario: 10, total: 10, precoBase: 10 },
        ] },
      ] } },
      '/sinapi': { body: [{ id: 'i1', codigo: '88264', descricao: 'Eletricista' }] },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1/trajetoria': { body: [] },
      '/manutencoes/m1': { body: civil({
        status: 'AGUARDANDO_MEDICAO', fotos: ['/uploads/solicitacoes/foto.jpg'], parecerTecnico: 'Verificar o registro da recepção.',
        linhasRelatorio: [linha()], ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: [
          { id: 'doc', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/os.pdf', enviadoEm: '2026-11-05T13:00:00.000Z' },
        ] }),
      }) },
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Descrição do chamado' })).toBeVisible();
    expect(screen.getByText('Ver mais informações').closest('details')).not.toHaveAttribute('open');
    await userEvent.click(screen.getByText('Ver mais informações'));
    expect(screen.getByRole('link', { name: 'Ver fotos' })).toHaveAttribute('href', '#fotos-chamado');
    expect(screen.getByText('Verificar o registro da recepção.')).toBeVisible();
    const resumo = screen.getByRole('region', { name: 'Resumo do Chamado' });
    expect(screen.queryByRole('heading', { name: 'Informações da Manutenção' })).not.toBeInTheDocument();
    const iniciar = screen.getByRole('button', { name: 'Iniciar medição' });
    expect(resumo.compareDocumentPosition(iniciar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(iniciar);
    expect(resumo).not.toBeVisible();
    expect(await screen.findByRole('combobox', { name: 'Código ou descrição' })).toBeVisible();
    expect(screen.getByRole('spinbutton', { name: 'Quantidade' })).toBeVisible();
    await userEvent.type(screen.getByRole('combobox', { name: 'Código ou descrição' }), '88264');
    await userEvent.click(await screen.findByRole('option', { name: /88264/ }));
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Quantidade' }), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));
    expect(await screen.findByText('Eletricista')).toBeVisible();
    expect(screen.getByRole('row', { name: /Total da Medição.*70,00/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Editar item 2' }));
    const quantidade = screen.getByRole('spinbutton', { name: 'Quantidade' });
    await userEvent.clear(quantidade);
    await userEvent.type(quantidade, '3');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    expect(screen.getByRole('row', { name: /Total da Medição.*100,00/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Remover item 2' }));
    expect(screen.queryByText('Eletricista')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Editar item 1' }));
    await userEvent.clear(quantidade);
    await userEvent.type(quantidade, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    expect(screen.getByRole('row', { name: /Total da Medição.*20,00/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Remover item 1' }));
    expect(screen.queryByText('Serviço registrado')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver dados do chamado' }));
    expect(resumo).toBeVisible();
  });

  it('permite preparar a medição enquanto aguarda a OS assinada', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: civil({ status: 'EXECUTADO', linhasRelatorio: [linha()],
        ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: [] }) }) },
    });
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Iniciar medição' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'OS assinada pendente' })).toBeVisible();
    expect(screen.getByLabelText(/arquivo da OS assinada/i)).toBeVisible();
  });

  it('registra as informações da execução ao preparar a medição', async () => {
    const chamadas = mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/medicao-prestador/chamado/m1/relatorio': { body: { relatorioExecucao: 'Troca do registro concluída.' } },
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: civil({ status: 'EXECUTADO', linhasRelatorio: [linha()],
        ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: [] }) }) },
    });
    render(<App />);
    const campo = await screen.findByLabelText('Relatório de execução do serviço');
    expect(screen.queryByRole('button', { name: 'Imprimir OS' })).not.toBeInTheDocument();
    await userEvent.clear(campo);
    await userEvent.type(campo, 'Recepção: troquei o registro.{Enter}Triagem: ajustei a torneira.{Enter}Intercorrência: acesso à triagem liberado após as 14h.');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar Relatório' }));
    expect(await screen.findByText('Relatório salvo.')).toBeInTheDocument();
    const pedido = chamadas.find((c) => c.url.endsWith('/chamado/m1/relatorio'));
    expect(JSON.parse(String(pedido?.init?.body))).toEqual({ texto: 'Recepção: troquei o registro.\nTriagem: ajustei a torneira.\nIntercorrência: acesso à triagem liberado após as 14h.' });
  });

  it('mostra o mapa de calor do prestador e filtra a lista por prioridade ou categoria', async () => {
    const unidade = { id: 'u1', nome: 'UBS Centro', tipo: 'UBSF' };
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/solicitacoes?modulo=civil#buscar-chamados'),
      '/manutencoes?': { body: [
        civil({ unidade, status: 'AGUARDANDO_EXECUCAO', prioridadeCivil: 'CRITICA' }),
        civil({ id: 'm2', numero: 13, unidade, titulo: 'Reparo na torneira', status: 'AGUARDANDO_EXECUCAO',
          categoriaCivil: { id: 'cat-hidraulica', nome: 'Hidráulica' } }),
      ] },
    });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mapa de calor' }));
    const criticos = await screen.findByRole('button', { name: 'UBS Centro, Crítica, 1 chamado' });
    await userEvent.click(criticos);
    expect(criticos).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Ver manutenção de Infiltração na recepção' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Ver manutenção de Reparo na torneira' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Agrupar por'), 'tipoUnidade');
    await userEvent.selectOptions(screen.getByLabelText('Comparar por'), 'categoria');
    await userEvent.click(screen.getByRole('button', { name: 'UBSF, Hidráulica, 1 chamado' }));
    expect(screen.getByRole('link', { name: 'Ver manutenção de Reparo na torneira' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Limpar seleção do mapa' }));
    expect(screen.getByRole('link', { name: 'Ver manutenção de Infiltração na recepção' })).toBeVisible();
  });

  it('abre refazer medição com o chamado que está sendo visualizado', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/manutencoes/m1/historico': { body: [] },
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_MEDICAO', medicaoPrestadorEmitida: true,
        ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z' }) }) },
      '/medicao-prestador/anterior': { body: { chamados: [{ id: 'm1', numero: 12, unidade: 'UBS Centro', contrato: 'C1', linhas: [] }] } },
      '/medicao-prestador': { body: { empresa: { nome: 'Empresa Teste' }, medicoes: [{ id: 'anterior', numero: '1', chamados: [{ id: 'm1' }] }], chamados: [
        { id: 'm1', numero: 12, unidade: 'UBS Centro', contrato: 'C1', medido: true, osExecutada: true, linhas: [] },
        { id: 'm2', numero: 13, unidade: 'UBS Norte', contrato: 'C1', osExecutada: true, linhas: [] },
      ] } },
    });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Refazer medição' }));
    expect(await screen.findByRole('heading', { name: 'Medição em Preparação' })).toBeVisible();
    expect(screen.getAllByText('MAN-0012').some((item) => !item.closest('[hidden]'))).toBe(true);
    expect(screen.queryByRole('heading', { name: 'Escolher chamado' })).not.toBeInTheDocument();
  });

  it('busca chamados já medidos na área de medições emitidas e mantém o PDF da medição encontrada', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/medicao/prestador'),
      '/medicao-prestador': { body: { empresa: { nome: 'Empresa Teste' }, chamados: [], medicoes: [
        { id: 'me1', numero: '10', emitidaEm: '2026-11-10', chamados: [{ id: 'm1', numero: 12, unidade: 'UBS Centro' }] },
        { id: 'me2', numero: '11', emitidaEm: '2026-11-11', chamados: [{ id: 'm2', numero: 13, unidade: 'UBS Norte' }] },
      ] } },
    });
    render(<App />);
    const busca = await screen.findByRole('searchbox', { name: 'Buscar Chamado' });
    await userEvent.type(busca, 'MAN-0013');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByText('Medição 11')).toBeVisible();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'MAN-0013' })).toHaveAttribute('href', '/manutencoes/m2');
    expect(screen.queryByText('Medição 10')).not.toBeInTheDocument();
  });

  it('lista chamados executados e abre a planilha só ao iniciar a medição', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/medicao/prestador'),
      '/medicao-prestador': { body: { empresa: { nome: 'Empresa Teste', responsavelMedicao: 'Pessoa Teste', creaMedicao: 'CREA SC' },
        medicoes: [{ id: 'med1', numero: '1', emitidaEm: '2026-11-01' }], chamados: [
        { id: 'm1', numero: 12, unidade: 'UBS Centro', contrato: 'C1', linhas: [{
          codigo: '88264', descricao: 'Eletricista', total: 48.74, unitario: 48.74, precoBase: 48.74, quantidade: 1,
        }] },
        { id: 'm2', numero: 13, unidade: 'UBS Norte', contrato: 'C1', medido: true, linhas: [] },
      ] } },
    });
    render(<App />);
    expect(await screen.findByRole('link', { name: 'MAN-0012' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'MAN-0013' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar Chamado' }), 'MAN-0012');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.queryByRole('link', { name: 'MAN-0013' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Número da medição')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar Medição' }));
    const numero = screen.getByLabelText('Número da medição');
    expect(numero).toHaveValue('2');
    await userEvent.clear(numero);
    await userEvent.type(numero, '1');
    expect(screen.getByRole('alert')).toHaveTextContent('O número 1 já foi usado pela empresa.');
    const finalizar = screen.getByRole('button', { name: 'Finalizar e baixar PDF e CSV' });
    expect(finalizar).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Usar nº 2' }));
    expect(numero).toHaveValue('2');
    expect(screen.getByText('88264')).toBeInTheDocument();
    expect(finalizar).toBeEnabled();
  });

  it('gera chamados em lote e mantém o resultado de cada programação', async () => {
    const registro = (id: string, nome: string) => ({
      id, titulo: 'Inspeção da cobertura', modalidade: 'CIVIL', unidade: { nome }, dataPrevista: '2026-12-09',
    });
    const primeira = registro('p1', 'UBS Centro');
    const segunda = registro('p2', 'UBS Norte');
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas?modalidade=CIVIL'),
      '/programacoes-manutencao/p1/ativar': { body: { ...primeira, etapa: 1, chamadoPreventiva: { id: 'm1', numero: 21 } } },
      '/programacoes-manutencao/p2/ativar': { status: 409, body: { message: 'Já existe uma preventiva ativa.' } },
      '/programacoes-manutencao?': { body: { itens: [primeira, segunda], total: 2, porPagina: 25 } },
      '/unidades': { body: [] },
    });
    render(<App />);
    const abrir = await screen.findByRole('button', { name: 'Gerar Chamados em Lote' });
    const modal = document.querySelector('dialog[aria-labelledby="cronograma-lote-titulo"]') as HTMLDialogElement;
    modal.showModal = () => { modal.open = true; };
    await userEvent.click(abrir);
    await userEvent.click(screen.getByRole('button', { name: 'Selecionar Todas da Página' }));
    await userEvent.click(screen.getByRole('button', { name: 'Gerar Chamados Selecionados' }));
    expect(await screen.findByText('MAN-0021 gerado')).toBeInTheDocument();
    await waitFor(() => expect(chamadas.filter((c) => c.url.endsWith('/ativar'))).toHaveLength(2));
    expect(screen.getByRole('checkbox', { name: /UBS Centro/ })).toBeDisabled();
  });

  it('bloqueia a etapa já usada e envia o número da nova etapa', async () => {
    const programacao = {
      id: 'p1', titulo: 'Inspeção da cobertura', modalidade: 'CIVIL', unidade: { nome: 'UBS Centro' },
      dataPrevista: '2026-12-09', iniciadaEm: '2026-12-09', etapa: 1, chamadoPreventiva: { id: 'm1', numero: 21 },
      etapasGeradas: [{ etapa: 3, chamadoPreventiva: { id: 'm3', numero: 23 } }],
    };
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas?modalidade=CIVIL'),
      '/programacoes-manutencao/p1/ativar': { body: programacao },
      '/programacoes-manutencao?': { body: { itens: [programacao], total: 1, porPagina: 25 } },
      '/unidades': { body: [] },
    });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ações' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Gerar Chamado Preventivo' }));
    const numero = screen.getByRole('spinbutton', { name: 'Número da Etapa' });
    const gerar = screen.getByRole('button', { name: 'Gerar Chamado' });
    await userEvent.type(numero, '3');
    expect(gerar).toBeDisabled();
    expect(screen.getByText('Já existe um chamado para esta etapa.')).toBeInTheDocument();
    await userEvent.clear(numero);
    await userEvent.type(numero, '4');
    await userEvent.click(gerar);
    expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/ativar'))?.init?.body))).toEqual({ fase: 'ESTUDO', etapa: 4 });
  });

  it('cancela uma preventiva com motivo e conserva o início previsto no histórico', async () => {
    const programacao = { id: 'p1', titulo: 'Inspeção da cobertura', modalidade: 'CIVIL', unidade: { nome: 'UBS Centro' }, dataPrevista: '2026-12-09' };
    let cancelada = false;
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/programacoes/preventivas?modalidade=CIVIL'),
      '/programacoes-manutencao/p1/cancelar': () => { cancelada = true; return { body: {} }; },
      'situacao=canceladas': { body: {
        itens: [{ ...programacao, canceladaEm: '2026-12-02', motivoCancelamento: 'Unidade em reforma' }], total: 1, porPagina: 25,
      } },
      '/programacoes-manutencao?': () => ({ body: { itens: cancelada ? [] : [programacao], total: cancelada ? 0 : 1, porPagina: 25 } }),
      '/unidades': { body: [] },
    });
    render(<App />);
    expect(await screen.findByText('Início Previsto')).toBeInTheDocument();
    expect(screen.getByText('09/12/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ações' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cancelar Preventiva' }));
    const confirmar = screen.getByRole('button', { name: 'Confirmar Cancelamento' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Motivo do Cancelamento/), 'Unidade em reforma');
    await userEvent.click(confirmar);
    await screen.findByText('Nenhuma programação para os filtros selecionados.');
    const pedido = chamadas.find((c) => c.url.endsWith('/cancelar'));
    expect(JSON.parse(String(pedido?.init?.body))).toEqual({ motivo: 'Unidade em reforma' });
    await userEvent.selectOptions(screen.getByLabelText('Situação'), 'canceladas');
    expect(await screen.findByText(/Unidade em reforma/)).toBeInTheDocument();
    expect(screen.getByText('09/12/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ações' }));
    expect(screen.queryByRole('menuitem', { name: 'Gerar Chamado Preventivo' })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Ver Histórico de Chamados' })).toBeInTheDocument();
  });

  it('abre a vistoria interna na agenda sem exigir prestador', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/solicitacoes/nova?modulo=civil&tipo=MANUTENCAO&natureza=CIVIL&atendimento=VISTORIA'),
      '/manutencoes/civil/abertos': { body: [] },
      '/manutencoes/civil': { body: civil({ status: 'AGUARDANDO_VISTORIA' }) },
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/categorias-civis': { body: categorias },
      '/setores': { body: [] },
      '/avaliacao-tecnica?': { body: { itens: [], total: 0, porPagina: 25 } },
    });
    render(<App />);
    await screen.findByRole('option', { name: 'UBS Centro' });
    await userEvent.selectOptions(screen.getByLabelText('Unidade'), 'u1');
    expect(screen.getByLabelText('Responsável pela Vistoria')).toHaveValue('MANUTENCAO');
    expect(screen.queryByLabelText('Prestador')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Local Afetado/), 'Recepção');
    await userEvent.selectOptions(screen.getByLabelText(/Tipo de Problema/), 'cat-eletrica');
    await userEvent.type(screen.getByLabelText(/Motivo da vistoria/i), 'Conferir luminárias da recepção');
    const enviar = screen.getByRole('button', { name: 'Enviar' });
    expect(enviar).toBeDisabled();
    const foto = new File(['imagem de teste'], 'luminaria.png', { type: 'image/png' });
    await userEvent.upload(document.querySelector<HTMLInputElement>('#civil-fotos')!, foto);
    await userEvent.click(enviar);
    await waitFor(() => expect(location.pathname).toBe('/avaliacao-tecnica/agenda'));
    const pedido = chamadas.find((c) => c.url.endsWith('/manutencoes/civil') && c.init?.method === 'POST');
    const dados = pedido?.init?.body as FormData;
    expect(dados.get('vistoriaInterna')).toBe('true');
    expect(dados.has('contratoItemId')).toBe(false);
  });

  it('abre o chamado de placa com modelo da Vila da Saúde, tamanho, contrato e arte', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/solicitacoes/nova?modulo=civil&tipo=MANUTENCAO&natureza=CIVIL&atendimento=PLACAS'),
      '/manutencoes/civil/modelo-placa': { body: { vilaSaude: 'SIM' } },
      '/manutencoes/civil/abertos': { body: [] },
      '/manutencoes/civil': { body: civil() },
      '/manutencoes/m1': { body: civil() },
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/categorias-civis': { body: [...categorias, { id: 'cat-placas', nome: 'Confecção de Placas', ativo: true, perguntas: [] }] },
      '/setores': { body: [] },
      '/equipamentos': { body: [] },
      '/categorias': { body: [] },
      '/manutencoes/contratos-abertura': { body: [{
        ...contrato(),
        itens: [{ ...contrato().itens[0], modalidade: 'CIVIL', categoriaCivilId: 'cat-placas' }],
      }] },
      ...historico,
    });
    render(<App />);

    await screen.findByRole('option', { name: 'UBS Centro' });
    await userEvent.selectOptions(await screen.findByLabelText('Unidade'), 'u1');
    expect(await screen.findByText('Identidade Visual da Vila da Saúde')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Local Afetado/), 'Recepção');
    await userEvent.selectOptions(await screen.findByLabelText('Prestador'), 'p1');
    expect(screen.queryByRole('option', { name: 'Infiltração' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Prioridade'), 'CRITICA');
    expect(screen.getByLabelText(/Tipo de Problema/)).toHaveValue('Confecção de Placas');
    await userEvent.type(screen.getByLabelText('Dados da Placa *'), 'Duas placas para a recepção');
    await userEvent.type(screen.getByLabelText('Largura (cm)'), '40');
    await userEvent.type(screen.getByLabelText('Altura (cm)'), '20');
    await userEvent.selectOptions(screen.getByLabelText(/Precisa Produzir a Arte/), 'SIM');
    await userEvent.selectOptions(screen.getByLabelText(/Setor Responsável pela Arte/), 'SECOM');
    expect(screen.getByLabelText('Item do Contrato')).toHaveValue('i1');
    const arquivo = new File(['%PDF-1.4'], 'arte.pdf', { type: 'application/pdf' });
    const entrada = document.querySelector<HTMLInputElement>('.campo-anexo input[type=file]')!;
    await userEvent.upload(entrada, arquivo);
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    await waitFor(() => {
      const pedido = chamadas.find((c) => c.url.endsWith('/manutencoes/civil') && c.init?.method === 'POST');
      const dados = pedido?.init?.body as FormData | undefined;
      expect(dados?.get('descricaoProblema')).toEqual(expect.stringContaining('Tamanho: 40 × 20 cm'));
      expect(dados?.get('descricaoProblema')).toEqual(expect.stringContaining('Setor responsável pela arte: SECOM'));
      expect(dados?.get('categoriaCivilId')).toBe('cat-placas');
      expect(dados?.get('contratoItemId')).toBe('i1');
      expect(dados?.get('prioridadeCivil')).toBe('CRITICA');
      expect((dados?.get('artePlaca') as File | undefined)?.name).toBe('arte.pdf');
    });
  });

  it('a unidade abre o chamado com local, tipo de problema e descrição, sem escolher equipamento', async () => {
    const chamadas = mockFetch({
      ...entrarComo('UNIDADE', '/solicitacoes/nova'),
      '/manutencoes/historico-triagem?tipo=CIVIL&unidadeId=u1&categoriaId=cat-infiltracao': {
        body: { total: 1, mesmaCategoria: true, chamados: [{
          id: 'antigo', numero: 74, titulo: 'Infiltração anterior', descricaoProblema: 'Calha reparada',
          status: 'CONCLUIDA', criadoEm: '2026-09-20T13:00:00.000Z',
        }] },
      },
      '/manutencoes/civil/abertos': { body: [] },
      '/manutencoes/civil': { body: civil() },
      '/categorias-civis': { body: categorias },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
    });
    render(<App />);

    await userEvent.selectOptions(await screen.findByLabelText('Tipo'), 'MANUTENCAO');
    expect(screen.queryByRole('option', { name: 'Manutenção Civil' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Natureza'), 'CIVIL');
    expect(screen.queryByLabelText('Equipamento *')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Tipo de Manutenção')).toHaveValue('Corretiva');
    expect(screen.getByLabelText('Tipo de Manutenção')).toHaveAttribute('readonly');
    expect(screen.queryByLabelText('O que você precisa?')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
    const enviar = screen.getByRole('button', { name: 'Enviar' });

    await userEvent.type(screen.getByLabelText('Local Afetado *'), 'Recepção');
    await userEvent.selectOptions(await screen.findByLabelText('Tipo de Problema *'), 'cat-infiltracao');
    await userEvent.click(screen.getByRole('button', { name: 'Ver Histórico de Chamados' }));
    const relacionados = screen.getByRole('complementary', { name: 'Histórico de chamados da unidade na mesma categoria' });
    expect(await within(relacionados).findByRole('link', { name: 'MAN-0074 · Infiltração anterior' })).toBeInTheDocument();
    expect(enviar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Mancha de umidade no teto');
    // a pergunta obrigatória da categoria precisa de resposta; a opcional não
    expect(enviar).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('A infiltração é contínua? *'), 'Sim');
    expect(screen.getByLabelText('Observação sobre o local')).toBeInTheDocument();
    expect(enviar).toBeEnabled();

    await userEvent.click(enviar);
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/civil'))).toBe(true));
    const corpo = chamadas.find((c) => c.url.endsWith('/manutencoes/civil'))!.init!.body as FormData;
    expect(corpo.get('localAfetado')).toBe('Recepção');
    expect(corpo.get('categoriaCivilId')).toBe('cat-infiltracao');
    expect(JSON.parse(String(corpo.get('respostas')))).toEqual({ pg1: 'Sim' });
    expect(corpo.get('titulo')).toBe('Infiltração');
  });

  it('abre o chamado civil escolhendo mais de um setor da unidade', async () => {
    const chamadas = mockFetch({
      ...entrarComo('UNIDADE', '/solicitacoes/nova?tipo=MANUTENCAO&natureza=CIVIL'),
      '/manutencoes/civil': { body: civil() },
      '/setores': { body: [{ id: 'st1', nome: 'Recepção', ativo: true }, { id: 'st2', nome: 'Farmácia', ativo: true }] },
      '/manutencoes/civil/abertos': { body: [] },
      '/categorias-civis': { body: categorias },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
    });
    render(<App />);

    await screen.findByRole('heading', { name: 'Abrir chamado civil' });
    expect(screen.queryByLabelText('Natureza')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Tipo', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Local Afetado *')).not.toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText('Tipo de Problema *'), 'cat-eletrica');
    await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Mancha de umidade no teto');
    const enviar = screen.getByRole('button', { name: 'Enviar' });
    expect(enviar).toBeDisabled();

    await userEvent.click(await screen.findByLabelText('Setor Afetado *'));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Recepção' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Farmácia' }));
    expect(enviar).toBeEnabled();
    await userEvent.click(enviar);
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/civil'))).toBe(true));
    const corpo = chamadas.find((c) => c.url.endsWith('/manutencoes/civil'))!.init!.body as FormData;
    expect(corpo.getAll('setorIds')).toEqual(['st1', 'st2']);
    expect(corpo.get('localAfetado')).toBeNull();
  });

  describe('abertura: chamados já abertos e outros problemas', () => {
    const aberto = { id: 'm9', numero: 9, titulo: 'Infiltração no corredor', status: 'PENDENTE_APROVACAO', localAfetado: 'Corredor', criadoEm: '2026-10-30T10:00:00.000Z', aceitaProblemas: true };
    const comProvedor = { ...aberto, id: 'm8', numero: 8, titulo: 'Infiltração no telhado', status: 'AGUARDANDO_EXECUCAO', aceitaProblemas: false };
    const rotas = (extra: Record<string, unknown> = {}) => ({
      ...entrarComo('UNIDADE', '/solicitacoes/nova'),
      '/manutencoes/civil/abertos': { body: [aberto, comProvedor] },
      '/manutencoes/m9/problemas': { status: 201, body: civil({ id: 'm9' }) },
      '/manutencoes/m1/problemas': { status: 201, body: civil() },
      '/manutencoes/civil': { body: civil() },
      '/categorias-civis': { body: categorias },
      '/equipamentos': { body: [] },
      '/unidades': { body: [] },
      '/categorias': { body: [] },
      ...extra,
    });
    const escolherCivil = async () => {
      await userEvent.selectOptions(await screen.findByLabelText('Tipo'), 'MANUTENCAO');
      await userEvent.selectOptions(screen.getByLabelText('Natureza'), 'CIVIL');
    };

    it('ao escolher o tipo de problema, lista os chamados abertos e só deixa acrescentar nos que ainda não foram ao prestador', async () => {
      const chamadas = mockFetch(rotas());
      render(<App />);
      await escolherCivil();

      await userEvent.selectOptions(await screen.findByLabelText('Tipo de Problema *'), 'cat-infiltracao');

      expect(await screen.findByRole('link', { name: 'Abrir MAN-0009' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Abrir MAN-0008' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Acrescentar a Este' })).toHaveLength(1);
      expect(screen.getByText('Já está com o prestador')).toBeInTheDocument();
      expect(chamadas.some((c) => c.url.includes('/manutencoes/civil/abertos?categoriaCivilId=cat-infiltracao'))).toBe(true);
    });

    it('acrescentar a um chamado existente envia o problema a ele, sem abrir outro, e vai para o chamado', async () => {
      const chamadas = mockFetch(rotas({ '/manutencoes/m9': { body: civil({ id: 'm9', numero: 9 }) }, '/manutencoes/m9/historico': { body: [] } }));
      render(<App />);
      await escolherCivil();
      await userEvent.selectOptions(await screen.findByLabelText('Tipo de Problema *'), 'cat-infiltracao');
      await userEvent.click(await screen.findByRole('button', { name: 'Acrescentar a Este' }));

      // o título e as perguntas deixam de valer: são os do chamado existente
      expect(screen.getByText('Acrescentando ao chamado MAN-0009')).toBeInTheDocument();
      expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('A infiltração é contínua? *')).not.toBeInTheDocument();
      const enviar = screen.getByRole('button', { name: 'Enviar' });
      expect(enviar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Outra mancha perto da janela');
      expect(enviar).toBeEnabled();
      await userEvent.click(enviar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m9/problemas'))).toBe(true));
      const corpo = chamadas.find((c) => c.url.endsWith('/manutencoes/m9/problemas'))!.init!.body as FormData;
      expect(corpo.get('descricao')).toBe('Outra mancha perto da janela');
      expect(chamadas.some((c) => c.url.endsWith('/manutencoes/civil') && c.init?.method === 'POST')).toBe(false);
    });

    it('"Adicionar problema" envia cada um ao chamado criado, depois de abri-lo', async () => {
      const chamadas = mockFetch(rotas({ '/manutencoes/civil/abertos': { body: [] } }));
      render(<App />);
      await escolherCivil();
      await userEvent.type(screen.getByLabelText('Local Afetado *'), 'Bloco B');
      await userEvent.selectOptions(await screen.findByLabelText('Tipo de Problema *'), 'cat-eletrica');
      await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Tomada da sala 1 sem energia');
      await userEvent.click(screen.getByRole('button', { name: '+ Adicionar problema' }));
      const enviar = screen.getByRole('button', { name: 'Enviar' });
      // o outro problema precisa de descrição
      expect(enviar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Descrição *'), 'Tomada da sala 2 também sem energia');
      expect(enviar).toBeEnabled();
      await userEvent.click(enviar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/problemas'))).toBe(true));
      const ordem = chamadas.filter((c) => c.init?.method === 'POST').map((c) => c.url.replace(/^.*\/manutencoes/, '/manutencoes'));
      expect(ordem).toEqual(['/manutencoes/civil', '/manutencoes/m1/problemas']);
      const extra = chamadas.find((c) => c.url.endsWith('/manutencoes/m1/problemas'))!.init!.body as FormData;
      expect(extra.get('descricao')).toBe('Tomada da sala 2 também sem energia');
    });
  });

  describe('detalhe: respostas e outros problemas', () => {
    const comRespostas = (extra: Record<string, unknown> = {}) =>
      civil({
        respostas: [{ id: 'r1', perguntaTexto: 'A infiltração é contínua?', resposta: 'Sim', ordem: 0 }],
        problemasExtras: [{ id: 'x1', descricao: 'Mancha também na copa', fotos: [], criadoEm: '2026-10-02T10:00:00.000Z', criadoPor: { nome: 'Rodrigo' } }],
        ...extra,
      });

    it('mostra as respostas da abertura e os problemas acrescentados', async () => {
      mockFetch({ ...entrarComo('UNIDADE', '/manutencoes/m1'), '/manutencoes/m1': { body: comRespostas() }, ...historico });
      render(<App />);

      const respostas = (await screen.findByRole('heading', { name: 'Sobre o Problema' })).closest('section') as HTMLElement;
      expect(within(respostas).getByText('A infiltração é contínua?').nextElementSibling).toHaveTextContent('Sim');
      const extras = screen.getByRole('heading', { name: 'Problemas Adicionais' }).closest('section') as HTMLElement;
      expect(within(extras).getByText('Mancha também na copa')).toBeInTheDocument();
    });

    it('a Unidade acrescenta outro problema enquanto o chamado está na triagem', async () => {
      const chamadas = mockFetch({
        ...entrarComo('UNIDADE', '/manutencoes/m1'),
        '/manutencoes/m1/problemas': { status: 201, body: comRespostas() },
        '/manutencoes/m1': { body: comRespostas() },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: '+ Acrescentar problema' }));
      const acrescentar = screen.getByRole('button', { name: 'Acrescentar' });
      expect(acrescentar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Descrição do Problema *'), 'Goteira no banheiro');
      await userEvent.click(acrescentar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/problemas'))).toBe(true));
      expect((chamadas.find((c) => c.url.endsWith('/problemas'))!.init!.body as FormData).get('descricao')).toBe('Goteira no banheiro');
    });

    it('depois de ir ao prestador não dá mais para acrescentar', async () => {
      mockFetch({ ...entrarComo('UNIDADE', '/manutencoes/m1'), '/manutencoes/m1': { body: comRespostas({ status: 'AGUARDANDO_EXECUCAO' }) }, ...historico });
      render(<App />);

      await screen.findByRole('heading', { name: 'Sobre o Problema' });
      expect(screen.queryByRole('button', { name: '+ Acrescentar problema' })).not.toBeInTheDocument();
    });
  });

  it('o detalhe mostra setor e tipo de problema no lugar do equipamento', async () => {
    mockFetch({
      ...entrarComo('UNIDADE', '/manutencoes/m1'),
      '/manutencoes/m1': { body: civil() },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Infiltração na recepção' })).toBeInTheDocument();
    const informacoes = screen.getByRole('heading', { name: 'Informações da Manutenção' }).closest('section') as HTMLElement;
    expect(within(informacoes).getByText('Setor Afetado').nextElementSibling).toHaveTextContent('Recepção');
    expect(within(informacoes).getByText('Tipo de Problema').nextElementSibling).toHaveTextContent('Infiltração');
    expect(within(informacoes).queryByText('Item')).not.toBeInTheDocument();
  });

  it('triagem: oferece prestador com cobertura e mostra chamados parecidos', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/similares': {
        body: [{ id: 'm9', numero: 9, titulo: 'Goteira na recepção', status: 'EM_EXECUCAO', localAfetado: 'Recepção', criadoEm: '2026-09-30T10:00:00.000Z' }],
      },
      '/manutencoes/m1/aprovar': { body: {} },
      '/manutencoes/m1': { body: civil() },
      '/manutencoes/contratos-abertura': { body: [contrato()] },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByText(/Chamados Parecidos em Aberto/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir MAN-0009 · Goteira na recepção' })).toHaveAttribute('href', '/manutencoes/m9');
    expect(screen.getByText('Solicitação Aguardando Aprovação')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pedir Avaliação Técnica' })).toHaveClass('btn-avaliacao-tecnica');
    expect(screen.queryByLabelText(/Item do Contrato/)).not.toBeInTheDocument();
    const confirmar = screen.getByRole('button', { name: 'Confirmar Encaminhamento' });
    expect(confirmar).toBeDisabled();
    await userEvent.selectOptions(await screen.findByLabelText('Prestador'), 'c1');
    expect(confirmar).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('Prioridade'), 'CRITICA');
    await userEvent.click(confirmar);
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/aprovar'))).toBe(true));
    expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/aprovar'))!.init!.body as string)).toEqual({ contratoItemId: 'i1', prioridadeCivil: 'CRITICA' });
  });

  it('item de contrato sem saldo continua escolhível: o saldo não bloqueia a triagem', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/similares': { body: [] },
      '/manutencoes/m1': { body: civil() },
      '/manutencoes/contratos-abertura': { body: [contrato(0)] },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByRole('option', { name: /Predial Ltda/ })).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum item de contrato/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar Encaminhamento' })).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('Prestador'), 'c1');
    await userEvent.selectOptions(screen.getByLabelText('Prioridade'), 'BAIXA');
    expect(screen.getByRole('button', { name: 'Confirmar Encaminhamento' })).toBeEnabled();
  });

  it('sem nenhum contrato vigente o chamado não pode ser aprovado', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/similares': { body: [] },
      '/manutencoes/m1': { body: civil() },
      '/manutencoes/contratos-abertura': { body: [] },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByText(/Nenhum prestador com contrato vigente/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar Encaminhamento' })).toBeDisabled();
  });

  describe('avaliação técnica', () => {
    const emAvaliacao = () =>
      civil({ status: 'AGUARDANDO_AVALIACAO_TECNICA', contratoItem: { id: 'i1', servico: { nome: 'Manutenção predial' } } });
    const apoio = {
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }, { id: 'u2', nome: 'UBS Norte', ativo: true }] },
      '/contratos': { body: [contrato()] },
      '/setores?unidadeId=u1': { body: [{ id: 'st1', nome: 'Recepção', ativo: true }] },
      '/sinapi': { body: [{ id: 'sn1', codigo: '123', descricao: 'Tinta acrílica', unidade: 'L', tipo: 'MATERIAL', preco: '50', referencia: '' }] },
    };

    it('corrige campos e mantém em análise', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/avaliacao': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      const salvar = await screen.findByRole('button', { name: 'Salvar e Manter em Análise' });
      expect(salvar).toBeDisabled();
      const titulo = screen.getByLabelText('Título');
      await userEvent.clear(titulo);
      await userEvent.type(titulo, 'Goteira na sala 2');
      await userEvent.click(await screen.findByLabelText('Setor Afetado'));
      await userEvent.click(await screen.findByRole('checkbox', { name: 'Recepção' }));
      await userEvent.type(screen.getByLabelText('Orientações para a Terceirizada'), 'Levar escada');
      await userEvent.click(salvar);
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/avaliacao') && c.init?.method === 'PATCH')).toBe(true));
      expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/avaliacao'))!.init!.body as string)).toEqual({
        titulo: 'Goteira na sala 2',
        setorIds: ['st1'],
        orientacoesTerceirizada: 'Levar escada',
      });
    });

    it('adiciona item previsto da tabela SINAPI', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/materiais': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      await userEvent.type(await screen.findByLabelText('Item'), 'tinta');
      await userEvent.click(await screen.findByRole('option', { name: /Tinta acrílica/ }));
      await userEvent.type(screen.getByLabelText('Quantidade'), '3');
      await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/materiais'))).toBe(true));
      expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/materiais'))!.init!.body as string)).toEqual({ itemSinapiId: 'sn1', quantidade: 3 });
    });

    it('pedir informações devolve o chamado à triagem com o motivo', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/solicitar-informacoes': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: 'Pedir Informações' }));
      const devolver = screen.getByRole('button', { name: 'Devolver à Triagem' });
      expect(devolver).toBeDisabled();
      await userEvent.type(screen.getByLabelText('O Que Falta Saber? *'), 'Qual o andar da infiltração?');
      await userEvent.click(devolver);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/solicitar-informacoes'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/solicitar-informacoes'))!.init!.body))).toEqual({ motivo: 'Qual o andar da infiltração?' });
    });

    it('marcar vistoria é direto; depois da visita registra-se o parecer e o chamado volta à avaliação', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/marcar-vistoria': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);
      await userEvent.click(await screen.findByRole('button', { name: 'Marcar Vistoria' }));
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/marcar-vistoria'))).toBe(true));
    });

    it('em vistoria: registra o parecer da visita', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/registrar-vistoria': { body: {} },
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_VISTORIA', contratoItem: { id: 'i1', servico: { nome: 'Manutenção predial' } } }) },
        ...historico,
      });
      render(<App />);

      await acao('Registrar vistoria');
      const registrar = screen.getByRole('button', { name: 'Registrar e Voltar à Avaliação' });
      expect(registrar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Parecer da Vistoria *'), 'Infiltração vem da calha');
      await userEvent.click(registrar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/registrar-vistoria'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/registrar-vistoria'))!.init!.body))).toEqual({ parecer: 'Infiltração vem da calha' });
    });

    it('depois da vistoria o parecer fica à vista de quem volta a avaliar o chamado', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_AVALIACAO_TECNICA', parecerVistoria: 'Infiltração vem da calha', contratoItem: { id: 'i1', servico: { nome: 'Manutenção predial' } } }) },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByText('Parecer da Vistoria')).toBeInTheDocument();
      expect(screen.getByText('Infiltração vem da calha')).toBeInTheDocument();
    });

    it('aprovar e devolver à triagem exige o parecer e deixa o chamado "já avaliado"', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/devolver-avaliado': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      const devolver = await screen.findByRole('button', { name: 'Aprovar e Devolver à Triagem' });
      expect(devolver).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Anotação da Avaliação Técnica'), 'Pode seguir');
      await userEvent.click(devolver);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/devolver-avaliado'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/devolver-avaliado'))!.init!.body))).toEqual({ parecer: 'Pode seguir' });
    });

    it('na fila "já avaliados" o triador encaminha ao prestador; quem só avalia não vê a ação', async () => {
      const avaliado = civil({ status: 'AVALIADO', parecerTecnico: 'Pode seguir', contratoItem: { id: 'i1', servico: { nome: 'Manutenção predial' } } });
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/contratos-abertura': { body: [contrato()] },
        '/manutencoes/m1/encaminhar-avaliado': { body: {} },
        '/manutencoes/m1': { body: avaliado },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByText('Chamado Avaliado')).toBeInTheDocument();
      await screen.findByRole('option', { name: /Predial Ltda/ });
      await userEvent.selectOptions(screen.getByLabelText('Prioridade'), 'MEDIA');
      await userEvent.click(screen.getByRole('button', { name: 'Confirmar Encaminhamento' }));
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/encaminhar-avaliado'))).toBe(true));
    });

    it('triagem vê o que a avaliação pediu quando o chamado volta', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/similares': { body: [] },
        '/manutencoes/m1': { body: civil({ informacoesSolicitadas: 'Qual o andar da infiltração?' }) },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByRole('heading', { name: 'A Avaliação Técnica Pediu Informações' })).toBeInTheDocument();
      expect(screen.getByText('Qual o andar da infiltração?')).toBeInTheDocument();
    });

    it('encaminhar exige o parecer e segue ao prestador', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/concluir-avaliacao': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      const encaminhar = await screen.findByRole('button', { name: 'Encaminhar ao Prestador' });
      expect(encaminhar).toBeDisabled();
      await userEvent.type(screen.getByLabelText(/Anotação da avaliação técnica/i), 'Reparo viável');
      await userEvent.click(encaminhar);
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/concluir-avaliacao'))).toBe(true));
      expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/concluir-avaliacao'))!.init!.body as string)).toEqual({ parecer: 'Reparo viável', prioridadeCivil: 'MEDIA' });
    });

    it('duplicado pede o número do chamado original', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoio,
        '/manutencoes/m1/encerrar': { body: {} },
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: 'Encerrar Chamado' }));
      await userEvent.selectOptions(screen.getByLabelText('Como Encerrar'), 'DUPLICADO');
      await userEvent.type(screen.getByLabelText('Motivo *'), 'Já aberto');
      const confirmar = screen.getByRole('button', { name: 'Confirmar Encerramento' });
      expect(confirmar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Chamado Original (Número) *'), '7');
      await userEvent.click(confirmar);
      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/encerrar'))).toBe(true));
      expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/encerrar'))!.init!.body as string)).toEqual({
        tipo: 'DUPLICADO',
        motivo: 'Já aberto',
        chamadoOriginalNumero: 7,
      });
    });

    it('quem não tem a permissão de avaliar não vê o formulário', async () => {
      mockFetch({
        ...entrarComo('UNIDADE', '/manutencoes/m1'),
        '/manutencoes/m1': { body: emAvaliacao() },
        ...historico,
      });
      render(<App />);
      await screen.findByRole('heading', { name: 'Infiltração na recepção' });
      expect(screen.queryByRole('button', { name: 'Encaminhar ao Prestador' })).not.toBeInTheDocument();
    });
  });

  it('o prestador recebe o chamado aguardando execução e gera a OS (equipe, dia e escopo)', async () => {
    const chamadas = mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/manutencoes/m1/gerar-os': { status: 201, body: {} },
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_EXECUCAO', orientacoesTerceirizada: 'Levar escada' }) },
      ...historico,
    });
    render(<App />);

    expect(screen.queryByRole('button', { name: 'Adicionar' })).not.toBeInTheDocument();
    await acao('Gerar OS');
    const gerar = screen.getByRole('button', { name: 'Gerar OS' });
    // o escopo já vem preenchido com as orientações da avaliação; falta a equipe e o dia
    expect(screen.getByLabelText('Escopo do Serviço *')).toHaveValue('Levar escada');
    expect(gerar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Equipe *'), 'João e Pedro');
    await userEvent.type(screen.getByLabelText('Dia da Visita *'), '2026-11-10');
    expect(gerar).toBeEnabled();
    await userEvent.click(gerar);

    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/gerar-os') && c.init?.method === 'POST')).toBe(true));
    expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/gerar-os'))!.init!.body))).toEqual({
      equipe: 'João e Pedro',
      dataPrevista: '2026-11-10',
      escopo: 'Levar escada',
    });
  });

  it('em execução, mostra a OS e permite reenviar após ajustes sem lançar itens nesta tela', async () => {
    const chamadas = mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/sinapi': {
        body: [{ id: 's1', codigo: '99001', descricao: 'Troca de sifão', unidade: 'un', tipo: 'SERVICO', preco: '45.00', referencia: '2026-10' }],
      },
      '/manutencoes/m1/relatorio': { body: {} },
      '/manutencoes/m1/registrar-retorno': { body: {} },
      '/manutencoes/m1': {
        body: civil({
          status: 'EM_EXECUCAO',
          contestacaoUnidade: 'A infiltração voltou',
          motivoAjuste: 'Quantidade de mão de obra acima do esperado',
          contratoItem: { id: 'ci1', valor: '20000', descontoPercentual: '12', servico: { nome: 'Predial' } },
          linhasRelatorio: [linha()],
          ordemServico: ordem(),
        }),
      },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByRole('button', { name: 'Marcar como executado' })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Itens Executados' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Quantidade *')).not.toBeInTheDocument();

    // depois de ajustes do fiscal os dados da execução já estão na OS: reenvia direto
    await userEvent.click(screen.getByRole('button', { name: 'Marcar como executado' }));
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/registrar-retorno'))).toBe(true));
  });

  it('permite informar execução com OS, sem exigir itens nesta tela', async () => {
    mockFetch({
      ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
      '/sinapi': { body: [] },
      '/manutencoes/m1': { body: civil({ status: 'EM_EXECUCAO', linhasRelatorio: [], ordemServico: ordem() }) },
      ...historico,
    });
    render(<App />);

    const executar = await screen.findByRole('button', { name: 'Marcar como executado' });
    expect(executar).toBeEnabled();
    await userEvent.click(executar);
    expect(await screen.findByLabelText('Entrada na Unidade *')).toBeVisible();
  });

  describe('orçamento prévio (PDFs enviados pelo prestador)', () => {
    const cot = (n: number, extra: Record<string, unknown> = {}) => ({
      id: `c${n}`,
      rodada: 1,
      arquivo: `/uploads/laudos/c${n}.pdf`,
      enviadoEm: '2026-11-06T10:00:00.000Z',
      ...extra,
    });
    const item = { id: 'i1', servico: { nome: 'Cobertura', exigeOrcamentoPrevio: true } };
    const apoioAval = {
      '/unidades': { body: [{ id: 'u1', nome: 'UBS Centro', ativo: true }] },
      '/contratos': { body: [contrato()] },
      '/setores?unidadeId=u1': { body: [] },
      '/sinapi': { body: [] },
      '/categorias-civis': { body: categorias },
    };

    it('serviço que exige orçamento: a avaliação não encaminha ao prestador; pede o orçamento com instruções', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoioAval,
        '/manutencoes/m1/solicitar-orcamento': { body: {} },
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_AVALIACAO_TECNICA', contratoItem: item }) },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByText(/exige orçamento prévio/)).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText('Anotação da Avaliação Técnica'), 'Telhado comprometido');
      expect(screen.getByRole('button', { name: 'Encaminhar ao Prestador' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Aprovar e Devolver à Triagem' })).toBeDisabled();

      const abrir = screen.getByRole('button', { name: 'Solicitar Orçamento' });
      expect(screen.queryByLabelText('Item do Contrato')).not.toBeInTheDocument();
      const dialogo = document.querySelector('dialog.avaliacao-dialogo-orcamento') as HTMLDialogElement;
      if (!dialogo.showModal) dialogo.showModal = () => { dialogo.open = true; };
      if (!dialogo.close) dialogo.close = () => { dialogo.open = false; };
      await userEvent.click(abrir);
      const enviar = screen.getByRole('button', { name: 'Enviar Solicitação' });
      expect(enviar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Item 1 a Orçar'), 'Troca de 40 m² de telha');
      await userEvent.click(screen.getByRole('button', { name: 'Adicionar Item' }));
      await userEvent.type(screen.getByLabelText('Item 2 a Orçar'), 'Revisão da calha');
      expect(screen.getByText(/CNPJ ativo/)).toBeInTheDocument();
      await userEvent.click(enviar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/solicitar-orcamento'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/solicitar-orcamento'))!.init!.body))).toEqual({ instrucoes: '1. Troca de 40 m² de telha\n2. Revisão da calha', prioridadeCivil: 'MEDIA' });
    });

    it('risco à vida: encaminha sem orçamento só com justificativa de verdade', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoioAval,
        '/manutencoes/m1/dispensar-orcamento': { body: {} },
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_AVALIACAO_TECNICA', contratoItem: item }) },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: 'Encaminhar sem Orçamento (Risco à Vida)' }));
      const confirmar = screen.getByRole('button', { name: 'Encaminhar sem Orçamento' });
      await userEvent.type(screen.getByLabelText('Qual o Risco à Vida? *'), 'urgente');
      expect(confirmar).toBeDisabled(); // curta demais
      await userEvent.clear(screen.getByLabelText('Qual o Risco à Vida? *'));
      await userEvent.type(screen.getByLabelText('Qual o Risco à Vida? *'), 'Telhado prestes a cair sobre a sala de espera');
      await userEvent.click(confirmar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/dispensar-orcamento'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/dispensar-orcamento'))!.init!.body))).toEqual({
        justificativa: 'Telhado prestes a cair sobre a sala de espera',
        prioridadeCivil: 'MEDIA',
      });
    });

    it('serviço sem a exigência continua encaminhando normalmente e não oferece a dispensa', async () => {
      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        ...apoioAval,
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_AVALIACAO_TECNICA', contratoItem: { id: 'i1', servico: { nome: 'Predial', exigeOrcamentoPrevio: false } } }) },
        ...historico,
      });
      render(<App />);

      await userEvent.type(await screen.findByLabelText('Anotação da Avaliação Técnica'), 'Pode seguir');
      expect(screen.getByRole('button', { name: 'Encaminhar ao Prestador' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: /sem orçamento/ })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Solicitar Orçamento' })).toBeInTheDocument(); // dá para pedir mesmo assim (fora da SINAPI)
    });

    it('o prestador anexa os PDFs do orçamento e envia numa única entrega', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1/cotacoes': { status: 201, body: {} },
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_ORCAMENTO', rodadaOrcamento: 1, instrucoesOrcamento: 'Troca de 40 m² de telha' }) },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByText('Troca de 40 m² de telha')).toBeInTheDocument();
      const enviar = screen.getByRole('button', { name: 'Enviar Orçamento' });
      expect(enviar).toBeDisabled();
      await userEvent.upload(screen.getByLabelText('Orçamento (PDF) *'), [
        new File(['%PDF-1.4'], 'orcamento-a.pdf', { type: 'application/pdf' }),
        new File(['%PDF-1.4'], 'orcamento-b.pdf', { type: 'application/pdf' }),
      ]);
      expect(screen.getByText('orcamento-a.pdf')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Remover orcamento-b.pdf' }));
      expect(screen.queryByText('orcamento-b.pdf')).not.toBeInTheDocument();
      expect(enviar).toBeEnabled();
      await userEvent.click(enviar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/cotacoes') && c.init?.method === 'POST')).toBe(true));
      const dados = chamadas.find((c) => c.url.endsWith('/cotacoes'))!.init!.body as FormData;
      expect((dados.getAll('arquivos') as File[]).map((f) => f.name)).toEqual(['orcamento-a.pdf']);
    });

    it('rodada nova: mostra por que o orçamento foi rejeitado e guarda os envios anteriores', async () => {
      mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1': {
          body: civil({ status: 'AGUARDANDO_ORCAMENTO', rodadaOrcamento: 2, motivoRejeicaoOrcamento: 'Valores acima do mercado', cotacoes: [cot(1), cot(2)] }),
        },
        ...historico,
      });
      render(<App />);

      expect(await screen.findByText('Valores acima do mercado')).toBeInTheDocument();
      expect(screen.getByText('Envios Anteriores')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Enviar Orçamento' })).toBeInTheDocument();
    });

    it('o fiscal informa o valor aprovado e aprova; o prestador não vê esses botões', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/aprovar-cotacao': { body: {} },
        '/manutencoes/m1': { body: civil({ status: 'ORCAMENTO_REGISTRADO', rodadaOrcamento: 1, cotacoes: [cot(1), cot(2)] }) },
        ...historico,
      });
      render(<App />);

      const aprovar = await screen.findByRole('button', { name: 'Aprovar Orçamento' });
      expect(aprovar).toBeDisabled(); // sem valor
      expect(screen.getAllByRole('button', { name: /Orçamento \d \(PDF\)/ })).toHaveLength(2);
      await userEvent.type(screen.getByLabelText('Valor Aprovado (R$) *'), '12500.50');
      await userEvent.click(aprovar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/aprovar-cotacao'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/aprovar-cotacao'))!.init!.body))).toEqual({ valor: 12500.5 });
    });

    it('o fiscal pode rejeitar o orçamento com o motivo', async () => {
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/rejeitar-cotacoes': { body: {} },
        '/manutencoes/m1': { body: civil({ status: 'ORCAMENTO_REGISTRADO', rodadaOrcamento: 1, cotacoes: [cot(1)] }) },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: 'Rejeitar' }));
      const rejeitar = screen.getByRole('button', { name: 'Rejeitar Orçamento' });
      expect(rejeitar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Motivo da Rejeição *'), 'Valores acima do mercado');
      await userEvent.click(rejeitar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/rejeitar-cotacoes'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/rejeitar-cotacoes'))!.init!.body))).toEqual({ motivo: 'Valores acima do mercado' });
    });

    it('quem não é fiscal vê que o orçamento aguarda decisão mas não decide; chamado dispensado mostra a justificativa', async () => {
      mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1': { body: civil({ status: 'ORCAMENTO_REGISTRADO', rodadaOrcamento: 1, cotacoes: [cot(1)] }) },
        ...historico,
      });
      const { unmount } = render(<App />);
      expect(await screen.findByText(/aguarda a decisão do fiscal/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Aprovar Orçamento' })).not.toBeInTheDocument();
      unmount();

      mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_EXECUCAO', dispensaOrcamentoMotivo: 'Telhado prestes a cair' }) },
        ...historico,
      });
      render(<App />);
      expect(await screen.findByText('Orçamento Dispensado por Risco à Vida')).toBeInTheDocument();
      expect(screen.getByText('Telhado prestes a cair')).toBeInTheDocument();
    });
  });

  describe('ordem de serviço e documentação', () => {
    const emRota = (extra: Record<string, unknown> = {}) =>
      civil({ status: 'EM_EXECUCAO', linhasRelatorio: [linha()], ordemServico: ordem(), ...extra });

    it('a OS não é um card do detalhe; "Imprimir OS" fica no menu Ações', async () => {
      mockFetch({ ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'), '/sinapi': { body: [] }, '/manutencoes/m1': { body: emRota() }, ...historico });
      render(<App />);

      await screen.findByRole('button', { name: /Ações/ });
      expect(screen.queryByRole('heading', { name: 'Ordem de serviço OS-0003' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Ações/ }));
      expect(await screen.findByRole('menuitem', { name: 'Imprimir OS' })).toBeInTheDocument();
    });

    it('marcar como executado pede entrada, saída e resultado (a saída tem de ser depois da entrada)', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/sinapi': { body: [] },
        '/manutencoes/m1/registrar-retorno': { body: {} },
        '/manutencoes/m1': { body: emRota() },
        ...historico,
      });
      render(<App />);

      await acao('Marcar como executado');
      const marcar = screen.getByRole('button', { name: 'Marcar Como Executado' });
      expect(marcar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Entrada na Unidade *'), '2026-11-05T11:00');
      await userEvent.type(screen.getByLabelText('Saída da Unidade *'), '2026-11-05T09:00');
      await userEvent.selectOptions(screen.getByLabelText('Resultado *'), 'PARCIAL');
      expect(marcar).toBeDisabled(); // saída antes da entrada
      await userEvent.clear(screen.getByLabelText('Saída da Unidade *'));
      await userEvent.type(screen.getByLabelText('Saída da Unidade *'), '2026-11-05T12:30');
      await userEvent.type(screen.getByLabelText('Observação'), 'Faltou material');
      expect(marcar).toBeEnabled();
      await userEvent.click(marcar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/registrar-retorno'))).toBe(true));
      const corpo = JSON.parse(String(chamadas.find((c) => c.url.endsWith('/registrar-retorno'))!.init!.body));
      expect(corpo).toMatchObject({ resultado: 'PARCIAL', observacao: 'Faltou material' });
      expect(new Date(corpo.entradaEm).getTime()).toBeLessThan(new Date(corpo.saidaEm).getTime());
    });

    it('executado: o prestador envia a OS assinada; depois de enviada ela não pode ser trocada', async () => {
      const chamadas = mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1/documentos': { status: 201, body: {} },
        '/manutencoes/m1': { body: emRota({ status: 'EXECUTADO', ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', resultado: 'TOTAL', documentos: [] }) }) },
        ...historico,
      });
      render(<App />);

      const os = (await screen.findByRole('group', { name: 'OS assinada' })) as HTMLElement;
      expect(within(os).getByText(/^Pendente/)).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Relatório de execução' })).not.toBeInTheDocument();

      const arquivo = new File(['%PDF-1.4'], 'os.pdf', { type: 'application/pdf' });
      await userEvent.upload(screen.getByLabelText('Arquivo da OS assinada'), arquivo);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/manutencoes/m1/documentos') && c.init?.method === 'POST')).toBe(true));
      const dados = chamadas.find((c) => c.url.endsWith('/documentos'))!.init!.body as FormData;
      expect(dados.get('tipo')).toBe('OS_ASSINADA');
      expect((dados.get('arquivo') as File).name).toBe('os.pdf');
    });

    it('com a OS assinada já enviada não há mais o que enviar', async () => {
      mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1': {
          body: emRota({
            status: 'EXECUTADO',
            ordemServico: ordem({
              executadaEm: '2026-11-05T12:30:00.000Z',
              resultado: 'TOTAL',
              documentos: [{ id: 'd1', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/a.pdf', enviadoEm: '2026-11-05T13:00:00.000Z', recusadoEm: null, motivoRecusa: null }],
            }),
          }),
        },
        ...historico,
      });
      render(<App />);

      const os = (await screen.findByRole('group', { name: 'OS assinada' })) as HTMLElement;
      expect(within(os).getByText(/Enviado em/)).toBeInTheDocument();
      expect(within(os).queryByRole('button', { name: /Enviar/ })).not.toBeInTheDocument();
    });

    it('o fiscal recusa a OS assinada com motivo, pelo menu Ações', async () => {
      const docs = [{ id: 'd1', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/a.pdf', enviadoEm: '2026-11-05T13:00:00.000Z', recusadoEm: null, motivoRecusa: null }];
      const corpo = emRota({ status: 'AGUARDANDO_RETORNO', ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: docs }) });
      const chamadas = mockFetch({
        ...entrarComo('OPERADOR', '/manutencoes/m1'),
        '/manutencoes/m1/documentos/d1/recusar': { body: {} },
        '/manutencoes/m1': { body: corpo },
        ...historico,
      });
      render(<App />);

      await acao('Recusar OS assinada');
      const confirmar = screen.getByRole('button', { name: 'Confirmar Recusa' });
      expect(confirmar).toBeDisabled();
      await userEvent.type(screen.getByLabelText('Motivo da Recusa *'), 'Sem a assinatura');
      await userEvent.click(confirmar);

      await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/documentos/d1/recusar'))).toBe(true));
      expect(JSON.parse(String(chamadas.find((c) => c.url.endsWith('/recusar'))!.init!.body))).toEqual({ motivo: 'Sem a assinatura' });
    });

    it('quem não é fiscal não vê "Recusar OS assinada" nas ações', async () => {
      const docs = [{ id: 'd1', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/a.pdf', enviadoEm: '2026-11-05T13:00:00.000Z', recusadoEm: null, motivoRecusa: null }];
      mockFetch({
        ...entrarComo('UNIDADE', '/manutencoes/m1'),
        '/manutencoes/m1': { body: emRota({ status: 'AGUARDANDO_RETORNO', ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: docs }) }) },
        ...historico,
      });
      render(<App />);

      await userEvent.click(await screen.findByRole('button', { name: 'Ações' }));
      expect(await screen.findByRole('menuitem', { name: 'Problema resolvido' })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Recusar OS assinada' })).not.toBeInTheDocument();
    });

    it('documento recusado mostra o motivo e volta a ficar pendente', async () => {
      const docs = [{ id: 'd1', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/a.pdf', enviadoEm: '2026-11-05T13:00:00.000Z', recusadoEm: '2026-11-06T09:00:00.000Z', motivoRecusa: 'PDF ilegível' }];
      mockFetch({
        ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'),
        '/manutencoes/m1': { body: emRota({ status: 'EXECUTADO', ordemServico: ordem({ executadaEm: '2026-11-05T12:30:00.000Z', documentos: docs }) }) },
        ...historico,
      });
      render(<App />);

      const os = await screen.findByRole('group', { name: 'OS assinada' });
      expect(within(os).getByText(/PDF ilegível/)).toBeInTheDocument();
      expect(within(os).getByText(/^Pendente/)).toBeInTheDocument();
      expect(within(os).getByRole('button', { name: /Enviar os assinada/ })).toBeInTheDocument();
    });

    it('chamado que já estava em execução sem OS oferece gerar a OS', async () => {
      mockFetch({ ...entrarComo('TERCEIRIZADA', '/manutencoes/m1'), '/sinapi': { body: [] }, '/manutencoes/m1': { body: civil({ status: 'EM_EXECUCAO', linhasRelatorio: [linha()] }) }, ...historico });
      render(<App />);

      await acao('Gerar OS');
      expect(screen.getByRole('button', { name: 'Gerar OS' })).toBeInTheDocument();
    });
  });

  it('a unidade confirma o problema resolvido ou contesta a execução', async () => {
    const chamadas = mockFetch({
      ...entrarComo('UNIDADE', '/manutencoes/m1'),
      '/manutencoes/m1/contestar': { body: {} },
      '/manutencoes/m1/confirmar-retorno': { body: {} },
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_RETORNO', orcamentoValor: '800', linhasRelatorio: [linha()] }) },
      ...historico,
    });
    render(<App />);

    await acao('Contestar');
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Por que o problema persiste *'), 'A infiltração voltou');
    await userEvent.click(confirmar);
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/contestar'))).toBe(true));
    expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/contestar'))!.init!.body as string)).toEqual({ motivo: 'A infiltração voltou' });
  });

  it('a unidade vê o prazo de 7 dias e que contestar abre um novo chamado na triagem', async () => {
    mockFetch({
      ...entrarComo('UNIDADE', '/manutencoes/m1'),
      '/manutencoes/m1': {
        body: civil({ status: 'AGUARDANDO_RETORNO', aguardandoRetornoEm: '2026-11-01T12:00:00.000Z', linhasRelatorio: [linha()] }),
      },
      ...historico,
    });
    render(<App />);

    const aviso = await screen.findByText(/dado como resolvido automaticamente/);
    expect(aviso).toHaveTextContent('até 08/11/2026');
    expect(aviso).toHaveTextContent('um novo chamado é aberto na triagem');
  });

  it('o Administrador vê quando a resolução foi automática', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1': {
        body: civil({
          status: 'AGUARDANDO_MEDICAO',
          confirmadoUnidade: true,
          resolvidoAutomaticamenteEm: '2026-11-08T06:10:00.000Z',
          custoFinal: '500',
          linhasRelatorio: [linha()],
        }),
      },
      ...historico,
    });
    render(<App />);

    expect(await screen.findByText(/não respondeu em 7 dias e o chamado foi dado como resolvido/)).toBeInTheDocument();
  });

  it('depois da confirmação da unidade, o Administrador dá a aprovação final', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/autorizar-medicao': { body: {} },
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_MEDICAO', confirmadoUnidade: true, custoFinal: '800', linhasRelatorio: [linha()] }) },
      ...historico,
    });
    render(<App />);

    const informacoes = (await screen.findByRole('heading', { name: 'Informações da Manutenção' })).closest('section') as HTMLElement;
    expect(within(informacoes).getByText('Problema Resolvido (Unidade)').nextElementSibling).toHaveTextContent('Confirmado');
    expect(within(informacoes).getByText('Medição Autorizada').nextElementSibling).toHaveTextContent('Pendente');

    await acao('Aprovar');
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/autorizar-medicao'))).toBe(true));
  });

  it('o Administrador pode solicitar ajustes, com motivo, em vez de aprovar', async () => {
    const chamadas = mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1/solicitar-ajustes': { body: {} },
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_MEDICAO', confirmadoUnidade: true, custoFinal: '800', linhasRelatorio: [linha()] }) },
      ...historico,
    });
    render(<App />);

    await acao('Solicitar ajustes');
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('O que precisa ser ajustado *'), 'Mão de obra acima do esperado');
    await userEvent.click(confirmar);
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/solicitar-ajustes'))).toBe(true));
    expect(JSON.parse(chamadas.find((c) => c.url.endsWith('/solicitar-ajustes'))!.init!.body as string)).toEqual({ motivo: 'Mão de obra acima do esperado' });
  });

  it('enquanto aguarda a execução pelo prestador, o Administrador não tem nenhuma ação', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_EXECUCAO', contrato: { id: 'c1', numero: 'CONT-1', prestador: { nome: 'Predial Ltda' } } }) },
      ...historico,
    });
    render(<App />);

    await screen.findByRole('heading', { name: 'Informações da Manutenção' });
    expect(screen.queryByRole('button', { name: /Negar|Trocar item|Encaminhar|Aprovar|Recusar/ })).not.toBeInTheDocument();
  });

  it('o Administrador não tem ação enquanto a unidade ainda não confirmou', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_RETORNO', orcamentoValor: '800', linhasRelatorio: [linha()] }) },
      ...historico,
    });
    render(<App />);

    await screen.findByRole('heading', { name: 'Informações da Manutenção' });
    expect(screen.queryByRole('button', { name: /^Aprovar$|Solicitar ajustes/ })).not.toBeInTheDocument();
  });

  it('chamado concluído mostra a data da autorização da medição', async () => {
    mockFetch({
      ...entrarComo('OPERADOR', '/manutencoes/m1'),
      '/manutencoes/m1': {
        body: civil({
          status: 'CONCLUIDA',
          confirmadoUnidade: true,
          conferidoMedicaoEm: '2026-10-05T13:00:00.000Z',
          dataConclusao: '2026-10-05T13:00:00.000Z',
          linhasRelatorio: [linha()],
        }),
      },
      ...historico,
    });
    render(<App />);

    const informacoes = (await screen.findByRole('heading', { name: 'Informações da Manutenção' })).closest('section') as HTMLElement;
    expect(within(informacoes).getByText('Problema Resolvido (Unidade)').nextElementSibling).toHaveTextContent('Confirmado');
    expect(within(informacoes).getByText('Medição Autorizada').nextElementSibling).not.toHaveTextContent('Pendente');
  });
});

it('na conferência do setor destaca documentos e execução sem históricos ou chamados da categoria', async () => {
  const chamadas = mockFetch({
    ...entrarComo('OPERADOR', '/manutencoes/m1?visao=medicao'),
    '/manutencoes/m1/conferencia-medicao': { body: { temPdfAssinado: true, documento: {
      numero: '7', emitidaEm: '2026-12-03T12:00:00Z', emitidoPor: 'Prestador', total: 30,
      empresa: { nome: 'Empresa Teste' }, chamados: [],
    } } },
    '/manutencoes/m1/historico': { body: [{ id: 'evento1', acao: 'APROVAR', criadoEm: '2026-12-03T12:00:00Z' }] },
    '/manutencoes/m1': { body: civil({ status: 'AGUARDANDO_MEDICAO', contrato: contrato(),
      ordemServico: ordem({ executadaEm: '2026-12-03T12:00:00Z', relatorioExecucao: 'Registro substituído e testado no consultório.', documentos: [
        { id: 'doc-os', tipo: 'OS_ASSINADA', arquivo: '/uploads/laudos/os-assinada.pdf', enviadoEm: '2026-12-03T12:00:00Z', recusadoEm: null },
      ] }) }) },
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Documentos para conferência da medição' })).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Abrir PDF da medição anexado' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Abrir PDF da OS assinada' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Baixar CSV da medição' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Baixar PDF de conferência' })).toBeVisible();
  expect(screen.getByText('Registro substituído e testado no consultório.')).toBeVisible();
  expect(screen.queryByText('Histórico do Chamado')).not.toBeInTheDocument();
  expect(screen.queryByText(/Histórico de chamados da unidade na mesma categoria/)).not.toBeInTheDocument();
  expect(chamadas.some(c=>/\/historico(?:-triagem)?(?:\?|$)/.test(c.url))).toBe(false);
});
