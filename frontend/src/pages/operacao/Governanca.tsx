import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useCarga } from '../../hooks/useCarga';
import { formatarDataHora } from '../../utils/format';
import { PERMISSOES_GOVERNANCA, pode, type Permissao } from '../../utils/permissoes';
import './Governanca.css';

const SETORES = { CIVIL: 'Manutenção Civil', EQUIPAMENTO: 'Equipamentos', PATRIMONIO: 'Patrimônio' };
const TIPOS = { OS: 'Ordem de Serviço', COMPRA: 'Compra', BAIXA: 'Baixa Patrimonial', MOVIMENTACAO: 'Movimentação Patrimonial' };
const ETAPAS = {
  ATESTAR: 'Ateste Técnico', VALIDAR: 'Validação de Orçamento e Condições', AUTORIZAR: 'Autorização',
  EXECUTAR: 'Execução Autorizada', VERIFICAR: 'Verificação', PADRONIZAR: 'Padronização', CONCLUIDO: 'Concluído',
};
const EVENTOS = {
  ABRIR: 'Abertura do Caso', DIAGNOSTICO: 'Diagnóstico Técnico · Nemawashi', ATESTAR: 'Ateste Técnico',
  VALIDAR: 'Validação de Orçamento e Condições', AUTORIZAR: 'Autorização', EMITIR_OS: 'Ordem de Serviço Emitida', EXECUTAR: 'Registro Operacional',
  DEVOLVER: 'Devolução para Diagnóstico', REABRIR: 'Reabertura para Nova Rodada',
  VERIFICAR: 'Verificação do Resultado', PADRONIZAR: 'Padronização e Encerramento',
};
const FASES = [
  { letra: 'P', rotulo: 'Planejar', etapas: ['ATESTAR', 'VALIDAR', 'AUTORIZAR'] },
  { letra: 'D', rotulo: 'Executar', etapas: ['EXECUTAR'] },
  { letra: 'C', rotulo: 'Verificar', etapas: ['VERIFICAR'] },
  { letra: 'A', rotulo: 'Padronizar', etapas: ['PADRONIZAR'] },
] as const;
type Setor = keyof typeof SETORES;
type Tipo = keyof typeof TIPOS;
type Acao = keyof typeof EVENTOS;
type Etapa = keyof typeof ETAPAS;
type Evento = { id: string; ordem: number; rodada: number; acao: Acao; atorId: string; atorNome: string; texto: string; criadoEm: string };
type Caso = { id: string; setor: Setor; tipo: Tipo; etapa: Etapa; alvoId: string; referencia: string; titulo: string; unidadeNome: string;
  plano: string; indicador: string; meta: string; prazo: string; rodada: number; revisao: number; criadoEm: string };
type Detalhe = Caso & { eventos: Evento[]; simulacao?: boolean };
type Painel = { simulacao?: boolean; setor: Setor; setores: Setor[]; casos: Caso[]; obrigatoria: boolean; truncado: boolean };

const ACOES: Record<Etapa, [Acao, Permissao][]> = {
  ATESTAR: [['DIAGNOSTICO', 'GOVERNANCA_ATESTAR'], ['ATESTAR', 'GOVERNANCA_ATESTAR']],
  VALIDAR: [['VALIDAR', 'GOVERNANCA_VALIDAR'], ['DEVOLVER', 'GOVERNANCA_VALIDAR']],
  AUTORIZAR: [['AUTORIZAR', 'GOVERNANCA_AUTORIZAR'], ['DEVOLVER', 'GOVERNANCA_AUTORIZAR']],
  EXECUTAR: [['REABRIR', 'GOVERNANCA_GERIR']],
  VERIFICAR: [['VERIFICAR', 'GOVERNANCA_GERIR']],
  PADRONIZAR: [['PADRONIZAR', 'GOVERNANCA_GERIR']],
  CONCLUIDO: [],
};

function caminhoRegistro(caso: Caso) {
  const raiz = caso.tipo === 'OS' ? 'manutencoes' : caso.tipo === 'BAIXA' ? 'inventario' : 'solicitacoes';
  return '/' + raiz + '/' + caso.alvoId;
}

function faseDoCaso(caso: Caso) {
  return FASES.find(fase => (fase.etapas as readonly string[]).includes(caso.etapa))?.letra ?? 'F';
}

const dataLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });
const mesAbertura = (caso: Caso) => dataLocal.format(new Date(caso.criadoEm)).slice(0, 7);
const formatarPrazo = (prazo: string) => prazo.slice(0, 10).split('-').reverse().join('/');

function AbrirCaso({ setor, abrir }: { setor: Setor; abrir: (caso: Caso) => void }) {
  const [tipo, definirTipo] = useState<Tipo>(setor === 'PATRIMONIO' ? 'COMPRA' : 'OS');
  const [erro, definirErro] = useState('');
  const [salvando, definirSalvando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = Object.fromEntries(new FormData(evento.currentTarget));
    definirErro('');
    definirSalvando(true);
    try { abrir(await api.post<Caso>('/governanca', { ...dados, setor, tipo })); }
    catch (falha) { definirErro((falha as Error).message); }
    finally { definirSalvando(false); }
  }

  return <form className="pdca-form" onSubmit={enviar}>
    <div className="pdca-filtros">
      <label className="field">Decisão<select aria-label="Decisão" value={tipo} onChange={e => definirTipo(e.target.value as Tipo)}>
        {(setor === 'PATRIMONIO' ? ['COMPRA', 'BAIXA', 'MOVIMENTACAO'] as const : ['OS'] as const).map(t => <option key={t} value={t}>{TIPOS[t]}</option>)}
      </select></label>
      <label className="field">{tipo === 'BAIXA' ? 'Tombamento' : 'Número do Chamado'}<input name="referencia" required maxLength={120}
        placeholder={tipo === 'OS' ? 'MAN-0001' : tipo === 'BAIXA' ? 'Tombamento do bem' : 'SOL-0001'} /></label>
      <label className="field">Prazo para Verificação<input name="prazo" type="date" required /></label>
    </div>
    <label className="field">Problema e Plano de Ação<textarea name="plano" placeholder="Registre o problema, a ação prevista e os responsáveis." required minLength={3} maxLength={3000} /></label>
    <div className="pdca-filtros">
      <label className="field">Indicador<input name="indicador" placeholder="Ex. dias de indisponibilidade" required minLength={3} maxLength={200} /></label>
      <label className="field">Meta<input name="meta" placeholder="Ex. até dois dias por mês" required maxLength={300} /></label>
    </div>
    {erro && <p role="alert">{erro}</p>}
    <button className="btn btn-primary" disabled={salvando}>Abrir Caso Ringi</button>
  </form>;
}

