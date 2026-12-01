import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, baixarArquivoProtegido } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { useCarga } from '../hooks/useCarga';
import type { CategoriaCivil, Equipamento, Setor, Unidade } from '../types';
import { caminhoConversa } from '../utils/conversas';
import { codigoManutencao } from '../utils/format';
import './PlanejamentoManutencao.css';

export type TipoProgramacao = 'PREVENTIVA' | 'ALTERACAO_LAYOUT';
const modalidades = { CIVIL: 'Civil', EQUIPAMENTO: 'Equipamentos' } as const;
type Modalidade = keyof typeof modalidades;
function modalidadeValida(valor: string | null): Modalidade | '' {
  return valor === 'CIVIL' || valor === 'EQUIPAMENTO' ? valor : '';
}
function consultaModalidade(modalidade: Modalidade | '') {
  return modalidade ? `?modalidade=${modalidade}` : '';
}

type EquipamentoInstalavel = Pick<Equipamento, 'id' | 'tombamento' | 'descricao'>;

interface Programacao {
  modalidade?: Modalidade | null;
  etapa?: number | null;
  iniciadaEm?: string | null;
  chamadoPreventiva?: { id: string; numero: number; status?: string } | null;
  id: string; titulo: string; observacoes?: string; unidade: { nome: string };
  equipamentoInstalacao?: EquipamentoInstalavel | null;
  setoresLayout?: string[]; servicosLayout?: string[]; processoSei?: string; pbaFormato?: string;
  dataPrevista: string; concluidaEm: string | null;
}
interface Resultado { itens: Programacao[]; total: number; porPagina: number }

export const caminhoCronograma = (tipo: TipoProgramacao) => `/programacoes/${tipo === 'PREVENTIVA' ? 'preventivas' : 'layout'}`;
const titulo = (tipo: TipoProgramacao) => tipo === 'PREVENTIVA' ? 'Cronograma de Preventivas' : 'Cronograma de alterações de layout';
const formatarDia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const TIPOS_CRONOGRAMA = [
  ['ROÇADA', 'Roçada e áreas externas', 'Manutenção de gramados, canteiros e vegetação da unidade.'],
  ['CAIXA_DAGUA', 'Limpeza de caixa d’água', 'Limpeza e higienização periódica dos reservatórios.'],
  ['DEDETIZAÇÃO', 'Dedetização', 'Controle de pragas com registro do serviço e laudo.'],
  ['PREVENTIVA_CIVIL', 'Preventiva civil', 'Inspeções e pequenos reparos prediais programados.'],
  ['CALHAS', 'Calhas e drenagem', 'Limpeza, revisão e correção de calhas e escoamento pluvial.'],
  ['SPLASH_FONTANARIO', 'Splash ou fontanário', 'Limpeza, conservação e funcionamento dos pontos de água.'],
] as const;

