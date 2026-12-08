import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { mockFetch } from './mock-fetch';

const gestor = {
  '/auth/me': {
    body: {
      id: '1',
      nome: 'Gestora Teste',
      email: 'gestora@joinville.sc.gov.br',
      matricula: '10001',
      perfil: 'OPERADOR',
      unidadeId: null,
      unidadeNome: null,
    },
  },
  '/dashboard/alertas': { body: [] },
};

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
const usuario = {
  id: 'u2',
  nome: 'Rodrigo Unidade',
  email: 'rodrigo@joinville.sc.gov.br',
  matricula: '10003',
  perfil: 'UNIDADE',
  unidadeId: 'un1',
  unidadeNome: 'UBS Centro',
  ativo: true,
};
const predioCompartilhado = { id: 'predio-cac', nome: 'CAC', distrito: 'Norte', endereco: 'Rua B, 20' };

type Rota = { status?: number; body: unknown } | ((init?: RequestInit) => { status?: number; body: unknown });

// mockFetch usa a primeira rota cujo trecho aparece na URL: as específicas vêm antes
function rotas(extra: Record<string, Rota> = {}) {
  return mockFetch({
    '/unidades/predios': { body: [] },
    ...extra,
    ...gestor,
    '/usuarios': { body: [usuario] },
    '/unidades': { body: [unidade] },
    ...extra,
  });
}

// Os campos ficam desabilitados enquanto os dados carregam
async function campo(rotulo: string) {
  const el = await screen.findByLabelText(rotulo);
  await waitFor(() => expect(el).toBeEnabled());
  return el;
}