function CasoSelecionado({ id, fechar, atualizar }: { id: string; fechar: () => void; atualizar: () => void }) {
  const { usuario } = useAuth();
  const { dados: carregado, falha, carregando, recarregar } = useCarga(
    () => api.get<Detalhe>('/governanca/' + id), true, 'Não foi possível carregar o caso.', id);
  const [registrado, definirRegistrado] = useState<Detalhe>();
  const caso = registrado ?? carregado;
  const [acao, definirAcao] = useState<Acao>();
  const [nota, definirNota] = useState('');
  const [erro, definirErro] = useState('');
  const [salvando, definirSalvando] = useState(false);

  async function registrar(evento: FormEvent) {
    evento.preventDefault();
    if (!caso || !acao) return;
    definirSalvando(true);
    definirErro('');
    try {
      const resultado = await api.post<Detalhe>('/governanca/' + id + '/eventos', { acao, texto: nota, revisao: caso.revisao });
      definirRegistrado(resultado);
      definirAcao(undefined);
      definirNota('');
      atualizar();
    } catch (falha) { definirErro((falha as Error).message); }
    finally { definirSalvando(false); }
  }

  const assinaturaNaRodada = caso?.eventos.some(e => e.rodada === caso.rodada && e.atorId === usuario?.id
    && ['ATESTAR', 'VALIDAR', 'AUTORIZAR'].includes(e.acao));
  const acoes = caso && usuario ? ACOES[caso.etapa].filter(([acao, permissao]) =>
    pode(usuario, permissao) && !(acao === 'REABRIR' && caso.eventos.some(e => e.acao === 'EMITIR_OS'))
    && !(assinaturaNaRodada && ['ATESTAR', 'VALIDAR', 'AUTORIZAR'].includes(acao))) : [];
  if (caso?.simulacao && caso.etapa === 'EXECUTAR' && usuario && pode(usuario, 'GOVERNANCA_GERIR')) acoes.unshift(['EXECUTAR', 'GOVERNANCA_GERIR']);
  const acaoDisponivel = acoes.some(([chave]) => chave === acao);

  return <section className="pdca-card pdca-detalhe" aria-label="Detalhes do caso">
    <header><div><h3>{caso ? caso.referencia + ' · ' + caso.titulo : 'Detalhes do Caso'}</h3>
      {caso && <p>{caso.unidadeNome} · {ETAPAS[caso.etapa]} · Rodada {caso.rodada}</p>}</div>
      <button className="btn btn-outline" onClick={fechar}>Fechar Detalhes</button></header>
    {carregando && <p role="status">Carregando histórico…</p>}
    {falha && <p role="alert">{falha}</p>}
    {caso && <>
      <dl className="pdca-dados">
        <div><dt>Plano de Ação</dt><dd>{caso.plano}</dd></div>
        <div><dt>Indicador e Meta</dt><dd>{caso.indicador} · {caso.meta}</dd></div>
        <div><dt>Prazo de Verificação</dt><dd>{formatarPrazo(caso.prazo)}</dd></div>
      </dl>
      {!caso.id.startsWith('pdca-exemplo-') && <Link className="btn btn-outline" to={caminhoRegistro(caso)}>Abrir Registro Vinculado</Link>}
      {caso.etapa === 'EXECUTAR' && <p>A decisão está autorizada. Registre a execução no fluxo do registro vinculado.</p>}
      {!!acoes.length && <form className="pdca-form" onSubmit={registrar}>
        <label className="field">Ação<select aria-label="Ação" value={acaoDisponivel ? acao : ''} onChange={e => definirAcao(e.target.value as Acao)} required>
          <option value="">Selecionar ação</option>
          {acoes.map(([a]) => <option key={a} value={a}>{a === 'EXECUTAR' ? 'Simular Execução' : EVENTOS[a]}</option>)}
        </select></label>
        <label className="field">Registro da Ação<textarea value={nota} onChange={e => definirNota(e.target.value)} required minLength={3} maxLength={3000}
          placeholder={acao === 'VALIDAR' ? 'Informe valor, referência e condições validadas.' : acao === 'VERIFICAR' ? 'Compare o resultado medido com a meta, com a evidência.' : acao === 'PADRONIZAR' ? 'Registre o padrão adotado ou a ação corretiva indicada.' : 'Descreva a decisão e cite as evidências.'} /></label>
        {erro && <p role="alert">{erro} <button type="button" className="btn btn-outline" onClick={() => { definirRegistrado(undefined); definirErro(''); recarregar(); }}>Atualizar Caso</button></p>}
        <button className="btn btn-primary" disabled={salvando || !acaoDisponivel}>Registrar no Histórico</button>
      </form>}
      <h4>Histórico de Decisões</h4>
      <ol className="pdca-historico">{caso.eventos.map(e => <li key={e.id}>
        <strong>{EVENTOS[e.acao]}</strong>
        <small>{e.atorNome} · {formatarDataHora(e.criadoEm)} · Rodada {e.rodada}</small>
        <p>{e.texto}</p>
      </li>)}</ol>
    </>}
  </section>;
}

