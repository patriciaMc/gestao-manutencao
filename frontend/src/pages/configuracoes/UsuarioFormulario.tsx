import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useCarga } from '../../hooks/useCarga';
import { useMensagemTemporaria } from '../../hooks/useMensagemTemporaria';
import type { PrestadorServico, Setor, TipoConta, Unidade } from '../../types';
import { semAlteracoes } from '../../utils/form';
import { ROTULO_PERFIL } from '../../utils/format';
import { GRUPOS_PERMISSOES, ROTULO_TIPO_CONTA, type Permissao } from '../../utils/permissoes';

import { PermissoesUsuario } from './PermissoesUsuario';
import type { UsuarioLista } from './Usuarios';
import './UsuarioFormulario.css';

const IDS_PERMISSOES: Permissao[] = GRUPOS_PERMISSOES.flatMap((g) => g.permissoes.map((p) => p.id));
const TRIAGEM_MANUTENCAO: Permissao[] = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR'];
const MODELOS_TRIAGEM = ['TRIAGEM_PATRIMONIO', 'TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS'] as const;
const MODELOS_PRESTADOR = {
  PRESTADOR_CIVIL: 'CIVIL',
  PRESTADOR_EQUIPAMENTOS: 'EQUIPAMENTO',
} as const;
type ModeloPrestador = keyof typeof MODELOS_PRESTADOR;
type EmpresaParaVinculo = Pick<PrestadorServico, 'id' | 'nome' | 'cnpj' | 'email' | 'telefone'> & {
  modalidades: Array<(typeof MODELOS_PRESTADOR)[ModeloPrestador]>;
};

