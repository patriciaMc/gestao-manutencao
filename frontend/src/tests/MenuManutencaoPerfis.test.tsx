import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';
import type { TipoConta } from '../types';

function abrir(rota: string, tipoConta?: TipoConta, permissoes?: string[], perfil = 'OPERADOR') {
  const chamadas = mockFetch({
    '/auth/me': { body: {
      id: 'usuario', nome: 'Pessoa de Teste', perfil, email: 'usuario@example.org', unidadeId: null, tipoConta, ...(permissoes && { permissoes }),
    } },
    '/usuarios': { body: [] },
    '/unidades': { body: [
      { id: 'galpao-ativo', nome: 'Galpão de Teste', tipo: 'GALPAO', ativo: true },
      { id: 'galpao-inativo', nome: 'Galpão Desativado', tipo: 'GALPAO', ativo: false },
      { id: 'unidade', nome: 'Unidade de Teste', tipo: 'UBSF', ativo: true },
    ] },
    '/prestadores': { body: [] },
    '/solicitacoes': { body: [] },
    '/manutencoes': { body: [] },
    '/medicao': { body: [] },
  });
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', rota);
  render(<App />);
  return chamadas;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('Menu de Manutenção e modelos de acesso', () => {
  it.each([
    ['ADMINISTRATIVO_PATRIMONIO', 'Patrimônio', '/atas', '/relatorios/visao-geral', ''],
    ['ADMINISTRATIVO_CIVIL', 'Civil', '/atas?modalidade=CIVIL', '/relatorios/manutencao-civil', '/administracao/medicoes?modalidade=CIVIL'],
    ['ADMINISTRATIVO_EQUIPAMENTOS', 'Equipamentos', '/atas?modalidade=EQUIPAMENTO', '/relatorios/manutencao-equipamentos', '/administracao/medicoes?modalidade=EQUIPAMENTO'],
  ] as const)('limita o menu de %s ao setor %s', async (modelo, setor, atas, relatorios, medicao) => {
    abrir('/', modelo, ['ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR', 'MONITORAMENTO_CONTRATUAL_EDITAR',
      ...(medicao ? ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'CONTRATOS_CONSULTAR'] : [])]);
    const modulo = within(await screen.findByRole('group', { name: setor }));
    const menu = within(modulo.getByRole('group', { name: 'Administração' }));
    expect(modulo.getByRole('button', { name: 'Administração' })).toBeVisible();
    const outroSetor = ['Patrimônio', 'Civil', 'Equipamentos'].filter(nome => nome !== setor);
    expect(outroSetor.every(nome => !screen.queryByRole('group', { name: nome }))).toBe(true);
    expect(menu.getByRole('link', { name: 'Atas' })).toHaveAttribute('href', atas);
    expect(menu.getByRole('link', { name: 'Relatórios' })).toHaveAttribute('href', relatorios);
    if (medicao) {
      expect(menu.getByRole('link', { name: 'Contratos' })).toBeVisible();
      expect(menu.getByRole('link', { name: 'Conferência para Pagamento' })).toHaveAttribute('href', medicao);
    } else {
      expect(menu.getByRole('link', { name: 'Monitoramento' })).toHaveAttribute('href', '/monitoramento?tipo=atas&modalidade=PATRIMONIO');
      expect(menu.queryByRole('link', { name: 'Contratos' })).toBeNull();
      expect(menu.queryByRole('link', { name: 'Conferência para Pagamento' })).toBeNull();
    }
  });

  it.each([
    ['PRESTADOR_CIVIL', 'CIVIL', 'Civil', 'Equipamentos', 'Códigos SINAPI Mais Usados'],
    ['PRESTADOR_EQUIPAMENTOS', 'EQUIPAMENTO', 'Equipamentos', 'Civil', 'Catálogo de Peças'],
  ] as const)('mantém %s nas funções da modalidade da conta', async (tipo, modalidade, setor, outro, ferramenta) => {
    abrir(`/orcamentos?modalidade=${modalidade === 'CIVIL' ? 'EQUIPAMENTO' : 'CIVIL'}`, tipo, [], 'TERCEIRIZADA');
    const menu = within(await screen.findByRole('group', { name: 'Submódulos de Manutenção' }));
    expect(menu.getByRole('link', { name: setor })).toBeInTheDocument();
    expect(menu.queryByRole('link', { name: outro })).toBeNull();
    expect(await screen.findByRole('heading', { name: modalidade === 'CIVIL' ? /Orçamentos Civis/i : 'Orçamentos de Equipamentos' }))
      .toBeInTheDocument();
    const grupo = await menu.findByRole('group', { name: 'Orçamentos e Medição' });
    expect(within(grupo).getByRole('link', { name: ferramenta })).toBeVisible();
  });

  it.each(['civil', 'equipamentos'])('organiza a navegação de %s e abre o grupo da rota atual', async modalidade => {
    abrir(`/medicao/${modalidade}`);
    const menu = within(await screen.findByRole('group', { name: 'Submódulos de Manutenção' }));
    const setor = within(menu.getByRole('group', { name: modalidade === 'civil' ? 'Civil' : 'Equipamentos' }));
    for (const nome of ['Chamados', 'Planejamento', 'Orçamentos e Medição', 'Administração']) {
      expect(setor.getByRole('button', { name: nome }).querySelectorAll(':scope > svg[aria-hidden="true"]')).toHaveLength(2);
    }
    const grupo = menu.getByRole('group', { name: 'Orçamentos e Medição' });
    expect(within(grupo).getByRole('link', { name: 'Medição' })).toHaveAttribute('aria-current', 'page');
    expect(menu.getByRole('button', { name: 'Planejamento' })).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(menu.getByRole('button', { name: 'Planejamento' }));
    expect(menu.getByRole('group', { name: 'Planejamento' })).toHaveTextContent('Agenda de Visitas');
    expect(menu.getByRole('group', { name: 'Chamados' })).toHaveTextContent('Triagem');
  });

  it.each([
    ['TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS', 'Civil', 'Equipamentos'],
    ['TRIAGEM_EQUIPAMENTOS', 'TRIAGEM_CIVIL', 'Equipamentos', 'Civil'],
  ] as const)('direciona %s para a própria fila', async (tipo, outraFila, setor, outroSetor) => {
    const chamadas = abrir(`/solicitacoes?tipo=${outraFila}`, tipo, ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'MANUTENCAO_ESCREVER']);
    await waitFor(() => expect(window.location.search).toBe(`?tipo=${tipo}`));
    const menu = within(await screen.findByRole('group', { name: 'Submódulos de Manutenção' }));
    expect(menu.getByRole('link', { name: setor })).toBeInTheDocument();
    expect(menu.queryByRole('link', { name: outroSetor })).toBeNull();
    await waitFor(() => expect(menu.getByRole('link', { name: 'Triagem' })).toHaveAttribute('aria-current', 'page'));
    expect(chamadas.some(({ url }) => url.includes('/solicitacoes?'))).toBe(false);
  });

  it('mostra para a triagem patrimonial a abertura e a triagem do Patrimônio', async () => {
    abrir('/', 'TRIAGEM_PATRIMONIO', ['SOLICITACOES_GERENCIAR']);
    const solicitacoes = within(await screen.findByRole('group', { name: 'Solicitações' }));
    expect(solicitacoes.getByRole('link', { name: 'Triagem' })).toHaveAttribute('href', '/solicitacoes/triagem');
    expect(solicitacoes.getByRole('link', { name: 'Nova Solicitação' })).toHaveAttribute('href', '/solicitacoes/nova?modulo=patrimonio');
    expect(screen.queryByRole('group', { name: 'Submódulos de Manutenção' })).toBeNull();
  });

  it('ajusta as permissões iniciais de um modelo de triagem', async () => {
    const chamadas = abrir('/configuracoes/usuarios/novo');
    const email = await screen.findByLabelText('E-mail');
    await waitFor(() => expect(email).toBeEnabled());
    await userEvent.type(email, 'triagem@example.org');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'TRIAGEM_EQUIPAMENTOS');
    await userEvent.click(screen.getByText('Manutenção · Chamados'));
    expect(screen.getByRole('checkbox', { name: 'Abrir Chamados' })).toBeChecked();
    await userEvent.click(screen.getByText('Conversas', { selector: 'summary strong' }));
    expect(screen.getByRole('checkbox', { name: 'Receber Mensagens de Manutenção Civil' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Abrir Chamados' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      const envio = chamadas.find(chamada => chamada.url.endsWith('/usuarios') && chamada.init?.method === 'POST');
      expect(envio).toBeDefined();
      expect(JSON.parse(String(envio?.init?.body))).toMatchObject({
        perfil: 'OPERADOR', tipoConta: 'TRIAGEM_EQUIPAMENTOS',
        permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'CONVERSAS_EQUIPAMENTOS_RECEBER'],
      });
    });
  });

  it('permite vincular o Operador de Galpão apenas a um galpão ativo', async () => {
    abrir('/configuracoes/usuarios/novo');
    const perfil = await screen.findByLabelText('Perfil de Acesso');
    await waitFor(() => expect(perfil).toBeEnabled());
    await userEvent.selectOptions(perfil, 'GALPAO');
    const campo = within(screen.getByLabelText('Galpão', { exact: true }));
    expect(campo.getByRole('option', { name: 'Galpão de Teste' })).toBeInTheDocument();
    expect(campo.queryByRole('option', { name: 'Galpão Desativado' })).not.toBeInTheDocument();
    expect(campo.queryByRole('option', { name: 'Unidade de Teste' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Permissões de Acesso' })).not.toBeInTheDocument();
  });
});

it.each([
  ['GESTOR_MANUTENCAO', true, false, false],
  ['GESTOR_PATRIMONIO', false, true, false],
  ['GESTOR', true, true, true],
] as const)('preenche as permissões do modelo de gerência %s', async (tipo, manutencao, patrimonio, usuarios) => {
  const chamadas = abrir('/configuracoes/usuarios/novo');
  const email = await screen.findByLabelText('E-mail');
  await waitFor(() => expect(email).toBeEnabled());
  await userEvent.type(email, 'gerencia@example.invalid');
  await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), tipo);
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => {
    const envio = chamadas.find(chamada => chamada.url.endsWith('/usuarios') && chamada.init?.method === 'POST');
    expect(envio).toBeDefined();
    const { permissoes } = JSON.parse(String(envio?.init?.body));
    expect(permissoes.includes('MANUTENCAO_TRIAR')).toBe(manutencao);
    expect(permissoes.includes('INVENTARIO_GERENCIAR')).toBe(patrimonio);
    expect(permissoes.includes('USUARIOS_ADMINISTRAR')).toBe(usuarios);
  });
});

