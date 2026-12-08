import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MedicaoPrestador } from '../pages/MedicaoPrestador';
import { mockFetch } from './mock-fetch';

vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ usuario: { perfil: 'TERCEIRIZADA' } }) }));

const empresa = { nome: 'Prestador Teste', responsavelMedicao: 'Responsável Teste', creaMedicao: 'SC 123', logoMedicao: null };
const linha = { codigo: '97610', origem: 'SINAPI', descricao: 'Lâmpada LED', quantidade: 6, unidade: 'UN', precoBase: 20, unitario: 14, total: 84, desconto: 30 };
const chamado = { id: 'm1', numero: 15, titulo: 'Reparo elétrico', unidade: 'UBSF Jardim Âmbar', local: 'Recepção', contrato: 'C-2026', os: 8, encerradoEm: '2026-12-03T12:00:00Z', relatorioExecucao: 'Substituição e teste das lâmpadas.', linhas: [linha] };
function preparar(historico = false) {
  const chamadas = mockFetch({
    '/medicao-prestador/med1': { body: { numero: '2', emitidaEm: '2026-12-03T14:00:00Z', empresa, chamados: [chamado], total: 84, emitidoPor: 'Responsável Teste' } },
    '/medicao-prestador': { body: { empresa, chamados: [{ ...chamado, id: 'm2', numero: 16, titulo: 'Troca de tomada', medido: false, osExecutada: true, osAssinada: true }], medicoes: [{ id: 'med1', numero: '2', emitidaEm: '2026-12-03T14:00:00Z', temPdfAssinado: false, chamados: [chamado] }] } },
  });
  render(<MemoryRouter initialEntries={[`/medicao/prestador${historico ? '?emitidas=1&chamado=m1' : ''}`]}><MedicaoPrestador /></MemoryRouter>);
  return chamadas;
}
it('reúne chamados e medições sem atalhos de nova medição ou medições emitidas no cabeçalho', async () => {
  preparar();
  expect(await screen.findByRole('link', { name: 'Número do chamado MAN-0015' })).toBeVisible();
  expect(screen.queryByText('Medição 2')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Número do chamado MAN-0016/i })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Nova medição' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Medições emitidas' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Número do chamado MAN-0015' }));
  expect(await screen.findByText('PDF assinado pendente')).toBeVisible();
});
it('carrega detalhes sob demanda com itens, OS, contrato e relatório', async () => {
  const chamadas = preparar(true);
  await screen.findByText('Medição 2');
  expect(chamadas.some(c => c.url.endsWith('/medicao-prestador/med1'))).toBe(false);
  await userEvent.click(screen.getByText('Mais Detalhes'));
  expect(await screen.findByText('Substituição e teste das lâmpadas.')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Detalhes do chamado MAN-0015' })).toHaveTextContent('C-2026');
  expect(screen.getByText('OS-0008')).toBeVisible();
  expect(screen.getByText('Lâmpada LED')).toBeVisible();
  expect(within(screen.getByRole('table', { name: /Itens da medição 2/ })).getByText('6 UN')).toBeVisible();
});
it('busca um chamado nas medições já emitidas na mesma tela', async () => {
  preparar();
  await screen.findByRole('link', { name: 'Número do chamado MAN-0015' });
  await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar Chamado' }), 'MAN-0015');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(screen.getByRole('link', { name: 'Número do chamado MAN-0015' })).toBeVisible();
  expect(screen.queryByRole('link', { name: /Número do chamado MAN-0016/i })).not.toBeInTheDocument();
});

it('mostra falha visível ao consultar os detalhes e permite tentar novamente', async () => {
  mockFetch({
    '/medicao-prestador/med1': { status: 500, body: { mensagem: 'Detalhes indisponíveis' } },
    '/medicao-prestador': { body: { empresa, chamados: [], medicoes: [{ id: 'med1', numero: '2', emitidaEm: '2026-12-03T14:00:00Z', chamados: [chamado] }] } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador?emitidas=1&chamado=m1']}><MedicaoPrestador /></MemoryRouter>);
  await userEvent.click(await screen.findByText('Mais Detalhes'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Detalhes indisponíveis');
  expect(screen.getByRole('button', { name: 'Tentar Novamente' })).toBeVisible();
});

it('abre refazer diretamente no chamado atual com itens anteriores editáveis', async () => {
  mockFetch({
    '/medicao-prestador/med1': { body: { numero: '2', empresa, chamados: [chamado], total: 84, emitidaEm: '2026-12-03T14:00:00Z' } },
    '/medicao-prestador': { body: { empresa, chamados: [{ ...chamado, medido: true, osExecutada: true, osAssinada: true }], medicoes: [{ id: 'med1', numero: '2', chamados: [chamado] }] } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador?refazer=1&chamado=m1']}><MedicaoPrestador /></MemoryRouter>);
  expect(await screen.findByText('Lâmpada LED')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Refazer Medição' })).toBeVisible();
  expect(screen.getByText('MAN-0015')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Editar item 1' })).toBeEnabled();
  expect(screen.queryByRole('heading', { name: 'Escolher chamado' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voltar ao Chamado' })).toHaveAttribute('href', '/manutencoes/m1');
});

it('filtra o histórico pelo chamado e mantém todas as suas emissões', async () => {
  mockFetch({ '/medicao-prestador': { body: { empresa, chamados: [], medicoes: [
    { id: 'a', numero: '2', chamados: [chamado] },
    { id: 'b', numero: '1', chamados: [chamado] },
    { id: 'c', numero: '8', chamados: [{ ...chamado, id: 'outro', numero: 99 }] },
  ] } } });
  render(<MemoryRouter initialEntries={['/medicao/prestador?emitidas=1&chamado=m1']}><MedicaoPrestador /></MemoryRouter>);
  expect(await screen.findByText('Medição 2')).toBeVisible();
  expect(screen.getByText('Medição 1')).toBeVisible();
  expect(screen.getAllByText('MAN-0015')).toHaveLength(1);
  expect(screen.queryByText('Medição 8')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Histórico de Medições do Chamado' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Buscar Chamados' })).not.toBeInTheDocument();
});

it('oferece preparação para executado sem assinatura e bloqueia apenas a emissão final', async () => {
  mockFetch({ '/medicao-prestador': { body: { empresa, chamados: [{ ...chamado, medido: false, osExecutada: true, osAssinada: false }], medicoes: [] } } });
  render(<MemoryRouter initialEntries={[`/medicao/prestador?preparar=${chamado.id}`]}><MedicaoPrestador /></MemoryRouter>);
  expect(await screen.findByText('A OS assinada é necessária para finalizar a medição.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Medição do Serviço' })).toBeVisible();
});


it('adiciona item precificado ao refazer sem alterar os itens da medição anterior', async () => {
  const novo = { id: 'novo', codigo: '88', descricao: 'Adaptador PVC', unidadeMedida: 'UN', preco: '10.00' };
  const chamadas = mockFetch({
    '/sinapi': { body: [novo] },
    '/medicao-prestador/chamado/m1/precificar': { body: { itemSinapiId: 'novo', codigo: '88', descricao: 'Adaptador PVC', quantidade: 444, unidade: 'UN', origem: 'SINAPI', precoBase: 10, unitario: 7, total: 3108, desconto: 30 } },
    '/medicao-prestador/med1': { body: { numero: '2', empresa, chamados: [chamado], total: 84 } },
    '/medicao-prestador': { body: { empresa, chamados: [{ ...chamado, medido: true, osExecutada: true, osAssinada: true }], medicoes: [{ id: 'med1', numero: '2', chamados: [chamado] }] } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador?refazer=1&chamado=m1']}><MedicaoPrestador /></MemoryRouter>);
  await screen.findByText('Lâmpada LED');
  await userEvent.type(screen.getByRole('combobox', { name: 'Código ou Descrição' }), '88');
  await userEvent.click(await screen.findByRole('option', { name: /Adaptador PVC/ }));
  await userEvent.type(screen.getByLabelText('Quantidade'), '444');
  expect(screen.queryByRole('checkbox', { name: /Confirmei a Regra do Contrato/ })).not.toBeInTheDocument();
  expect(screen.getByText(/Não duplique materiais ou mão de obra já incluídos/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar Item' }));
  expect(await screen.findByRole('cell', { name: 'Adaptador PVC' })).toBeVisible();
  expect(screen.getByRole('cell', { name: 'Lâmpada LED' })).toBeVisible();
  const preco = chamadas.find(c => c.url.endsWith('/m1/precificar'));
  expect(JSON.parse(String(preco?.init?.body))).toEqual({ itemSinapiId: 'novo', quantidade: 444 });
  expect(chamadas.some(c => c.url.endsWith('/medicao-prestador') && c.init?.method === 'POST')).toBe(false);
});

it('lista uma vez o chamado disponível para medir mesmo com várias emissões em lote', async () => {
  const outro = { ...chamado, id: 'm2', numero: 16, titulo: 'Outro reparo', relatorioExecucao: 'Relatório de outro chamado.' };
  const emitidaEm = '2026-12-03T14:00:00Z';
  mockFetch({
    '/medicao-prestador?modalidade=EQUIPAMENTO': { body: { empresa,
      chamados: [{ ...chamado, medido: false, osExecutada: true, osAssinada: true }, { ...outro, medido: true, aprovada: true }],
      medicoes: [
        { id: 'med1', numero: '2', emitidaEm, chamados: [chamado, outro], chamadosAtivos: [outro.id] },
        { id: 'med2', numero: '1', emitidaEm, chamados: [chamado], chamadosAtivos: [] },
      ],
    } },
    '/medicao-prestador/med1': { body: { numero: '2', emitidaEm, empresa, chamados: [chamado, outro], total: 168 } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador?modalidade=EQUIPAMENTO']}><MedicaoPrestador /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: 'Número do chamado MAN-0015' });
  const linhaChamado = within(link.closest('tr')!);
  expect(linhaChamado.getByRole('link', { name: 'Iniciar medição' })).toBeVisible();
  expect(linhaChamado.getByRole('link', { name: 'Ver Histórico' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Medições Emitidas' })).not.toBeInTheDocument();
  expect(screen.queryByText('Mais Detalhes')).not.toBeInTheDocument();
  expect(screen.queryByText('MAN-0016')).not.toBeInTheDocument();

  expect(link).toHaveAttribute('href', '/medicao/prestador?modalidade=EQUIPAMENTO&preparar=m1');
  await userEvent.click(linhaChamado.getByRole('link', { name: 'Ver Histórico' }));
  const lista = await screen.findByRole('list');
  const [maisRecente, anterior] = within(lista).getAllByRole('listitem');
  expect(maisRecente).toHaveTextContent('Medição 2');
  expect(anterior).toHaveTextContent('Medição 1');
  expect(maisRecente).toHaveTextContent('Emissão anterior');
  expect(maisRecente).toHaveTextContent('Arquivos do lote com 2 chamados');
  await userEvent.click(within(maisRecente).getByText('Mais Detalhes'));
  expect(await screen.findByText(chamado.relatorioExecucao)).toBeVisible();
  expect(screen.queryByText(outro.relatorioExecucao)).not.toBeInTheDocument();
  expect(screen.getAllByText('MAN-0015')).toHaveLength(1);
});

it('usa o número e as datas do período do contrato mesmo se o número já foi usado', async () => {
  mockFetch({
    '/medicao-prestador': { body: { empresa, numerosUsados: ['4'], medicoes: [], chamados: [{
      ...chamado, cronogramaConfigurado: true, osExecutada: true, osAssinada: true,
      periodo: { id: 'periodo-1', numero: 4, competencia: '2026-12', inicio: '2026-11-16', fechamento: '2026-12-16' },
    }] } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador']}><MedicaoPrestador /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: 'Iniciar Medição' }));
  expect(screen.getByText('Medição nº 4 · 12/2026')).toBeVisible();
  expect(screen.getByText(/16\/11\/2026 a 16\/12\/2026/)).toBeVisible();
  expect(screen.queryByLabelText('Número da Medição')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Finalizar e Baixar PDF e CSV' })).toBeEnabled();
});

it('bloqueia a emissão de chamado fora do cronograma do contrato', async () => {
  mockFetch({
    '/medicao-prestador': { body: { empresa, medicoes: [], chamados: [{
      ...chamado, cronogramaConfigurado: true, periodo: null, osExecutada: true, osAssinada: true,
    }] } },
  });
  render(<MemoryRouter initialEntries={['/medicao/prestador']}><MedicaoPrestador /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: 'Iniciar Medição' }));
  expect(screen.getByRole('alert')).toHaveTextContent('fora do cronograma');
  expect(screen.getByRole('button', { name: 'Finalizar e Baixar PDF e CSV' })).toBeDisabled();
});