export function CronogramaManutencao({ tipo }: { tipo: TipoProgramacao }) {
  const [params, setParams] = useSearchParams();
  const modalidade = modalidadeValida(params.get('modalidade'));
  const programacaoId = params.get('programacaoId');
  const [unidadeId, setUnidadeId] = useState('');
  const [situacao, setSituacao] = useState(programacaoId ? 'todas' : 'abertas');
  const [pagina, setPagina] = useState(1);
  const [atualizar, setAtualizar] = useState(0);
  const [dados, setDados] = useState<Resultado | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [ativando, setAtivando] = useState('');
  const [fase, setFase] = useState<'ESTUDO' | 'AGENDADA'>('ESTUDO');
  const [gravandoAtivacao, setGravandoAtivacao] = useState(false);
  const [concluindo, setConcluindo] = useState<string | null>(null);
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    const filtros = new URLSearchParams({ tipo, situacao, pagina: String(pagina) });
    if (modalidade) filtros.set('modalidade', modalidade);
    if (programacaoId) filtros.set('programacaoId', programacaoId);
    if (unidadeId) filtros.set('unidadeId', unidadeId);
    api.get<Resultado>(`/programacoes-manutencao?${filtros}`)
      .then((valor) => { if (ativo) setDados(valor); })
      .catch((falha: Error) => { if (ativo) setErro(falha.message); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [tipo, modalidade, unidadeId, situacao, pagina, atualizar, programacaoId]);

  async function concluir(id: string) {
    setConcluindo(id);
    setErro('');
    try {
      await api.patch(`/programacoes-manutencao/${id}/concluir`, {});
      if (dados?.itens.length === 1 && pagina > 1) setPagina(pagina - 1);
      else setAtualizar((valor) => valor + 1);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir a programação.');
    } finally {
      setConcluindo(null);
    }
  }

  async function ativar(evento: FormEvent<HTMLFormElement>, id: string) {
    evento.preventDefault();
    setGravandoAtivacao(true);
    setErro('');
    try {
      await api.patch(`/programacoes-manutencao/${id}/ativar`, { fase });
      setAtivando('');
      setAtualizar((valor) => valor + 1);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível ativar a preventiva.');
    } finally {
      setGravandoAtivacao(false);
    }
  }

  async function baixarPba(item: Programacao) {
    try {
      const url = await baixarArquivoProtegido(`/programacoes-manutencao/${item.id}/pba`);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pba.${item.pbaFormato}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o PBA.');
    }
  }

  return <section className="gestao-page" aria-labelledby="titulo-cronograma">
    <header className="page-header">
      <h2 id="titulo-cronograma">{titulo(tipo)}</h2>
      {programacaoId && <Link className="btn btn-outline" to={caminhoCronograma(tipo) + consultaModalidade(modalidade)}>Ver cronograma completo</Link>}
      <Link className="btn btn-primary" to={`${caminhoCronograma(tipo)}/nova${consultaModalidade(modalidade)}`}>{tipo === 'PREVENTIVA' ? 'Nova preventiva' : 'Nova alteração de layout'}</Link>
    </header>
    {tipo === 'PREVENTIVA' && <section className="equipamento-secao cronograma-tipos" aria-label="Tipos de cronograma">
      <div className="unidade-secao-topo"><h3>Tipos de manutenção programada</h3><span>Escolha uma categoria para cadastrar</span></div>
      <div className="cronograma-tipos-grid">{TIPOS_CRONOGRAMA.map(([valor, nome, descricao]) =>
        <Link key={valor} className="cronograma-tipo-card" to={`${caminhoCronograma(tipo)}/nova${modalidade ? `?modalidade=${modalidade}&` : '?'}categoria=${encodeURIComponent(valor)}`}>
          <strong>{nome}</strong><span>{descricao}</span><small>Nova programação →</small>
        </Link>)}
      </div>
    </section>}
    <section className="equipamento-secao planejamento-filtros" aria-label="Filtros do cronograma">
      <div className="field"><label htmlFor="cronograma-unidade">Unidade</label>
        <select id="cronograma-unidade" value={unidadeId} onChange={(evento) => { setPagina(1); setUnidadeId(evento.target.value); }}>
          <option value="">Todas as unidades</option>{unidades.dados?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
        </select></div>
      <div className="field"><label htmlFor="cronograma-modalidade">Modalidade</label>
        <select id="cronograma-modalidade" value={modalidade} onChange={(evento) => {
          setPagina(1);
          const selecionada = modalidadeValida(evento.target.value);
          const novos = new URLSearchParams(params);
          if (selecionada) novos.set('modalidade', selecionada);
          else novos.delete('modalidade');
          setParams(novos);
        }}>
          <option value="">Todas as modalidades</option>
          {Object.entries(modalidades).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
        </select></div>
      <div className="field"><label htmlFor="cronograma-situacao">Situação</label>
        <select id="cronograma-situacao" value={situacao} onChange={(evento) => { setPagina(1); setSituacao(evento.target.value); }}>
          <option value="abertas">Programadas</option><option value="concluidas">Concluídas</option><option value="todas">Todas</option>
        </select></div>
      {unidades.falha && <p role="status">{unidades.falha}</p>}
    </section>
    {carregando && <p role="status">Carregando cronograma…</p>}
    {erro && <p role="alert">{erro} <button className="btn btn-outline" type="button" onClick={() => setAtualizar((valor) => valor + 1)}>Atualizar cronograma</button></p>}
    {!carregando && dados && <>
      {!erro && dados.itens.length === 0 && <p>Nenhuma programação para os filtros selecionados.</p>}
      <div className="planejamento-lista">{dados.itens.map((item) => {
        const podeAtivar = tipo === 'PREVENTIVA' && item.modalidade === 'CIVIL' && !item.iniciadaEm && !item.concluidaEm;
        const confirmando = podeAtivar && ativando === item.id;
        const status = item.concluidaEm ? { valor: 'CONCLUIDA', texto: 'Concluída' }
          : !item.iniciadaEm ? { valor: 'PROGRAMADA', texto: 'Programada' }
          : item.chamadoPreventiva?.status === 'AGUARDANDO_AVALIACAO_TECNICA' ? { valor: 'AGUARDANDO_AVALIACAO_TECNICA', texto: 'Estudo de preventiva' }
          : item.chamadoPreventiva?.status === 'PENDENTE_APROVACAO' ? { valor: 'PENDENTE_APROVACAO', texto: 'Preventiva agendada' }
          : { valor: 'EM_EXECUCAO', texto: 'Ativa' };
        return <article className="equipamento-secao planejamento-item cronograma-cartao" key={item.id}>
        <div className="planejamento-item-topo">
          <div className="cronograma-identificacao">
            <h3>{item.titulo}{item.etapa ? ` · Etapa ${item.etapa}` : ''}</h3>
            <p>{item.unidade.nome} · {item.modalidade ? modalidades[item.modalidade] : 'Modalidade não informada'}</p>
          </div>
          <div className="cronograma-situacao">
            <StatusPill valor={status.valor}>{status.texto}</StatusPill>
            <time dateTime={item.dataPrevista.slice(0, 10)}>{formatarDia(item.dataPrevista)}</time>
          </div>
        </div>
        {!!item.setoresLayout?.length && <p><strong>Setores</strong> · {item.setoresLayout.join(', ')}</p>}
        {!!item.servicosLayout?.length && <p><strong>Serviços</strong> · {item.servicosLayout.join(', ')}</p>}
        {item.processoSei && <p><strong>Processo SEI</strong> · {item.processoSei}</p>}
        {item.equipamentoInstalacao && <p><strong>Instalação de item do Patrimônio</strong> ·{' '}
          <Link to={`/inventario/${item.equipamentoInstalacao.id}`}>{item.equipamentoInstalacao.tombamento} · {item.equipamentoInstalacao.descricao}</Link>
        </p>}
        {item.pbaFormato && <button className="btn btn-outline" type="button" onClick={() => void baixarPba(item)}>Baixar planta ou foto</button>}
        {item.observacoes && <p>{item.observacoes}</p>}
        {item.chamadoPreventiva && <p>
          <Link to={`/manutencoes/${item.chamadoPreventiva.id}`}>{codigoManutencao(item.chamadoPreventiva.numero)}</Link>
          {' · '}<Link to={caminhoConversa('manutencao', item.chamadoPreventiva.id)}>Conversar sobre a preventiva</Link>
        </p>}
        {confirmando ? <form className="planejamento-formulario cronograma-acoes" onSubmit={(evento) => void ativar(evento, item.id)}>
            <label className="field">Situação inicial
              <select value={fase} onChange={(e) => setFase(e.target.value === 'AGENDADA' ? 'AGENDADA' : 'ESTUDO')}>
                <option value="ESTUDO">Estudo de preventiva · avaliação técnica</option>
                <option value="AGENDADA">Preventiva agendada · triagem</option>
              </select>
            </label>
            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={gravandoAtivacao}>Confirmar ativação</button>
              <button type="button" className="btn btn-outline" disabled={gravandoAtivacao} onClick={() => setAtivando('')}>Cancelar</button>
            </div>
          </form> : !item.concluidaEm && <div className="cronograma-acoes cronograma-botoes">
            {podeAtivar && <button type="button" className="btn btn-primary"
              onClick={() => { setAtivando(item.id); setFase('ESTUDO'); }}>Ativar preventiva</button>}
            <button className="btn btn-outline" type="button" disabled={concluindo !== null || gravandoAtivacao}
              onClick={() => void concluir(item.id)}>Marcar como concluída</button>
          </div>}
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

type EquipamentoPreventiva = EquipamentoInstalavel & {
  setor?: { nome: string } | null;
  tipoEquipamento: { categoria?: { nome: string } | null };
};

function EquipamentosDaPreventiva({ unidadeId }: { unidadeId: string }) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<EquipamentoPreventiva[]>(`/programacoes-manutencao/equipamentos-preventiva?unidadeId=${encodeURIComponent(unidadeId)}`),
    Boolean(unidadeId),
    'Não foi possível carregar os equipamentos da unidade.',
  );
  const grupos = new Map<string, EquipamentoPreventiva[]>();
  for (const item of dados ?? []) {
    const categoria = item.tipoEquipamento.categoria?.nome || 'Sem categoria';
    const grupo = grupos.get(categoria);
    if (grupo) grupo.push(item);
    else grupos.set(categoria, [item]);
  }

  return <section className="preventiva-equipamentos" aria-labelledby="preventiva-equipamentos-titulo">
    <h3 id="preventiva-equipamentos-titulo">Equipamentos da unidade</h3>
    {!unidadeId && <p>Selecione uma unidade para consultar o inventário.</p>}
    {carregando && <p role="status">Carregando equipamentos…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {!carregando && !falha && dados && (dados.length ? <>
      <p>{dados.length} {dados.length === 1 ? 'equipamento no inventário' : 'equipamentos no inventário'}. Abra uma categoria para consultar os itens.</p>
      {Array.from(grupos).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([categoria, itens]) => (
        <details key={categoria}>
          <summary>{categoria} <span>({itens.length})</span></summary>
          <ul>{itens.map((item) => <li key={item.id}>
            <strong>{item.descricao}</strong>
            <span>Patrimônio {item.tombamento}{item.setor ? ` · ${item.setor.nome}` : ''}</span>
          </li>)}</ul>
        </details>
      ))}
    </> : <p>Nenhum equipamento encontrado para esta unidade.</p>)}
  </section>;
}

export function NovaProgramacaoManutencao({ tipo }: { tipo: TipoProgramacao }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const modalidadeInicial = modalidadeValida(params.get('modalidade'));
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');
  const layout = tipo === 'ALTERACAO_LAYOUT';
  const equipamentoInicial = layout ? params.get('equipamentoId') ?? '' : '';
  const unidadeInicial = equipamentoInicial ? params.get('unidadeId') ?? '' : '';
  const [form, setForm] = useState({ modalidade: modalidadeInicial, unidadeId: unidadeInicial, titulo: '', etapa: '', dataPrevista: '', observacoes: '' });
  const preventivaCivil = !layout && form.modalidade === 'CIVIL';
  const usaCategoriasCivis = layout || preventivaCivil;
  const preventivaEquipamentos = !layout && form.modalidade === 'EQUIPAMENTO';
  const [setores, setSetores] = useState<Setor[]>([]);
  const [erroSetores, setErroSetores] = useState('');
  const [setoresIds, setSetoresIds] = useState<string[]>([]);
  const [servicosIds, setServicosIds] = useState<string[]>([]);
  const [processoSei, setProcessoSei] = useState('');
  const [vaiInstalar, setVaiInstalar] = useState(Boolean(equipamentoInicial));
  const [equipamentoInstalacaoId, setEquipamentoInstalacaoId] = useState(equipamentoInicial);
  const [equipamentos, setEquipamentos] = useState<EquipamentoInstalavel[]>([]);
  const [buscandoEquipamentos, setBuscandoEquipamentos] = useState(false);
  const [erroEquipamentos, setErroEquipamentos] = useState('');
  const [pba, setPba] = useState<File>();
  const categorias = useCarga(() => api.get<CategoriaCivil[]>('/categorias-civis'), usaCategoriasCivis, 'Não foi possível carregar os tipos de serviço.');

  useEffect(() => {
    if (!usaCategoriasCivis || !form.unidadeId) return;
    let ativo = true;
    api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(form.unidadeId)}`)
      .then((lista) => { if (ativo) setSetores(lista.filter((setor) => setor.ativo && setor.unidadeId === form.unidadeId)); })
      .catch(() => { if (ativo) setErroSetores('Não foi possível carregar os setores da unidade.'); });
    return () => { ativo = false; };
  }, [usaCategoriasCivis, form.unidadeId]);
  useEffect(() => {
    if (!layout || !vaiInstalar || !form.unidadeId) return;
    let ativo = true;
    setBuscandoEquipamentos(true);
    setErroEquipamentos('');
    api.get<EquipamentoInstalavel[]>(`/programacoes-manutencao/equipamentos-instalacao?unidadeId=${encodeURIComponent(form.unidadeId)}`)
      .then((itens) => {
        if (!ativo) return;
        setEquipamentos(itens);
        setEquipamentoInstalacaoId((id) => itens.some((item) => item.id === id) ? id : '');
      })
      .catch(() => { if (ativo) setErroEquipamentos('Não foi possível carregar o inventário da unidade.'); })
      .finally(() => { if (ativo) setBuscandoEquipamentos(false); });
    return () => { ativo = false; };
  }, [layout, vaiInstalar, form.unidadeId]);

  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (gravando) return;
    setGravando(true);
    setErro('');
    try {
      const dados = { ...form, titulo: layout ? form.titulo : preventivaCivil ? 'Preventiva civil' : 'Preventiva de equipamentos', etapa: form.etapa ? Number(form.etapa) : undefined, tipo, ...(usaCategoriasCivis && { setoresIds, servicosIds }), ...(layout && { processoSei,
        ...(vaiInstalar && { equipamentoInstalacaoId }),
      }) };
      if (pba) {
        const corpo = new FormData();
        corpo.set('dados', JSON.stringify(dados));
        corpo.set('pba', pba);
        await api.post('/programacoes-manutencao', corpo);
      } else {
        await api.post('/programacoes-manutencao', dados);
      }
      void navigate(caminhoCronograma(tipo) + consultaModalidade(form.modalidade), { replace: true });
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a programação.');
      setGravando(false);
    }
  }
  return <section className="gestao-page" aria-labelledby="titulo-programacao">
    <header className="page-header"><h2 id="titulo-programacao">{tipo === 'PREVENTIVA' ? 'Nova preventiva' : 'Nova alteração de layout'}</h2></header>
    <form className="equipamento-secao planejamento-formulario" onSubmit={salvar}>
      {layout && <div className="field"><label htmlFor="programacao-titulo">Título</label>
        <input id="programacao-titulo" value={form.titulo} required minLength={3} maxLength={120} onChange={(evento) => setForm({ ...form, titulo: evento.target.value })} /></div>}
      <div className="field"><label htmlFor="programacao-etapa">Etapa</label>
        <select id="programacao-etapa" value={form.etapa} onChange={(e) => setForm({ ...form, etapa: e.target.value })}>
          <option value="">Sem etapa</option>
          {[1, 2, 3, 4].map((etapa) => <option key={etapa} value={etapa}>Etapa {etapa}</option>)}
        </select></div>
      <div className="field"><label htmlFor="programacao-modalidade">Modalidade</label>
        <select id="programacao-modalidade" value={form.modalidade} required onChange={(evento) => setForm({ ...form, modalidade: modalidadeValida(evento.target.value) })}>
          <option value="">Selecione uma modalidade</option>
          {Object.entries(modalidades).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
        </select></div>
      <div className="field"><label htmlFor="programacao-unidade">Unidade</label>
        <select id="programacao-unidade" value={form.unidadeId} required onChange={(evento) => {
          setSetores([]);
          setEquipamentos([]);
          setEquipamentoInstalacaoId('');
          setSetoresIds([]);
          setErroSetores('');
          setForm({ ...form, unidadeId: evento.target.value });
        }}>
          <option value="">{unidades.carregando ? 'Carregando unidades…' : 'Selecione uma unidade'}</option>
          {unidades.dados?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
        </select></div>
      {preventivaEquipamentos &&
        <EquipamentosDaPreventiva key={form.unidadeId} unidadeId={form.unidadeId} />}
      <div className="field"><label htmlFor="programacao-data">Data prevista</label>
        <input id="programacao-data" type="date" required value={form.dataPrevista} onChange={(evento) => setForm({ ...form, dataPrevista: evento.target.value })} /></div>
      {usaCategoriasCivis && <>
        <fieldset>
          <legend>Setores afetados</legend>
          {setores.length === 0 && <p>{erroSetores || (form.unidadeId ? 'Selecione os setores quando disponíveis.' : 'Selecione primeiro a unidade.')}</p>}
          {setores.map((setor) => <label key={setor.id} className="checkbox-linha">
            <input type="checkbox" checked={setoresIds.includes(setor.id)}
              onChange={(e) => setSetoresIds((ids) => e.target.checked ? [...ids, setor.id] : ids.filter((id) => id !== setor.id))} />
            {setor.nome}
          </label>)}
        </fieldset>
        <fieldset>
          <legend>{layout ? 'Categorias de serviço necessárias *' : 'Categorias previstas na preventiva'}</legend>
          {categorias.falha && <p role="alert">{categorias.falha}</p>}
          {categorias.dados?.map((servico) => <label key={servico.id} className="checkbox-linha">
            <input type="checkbox" checked={servicosIds.includes(servico.id)}
              onChange={(e) => setServicosIds((ids) => e.target.checked ? [...ids, servico.id] : ids.filter((id) => id !== servico.id))} />
            {servico.nome}
          </label>)}
        </fieldset>
      </>}
      {layout && <>
        <div className="field"><label htmlFor="programacao-sei">Número do processo SEI *</label>
          <input id="programacao-sei" required value={processoSei} maxLength={80} onChange={(e) => setProcessoSei(e.target.value)} /></div>
        <label className="checkbox-linha">
          <input type="checkbox" checked={vaiInstalar} onChange={(e) => {
            setVaiInstalar(e.target.checked);
            setEquipamentos([]);
            setEquipamentoInstalacaoId('');
          }} />
          Inclui instalação de item já fornecido pelo Patrimônio
        </label>
        {vaiInstalar && <div className="field">
          <label htmlFor="programacao-equipamento">Equipamento do inventário da unidade *</label>
          <select id="programacao-equipamento" value={equipamentoInstalacaoId} required
            disabled={!form.unidadeId || buscandoEquipamentos || Boolean(erroEquipamentos)}
            onChange={(e) => setEquipamentoInstalacaoId(e.target.value)}>
            <option value="">{!form.unidadeId ? 'Selecione a unidade' : buscandoEquipamentos ? 'Carregando equipamentos…'
              : equipamentos.length ? 'Selecione o equipamento' : 'Nenhum equipamento disponível'}</option>
            {equipamentos.map((item) => <option key={item.id} value={item.id}>
              {item.tombamento} · {item.descricao}
            </option>)}
          </select>
          {erroEquipamentos && <p role="alert">{erroEquipamentos}</p>}
        </div>}
        <div className="field"><label htmlFor="programacao-pba">Anexar planta (PBA) ou foto</label>
          <input id="programacao-pba" type="file" accept=".pdf,.jpeg,.jpg,.png,.webp"
            aria-describedby="programacao-pba-ajuda" onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.setCustomValidity(arquivo && arquivo.size > 2 * 1024 * 1024 ? 'O PBA deve ter até 2 MB.' : '');
              e.target.reportValidity();
              setPba(arquivo);
            }} />
          <small id="programacao-pba-ajuda">PDF, JPEG, PNG ou WebP de até 2 MB.</small></div>
      </>}
      <div className="field"><label htmlFor="programacao-observacao">Observações</label>
        <textarea id="programacao-observacao" rows={3} maxLength={2000} value={form.observacoes} onChange={(evento) => setForm({ ...form, observacoes: evento.target.value })} /></div>
      {(erro || unidades.falha) && <p role="alert">{erro || unidades.falha}</p>}
      <div className="actions-row"><Link className="btn btn-outline" to={caminhoCronograma(tipo) + consultaModalidade(modalidadeInicial)}>Cancelar</Link>
        <button className="btn btn-primary" type="submit" disabled={gravando || !form.unidadeId || !form.modalidade || (layout && (!processoSei.trim() || !servicosIds.length || (vaiInstalar && !equipamentoInstalacaoId)))}>Salvar programação</button></div>
    </form>
  </section>;
}
