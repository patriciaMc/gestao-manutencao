import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useCarga } from '../../hooks/useCarga';
import { useMensagemTemporaria } from '../../hooks/useMensagemTemporaria';
import type { PrestadorServico, Setor, TipoConta, Unidade } from '../../types';
import { semAlteracoes } from '../../utils/form';
import { ROTULO_PERFIL } from '../../utils/format';
import { GRUPOS_PERMISSOES, ROTULO_TIPO_CONTA, type Permissao } from '../../utils/permissoes';

import type { UsuarioLista } from './Usuarios';

type Modulo = (typeof GRUPOS_PERMISSOES)[number];
type NomeModulo = Modulo['grupo'];
const IDS_PERMISSOES: Permissao[] = GRUPOS_PERMISSOES.flatMap((g) => g.permissoes.map((p) => p.id));
const TRIAGEM_MANUTENCAO: Permissao[] = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR'];

const MODELOS_INTERNOS = {
  SAP: ['USUARIOS_ADMINISTRAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR',
    'CONTRATOS_GERENCIAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR',
    'SOLICITACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'ATAS_GERENCIAR', 'ESTOQUE_GERENCIAR'],
  TECNICO: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_MEDICAO_PREPARAR'],
  GESTOR: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR',
    'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR'],
  ADMINISTRADOR: IDS_PERMISSOES,
  TRIAGEM_CIVIL: [...TRIAGEM_MANUTENCAO, 'CONVERSAS_CIVIL_RECEBER'],
  TRIAGEM_EQUIPAMENTOS: [...TRIAGEM_MANUTENCAO, 'CONVERSAS_EQUIPAMENTOS_RECEBER'],
  GESTOR_MANUTENCAO: [
    ...GRUPOS_PERMISSOES[0].permissoes.map(permissao => permissao.id),
    'CONTRATOS_GERENCIAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR',
    'CONVERSAS_CIVIL_RECEBER', 'CONVERSAS_EQUIPAMENTOS_RECEBER',
  ],
  GESTOR_PATRIMONIO: [
    'SOLICITACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'ESTOQUE_GERENCIAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR',
  ],
  TRIAGEM_PATRIMONIO: ['SOLICITACOES_GERENCIAR'],
  ADMINISTRATIVO: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR',
    'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR'],
} satisfies Record<Exclude<TipoConta, 'APOIO' | 'COORDENACAO'>, Permissao[]>;
type ModeloInterno = keyof typeof MODELOS_INTERNOS;