const ADMINISTRACAO_PATRIMONIAL: Permissao[] = ['ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'RELATORIOS_VISUALIZAR'];
const ADMINISTRACAO_MANUTENCAO: Permissao[] = [
  ...ADMINISTRACAO_PATRIMONIAL, 'CONTRATOS_CONSULTAR', 'ORCAMENTOS_CONSULTAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'CONTRATOS_FINANCEIRO_CONSULTAR',
];

const MODELOS_INTERNOS = {
  SAP: ['USUARIOS_ADMINISTRAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR',
    'CONTRATOS_GERENCIAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR', 'ORCAMENTOS_CONSULTAR',
    'SOLICITACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'ATAS_GERENCIAR', 'ESTOQUE_GERENCIAR'],
  TECNICO: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'GOVERNANCA_ATESTAR'],
  GESTOR: ['PLANEJAMENTO_EDITAR', 'ORCAMENTOS_EDITAR', 'CONTRATOS_CONSULTAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR',
    'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR'],
  ADMINISTRADOR: IDS_PERMISSOES,
  DESENVOLVEDOR: [],
  PROJETOS_PBA: ['PROJETOS_GERENCIAR'],
  TRIAGEM_CIVIL: [...TRIAGEM_MANUTENCAO, 'CONVERSAS_CIVIL_RECEBER'],
  TRIAGEM_EQUIPAMENTOS: [...TRIAGEM_MANUTENCAO, 'CONVERSAS_EQUIPAMENTOS_RECEBER'],
  GESTOR_MANUTENCAO: [
    'GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR',
    'PLANEJAMENTO_EDITAR', 'ORCAMENTOS_EDITAR',
    ...GRUPOS_PERMISSOES[0].permissoes.map(permissao => permissao.id),
    'CONTRATOS_GERENCIAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'RELATORIOS_VISUALIZAR',
    'CONVERSAS_CIVIL_RECEBER', 'CONVERSAS_EQUIPAMENTOS_RECEBER',
  ],
  GESTOR_PATRIMONIO: [
    'GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR',
    'SOLICITACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'ESTOQUE_GERENCIAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR',
  ],
  TRIAGEM_PATRIMONIO: ['SOLICITACOES_GERENCIAR'],
  ADMINISTRATIVO_PATRIMONIO: [...ADMINISTRACAO_PATRIMONIAL, 'GOVERNANCA_VALIDAR'],
  ADMINISTRATIVO_CIVIL: [...ADMINISTRACAO_MANUTENCAO, 'GOVERNANCA_VALIDAR'],
  ADMINISTRATIVO_EQUIPAMENTOS: [...ADMINISTRACAO_MANUTENCAO, 'GOVERNANCA_VALIDAR'],
  ADMINISTRATIVO: ['CONTRATOS_CONSULTAR', 'ORCAMENTOS_CONSULTAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR',
    'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR', 'MONITORAMENTO_CONTRATUAL_EDITAR'],
} satisfies Record<Exclude<TipoConta, 'APOIO' | 'COORDENACAO' | ModeloPrestador>, Permissao[]>;
type ModeloInterno = keyof typeof MODELOS_INTERNOS;

const SECOES_MODELOS: { rotulo: string; modelos: ModeloInterno[] }[] = [
  { rotulo: 'Triagem', modelos: [...MODELOS_TRIAGEM] },
  { rotulo: 'Manutenção', modelos: ['TECNICO', 'GESTOR_MANUTENCAO'] },
  { rotulo: 'Projetos', modelos: ['PROJETOS_PBA'] },
  { rotulo: 'Patrimônio', modelos: ['GESTOR_PATRIMONIO'] },
  { rotulo: 'Administração', modelos: ['ADMINISTRATIVO_PATRIMONIO', 'ADMINISTRATIVO_CIVIL', 'ADMINISTRATIVO_EQUIPAMENTOS', 'ADMINISTRATIVO', 'GESTOR', 'ADMINISTRADOR', 'SAP'] },
  { rotulo: 'Desenvolvimento', modelos: ['DESENVOLVEDOR'] },
];
const ORIENTACAO_MODELO: Partial<Record<ModeloInterno, string>> = {
  PROJETOS_PBA: 'Anexa a planta aprovada e registra os itens e as quantidades de cada setor.',
  TECNICO: 'Abre chamados em nome das unidades, realiza avaliações e vistorias e prepara medições.',
  TRIAGEM_CIVIL: 'Consulta, abre e faz a triagem de chamados da Manutenção Civil. Recebe mensagens desse setor.',
  TRIAGEM_EQUIPAMENTOS: 'Consulta, abre e faz a triagem de chamados de Manutenção de Equipamentos. Recebe mensagens desse setor.',
  GESTOR_MANUTENCAO: 'Acompanha Civil e Equipamentos, com acesso à triagem, medição, contratos, atas, monitoramento e relatórios.',
  GESTOR_PATRIMONIO: 'Gerencia o catálogo patrimonial e acompanha solicitações, inventário, estoque, atas e relatórios.',
  DESENVOLVEDOR: 'Gerencia a nomenclatura no Catálogo Patrimonial. Os demais acessos são definidos abaixo.',
  TRIAGEM_PATRIMONIO: 'Consulta, abre e faz a triagem de solicitações do setor de Patrimônio.',
  ADMINISTRATIVO_PATRIMONIO: 'Gerencia atas patrimoniais e acompanha seus registros e relatórios.',
  ADMINISTRATIVO_CIVIL: 'Acompanha contratos, atas, relatórios e planilhas para pagamento da Manutenção Civil.',
  ADMINISTRATIVO_EQUIPAMENTOS: 'Acompanha contratos, atas, relatórios e planilhas para pagamento de Equipamentos.',
  ADMINISTRATIVO: 'Acompanha contratos e atas, consulta dados financeiros e relatórios e prepara medições.',
};
const VAZIO = { ipFixo: '', numeroUsuarioPrefeitura: '', setorId: '', funcao: '', usuarioSei: '', senha: '', nome: '', email: '', matricula: '', perfil: '', tipoConta: '' as TipoConta | '', unidadeId: '', prestadorId: '', ativo: true, usuarioTeste: false, permissoes: [] as string[] };

function ContaDemonstracao({ conta }: { conta: UsuarioLista }) {
  const { usuario, entrarComo } = useAuth();
  const [simulando, definirSimulando] = useState(false);
  const [erro, definirErro] = useState('');
  const grupos = GRUPOS_PERMISSOES.map(grupo => ({
    ...grupo, permissoes: grupo.permissoes.filter(permissao => conta.permissoes?.includes(permissao.id)),
  })).filter(grupo => grupo.permissoes.length);
  const vinculo = conta.prestadorNome ?? conta.unidade?.nome ?? conta.unidadeNome;
  const papel = conta.tipoConta ? ROTULO_TIPO_CONTA[conta.tipoConta] : ROTULO_PERFIL[conta.perfil];

  async function simular() {
    definirSimulando(true);
    definirErro('');
    try { await entrarComo(conta.id); }
    catch (falha) {
      definirErro(falha instanceof Error ? falha.message : 'Não foi possível simular o perfil.');
      definirSimulando(false);
    }
  }

  return <section className="gestao-page equipamento-pagina demonstracao-usuario" aria-labelledby="modelo-usuario">
    <header className="equipamento-pagina-cabecalho">
      <div><h2 id="modelo-usuario">{conta.nome}</h2><p>Conta fictícia de demonstração</p></div>
      <div className="novo-equipamento-acoes">
        <Link to="/configuracoes/usuarios" className="btn btn-outline">Voltar aos Usuários</Link>
        {usuario?.id !== conta.id && <button type="button" className="btn btn-primary" disabled={simulando}
          onClick={() => void simular()}>{simulando ? 'Entrando…' : 'Simular Este Perfil'}</button>}
      </div>
    </header>
    {erro && <p className="error-banner" role="alert">{erro}</p>}
    <div className="demonstracao-usuario-grade">
      <section className="equipamento-secao">
        <h3>Configuração da Conta</h3>
        <dl className="equipamento-dados">
          <div><dt>Perfil de Acesso</dt><dd>{papel}</dd></div>
          <div><dt>Tipo de Acesso</dt><dd>{ROTULO_PERFIL[conta.perfil]}</dd></div>
          <div><dt>E-mail</dt><dd>{conta.email}</dd></div>
          <div><dt>Matrícula</dt><dd>{conta.matricula ?? '—'}</dd></div>
          {vinculo && <div><dt>{conta.prestadorId ? 'Empresa Prestadora' : conta.perfil === 'GALPAO' ? 'Galpão' : 'Unidade'}</dt><dd>{vinculo}</dd></div>}
        </dl>
      </section>
      <section className="equipamento-secao">
        <h3>Permissões de Acesso</h3>
        {grupos.length ? <div className="demonstracao-usuario-permissoes">
          {grupos.map(grupo => <section key={grupo.grupo}>
            <h4>{grupo.grupo}</h4>
            <ul>{grupo.permissoes.map(permissao => <li key={permissao.id}>{permissao.rotulo}</li>)}</ul>
          </section>)}
        </div> : <p>{conta.perfil === 'TERCEIRIZADA'
          ? 'O acesso aos chamados e contratos depende da empresa vinculada e da modalidade do prestador.'
          : 'O acesso segue o perfil e o vínculo da conta.'}</p>}
      </section>
    </div>
  </section>;
}

export function UsuarioFormulario() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const coordenacaoDaUnidade = new URLSearchParams(location.search).get('coordenacaoDaUnidade');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  const [inicial, setInicial] = useState(VAZIO);
  const [form, setForm] = useState(VAZIO);
  const [usuario, setUsuario] = useState<UsuarioLista | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  const { dados, carregando, falha } = useCarga(
    async () => {
      const [unidades, usuarios, prestadores] = await Promise.all([
        api.get<Unidade[]>('/unidades'),
        editando ? api.get<UsuarioLista[]>('/usuarios') : Promise.resolve([] as UsuarioLista[]),
        // Só a terceirizada usa a lista; se falhar, o restante do cadastro continua e o campo avisa
        api.get<EmpresaParaVinculo[]>('/usuarios/prestadores-vinculo').catch(() => null),
      ]);
      return { unidades, usuarios, prestadores };
    },
    true,
    'Não foi possível carregar os dados. Recarregue a página para tentar novamente.',
  );

  useEffect(() => {
    if (!dados) return;
    if (!editando) {
      if (coordenacaoDaUnidade && dados.unidades.some((unidade) => unidade.id === coordenacaoDaUnidade)) {
        const valores = { ...VAZIO, perfil: 'UNIDADE', tipoConta: 'COORDENACAO' as const, unidadeId: coordenacaoDaUnidade };
        setInicial(valores);
        setForm(valores);
      }
      return;
    }
    const encontrado = dados.usuarios.find((u) => u.id === id);
    if (!encontrado) {
      setNaoEncontrado(true);
      return;
    }
    const valores = {
      senha: '',
      nome: encontrado.nome,
      email: encontrado.email,
      matricula: encontrado.matricula,
      ipFixo: encontrado.ipFixo ?? '',
      numeroUsuarioPrefeitura: encontrado.numeroUsuarioPrefeitura ?? '',
      setorId: encontrado.setorId ?? '',
      funcao: encontrado.funcao ?? '',
      usuarioSei: encontrado.usuarioSei ?? '',
      perfil: encontrado.perfil,
      tipoConta: encontrado.tipoConta ?? '' as const,
      unidadeId: encontrado.unidadeId ?? '',
      prestadorId: encontrado.prestadorId ?? '',
      ativo: encontrado.ativo,
      usuarioTeste: encontrado.usuarioTeste ?? false,
      permissoes: IDS_PERMISSOES.filter((p) => encontrado.permissoes?.includes(p)),
    };
    setUsuario(encontrado);
    setInicial(valores);
    setForm(valores);
  }, [dados, editando, id, coordenacaoDaUnidade]);

  const empresaSelecionada = dados?.prestadores?.find(p => p.id === form.prestadorId);
  const modalidadePrestador = MODELOS_PRESTADOR[form.tipoConta as ModeloPrestador];
  const empresasDisponiveis = (dados?.prestadores ?? []).filter(empresa =>
    !modalidadePrestador || empresa.modalidades.includes(modalidadePrestador) || empresa.id === form.prestadorId);
  const contaTerceiros = form.perfil === 'TERCEIRIZADA';
  const cadastroMunicipal = Boolean(form.perfil && !contaTerceiros);
  const [setores, setSetores] = useState<Setor[]>([]);
  const [falhaSetores, setFalhaSetores] = useState(false);

  useEffect(() => {
    if (!form.unidadeId || !cadastroMunicipal) return;
    let ativo = true;
    setFalhaSetores(false);
    api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(form.unidadeId)}`)
      .then((itens) => { if (ativo) setSetores(itens); })
      .catch(() => { if (ativo) setFalhaSetores(true); });
    return () => { ativo = false; };
  }, [form.unidadeId, cadastroMunicipal]);

  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate('/configuracoes/usuarios');
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    const dadosMunicipais = cadastroMunicipal ? {
      numeroUsuarioPrefeitura: form.numeroUsuarioPrefeitura.trim() || null,
      setorId: form.setorId || null,
      funcao: form.funcao.trim() || null,
      usuarioSei: form.usuarioSei.trim() || null,
    } : {};
    try {
      if (usuario) {
        await api.patch(`/usuarios/${usuario.id}`, {
          ...dadosMunicipais,
          nome: form.nome,
          perfil: form.perfil,
          tipoConta: form.tipoConta || null,
          ...(form.ipFixo !== inicial.ipFixo && { ipFixo: form.ipFixo.trim() || null }),
          unidadeId: form.unidadeId || null,
          prestadorId: form.perfil === 'TERCEIRIZADA' ? form.prestadorId || null : null,
          ativo: form.ativo,
          usuarioTeste: form.usuarioTeste,
          ...(form.senha ? { senha: form.senha } : {}),
          ...(form.perfil === 'OPERADOR' ? { permissoes: form.permissoes } : {}),
        });
      } else {
        // Unidade ou prestador são informados conforme o perfil.
        await api.post('/usuarios', {
          ...dadosMunicipais,
          ...(form.nome.trim() ? { nome: form.nome.trim() } : {}),
          email: form.email,
          perfil: form.perfil,
          tipoConta: form.tipoConta || null,
          ...(form.matricula.trim() && { matricula: form.matricula.trim() }),
          ...(form.ipFixo.trim() && { ipFixo: form.ipFixo.trim() }),
          unidadeId: cadastroMunicipal ? form.unidadeId || null : null,
          prestadorId: form.perfil === 'TERCEIRIZADA' ? form.prestadorId || null : null,
          usuarioTeste: form.usuarioTeste,
          ...(form.senha ? { senha: form.senha } : {}),
          ...(form.perfil === 'OPERADOR' ? { permissoes: form.permissoes } : {}),
        });
      }
      const voltarParaUnidade = !editando && coordenacaoDaUnidade === form.unidadeId &&
        form.perfil === 'UNIDADE' && form.tipoConta === 'COORDENACAO';
      void navigate(voltarParaUnidade ? `/configuracoes/unidades/${form.unidadeId}` : '/configuracoes/usuarios', { replace: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar o usuário.');
      setEnviando(false);
    }
  }

  const bloqueado = carregando || Boolean(falha) || naoEncontrado;

  const contaSelecionada = (form.perfil === 'OPERADOR' || contaTerceiros) && form.tipoConta ? form.tipoConta : form.perfil;
  const tipoModelo = Object.hasOwn(MODELOS_INTERNOS, contaSelecionada) ? contaSelecionada as ModeloInterno : null;
  const modeloSelecionado = tipoModelo ? MODELOS_INTERNOS[tipoModelo] : null;
  const unidadesDisponiveis = (dados?.unidades ?? []).filter(unidade => form.perfil !== 'GALPAO' ||
    (unidade.tipo === 'GALPAO' && unidade.ativo) || (inicial.perfil === 'GALPAO' && unidade.id === inicial.unidadeId));

  function selecionarConta(valor: string) {
    const modelo = Object.hasOwn(MODELOS_INTERNOS, valor) ? valor as ModeloInterno : null;
    const modeloPrestador = Object.hasOwn(MODELOS_PRESTADOR, valor) ? valor as ModeloPrestador : null;
    const perfil = modelo ? 'OPERADOR' : modeloPrestador ? 'TERCEIRIZADA' : valor;
    const modalidade = modeloPrestador && MODELOS_PRESTADOR[modeloPrestador];
    const aplicaModelo = modelo === 'TECNICO' || modelo === 'PROJETOS_PBA' || MODELOS_TRIAGEM.some(tipo => tipo === modelo);
    const permissoesModelo = modelo && aplicaModelo ? MODELOS_INTERNOS[modelo] : null;
    setForm(atual => ({
      ...atual, perfil, tipoConta: modelo ?? modeloPrestador ?? '',
      unidadeId: perfil === atual.perfil ? atual.unidadeId : '',
      setorId: perfil === atual.perfil ? atual.setorId : '',
      prestadorId: perfil === 'TERCEIRIZADA' && (!modalidade || empresaSelecionada?.modalidades.includes(modalidade))
        ? atual.prestadorId : '',
      permissoes: permissoesModelo ?? (perfil === atual.perfil ? atual.permissoes : []),
    }));
  }

  if (usuario?.contaDemonstracao && usuario.id === id) return <ContaDemonstracao key={id} conta={usuario} />;

  return (
    <PaginaCadastro
      id="usuario"
      titulo={editando ? (usuario?.nome ?? 'Usuário') : 'Novo Usuário'}
      formId="form-usuario"
      onCancelar={voltar}
      onEnviar={aoEnviar}
      desabilitarSalvar={semAlteracoes(inicial, form) || naoEncontrado}
      enviando={enviando}
      erro={erro}
      aoExibirErro={() => setErro(null)}
      carregando={carregando}
      falha={falha ?? (naoEncontrado ? 'Usuário não encontrado.' : null)}
    >
      <div className="usuario-dados">
        <section className="equipamento-secao">
          <h3>Dados do Usuário</h3>
          <div className="novo-equipamento-grade">
            {(editando || form.perfil) && (
              <div className="field">
                <label htmlFor="usuario-nome">Nome Completo</label>
                <input
                  id="usuario-nome"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  disabled={bloqueado}
                  minLength={3}
                  required={editando}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="usuario-email">E-mail</label>
              <input
                id="usuario-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={editando || bloqueado}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="usuario-senha">{editando ? 'Nova Senha' : 'Senha Inicial'}</label>
              <input
                id="usuario-senha"
                type="password"
                autoComplete="new-password"
                minLength={15}
                maxLength={256}
                value={form.senha}
                onChange={(e) => setForm({ ...form, senha: e.target.value })}
                disabled={bloqueado}
                aria-describedby="usuario-senha-instrucao"
              />
              <small id="usuario-senha-instrucao">
                {editando ? 'Deixe em branco para manter a senha. ' : 'Defina uma senha para liberar o login. '}
                Mínimo de 15 caracteres.
              </small>
            </div>
            {cadastroMunicipal && (
              <div className="field">
                <label htmlFor="usuario-matricula">Matrícula</label>
                <input id="usuario-matricula" value={form.matricula} disabled={editando || bloqueado} maxLength={100}
                  onChange={e => setForm({ ...form, matricula: e.target.value })} />
              </div>
            )}
            <div className="field">
              <label htmlFor="usuario-perfil">Perfil de Acesso</label>
              <select
                id="usuario-perfil"
                value={contaSelecionada}
                onChange={e => selecionarConta(e.target.value)}
                disabled={bloqueado}
                required
              >
                {!editando && <option value="">Selecione…</option>}
                {/* Pré-cadastrar sem acesso não faz sentido; "Sem acesso" só aparece na edição, para revogar */}
                {Object.entries(ROTULO_PERFIL)
                  .filter(([valor]) => usuario?.perfil === 'TERCEIRIZADA' ? valor === 'TERCEIRIZADA' :
                    (editando || valor !== 'SEM_ACESSO') && (valor !== 'TERCEIRIZADA' || !editando))
                  .map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {valor === 'TERCEIRIZADA' ? 'Prestador de Serviço' :
                        valor === 'UNIDADE' ? 'Unidade de Atendimento' : rotulo}
                    </option>
                  ))}
                {(!editando || usuario?.perfil === 'TERCEIRIZADA') && <optgroup label="Prestadores">
                  {(Object.keys(MODELOS_PRESTADOR) as ModeloPrestador[]).map(tipo =>
                    <option key={tipo} value={tipo}>{ROTULO_TIPO_CONTA[tipo]}</option>)}
                </optgroup>}
                {usuario?.perfil !== 'TERCEIRIZADA' && SECOES_MODELOS.map(secao => (
                  <optgroup key={secao.rotulo} label={secao.rotulo}>
                    {secao.modelos.map(tipo => <option key={tipo} value={tipo}>{ROTULO_TIPO_CONTA[tipo]}</option>)}
                  </optgroup>
                ))}
              </select>
              {tipoModelo && ORIENTACAO_MODELO[tipoModelo] && <small>{ORIENTACAO_MODELO[tipoModelo]}</small>}
              {form.perfil === 'OPERADOR' && <button type="button"
                className="btn btn-outline usuario-permissoes-atalho"
                onClick={() => {
                  const destino = document.getElementById('usuario-permissoes-titulo');
                  destino?.scrollIntoView({ block: 'start' });
                  destino?.focus({ preventScroll: true });
                }}>Ir para Permissões</button>}
              {form.perfil === 'GALPAO' && <small>Escolha o galpão em que a pessoa trabalha. A conta opera o estoque dessa unidade.</small>}
            </div>
            {cadastroMunicipal && <div className="field">
              <label htmlFor="usuario-ip-fixo">IP Fixo para a Intranet</label>
              <input id="usuario-ip-fixo" value={form.ipFixo} onChange={e => setForm({ ...form, ipFixo: e.target.value })}
                disabled={bloqueado} maxLength={45} autoComplete="off" placeholder="IPv4 ou IPv6" />
              <small>Informe o IP autorizado pela TI da Prefeitura, quando aplicável.</small>
            </div>}
            {form.perfil === 'UNIDADE' && <div className="field">
              <label htmlFor="usuario-tipo-unidade">Atribuição na Unidade</label>
              <select id="usuario-tipo-unidade" value={form.tipoConta} disabled={bloqueado} required={!editando}
                onChange={e => setForm({ ...form, tipoConta: e.target.value as TipoConta | '' })}>
                <option value="">Selecione…</option>
                <option value="APOIO">Apoio</option>
                <option value="COORDENACAO">Coordenação</option>
              </select>
            </div>}
            {/* No cadastro novo a unidade só aparece quando o perfil exige */}
            {cadastroMunicipal && (
            <div className="field">
              <label htmlFor="usuario-unidade">{form.perfil === 'GALPAO' ? 'Galpão' : 'Unidade'}</label>
              <select
                id="usuario-unidade"
                value={form.unidadeId}
                onChange={(e) => { setSetores([]); setForm({ ...form, unidadeId: e.target.value, setorId: '' }); }}
                disabled={bloqueado}
                required={form.perfil === 'UNIDADE' || form.perfil === 'GALPAO'}
              >
                <option value="">--</option>
                {unidadesDisponiveis.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </select>
              {form.perfil === 'GALPAO' && unidadesDisponiveis.length === 0 &&
                <small>Cadastre um galpão ativo em Configurações, na seção Unidades.</small>}
            </div>
            )}
            {cadastroMunicipal && <>
              <div className="field">
                <label htmlFor="usuario-numero-prefeitura">Número de Usuário da Prefeitura</label>
                <input id="usuario-numero-prefeitura" maxLength={80} value={form.numeroUsuarioPrefeitura} disabled={bloqueado}
                  onChange={(e) => setForm({ ...form, numeroUsuarioPrefeitura: e.target.value })} />
              </div>
              {form.unidadeId && <div className="field">
                <label htmlFor="usuario-setor">Setor</label>
                <select id="usuario-setor" value={form.setorId} disabled={bloqueado || falhaSetores}
                  onChange={(e) => setForm({ ...form, setorId: e.target.value })}>
                  <option value="">Selecione…</option>
                  {form.setorId && !setores.some((setor) => setor.id === form.setorId && setor.ativo) &&
                    <option value={form.setorId}>Setor Cadastrado</option>}
                  {setores.filter((setor) => setor.ativo && setor.unidadeId === form.unidadeId)
                    .map((setor) => <option value={setor.id} key={setor.id}>{setor.nome}</option>)}
                </select>
                {falhaSetores && <small role="status">Não foi possível carregar os setores da unidade.</small>}
              </div>}
              <div className="field">
                <label htmlFor="usuario-funcao">Função</label>
                <input id="usuario-funcao" maxLength={150} value={form.funcao} disabled={bloqueado}
                  onChange={(e) => setForm({ ...form, funcao: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="usuario-sei">Usuário SEI</label>
                <input id="usuario-sei" maxLength={100} value={form.usuarioSei} disabled={bloqueado}
                  onChange={(e) => setForm({ ...form, usuarioSei: e.target.value })} />
              </div>
            </>}
            {editando && (
              <div className="field">
                <label htmlFor="usuario-status">Status</label>
                <select
                  id="usuario-status"
                  value={form.ativo ? 'ativo' : 'inativo'}
                  onChange={(e) => setForm({ ...form, ativo: e.target.value === 'ativo' })}
                  disabled={bloqueado}
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            )}
            <div className="novo-equipamento-largura-total">
              <label className="permissoes-opcao">
                <input
                  type="checkbox"
                  checked={form.usuarioTeste}
                  onChange={(e) => setForm({ ...form, usuarioTeste: e.target.checked })}
                  disabled={bloqueado}
                />
                Usuário de Teste
              </label>
            </div>
          </div>
        </section>
        {contaTerceiros && <section className="equipamento-secao">
              <h3>Empresa Prestadora</h3>
              <div className="field">
                <label htmlFor="usuario-prestador">Empresa Conforme o Contrato</label>
                <select
                  id="usuario-prestador"
                  value={form.prestadorId}
                  onChange={(e) => setForm({ ...form, prestadorId: e.target.value })}
                  disabled={bloqueado}
                  required
                >
                  <option value="">{dados?.prestadores === null ? 'Não Foi Possível Carregar os Prestadores' :
                    modalidadePrestador && !empresasDisponiveis.length ? 'Nenhuma Empresa nesta Modalidade' : 'Selecione…'}</option>
                  {empresasDisponiveis.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}{p.cnpj && ` · CNPJ ${p.cnpj}`}
                    </option>
                  ))}
                </select>
                <small>Confirme a razão social e o CNPJ. A conta acessa os contratos da empresa selecionada.</small>
              </div>
              {empresaSelecionada && <dl className="equipamento-dados equipamento-dados--lateral">
                <div><dt>CNPJ</dt><dd>{empresaSelecionada.cnpj || 'Não informado'}</dd></div>
                <div><dt>E-mail da Empresa</dt><dd>{empresaSelecionada.email || 'Não informado'}</dd></div>
                <div><dt>Telefone</dt><dd>{empresaSelecionada.telefone || 'Não informado'}</dd></div>
              </dl>}
            </section>}
        {form.tipoConta === 'SAP' && <section className="equipamento-secao">
          <h3>Cadastro e Aprovação de Acesso</h3>
          <div className="actions-row">
            <Link className="btn btn-outline" to="/configuracoes/usuarios/pedidos-acesso">Solicitações de Perfil</Link>
            <Link className="btn btn-outline" to="/contratos/prestadores">Empresas Prestadoras</Link>
          </div>
        </section>}
      </div>
      {form.perfil === 'OPERADOR' && (
        <PermissoesUsuario
          permissoes={form.permissoes}
          bloqueado={bloqueado || enviando}
          sugestao={tipoModelo && modeloSelecionado?.length ? {
            nome: ROTULO_TIPO_CONTA[tipoModelo], permissoes: modeloSelecionado,
          } : null}
          onChange={permissoes => setForm(atual => ({ ...atual, permissoes }))}
        />
      )}
    </PaginaCadastro>
  );
}
