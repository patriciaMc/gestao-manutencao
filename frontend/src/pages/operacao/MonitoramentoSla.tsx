import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useCarga } from '../../hooks/useCarga';
import { codigoManutencao, formatarDataHora, ROTULO_STATUS_MANUTENCAO } from '../../utils/format';
import { pode } from '../../utils/permissoes';
import { limiteComToleranciaCivil } from '../../utils/slaCivil';
import { StatusPill } from '../../components/StatusPill';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { acessosOperacao } from './acesso';
import './Operacao.css';

type Modalidade = 'CIVIL' | 'EQUIPAMENTO';
type Chamado = {
  id: string; numero: number; titulo: string | null; descricaoProblema: string; status: string; tombamentoReferencia: string | null;
  criadoEm: string; slaCivilVenceEm: string | null; slaEquipamentoVenceEm: string | null; prioridadeCivil: string | null;
  unidade: { nome: string }; contrato?: { prestador: { nome: string } } | null;
};
const ENCERRADOS = ['CONCLUIDA', 'NEGADA', 'ENCERRADA', 'BAIXADO'];
const INDICADORES = {
  todos: 'Chamados', vencido: 'Vencidos', atencao: 'Vencem em até 24 h', em_dia: 'No Prazo',
  sem_prazo: 'Sem Prazo', suspenso: 'Bloqueados', encerrado: 'Encerrados',
} as const;
type Indicador = keyof typeof INDICADORES;
const prazo = (chamado: Chamado) => chamado.slaCivilVenceEm ?? chamado.slaEquipamentoVenceEm;

function indicador(chamado: Chamado, agora: number): Indicador {
  if (ENCERRADOS.includes(chamado.status)) return 'encerrado';
  if (chamado.status === 'BLOQUEADO') return 'suspenso';
  const limite = prazo(chamado);
  if (!limite) return 'sem_prazo';
  if ((chamado.slaCivilVenceEm ? limiteComToleranciaCivil(limite) : Date.parse(limite)) <= agora) return 'vencido';
  return Date.parse(limite) - agora <= 86_400_000 ? 'atencao' : 'em_dia';
}

export function MonitoramentoSla({ tipo }: { tipo: Modalidade }) {
  const { usuario } = useAuth();
  const acesso = acessosOperacao(usuario);
  if (!(tipo === 'CIVIL' ? acesso.civil : acesso.equipamentos)) {
    return <Navigate to={acesso.civil ? '/sla/civil' : acesso.equipamentos ? '/sla/equipamentos' : '/'} replace />;
  }
  return <PainelSla key={tipo} tipo={tipo} podeEditar={tipo === 'EQUIPAMENTO' && pode(usuario, 'MANUTENCAO_TRIAR', 'MANUTENCAO_FISCALIZAR')} />;
}