describe('Menu lateral de Gerência', () => {
  it.each([
    ['GESTOR_MANUTENCAO', ['Gestão Civil', 'Gestão de Equipamentos']],
    ['GESTOR_PATRIMONIO', ['Gestão de Patrimônio']],
    ['GESTOR', ['Gestão de Patrimônio', 'Gestão Civil', 'Gestão de Equipamentos']],
  ] as const)('agrupa os atalhos por setor para %s', async (tipo, setores) => {
    abrir('/', tipo, [
      'INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR', 'MANUTENCAO_CONSULTAR',
      'MANUTENCAO_MEDICAO_CONFERIR', 'RELATORIOS_VISUALIZAR', 'GOVERNANCA_GERIR',
    ]);
    const menu = within(await screen.findByRole('group', { name: /^Gerência$/ }));
    expect(menu.getByRole('link', { name: 'Modo Executivo' })).toHaveAttribute('href', '/painel-executivo');
    expect(menu.getByRole('link', { name: 'Gestão PDCA' })).toHaveAttribute('href', '/gestao-pdca');
    for (const setor of ['Gestão de Patrimônio', 'Gestão Civil', 'Gestão de Equipamentos'] as const) {
      const habilitado = setores.some(nome => nome === setor);
      const botao = menu.queryByRole('button', { name: setor });
      expect(Boolean(botao)).toBe(habilitado);
      if (!botao) continue;
      await userEvent.click(botao);
      const grupo = within(menu.getByRole('group', { name: setor }));
      const patrimonial = setor === 'Gestão de Patrimônio';
      const rota = setor === 'Gestão Civil' ? '/sla/civil' : '/sla/equipamentos';
      expect(grupo.getByRole('link', { name: patrimonial ? 'Depreciação' : 'Monitoramento de SLA' }))
        .toHaveAttribute('href', patrimonial ? '/patrimonio/depreciacao' : rota);
      if (patrimonial) {
        expect(screen.getAllByRole('link', { name: 'Depreciação' })).toHaveLength(1);
      }
    }
    await userEvent.click(menu.getByRole('button', { name: /^Gerência$/ }));
    expect(menu.queryByRole('link', { name: 'Modo Executivo' })).toBeNull();
  });

  it('preserva a participação técnica no PDCA', async () => {
    abrir('/', 'TECNICO', ['GOVERNANCA_ATESTAR']);
    expect(await screen.findByRole('link', { name: 'Gestão PDCA' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Gerência' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Modo Executivo' })).toBeNull();
  });

  it('mostra apenas as funções autorizadas em um perfil de gerência personalizado', async () => {
    abrir('/', 'GESTOR_MANUTENCAO', ['GOVERNANCA_GERIR', 'MANUTENCAO_CONSULTAR']);
    const menu = within(await screen.findByRole('group', { name: /^Gerência$/ }));
    expect(menu.queryByRole('link', { name: 'Modo Executivo' })).toBeNull();
    await userEvent.click(menu.getByRole('button', { name: 'Gestão Civil' }));
    expect(menu.getByRole('link', { name: 'Monitoramento de SLA' })).toBeVisible();
    expect(menu.queryByRole('link', { name: 'Gestão de Medição' })).toBeNull();
  });
});