const SECOES_MODELOS: { rotulo: string; modelos: ModeloInterno[] }[] = [
  { rotulo: 'Manutenção', modelos: ['TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS', 'TECNICO', 'GESTOR_MANUTENCAO'] },
  { rotulo: 'Patrimônio', modelos: ['TRIAGEM_PATRIMONIO', 'GESTOR_PATRIMONIO'] },
  { rotulo: 'Administração', modelos: ['ADMINISTRATIVO', 'GESTOR', 'ADMINISTRADOR', 'SAP'] },
];
const ORIENTACAO_MODELO: Partial<Record<ModeloInterno, string>> = {
  TRIAGEM_CIVIL: 'Recebe mensagens da Manutenção Civil. As funções de triagem são compartilhadas com Equipamentos.',
  TRIAGEM_EQUIPAMENTOS: 'Recebe mensagens da Manutenção de Equipamentos. As funções de triagem são compartilhadas com Civil.',
  GESTOR_MANUTENCAO: 'Acompanha Civil e Equipamentos, com acesso à triagem, medição, contratos, atas e relatórios.',
  GESTOR_PATRIMONIO: 'Acompanha solicitações, inventário, estoque, atas e relatórios.',
  TRIAGEM_PATRIMONIO: 'Consulta e gerencia solicitações patrimoniais.',
  ADMINISTRATIVO: 'Consulta chamados, dados financeiros e relatórios. Prepara medições para conferência.',
};
const MODULOS_MANUTENCAO = [
  { grupo: 'Chamados', ids: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER'] },
  { grupo: 'Triagem e Cronogramas', ids: ['MANUTENCAO_TRIAR'] },
  { grupo: 'Avaliação Técnica e Vistorias', ids: ['MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR'] },
  { grupo: 'Medição e Gestão', ids: ['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR'] },
];
const [MANUTENCAO, ...OUTROS_MODULOS] = GRUPOS_PERMISSOES;

const FUNCOES_MANUTENCAO = [
  { nome: 'Triagem', permissoes: TRIAGEM_MANUTENCAO },
  { nome: 'Avaliação Técnica', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR'] },
  { nome: 'Preparar Medição', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR'] },
  { nome: 'Conferir Medição', permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_CONFERIR'] },
];

const VAZIO = { ipFixo: '', numeroUsuarioPrefeitura: '', setorId: '', funcao: '', usuarioSei: '', senha: '', nome: '', email: '', matricula: '', perfil: '', tipoConta: '' as TipoConta | '', unidadeId: '', prestadorId: '', ativo: true, usuarioTeste: false, permissoes: [] as string[] };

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
  const [modulosAbertos, setModulosAbertos] = useState<NomeModulo[]>([]);
  const [usuario, setUsuario] = useState<UsuarioLista | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  const { dados, carregando, falha } = useCarga(
    async () => {
      const [unidades, usuarios, prestadores] = await Promise.all([
        api.get<Unidade[]>('/unidades'),
        editando ? api.get<UsuarioLista[]>('/usuarios') : Promise.resolve([] as UsuarioLista[]),
        // Só a terceirizada usa a lista; se falhar, o restante do cadastro continua e o campo avisa
        api.get<PrestadorServico[]>('/prestadores').catch(() => null),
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
    setModulosAbertos([]);
    setForm(valores);
  }, [dados, editando, id, coordenacaoDaUnidade]);

  const empresaSelecionada = dados?.prestadores?.find(p => p.id === form.prestadorId);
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

  function moduloSelecionado(modulo: Modulo) {
    return modulosAbertos.includes(modulo.grupo) ||
      modulo.permissoes.some(({ id }) => form.permissoes.includes(id));
  }

  function alternarModulo(modulo: Modulo, marcado: boolean) {
    setModulosAbertos(atual => marcado ? [...atual, modulo.grupo] : atual.filter(grupo => grupo !== modulo.grupo));
    if (!marcado) {
      setForm(atual => ({
        ...atual,
        permissoes: atual.permissoes.filter(id => !modulo.permissoes.some(permissao => permissao.id === id)),
      }));
    }
  }

  function alternarPermissao(modulo: NomeModulo, id: string, marcada: boolean) {
    // Mantém as funções visíveis quando a última permissão do módulo é desmarcada.
    setModulosAbertos(atual => atual.includes(modulo) ? atual : [...atual, modulo]);
    setForm(atual => ({
      ...atual,
      permissoes: IDS_PERMISSOES.filter(p => p === id ? marcada : atual.permissoes.includes(p)),
    }));
  }

  function adicionarPermissoes(ids: string[]) {
    setForm(atual => ({
      ...atual,
      permissoes: IDS_PERMISSOES.filter(p => ids.includes(p) || atual.permissoes.includes(p)),
    }));
  }

  const contaSelecionada = form.perfil === 'OPERADOR' && form.tipoConta ? form.tipoConta : form.perfil;
  const tipoModelo = Object.hasOwn(MODELOS_INTERNOS, contaSelecionada) ? contaSelecionada as ModeloInterno : null;
  const modeloSelecionado = tipoModelo ? MODELOS_INTERNOS[tipoModelo] : null;
  const unidadesDisponiveis = (dados?.unidades ?? []).filter(unidade => form.perfil !== 'GALPAO' ||
    (unidade.tipo === 'GALPAO' && unidade.ativo) || (inicial.perfil === 'GALPAO' && unidade.id === inicial.unidadeId));

  function selecionarConta(valor: string) {
    const modelo = Object.hasOwn(MODELOS_INTERNOS, valor) ? valor as ModeloInterno : null;
    const perfil = modelo ? 'OPERADOR' : valor;
    if (perfil !== form.perfil) setModulosAbertos([]);
    setForm(atual => ({
      ...atual, perfil, tipoConta: modelo ?? '',
      unidadeId: perfil === atual.perfil ? atual.unidadeId : '',
      setorId: perfil === atual.perfil ? atual.setorId : '',
      permissoes: perfil === atual.perfil ? atual.permissoes : [],
    }));
  }

  function linhaPermissoes(modulo: NomeModulo, grupo: string, permissoes: ReadonlyArray<{ id: string; rotulo: string }>) {
    return <div key={grupo} className="permissoes-grupo" role="group" aria-label={grupo}>
      <strong className="permissoes-grupo-nome">{grupo}</strong>
      <div className="permissoes-opcoes">
        {permissoes.map(({ id, rotulo }) => <label key={id} className="permissoes-opcao">
          <input type="checkbox" checked={form.permissoes.includes(id)}
            onChange={e => alternarPermissao(modulo, id, e.target.checked)} disabled={bloqueado} />
          {rotulo}
        </label>)}
      </div>
    </div>;
  }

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
              disabled={bloqueado || usuario?.perfil === 'TERCEIRIZADA'}
              required
            >
              {!editando && <option value="">Selecione…</option>}
              {/* Pré-cadastrar sem acesso não faz sentido; "Sem acesso" só aparece na edição, para revogar */}
              {Object.entries(ROTULO_PERFIL)
                .filter(([valor]) => (editando || valor !== 'SEM_ACESSO') && (valor !== 'TERCEIRIZADA' || !editando || usuario?.perfil === 'TERCEIRIZADA'))
                .map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {valor === 'TERCEIRIZADA' ? 'Prestador de Serviço' :
                      valor === 'UNIDADE' ? 'Unidade de Atendimento' : valor === 'GALPAO' ? 'Operador de Galpão' : rotulo}
                  </option>
                ))}
              {usuario?.perfil !== 'TERCEIRIZADA' && SECOES_MODELOS.map(secao => (
                <optgroup key={secao.rotulo} label={secao.rotulo}>
                  {secao.modelos.map(tipo => <option key={tipo} value={tipo}>{ROTULO_TIPO_CONTA[tipo]}</option>)}
                </optgroup>
              ))}
            </select>
            {tipoModelo && ORIENTACAO_MODELO[tipoModelo] && <small>{ORIENTACAO_MODELO[tipoModelo]}</small>}
            {form.perfil === 'GALPAO' && <small>Vincule a conta ao galpão em que a pessoa trabalha.</small>}
          </div>
          {cadastroMunicipal && <div className="field">
            <label htmlFor="usuario-ip-fixo">IP Fixo para a Intranet</label>
            <input id="usuario-ip-fixo" value={form.ipFixo} onChange={e => setForm({ ...form, ipFixo: e.target.value })}
              disabled={bloqueado} maxLength={45} autoComplete="off" placeholder="IPv4 ou IPv6" />
            <small>Informe o IP autorizado pela TI da Prefeitura, quando aplicável.</small>
          </div>}
          {form.perfil === 'UNIDADE' && <div className="field">
            <label htmlFor="usuario-tipo-unidade">Atribuição na unidade</label>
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
                <option value="">{dados?.prestadores === null ? 'Não Foi Possível Carregar os Prestadores' : 'Selecione…'}</option>
                {(dados?.prestadores ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}{p.cnpj && ` · CNPJ ${p.cnpj}`}
                  </option>
                ))}
              </select>
              <small>Selecione a razão social e confira o CNPJ. Os contratos serão vinculados à empresa selecionada.</small>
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
          <Link className="btn btn-outline" to="/configuracoes/usuarios/pedidos-acesso">Solicitações de perfil</Link>
          <Link className="btn btn-outline" to="/contratos/prestadores">Empresas prestadoras</Link>
        </div>
      </section>}
      {form.perfil === 'OPERADOR' && (
        <section className="equipamento-secao permissoes-secao" aria-labelledby="usuario-permissoes-titulo">
          <div className="permissoes-cabecalho">
            <h3 id="usuario-permissoes-titulo">Módulos e Funções</h3>
            <span className="permissoes-contagem" role="status">
              {form.permissoes.length === 1 ? '1 permissão selecionada' : `${form.permissoes.length} permissões selecionadas`}
            </span>
          </div>
          <p className="permissoes-apoio">
            Selecione os módulos e marque as funções que o usuário poderá executar.
            Ao desmarcar um módulo, suas funções são removidas da seleção.
          </p>
          {tipoModelo && modeloSelecionado && <div className="actions-row permissoes-atalhos">
            <button type="button" className="btn btn-outline"
              disabled={bloqueado || modeloSelecionado.every(p => form.permissoes.includes(p))}
              onClick={() => adicionarPermissoes(modeloSelecionado)}>
              Adicionar Sugestões de {ROTULO_TIPO_CONTA[tipoModelo]}
            </button>
          </div>}
          <fieldset className="permissoes-modulos" disabled={bloqueado}>
            <legend>Módulos Disponíveis</legend>
            {GRUPOS_PERMISSOES.map(modulo => <label key={modulo.grupo} className="permissoes-opcao permissoes-modulo">
              <input type="checkbox" checked={moduloSelecionado(modulo)}
                onChange={e => alternarModulo(modulo, e.target.checked)} />
              {modulo.grupo === 'Manutenções' ? 'Manutenção' : modulo.grupo}
            </label>)}
          </fieldset>
          {moduloSelecionado(MANUTENCAO) && <section className="permissoes-funcoes" aria-label="Funções de Manutenção">
            <h4>Manutenção</h4>
            <div className="actions-row permissoes-atalhos" role="group" aria-label="Atalhos de Manutenção">
              {FUNCOES_MANUTENCAO.map(({ nome, permissoes }) => (
                <button key={nome} type="button" className="btn btn-outline"
                  disabled={bloqueado || permissoes.every(p => form.permissoes.includes(p))}
                  onClick={() => adicionarPermissoes(permissoes)}>
                  {nome}
                </button>
              ))}
            </div>
            {MODULOS_MANUTENCAO.map(({ grupo, ids }) =>
              linhaPermissoes(MANUTENCAO.grupo, grupo, MANUTENCAO.permissoes.filter(p => ids.includes(p.id))))}
          </section>}
          {OUTROS_MODULOS.filter(moduloSelecionado).map(({ grupo, permissoes }) =>
            linhaPermissoes(grupo, grupo, permissoes))}
        </section>
      )}
    </PaginaCadastro>
  );
}