function PainelSla({ tipo, podeEditar }: { tipo: Modalidade; podeEditar: boolean }) {
  const titulo = tipo === 'CIVIL' ? 'Monitoramento de SLA Civil' : 'Monitoramento de SLA de Equipamentos';
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [selecionado, selecionar] = useState<Indicador>('todos');
  const [unidade, selecionarUnidade] = useState('');
  const [prestador, selecionarPrestador] = useState('');
  const [status, selecionarStatus] = useState('');
  const [edicao, setEdicao] = useState<Chamado>();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [agora, setAgora] = useState(Date.now);
  const chave = `tipo=${tipo}&busca=${encodeURIComponent(termo)}`;
  const { dados, recarregar, carregando, falha } = useCarga(
    () => api.get<{ itens: Chamado[]; total: number }>('/monitoramento-sla?' + chave), true, 'Não foi possível carregar o SLA.', chave,
  );
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(Date.now()), 30000);
    return () => window.clearInterval(relogio);
  }, []);

  const itens = dados?.itens ?? [];
  const unidades = [...new Set(itens.map(item => item.unidade.nome))].sort();
  const prestadores = [...new Set(itens.map(item => item.contrato?.prestador.nome).filter((nome): nome is string => Boolean(nome)))].sort();
  const situacoes = [...new Set(itens.map(item => item.status))];
  const filtrados = itens.filter(c => (!unidade || c.unidade.nome === unidade) && (!prestador || c.contrato?.prestador.nome === prestador) && (!status || c.status === status));
  const contagens = new Map<Indicador, number>();
  for (const c of filtrados) {
    const id = indicador(c, agora);
    contagens.set(id, (contagens.get(id) ?? 0) + 1);
  }
  const visiveis = selecionado === 'todos' ? filtrados : filtrados.filter(c => indicador(c, agora) === selecionado);

  async function salvar(evento: FormEvent<HTMLFormElement>, remover = false) {
    evento.preventDefault();
    if (!edicao) return;
    const valor = new FormData(evento.currentTarget).get('prazo');
    setSalvando(true); setErro('');
    try {
      await api.patch('/monitoramento-sla/' + edicao.id + '/prazo', { prazo: remover || !valor ? null : new Date(String(valor)).toISOString() });
      setEdicao(undefined); recarregar();
    } catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o prazo.'); }
    finally { setSalvando(false); }
  }

  return <section className="gestao-page operacao-page">
    <header className="page-header sla-cabecalho"><h2>{titulo}</h2><div className="actions-row">
      <button type="button" className="btn btn-outline" onClick={recarregar}>Atualizar</button>
      <ExportarRelatorio titulo={titulo} nome={'sla-' + tipo.toLowerCase()} usarCsv desabilitado={!visiveis.length}
        colunas={['Chamado', 'Título', 'Unidade', 'Prestador', 'Andamento', 'SLA', 'Prazo']} obterLinhas={() => visiveis.map(c => [
          codigoManutencao(c.numero), c.titulo, c.unidade.nome, c.contrato?.prestador.nome ?? null,
          ROTULO_STATUS_MANUTENCAO[c.status] ?? c.status, INDICADORES[indicador(c, agora)], prazo(c),
        ])} />
    </div></header>
    <section className="equipamento-secao">
      <form className="sla-filtros" onSubmit={e => { e.preventDefault(); setTermo(busca.trim()); }}>
        <div className="sla-busca">
          <label className="field">Buscar Chamado
            <input type="search" value={busca} onChange={e => setBusca(e.target.value)}
              placeholder="Número, patrimônio, unidade ou prestador" />
          </label>
          <button type="submit" className="btn btn-primary">Buscar</button>
        </div>
        <div className="sla-filtros-selecao">
          <div className="field">
            <label htmlFor="sla-unidade">Unidade</label>
            <select id="sla-unidade" value={unidade} onChange={e => selecionarUnidade(e.target.value)}>
              <option value="">Todas as Unidades</option>{unidades.map(nome => <option key={nome}>{nome}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sla-prestador">Prestador</label>
            <select id="sla-prestador" value={prestador} onChange={e => selecionarPrestador(e.target.value)}>
              <option value="">Todos os Prestadores</option>{prestadores.map(nome => <option key={nome}>{nome}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sla-status">Andamento</label>
            <select id="sla-status" value={status} onChange={e => selecionarStatus(e.target.value)}>
              <option value="">Todos os Andamentos</option>{situacoes.map(id => <option key={id} value={id}>{ROTULO_STATUS_MANUTENCAO[id] ?? id}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => {
            setBusca(''); setTermo(''); selecionar('todos'); selecionarStatus(''); selecionarPrestador(''); selecionarUnidade('');
          }}>Limpar Filtros</button>
        </div>
      </form>
    </section>
    <div className="operacao-kpis" aria-label="Indicadores de SLA">
      {(Object.keys(INDICADORES) as Indicador[]).map(id => <button key={id} type="button" className="btn btn-outline"
        data-alerta={id} aria-pressed={selecionado === id} onClick={() => selecionar(id)}>
        {INDICADORES[id]}<strong>{carregando ? '—' : id === 'todos' ? filtrados.length : contagens.get(id) ?? 0}</strong>
      </button>)}
    </div>
    <section className="equipamento-secao">
      {falha && <p role="alert">{falha}</p>}
      {dados && dados.total > itens.length && <p role="status">Mostrando os 500 chamados mais recentes. Refine a busca para consultar os demais.</p>}
      {visiveis.length === 0 && <p>{carregando ? 'Carregando chamados…' : 'Nenhum chamado na seleção.'}</p>}
      {visiveis.length > 0 && <div className="operacao-tabela"><table className="table">
        <thead><tr><th>Chamado</th><th>Unidade e Prestador</th><th>Andamento</th><th>SLA e Prazo</th>{podeEditar && <th>Ação</th>}</tr></thead>
        <tbody>{visiveis.map(c => <tr key={c.id}>
          <td><Link to={'/manutencoes/' + c.id}>{codigoManutencao(c.numero)}</Link><small>{c.titulo || c.descricaoProblema}</small></td>
          <td>{c.unidade.nome}<small>{c.contrato?.prestador.nome}</small></td>
          <td><StatusPill valor={c.status}>{ROTULO_STATUS_MANUTENCAO[c.status] ?? c.status}</StatusPill></td>
          <td>{INDICADORES[indicador(c, agora)]}{prazo(c) && <small>{formatarDataHora(prazo(c))}</small>}</td>
          {podeEditar && <td>{!ENCERRADOS.includes(c.status) && <button type="button" className="btn btn-outline" onClick={() => {
            setErro(''); setEdicao(c);
          }}>Definir Prazo</button>}</td>}
        </tr>)}</tbody></table></div>}
    </section>
    {edicao && <section className="equipamento-secao">
      <h3>Prazo de {codigoManutencao(edicao.numero)}</h3>
      <form className="operacao-form" key={edicao.id} onSubmit={evento => void salvar(evento)}>
        <label className="field">Data e Hora Limite<input type="datetime-local" name="prazo" required defaultValue={edicao.slaEquipamentoVenceEm
          ? new Date(Date.parse(edicao.slaEquipamentoVenceEm) - new Date(edicao.slaEquipamentoVenceEm).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''} /></label>
        {erro && <p role="alert">{erro}</p>}
        <div className="actions-row"><button className="btn btn-outline" type="button" onClick={() => setEdicao(undefined)}>Cancelar</button>
          <button className="btn btn-primary" disabled={salvando}>Salvar Prazo</button></div>
      </form>
    </section>}
  </section>;
}