function abrir(rota: string) {
  localStorage.setItem('sgp_token', 'token-teste');
  window.history.replaceState(null, '', rota);
  render(<App />);
}

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('Formulário de usuário', () => {
  it('o modelo Técnico permite abrir chamados, avaliar, vistoriar e atestar no Ringi', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/usuarios/novo');
    await userEvent.selectOptions(await campo('Perfil de Acesso'), 'TECNICO');
    await userEvent.type(screen.getByLabelText('E-mail'), 'tecnico@example.invalid');
    await userEvent.click(screen.getByRole('button', { name: /^Salvar$/ }));
    await waitFor(() => expect(chamadas.some(({ init }) => init?.method === 'POST')).toBe(true));
    const post = chamadas.find(({ init }) => init?.method === 'POST')!;
    expect(JSON.parse(String(post.init?.body))).toMatchObject({
      tipoConta: 'TECNICO', perfil: 'OPERADOR', permissoes: [
        'MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_MEDICAO_PREPARAR',
        'GOVERNANCA_ATESTAR',
      ],
    });
  });

  it('aplica as permissões do modelo de triagem escolhido por setor', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/usuarios/novo');
    const perfil = await campo('Perfil de Acesso');
    await userEvent.selectOptions(perfil, 'TRIAGEM_CIVIL');
    await userEvent.selectOptions(perfil, 'TRIAGEM_EQUIPAMENTOS');
    await userEvent.selectOptions(perfil, 'TRIAGEM_PATRIMONIO');
    await userEvent.type(screen.getByLabelText('E-mail'), 'triagem@example.invalid');
    await userEvent.click(screen.getByRole('button', { name: /^Salvar$/ }));
    await waitFor(() => expect(chamadas.some(({ init }) => init?.method === 'POST')).toBe(true));
    const post = chamadas.find(({ init }) => init?.method === 'POST')!;
    expect(JSON.parse(String(post.init?.body))).toMatchObject({
      tipoConta: 'TRIAGEM_PATRIMONIO', perfil: 'OPERADOR', permissoes: ['SOLICITACOES_GERENCIAR'],
    });
  });

  it('o modelo Projetos e PBA habilita Projetos para uma conta interna', async () => {
    const chamadas = rotas({ '/usuarios/modelos-permissoes': { body: [] } });
    abrir('/configuracoes/usuarios/novo');
    await userEvent.selectOptions(await campo('Perfil de Acesso'), 'PROJETOS_PBA');
    await userEvent.type(screen.getByLabelText('E-mail'), 'projetos@example.invalid');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(chamadas.some(({ init }) => init?.method === 'POST')).toBe(true));
    const post = chamadas.find(({ init }) => init?.method === 'POST')!;
    expect(JSON.parse(String(post.init?.body))).toMatchObject({
      perfil: 'OPERADOR', tipoConta: 'PROJETOS_PBA', permissoes: ['PROJETOS_GERENCIAR'],
    });
  });

  it('filtra a empresa pelo modelo de prestador e limpa o vínculo incompatível', async () => {
    rotas({ '/usuarios/prestadores-vinculo': { body: [
      { id: 'civil', nome: 'Civil Fictícia', modalidades: ['CIVIL'] },
      { id: 'equip', nome: 'Equipamentos Fictícia', modalidades: ['EQUIPAMENTO'] },
    ] } });
    abrir('/configuracoes/usuarios/novo');
    const perfil = await campo('Perfil de Acesso');
    await userEvent.selectOptions(perfil, 'PRESTADOR_CIVIL');
    const empresa = screen.getByLabelText('Empresa Conforme o Contrato');
    expect(screen.queryByRole('option', { name: 'Equipamentos Fictícia' })).not.toBeInTheDocument();
    await userEvent.selectOptions(empresa, 'civil');
    await userEvent.selectOptions(perfil, 'PRESTADOR_EQUIPAMENTOS');
    expect(empresa).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Equipamentos Fictícia' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Civil Fictícia' })).not.toBeInTheDocument();
  });

  it('o cadastro permite definir a senha inicial; a unidade aparece quando o perfil exige', async () => {
    const chamadas = rotas({ '/setores?unidadeId=un1': { body: [{ id: 's1', nome: 'Recepção', unidadeId: 'un1', ativo: true }] } });
    abrir('/configuracoes/usuarios/novo');

    await userEvent.type(await campo('E-mail'), 'maria@joinville.sc.gov.br');
    expect(screen.queryByLabelText('Nome Completo')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Matrícula')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Senha Inicial'), 'senha inicial de teste');
    expect(screen.queryByLabelText('Unidade')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Sem acesso' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'UNIDADE');
    expect(screen.getByLabelText('Unidade')).toBeRequired();
    await userEvent.selectOptions(screen.getByLabelText('Atribuição na Unidade'), 'APOIO');
    await userEvent.selectOptions(screen.getByLabelText('Unidade'), 'un1');
    await userEvent.selectOptions(await screen.findByLabelText('Setor'), 's1');
    await userEvent.type(screen.getByLabelText('Número de Usuário da Prefeitura'), '000123');
    await userEvent.type(screen.getByLabelText('Função'), 'Fiscal do contrato');
    await userEvent.type(screen.getByLabelText('Usuário SEI'), 'fiscal.teste');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/usuarios'));
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/usuarios'));
    expect(JSON.parse(String(post?.init?.body))).toEqual({
      email: 'maria@joinville.sc.gov.br',
      senha: 'senha inicial de teste',
      perfil: 'UNIDADE',
      tipoConta: 'APOIO',
      unidadeId: 'un1',
      prestadorId: null,
      usuarioTeste: false,
      numeroUsuarioPrefeitura: '000123', setorId: 's1', funcao: 'Fiscal do contrato', usuarioSei: 'fiscal.teste',
    });
  });

  it('a caixa "Usuário de teste" vai no cadastro e na edição', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/usuarios/novo');
    await userEvent.type(await campo('E-mail'), 'teste@joinville.sc.gov.br');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'OPERADOR');
    const caixa = screen.getByRole('checkbox', { name: 'Usuário de Teste' });
    expect(caixa).not.toBeChecked();
    await userEvent.click(caixa);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/usuarios'));
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/usuarios'));
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({ usuarioTeste: true });
  });

  it('permite informar unidade opcional no perfil de gestor', async () => {
    rotas();
    abrir('/configuracoes/usuarios/novo');

    await campo('E-mail');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'OPERADOR');

    expect(screen.getByLabelText('Unidade')).not.toBeRequired();
  });

  it('edita o usuário sem reenviar e-mail nem matrícula e não envia senha', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/usuarios/u2');

    const nome = await screen.findByLabelText('Nome Completo');
    await waitFor(() => expect(nome).toHaveValue('Rodrigo Unidade'));
    expect(screen.getByLabelText('E-mail')).toBeDisabled();
    expect(screen.getByLabelText('Matrícula')).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'inativo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/usuarios'));
    const patch = chamadas.find((c) => c.init?.method === 'PATCH');
    const corpo = JSON.parse(String(patch?.init?.body));
    expect(patch?.url).toContain('/usuarios/u2');
    expect(corpo).toMatchObject({ ativo: false, perfil: 'UNIDADE', unidadeId: 'un1' });
    expect(corpo).not.toHaveProperty('senha');
    expect(corpo).not.toHaveProperty('email');
  });

  it('mostra o erro da API e avisa quando o usuário não existe', async () => {
    rotas({ '/usuarios': (init) => (init?.method === 'POST' ? { status: 409, body: { mensagem: 'E-mail já cadastrado.' } } : { body: [usuario] }) });
    const alerta = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    abrir('/configuracoes/usuarios/novo');

    await userEvent.type(await campo('E-mail'), 'maria@joinville.sc.gov.br');
    await userEvent.selectOptions(screen.getByLabelText('Perfil de Acesso'), 'OPERADOR');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(alerta).toHaveBeenCalledWith('E-mail já cadastrado.'));
  });

  it('usuário inexistente', async () => {
    rotas();
    abrir('/configuracoes/usuarios/zzz');

    expect(await screen.findByText('Usuário não encontrado.')).toBeInTheDocument();
  });
});