export function Governanca() {
  const { usuario } = useAuth();
  const acesso = !!usuario && PERMISSOES_GOVERNANCA.some(p => pode(usuario, p));
  const podeGerir = !!usuario && pode(usuario, 'GOVERNANCA_GERIR');
  const [setor, definirSetor] = useState<Setor>();
  const [unidade, definirUnidade] = useState('');
  const [tipo, definirTipo] = useState('');
  const [periodo, definirPeriodo] = useState('');
  const [fase, definirFase] = useState('');
  const [selecionado, selecionar] = useState<string>();
  const [novo, definirNovo] = useState(false);
  const [politicaErro, definirPoliticaErro] = useState('');
  const [alterando, definirAlterando] = useState(false);
  const { dados, falha, carregando, recarregar } = useCarga(
    () => api.get<Painel>('/governanca' + (setor ? '?setor=' + setor : '')),
    acesso, 'Não foi possível carregar a Gestão PDCA.', setor ?? 'inicial');

  if (!acesso) return <Navigate to="/" replace />;
  const casos = dados?.casos ?? [];
  const unidades = [...new Set(casos.map(c => c.unidadeNome))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const porTipo = casos.filter(c => !tipo || c.tipo === tipo);
  const porPeriodo = porTipo.filter(c => !periodo || mesAbertura(c) === periodo);
  const filtrados = porPeriodo.filter(c => !unidade || c.unidadeNome === unidade);
  const hoje = dataLocal.format(new Date());
  const lista = filtrados.filter(c => !fase || faseDoCaso(c) === fase);
  const grupos = [...FASES, { letra: 'F', rotulo: 'Concluídos' }];
  const meses = [...new Set(porTipo.filter(c => !unidade || c.unidadeNome === unidade).map(c => mesAbertura(c)))].sort().slice(-6);
  const volumes = meses.map(mes => porTipo.filter(c => (!unidade || c.unidadeNome === unidade) && mesAbertura(c) === mes).length);
  const escalas = Math.max(1, ...volumes);
  const destaques = unidades.map(nome => ({
    nome, totais: grupos.map(grupo => porPeriodo.filter(c => c.unidadeNome === nome && faseDoCaso(c) === grupo.letra).length),
  })).filter(linha => linha.totais.some(Boolean));
  const maximo = Math.max(1, ...destaques.flatMap(c => c.totais));

  async function politica() {
    if (!dados) return;
    definirPoliticaErro('');
    definirAlterando(true);
    try { await api.patch('/governanca/politica', { setor: dados.setor, obrigatoria: !dados.obrigatoria }); recarregar(); }
    catch (falha) { definirPoliticaErro((falha as Error).message); }
    finally { definirAlterando(false); }
  }

  return <section className="gestao-page pdca-page" aria-labelledby="pdca-titulo">
    <header className="pdca-cabecalho">
      <div><h2 id="pdca-titulo">Gestão PDCA</h2><p>Decisões do Ringi e acompanhamento de resultados por setor.</p></div>
      {podeGerir && dados && <button className="btn btn-primary" aria-expanded={novo} onClick={() => definirNovo(!novo)}>
        {novo ? 'Fechar Formulário' : 'Novo Caso'}
      </button>}
    </header>
    {falha && <p role="alert">{falha} <button className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {carregando && <p role="status">Carregando painel…</p>}
    {selecionado && <CasoSelecionado key={selecionado} id={selecionado} fechar={() => selecionar(undefined)} atualizar={recarregar} />}
    {dados && <>
      <section className="pdca-card">
        <div className="pdca-filtros">
          <label className="field">Setor<select aria-label="Setor" value={dados.setor} onChange={e => {
            definirSetor(e.target.value as Setor); definirUnidade(''); definirTipo(''); definirPeriodo(''); definirFase(''); selecionar(undefined);
          }}>{dados.setores.map(s => <option key={s} value={s}>{SETORES[s]}</option>)}</select></label>
          <label className="field">Unidade<select aria-label="Unidade" value={unidade} onChange={e => definirUnidade(e.target.value)}>
            <option value="">Todas as Unidades</option>{unidades.map(nome => <option key={nome}>{nome}</option>)}
          </select></label>
          <label className="field">Decisão<select aria-label="Decisão" value={tipo} onChange={e => definirTipo(e.target.value)}>
            <option value="">Todas as Decisões</option>{Object.entries(TIPOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select></label>
          <label className="field">Mês de Abertura<input type="month" value={periodo} onChange={e => definirPeriodo(e.target.value)} /></label>
        </div>
        {dados.truncado && <p>Indicadores calculados sobre os 500 casos mais recentes deste setor.</p>}
        {podeGerir && <details className="pdca-politica">
          <summary>Regra de Aprovação do Setor</summary>
          <p>{dados.setor === 'CIVIL' ? 'Ordens de serviço de chamados com prioridade crítica.'
            : dados.setor === 'EQUIPAMENTO' ? 'Ordens de serviço de equipamentos, pois o módulo não classifica o impacto separadamente.'
              : 'Pedidos de compra, baixas, empréstimos, recolhas e cessões de uso.'} Casos vinculados sempre exigem autorização.</p>
          {dados.simulacao && <p>A regra fica registrada no navegador. A execução simulada pode ser feita no próprio caso.</p>}
          <label><input type="checkbox" checked={dados.obrigatoria} disabled={alterando} onChange={() => void politica()} /> Exigir Ringi nessas operações</label>
          {politicaErro && <p role="alert">{politicaErro}</p>}
        </details>}
      </section>
      {novo && podeGerir && <section className="pdca-card"><h3>Planejar Novo Caso</h3>
        <AbrirCaso key={dados.setor} setor={dados.setor} abrir={caso => { selecionar(caso.id); definirNovo(false); recarregar(); }} />
      </section>}
      <div className="pdca-kpis">{grupos.map(grupo => <button type="button" key={grupo.letra} className="pdca-kpi"
        data-fase={grupo.letra} aria-pressed={fase === grupo.letra} onClick={() => definirFase(fase === grupo.letra ? '' : grupo.letra)}>
        <span>{grupo.rotulo}</span><strong>{filtrados.filter(c => faseDoCaso(c) === grupo.letra).length}</strong>
      </button>)}</div>
      <div className="pdca-graficos">
        <section className="pdca-card"><h3>Mapa de Calor por Unidade</h3>
          <p>Casos por fase atual. Selecione uma célula para filtrar a fila.</p>
          {destaques.length ? <div className="pdca-rolagem"><table className="pdca-calor"><thead><tr><th scope="col">Unidade</th>
            {grupos.map(g => <th scope="col" key={g.letra}>{g.rotulo}</th>)}</tr></thead>
            <tbody>{destaques.map(({ nome, totais }) => <tr key={nome}><th scope="row">{nome}</th>
              {totais.map((valor, i) => <td key={grupos[i].letra}><button type="button" className="pdca-celula"
                aria-label={nome + ', ' + grupos[i].rotulo + ', ' + valor + ' casos'} disabled={!valor}
                data-intensidade={Math.ceil(4 * valor / maximo)} aria-pressed={unidade === nome && fase === grupos[i].letra}
                onClick={() => { definirUnidade(nome); definirFase(grupos[i].letra); }}>{valor}</button></td>)}</tr>)}</tbody>
          </table></div> : <p>Nenhum caso no recorte.</p>}
        </section>
        <section className="pdca-card"><h3>Evolução de Aberturas</h3>
          <p>Até seis meses com registros no recorte de unidade e decisão.</p>
          {meses.length ? <ul className="pdca-barras">{meses.map((mes, i) => <li key={mes}>
            <button type="button" aria-pressed={periodo === mes} onClick={() => definirPeriodo(periodo === mes ? '' : mes)}>
              <span>{mes.slice(5) + '/' + mes.slice(0, 4)}</span><span className="pdca-barra" aria-hidden="true">
                <span style={{ width: 100 * volumes[i] / escalas + '%' }} />
              </span><strong>{volumes[i]}</strong></button>
          </li>)}</ul> : <p>Nenhuma abertura registrada.</p>}
        </section>
      </div>
      <section className="pdca-card">
        <header className="pdca-cabecalho"><div><h3>Fila de Decisões</h3><p>{lista.length} caso(s) · {lista.filter(c => c.etapa !== 'CONCLUIDO' && c.prazo.slice(0, 10) < hoje).length} com verificação em atraso</p></div>
          {(unidade || tipo || periodo || fase) && <button className="btn btn-outline" onClick={() => {
            definirUnidade(''); definirTipo(''); definirPeriodo(''); definirFase('');
          }}>Limpar Filtros</button>}
        </header>
        {lista.length ? <div className="pdca-rolagem"><table className="pdca-fila"><thead><tr>
          <th scope="col">Referência</th><th scope="col">Decisão</th><th scope="col">Unidade</th><th scope="col">Etapa Atual</th><th scope="col">Prazo</th>
        </tr></thead><tbody>{lista.map(c => <tr key={c.id}>
          <td><button type="button" className="pdca-link" aria-expanded={selecionado === c.id} onClick={() => {
            selecionar(c.id);
            requestAnimationFrame(() => document.querySelector('.pdca-detalhe')?.scrollIntoView({ block: 'start' }));
          }}>{c.referencia}</button><small>{c.titulo}</small></td>
          <td>{TIPOS[c.tipo]}</td><td>{c.unidadeNome}</td>
          <td><span className="pdca-etapa">{ETAPAS[c.etapa]}</span></td><td>{formatarPrazo(c.prazo)}</td>
        </tr>)}</tbody></table></div> : <p>Nenhum caso corresponde aos filtros.</p>}
      </section>
    </>}
  </section>;
}
