import { NumeroChamado } from '../components/NumeroChamado';
import { EmitirVistoria } from './gestao-unidade/VistoriaUnidade';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { useCarga } from '../hooks/useCarga';
import type { Manutencao, Unidade } from '../types';
import { codigoManutencao, formatarDataHora, statusManutencaoExibido } from '../utils/format';
import './PlanejamentoManutencao.css';
import { AnotacoesChamado } from '../components/AnotacoesChamado';

type Visao = 'fila' | 'agenda';
type Chamado = Pick<Manutencao, 'id' | 'numero' | 'tipo' | 'titulo' | 'descricaoProblema' | 'status' | 'criadoEm' | 'unidade' | 'parecerTecnico' | 'parecerVistoria'> & {
  vistoriaAgendadaEm: string | null;
  vistoriaResponsavel: string | null;
};
interface Resultado { itens: Chamado[]; total: number; porPagina: number }

const titulacao: Record<Visao, string> = {
  fila: 'Avaliação Técnica', agenda: 'Agenda de Visitas',
};

function valoresDataLocal(iso: string | null) {
  if (!iso) return '';
  const data = new Date(iso);
  return new Date(data.getTime() - data.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function Agendamento({ chamado, aoGravar }: { chamado: Chamado; aoGravar: () => void }) {
  const [data, setData] = useState(valoresDataLocal(chamado.vistoriaAgendadaEm));
  const [responsavel, setResponsavel] = useState(chamado.vistoriaResponsavel ?? '');
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (gravando) return;
    setGravando(true);
    setErro('');
    try {
      await api.patch(`/avaliacao-tecnica/${chamado.id}/visita`, { dataHora: new Date(data).toISOString(), responsavel });
      aoGravar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível agendar a visita.');
    } finally {
      setGravando(false);
    }
  }
  return <form className="planejamento-formulario planejamento-filtros" onSubmit={salvar}>
    <div className="field"><label htmlFor={`visita-${chamado.id}`}>Data e Hora da Visita</label>
      <input id={`visita-${chamado.id}`} type="datetime-local" required value={data} onChange={(evento) => setData(evento.target.value)} /></div>
    <div className="field"><label htmlFor={`responsavel-${chamado.id}`}>Responsável pela Visita</label>
      <input id={`responsavel-${chamado.id}`} maxLength={120} value={responsavel} onChange={(evento) => setResponsavel(evento.target.value)} /></div>
    <button className="btn btn-outline" disabled={gravando} type="submit">{chamado.vistoriaAgendadaEm ? 'Reagendar' : 'Agendar Visita'}</button>
    {erro && <span role="alert">{erro}</span>}
  </form>;
}

export function AvaliacaoTecnicaFila({ visao }: { visao: Visao }) {
  const [params] = useSearchParams();
  const tipo = params.get('tipo');
  const modalidade = tipo === 'CIVIL' || tipo === 'EQUIPAMENTO' ? tipo : '';
  return <ListaAvaliacaoTecnica key={modalidade} visao={visao} modalidade={modalidade} />;
}

function ListaAvaliacaoTecnica({ visao, modalidade }: { visao: Visao; modalidade: Manutencao['tipo'] | '' }) {
  const [filtros, setFiltros] = useState({ busca: '', unidadeId: '', tipo: modalidade as string, data: '', situacao: 'pendentes' });
  const [pagina, setPagina] = useState(1);
  const [atualizacao, setAtualizacao] = useState(0);
  const [dados, setDados] = useState<Resultado | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    const params = new URLSearchParams({ visao, pagina: String(pagina) });
    for (const campo of ['busca', 'unidadeId', 'tipo'] as const) {
      if (filtros[campo].trim()) params.set(campo, filtros[campo].trim());
    }
    if (visao === 'agenda') {
      params.set('situacao', filtros.situacao);
      if (filtros.data && filtros.situacao !== 'sem-data') {
        const inicio = new Date(`${filtros.data}T00:00:00`);
        const fim = new Date(inicio);
        fim.setDate(fim.getDate() + 1);
        params.set('diaInicio', inicio.toISOString());
        params.set('diaFim', fim.toISOString());
      }
    }
    const timer = window.setTimeout(() => {
      api.get<Resultado>(`/avaliacao-tecnica?${params}`)
        .then((valor) => { if (ativo) setDados(valor); })
        .catch((falha: Error) => { if (ativo) setErro(falha.message); })
        .finally(() => { if (ativo) setCarregando(false); });
    }, 180);
    return () => { ativo = false; window.clearTimeout(timer); };
  }, [visao, pagina, filtros, atualizacao]);

  function filtrar(campo: keyof typeof filtros, valor: string) {
    setPagina(1);
    setFiltros((atual) => ({ ...atual, [campo]: valor }));
  }
  const recarregar = () => setAtualizacao((valor) => valor + 1);

  return <section className="gestao-page" aria-labelledby="titulo-avaliacao">
    <header className="page-header"><h2 id="titulo-avaliacao">{titulacao[visao]}{modalidade && (modalidade === 'CIVIL' ? ' · Civil' : ' · Equipamentos')}</h2>{filtros.unidadeId && <EmitirVistoria rota={`/unidades/${encodeURIComponent(filtros.unidadeId)}/gestao`} contexto={titulacao[visao]} />}</header>
    <section className="equipamento-secao planejamento-filtros" aria-label="Filtros da avaliação técnica">
      <div className="field"><label htmlFor="avaliacao-busca">Buscar Chamado</label>
        <input id="avaliacao-busca" placeholder="Número MAN, unidade ou categoria" value={filtros.busca} maxLength={120} onChange={(evento) => filtrar('busca', evento.target.value)} /></div>
      <div className="field"><label htmlFor="avaliacao-unidade">Unidade</label>
        <select id="avaliacao-unidade" value={filtros.unidadeId} onChange={(evento) => filtrar('unidadeId', evento.target.value)}>
          <option value="">Todas as Unidades</option>
          {unidades.dados?.map((unidade) => <option value={unidade.id} key={unidade.id}>{unidade.nome}</option>)}
        </select></div>
      {!modalidade && <div className="field"><label htmlFor="avaliacao-tipo">Modalidade</label>
        <select id="avaliacao-tipo" value={filtros.tipo} onChange={(evento) => filtrar('tipo', evento.target.value)}>
          <option value="">Todas</option><option value="CIVIL">Civil</option><option value="EQUIPAMENTO">Equipamentos</option>
        </select></div>}
      {visao === 'agenda' && <>
        <div className="field"><label htmlFor="agenda-data">Data Prevista</label>
          <input id="agenda-data" type="date" value={filtros.data} disabled={filtros.situacao === 'sem-data'}
            onChange={(evento) => filtrar('data', evento.target.value)} /></div>
        <div className="field"><label htmlFor="agenda-situacao">Situação</label>
          <select id="agenda-situacao" value={filtros.situacao} onChange={(evento) => filtrar('situacao', evento.target.value)}>
            <option value="pendentes">Necessita Visita</option><option value="sem-data">Sem Data Agendada</option>
            <option value="agendadas">Agendadas</option><option value="realizadas">Realizadas</option>
          </select></div>
      </>}
      {unidades.falha && <p role="status">{unidades.falha}</p>}
    </section>
    {carregando && <p role="status">Carregando chamados…</p>}
    {erro && <p role="alert">{erro} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {!carregando && !erro && dados && <>
      {visao === 'agenda' && <h3 className="planejamento-subtitulo">{filtros.situacao === 'realizadas' ? 'Visitas Realizadas' : 'Chamados que Precisam de Visita'}</h3>}
      {dados.itens.length === 0 && <p>Nenhum chamado para os filtros selecionados.</p>}
      <div className="planejamento-lista">{dados.itens.map((chamado) => {
        const situacao = statusManutencaoExibido(chamado);
        const numero = codigoManutencao(chamado.numero);
        return <article className="equipamento-secao planejamento-item" key={chamado.id}>
          <div className="planejamento-item-topo">
            <h3><Link to={`/manutencoes/${chamado.id}`}><NumeroChamado codigo={numero} /> · {chamado.titulo || chamado.descricaoProblema}</Link></h3>
            <StatusPill valor={situacao.valor}>{situacao.texto}</StatusPill>
          </div>
          <p>{chamado.unidade.nome} · {chamado.tipo === 'CIVIL' ? 'Civil' : 'Equipamentos'}</p>
          {visao === 'agenda' && <>
            <p>{chamado.vistoriaAgendadaEm ? formatarDataHora(chamado.vistoriaAgendadaEm) : 'Sem data agendada'}{chamado.vistoriaResponsavel ? ` · ${chamado.vistoriaResponsavel}` : ''}</p>
            {chamado.status === 'AGUARDANDO_VISTORIA' && <Agendamento chamado={chamado} aoGravar={recarregar} />}
            {chamado.parecerVistoria && <p><strong>Parecer da Vistoria</strong><br />{chamado.parecerVistoria}</p>}
            <AnotacoesChamado chamadoId={chamado.id} />
          </>}
        </article>;
      })}</div>
      {dados.total > dados.porPagina && <div className="planejamento-paginacao">
        <button className="btn btn-outline" type="button" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina} de {Math.ceil(dados.total / dados.porPagina)}</span>
        <button className="btn btn-outline" type="button" disabled={pagina * dados.porPagina >= dados.total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>}
    </>}
  </section>;
}
