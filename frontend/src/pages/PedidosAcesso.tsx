import './PedidosAcesso.css';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { PaginaCadastro } from '../components/PaginaCadastro';
import { useCarga } from '../hooks/useCarga';
import { formatarDataHora } from '../utils/format';

const ROTULOS = { unidade: 'Unidade', empresa: 'Empresa Prestadora', contrato: 'Número do Contrato', galpao: 'Galpão' };
type Campo = keyof typeof ROTULOS;
type Catalogo = { area: string; funcoes: Array<{ id: string; nome: string; campos: Campo[] }> };
const SITUACOES = { PENDENTE: 'Pendente', ATENDIDA: 'Atendida', RECUSADA: 'Recusada' };
const CORES_SITUACAO = { PENDENTE: 'PENDENTE_APROVACAO', ATENDIDA: 'CONCLUIDA', RECUSADA: 'NEGADA' };
type Pedido = Partial<Record<Campo, string | null>> & {
  id: string; funcao: string; justificativa: string; situacao: keyof typeof SITUACOES; criadoEm: string;
  devolutiva?: string | null; usuario?: { id: string; nome: string; email: string; matricula: string };
};
type Fila = { catalogo: Catalogo[]; pedidos: Pedido[]; mais?: boolean };

function nomeFuncao(catalogo: Catalogo[], id: string) {
  for (const grupo of catalogo) {
    const funcao = grupo.funcoes.find((item) => item.id === id);
    if (funcao) return grupo.area === funcao.nome ? grupo.area : `${grupo.area} · ${funcao.nome}`;
  }
  return id;
}

export function SolicitarPerfil() {
  const navegar = useNavigate();
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Fila>('/pedidos-acesso'), true, 'Não foi possível carregar as solicitações.',
  );
  const [area, setArea] = useState('');
  const [funcao, setFuncao] = useState('');
  const [vinculos, setVinculos] = useState<Partial<Record<Campo, string>>>({});
  const [justificativa, setJustificativa] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const grupo = dados?.catalogo.find((item) => item.area === area);
  const campos = grupo?.funcoes.find((item) => item.id === funcao)?.campos ?? [];

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!funcao || enviando) return;
    setEnviando(true);
    setEnviado(false);
    try {
      const pedido = Object.fromEntries(campos.map((chave) => [chave, vinculos[chave]?.trim()]));
      await api.post('/pedidos-acesso', { funcao, justificativa: justificativa.trim(), ...pedido });
      setArea('');
      setFuncao('');
      setVinculos({});
      setJustificativa('');
      setEnviado(true);
      recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível enviar a solicitação.');
    } finally {
      setEnviando(false);
    }
  }

  return <PaginaCadastro id="solicitar-perfil" titulo="Solicitar Perfil de Acesso" formId="pedido-acesso-form"
    onCancelar={() => navegar('/')} desabilitarSalvar={!funcao || justificativa.trim().length < 5 || campos.some((chave) => !vinculos[chave]?.trim())}
    enviando={enviando} erro={erro} aoExibirErro={() => setErro(null)} carregando={carregando} falha={falha}
    rotuloSalvar="Enviar Solicitação" onEnviar={(evento) => void enviar(evento)}
    acoesExtras={falha && <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button>}
    aposFormulario={dados && <section className="equipamento-secao pedido-acesso-historico" aria-labelledby="pedido-acesso-historico-titulo">
      <h3 id="pedido-acesso-historico-titulo">Minhas Solicitações</h3>
      {enviado && <p role="status">Solicitação enviada para análise.</p>}
      {!dados.pedidos.length && <p>Nenhuma solicitação registrada.</p>}
      {dados.pedidos.map((pedido) => <details key={pedido.id}>
        <summary>
          <strong>{nomeFuncao(dados.catalogo, pedido.funcao)}</strong>
          <span className="pedido-acesso-historico-meta">
            <StatusPill valor={CORES_SITUACAO[pedido.situacao]}>{SITUACOES[pedido.situacao]}</StatusPill>
            <time dateTime={pedido.criadoEm}>{formatarDataHora(pedido.criadoEm)}</time>
          </span>
        </summary>
        <DadosPedido pedido={pedido} />
      </details>)}
    </section>}>
    {dados && <fieldset className="equipamento-secao pedido-acesso-form" disabled={enviando}>
      <h3>Dados da Solicitação</h3>
      <div className="pedido-acesso-campos">
        <label className="field">Área
          <select required value={area} onChange={(evento) => {
            const escolhida = dados.catalogo.find((item) => item.area === evento.target.value);
            setArea(evento.target.value);
            setFuncao(escolhida?.funcoes.length === 1 ? escolhida.funcoes[0].id : '');
            setVinculos({});
          }}>
            <option value="">Selecione a Área</option>
            {dados.catalogo.map(({ area }) => <option key={area} value={area}>{area}</option>)}
          </select>
        </label>
        <label className="field">Perfil Solicitado
          <select required disabled={!grupo} value={funcao} onChange={(evento) => setFuncao(evento.target.value)}>
            <option value="">{grupo ? 'Selecione o Perfil' : 'Selecione a Área Primeiro'}</option>
            {grupo?.funcoes.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        {campos.map((chave) => <label key={chave} className="field">{ROTULOS[chave]}
          <input required maxLength={160} value={vinculos[chave] ?? ''}
            onChange={(evento) => setVinculos((atual) => ({ ...atual, [chave]: evento.target.value }))} />
        </label>)}
        <label className="field pedido-acesso-justificativa">Justificativa
          <textarea required rows={4} minLength={5} maxLength={1500} value={justificativa}
            onChange={(evento) => setJustificativa(evento.target.value)} />
        </label>
      </div>
    </fieldset>}

  </PaginaCadastro>;
}