describe('Formulário de unidade', () => {
  it('consulta os setores da unidade e abre a página para renomear um setor', async () => {
    const dialogoProto = HTMLDialogElement.prototype;
    const descritorAbrir = Object.getOwnPropertyDescriptor(dialogoProto, 'showModal');
    const descritorFechar = Object.getOwnPropertyDescriptor(dialogoProto, 'close');
    Object.defineProperty(dialogoProto, 'showModal', { configurable: true, value(this: HTMLDialogElement) { this.open = true; } });
    Object.defineProperty(dialogoProto, 'close', { configurable: true, value(this: HTMLDialogElement) { this.open = false; } });
    try {
      const setor = { id: 'st1', nome: 'Recepção', ativo: true, unidadeId: 'un1' };
      const chamadas = rotas({ '/setores': { body: [setor] } });
      abrir('/configuracoes/unidades');
      await userEvent.click(await screen.findByRole('button', { name: 'Ver setores de UBS Centro' }));
      expect(await screen.findByRole('dialog', { name: 'Setores Cadastrados' })).toBeVisible();
      expect(await screen.findByText('Recepção')).toBeVisible();
      await userEvent.click(screen.getByRole('link', { name: 'Editar Setores' }));
      expect(await screen.findByRole('heading', { name: 'Setores de UBS Centro' })).toBeVisible();
      await userEvent.click(await screen.findByRole('button', { name: 'Editar setor Recepção' }));
      const nome = screen.getByLabelText('Novo nome de Recepção');
      await userEvent.clear(nome);
      await userEvent.type(nome, 'Recepção principal');
      await userEvent.click(screen.getByRole('button', { name: 'Salvar Nome' }));
      const patch = chamadas.find((item) => item.url.endsWith('/setores/st1') && item.init?.method === 'PATCH');
      expect(JSON.parse(String(patch?.init?.body))).toEqual({ nome: 'Recepção principal' });
    } finally {
      if (descritorAbrir) Object.defineProperty(dialogoProto, 'showModal', descritorAbrir);
      else Reflect.deleteProperty(dialogoProto, 'showModal');
      if (descritorFechar) Object.defineProperty(dialogoProto, 'close', descritorFechar);
      else Reflect.deleteProperty(dialogoProto, 'close');
    }
  });

  it('cadastra uma unidade com distrito e prédio', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/unidades/nova');

    await userEvent.type(await campo('Nome da Unidade'), 'UPA Norte');
    await userEvent.type(screen.getByLabelText('Distrito'), 'Norte');
    await userEvent.type(screen.getByLabelText('Nome do Prédio'), 'Prédio da UPA');
    await userEvent.type(screen.getByLabelText('Endereço'), 'Av. B, 20');
    await userEvent.type(screen.getByLabelText('E-mail'), 'norte@joinville.sc.gov.br');
    await userEvent.selectOptions(screen.getByLabelText('Responsável'), 'u2');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/unidades'));
    const post = chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/unidades'));
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      nome: 'UPA Norte', distrito: 'Norte', predio: 'Prédio da UPA',
      endereco: 'Av. B, 20',
      emailBase: 'norte@joinville.sc.gov.br',
      responsavelId: 'u2',
    });
  });

  it('cadastra o prédio CAC junto com a primeira unidade, com nomes separados', async () => {
    const chamadas = rotas();
    abrir('/configuracoes/unidades/nova');

    await userEvent.type(await campo('Nome da Unidade'), 'Ambulatório de Especialidades');
    await userEvent.selectOptions(screen.getByLabelText('Prédio Compartilhado'), 'novo');
    await userEvent.type(screen.getByLabelText('Nome do Prédio'), 'CAC');
    await userEvent.type(screen.getByLabelText('Distrito'), 'Norte');
    await userEvent.type(screen.getByLabelText('Endereço do Prédio'), 'Rua B, 20');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ambulatorio@example.invalid');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/unidades'));
    const post = chamadas.find((chamada) => chamada.init?.method === 'POST');
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({
      nome: 'Ambulatório de Especialidades',
      novoPredio: { nome: 'CAC', distrito: 'Norte', endereco: 'Rua B, 20' },
    });
  });

  it('abre a nova unidade com o prédio compartilhado já selecionado', async () => {
    const chamadas = rotas({ '/unidades': (init) => init?.method === 'POST'
      ? { status: 201, body: {} }
      : { body: [unidade] }, '/unidades/predios': { body: [predioCompartilhado] } });
    abrir('/configuracoes/unidades/nova?predio=predio-cac');
    await userEvent.type(await campo('Nome da Unidade'), 'Farmácia');
    expect(screen.getByLabelText('Prédio Compartilhado')).toHaveValue('predio-cac');
    expect(screen.getByText('Rua B, 20')).toBeVisible();
    await userEvent.type(screen.getByLabelText('E-mail'), 'ambulatorio@example.invalid');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/unidades'));
    const post = chamadas.find((chamada) => chamada.init?.method === 'POST');
    const corpo = JSON.parse(String(post?.init?.body));
    expect(corpo).toMatchObject({ predioCompartilhadoId: 'predio-cac', nome: 'Farmácia' });
    expect(corpo).not.toHaveProperty('unidadePrincipalId');
  });

  it('mostra apenas a coordenação da própria unidade no prédio compartilhado', async () => {
    rotas({
      '/unidades/predios': { body: [predioCompartilhado] },
      '/unidades': { body: [{ ...unidade, responsavel: null, responsavelId: null, predioCompartilhadoId: 'predio-cac' }] },
      '/usuarios': { body: [
        { ...usuario, tipoConta: 'COORDENACAO' },
        { ...usuario, id: 'apoio', nome: 'Apoio Local', email: 'apoio@example.invalid', tipoConta: 'APOIO' },
        { ...usuario, id: 'externo', nome: 'Coordenação Vizinha', email: 'vizinha@example.invalid', tipoConta: 'COORDENACAO', unidadeId: 'outra' },
      ] },
    });
    abrir('/configuracoes/unidades/un1');
    expect(await campo('Coordenador Responsável')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Rodrigo Unidade/ })).toBeVisible();
    expect(screen.queryByRole('option', { name: /Apoio Local|Coordenação Vizinha/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Cadastrar Coordenação' }));
    expect(await campo('Atribuição na Unidade')).toHaveValue('COORDENACAO');
    expect(screen.getByLabelText('Unidade', { exact: true })).toHaveValue('un1');
  });

  it('edita e exclui a unidade com confirmação', async () => {
    const chamadas = rotas();
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    abrir('/configuracoes/unidades/un1');

    const nome = await screen.findByLabelText('Nome da Unidade');
    await waitFor(() => expect(nome).toHaveValue('UBS Centro'));
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(chamadas.some((c) => c.init?.method === 'DELETE')).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(chamadas.some((c) => c.init?.method === 'DELETE' && c.url.includes('/unidades/un1'))).toBe(true));
    await waitFor(() => expect(window.location.pathname).toBe('/configuracoes/unidades'));
  });

  it('salva alterações enviando o estado ativo e mostra erro da API', async () => {
    const chamadas = rotas({
      '/unidades': (init) => (init?.method === 'PATCH' ? { status: 422, body: { mensagem: 'Nome inválido.' } } : { body: [unidade] }),
    });
    const alerta = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    abrir('/configuracoes/unidades/un1');

    const nome = await screen.findByLabelText('Nome da Unidade');
    await waitFor(() => expect(nome).toHaveValue('UBS Centro'));
    await userEvent.type(nome, ' II');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Nome inválido.'));
    const patch = chamadas.find((c) => c.init?.method === 'PATCH');
    expect(JSON.parse(String(patch?.init?.body))).toMatchObject({ nome: 'UBS Centro II', ativo: true });
  });

  it('cadastra setores dentro da unidade sem oferecer exclusão, sem enviar o formulário da unidade', async () => {
    const setor = { id: 'st1', nome: 'Recepção', ativo: true, unidadeId: 'un1', unidade: { id: 'un1', nome: 'UBS Centro' }, _count: { manutencoes: 0 } };
    const chamadas = rotas({ '/setores': { body: [setor] } });
    abrir('/configuracoes/unidades/un1');

    expect(await screen.findByText('Recepção')).toBeInTheDocument();
    const novo = screen.getByLabelText('Novo setor');
    await userEvent.type(novo, 'Farmácia{Enter}');
    await waitFor(() => expect(chamadas.some((c) => c.init?.method === 'POST' && c.url.endsWith('/setores'))).toBe(true));
    expect(JSON.parse(String(chamadas.find((c) => c.init?.method === 'POST' && c.url.endsWith('/setores'))!.init!.body))).toEqual({ nome: 'Farmácia', unidadeId: 'un1' });

    expect(screen.queryByRole('button', { name: /Excluir o setor/ })).not.toBeInTheDocument();
    // nada disso salva ou fecha a tela da unidade
    expect(chamadas.some((c) => c.init?.method === 'PATCH' && c.url.endsWith('/unidades/un1'))).toBe(false);
    expect(window.location.pathname).toBe('/configuracoes/unidades/un1');
  });

  it.each([
    ['UBSF', 'Sala de vacinação', 'Sala vermelha'],
    ['UPA', 'Sala vermelha', 'Sala de vacinação'],
  ])('sugere os setores de %s e omite os já cadastrados', async (tipo, sugestao, outroTipo) => {
    const chamadas = rotas({
      '/unidades?incluirInativos=true': { body: [{ ...unidade, tipo }] },
      '/setores': { body: [{ id: 'st1', nome: 'Recepcao', unidadeId: 'un1', ativo: true }] },
    });
    abrir('/configuracoes/unidades/un1');
    const seletor = await screen.findByLabelText(`Setores sugeridos para ${tipo}`);
    expect(screen.queryByRole('option', { name: 'Recepção' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: outroTipo })).not.toBeInTheDocument();
    await userEvent.selectOptions(seletor, sugestao);
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar Setor Sugerido' }));
    const chamada = chamadas.find((item) => item.url.endsWith('/setores') && item.init?.method === 'POST');
    expect(JSON.parse(String(chamada?.init?.body))).toEqual({ unidadeId: 'un1', nome: sugestao });
  });

  it('unidade nova ainda não mostra setores', async () => {
    rotas();
    abrir('/configuracoes/unidades/nova');
    await campo('Nome da unidade');
    expect(screen.queryByRole('heading', { name: 'Setores' })).not.toBeInTheDocument();
  });

  it('unidade inexistente', async () => {
    rotas();
    abrir('/configuracoes/unidades/zzz');

    expect(await screen.findByText('Unidade não encontrada.')).toBeInTheDocument();
  });
});