function DadosPedido({ pedido }: { pedido: Pedido }) {
  return <dl className="equipamento-dados equipamento-dados--lateral">
    {pedido.usuario && <div><dt>Solicitante</dt><dd>{pedido.usuario.nome} · {pedido.usuario.email} · {pedido.usuario.matricula}</dd></div>}
    {(Object.keys(ROTULOS) as Campo[]).filter((chave) => pedido[chave]).map((chave) => (
      <div key={chave}><dt>{ROTULOS[chave]}</dt><dd>{pedido[chave]}</dd></div>
    ))}
    <div><dt>Justificativa</dt><dd className="avaliacao-texto">{pedido.justificativa}</dd></div>
    {pedido.devolutiva && <div><dt>Devolutiva</dt><dd className="avaliacao-texto">{pedido.devolutiva}</dd></div>}
  </dl>;
}

function DecidirPedido({ pedido, atualizar }: { pedido: Pedido; atualizar: () => void }) {
  const [devolutiva, setDevolutiva] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  async function decidir(situacao: 'ATENDIDA' | 'RECUSADA') {
    if (salvando || devolutiva.trim().length < 5) return;
    setSalvando(true);
    setErro('');
    try {
      await api.patch(`/pedidos-acesso/administracao/${pedido.id}`, { situacao, devolutiva: devolutiva.trim() });
      atualizar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível registrar a decisão.');
    } finally {
      setSalvando(false);
    }
  }
  return <>
    {pedido.usuario && <p><Link to={`/configuracoes/usuarios/${pedido.usuario.id}`}>Abrir Cadastro do Usuário</Link> para atribuir o perfil aprovado.</p>}
    <label className="field">Devolutiva
      <textarea rows={2} maxLength={1000} value={devolutiva} onChange={(evento) => setDevolutiva(evento.target.value)} />
    </label>
    {erro && <p role="alert">{erro}</p>}
    <div className="actions-row">
      <button className="btn btn-primary" type="button" disabled={salvando || devolutiva.trim().length < 5}
        onClick={() => void decidir('ATENDIDA')}>Marcar Como Atendida</button>
      <button className="btn btn-outline" type="button" disabled={salvando || devolutiva.trim().length < 5}
        onClick={() => void decidir('RECUSADA')}>Recusar Solicitação</button>
    </div>
  </>;
}

export function AdministrarPedidosAcesso() {
  const [pagina, setPagina] = useState(1);
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Fila>(`/pedidos-acesso/administracao?pagina=${pagina}`), true, 'Não foi possível carregar a fila.',
  );
  function mudarPagina(nova: number) {
    setPagina(nova);
    recarregar();
  }

  return <section className="gestao-page" aria-labelledby="pedidos-acesso-titulo">
    <header className="page-header">
      <h2 id="pedidos-acesso-titulo">Solicitações de Perfil</h2>
      <Link className="btn btn-outline" to="/configuracoes/usuarios">Voltar para Usuários</Link>
    </header>
    {carregando && <p role="status">Carregando solicitações…</p>}
    {falha && <div role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></div>}
    {!carregando && !falha && dados && <section className="equipamento-secao">
      {!dados.pedidos.length && <p>Nenhuma solicitação nesta página.</p>}
      {dados.pedidos.map((pedido) => <details key={pedido.id}>
        <summary>{pedido.usuario?.nome} · {nomeFuncao(dados.catalogo, pedido.funcao)} · {SITUACOES[pedido.situacao]} · {formatarDataHora(pedido.criadoEm)}</summary>
        <DadosPedido pedido={pedido} />
        {pedido.situacao === 'PENDENTE' && <DecidirPedido pedido={pedido} atualizar={recarregar} />}
      </details>)}
      {(pagina > 1 || dados.mais) && <div className="actions-row">
        <button type="button" className="btn btn-outline" disabled={pagina < 2} onClick={() => mudarPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina}</span>
        <button type="button" className="btn btn-outline" disabled={!dados.mais} onClick={() => mudarPagina(pagina + 1)}>Próxima</button>
      </div>}
    </section>}
  </section>;
}
