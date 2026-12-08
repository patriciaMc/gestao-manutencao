import { useEffect, useMemo, useState, type FormEvent, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { useCarga } from '../../hooks/useCarga';
import type { RelatorioManutencoes, Unidade } from '../../types';
import { formatarMoeda, ROTULO_TIPO_UNIDADE } from '../../utils/format';
import {
  agruparRegistros, DIMENSOES, evolucaoMensal, nomeDoGrupo, normalizarBusca, registroBem, registroChamado, SLA,
  type BemGerencial, type Dimensao, type GrupoGerencial, type ModalidadeMapa, type RegistroGerencial,
} from './dadosGerenciaisUnidade';
import './PainelGerencialUnidade.css';

const formatarNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format;
const formatarPrazo = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const formatoData = (data: string | null) => data ? data.split('-').reverse().join('/') : null;
const mostrarPrazo = (prazo: string | null) => prazo ? formatarPrazo.format(new Date(prazo)) : null;
const POR_PAGINA = 20;
const PERIODO_VAZIO = { inicio: '', fim: '' };
type Metric = 'quantidade' | 'centavos';
type Visao = 'painel' | 'comparacao' | 'registros';
type Filtros = Partial<Record<Dimensao, string>>;

function Grafico({ titulo, dados, dimensao, metrica, selecionado, filtrar, colunas = false }: {
  titulo: string; dados: GrupoGerencial[]; dimensao: Dimensao; metrica: Metric; selecionado?: string;
  filtrar: (dimensao: Dimensao, nome: string) => void; colunas?: boolean;
}) {
  const maximo = dados.reduce((maior, grupo) => Math.max(maior, grupo[metrica]), 1);
  return <section className="gerencial-grafico" aria-label={titulo}>
    <h5>{titulo}</h5>
    {(!dados.length || (metrica === 'centavos' && !dados.some((grupo) => grupo.comValor))) ? <p>Sem dados para este gráfico.</p>
      : <ul className={colunas ? 'gerencial-colunas' : 'gerencial-barras'}>
        {dados.map((grupo) => {
          const nome = nomeDoGrupo(dimensao, grupo.nome);
          const valor = metrica === 'quantidade' ? formatarNumero(grupo.quantidade)
            : grupo.comValor ? formatarMoeda(grupo.centavos / 100) : '—';
          return <li key={grupo.nome}><button type="button" aria-pressed={selecionado === grupo.nome}
            disabled={!grupo.quantidade} onClick={() => filtrar(dimensao, grupo.nome)}>
            <span className="gerencial-grafico-nome">{nome}</span><strong>{valor}</strong>
            <span className="gerencial-trilho" aria-hidden="true">
              <span style={{ [colunas ? 'height' : 'width']: `${100 * Math.max(0, grupo[metrica]) / maximo}%` }} />
            </span>
          </button></li>;
        })}
      </ul>}
  </section>;
}

export function PainelGerencialUnidade({ unidade, modalidade, tituloRef, fechar }: {
  unidade: Unidade; modalidade?: ModalidadeMapa; tituloRef: RefObject<HTMLHeadingElement>; fechar: () => void;
}) {
  const [visao, mostrar] = useState<Visao>('painel');
  const [filtros, definirFiltros] = useState<Filtros>({});
  const [busca, buscar] = useState('');
  const [buscaServidor, buscarNoServidor] = useState('');
  const [periodo, definirPeriodo] = useState(PERIODO_VAZIO);
  const [rascunho, preencherPeriodo] = useState(PERIODO_VAZIO);
  const [dimensao, agruparPor] = useState<Dimensao>('categoria');
  const [metrica, medir] = useState<Metric>('quantidade');
  const [pagina, paginar] = useState(1);
  const [agora, atualizarAgora] = useState(Date.now);

  useEffect(() => {
    if (!modalidade) return;
    const intervalo = window.setInterval(() => atualizarAgora(Date.now()), 30000);
    return () => window.clearInterval(intervalo);
  }, [modalidade]);

  const params = new URLSearchParams({ unidadeId: unidade.id });
  if (modalidade) {
    params.set('tipoManutencao', modalidade);
    params.set('exportar', 'true');
    if (periodo.inicio) params.set('dataInicio', periodo.inicio + 'T00:00:00-03:00');
    if (periodo.fim) params.set('dataFim', periodo.fim + 'T23:59:59.999-03:00');
  } else if (buscaServidor) params.set('busca', buscaServidor);
  const rota = (modalidade ? '/relatorios/manutencoes?' : '/equipamentos/relatorio-unidade?') + params;
  const carga = useCarga(async () => {
    if (modalidade) {
      const { itens, truncado } = await api.get<RelatorioManutencoes>(rota);
      return { chamados: itens, bens: [], truncado };
    }
    const { itens, truncado } = await api.get<{ itens: BemGerencial[]; truncado: boolean }>(rota);
    return { chamados: [], bens: itens, truncado };
  }, true, 'Não foi possível carregar os dados da unidade.', rota);

  const itens = useMemo(() => modalidade ? carga.dados?.chamados.map((item) => registroChamado(item, agora)) ?? []
    : carga.dados?.bens.map(registroBem) ?? [], [carga.dados, modalidade, agora]);
  const dimensoes: Dimensao[] = modalidade === 'CIVIL' ? ['categoria', 'setor', 'prestador', 'contrato', 'status', 'sla', 'periodo']
    : modalidade ? ['categoria', 'tipo', 'setor', 'prestador', 'contrato', 'status', 'sla', 'periodo']
      : ['categoria', 'tipo', 'setor', 'status', 'conservacao', 'origem', 'periodo'];
  const termo = normalizarBusca(busca);
  const procurados = termo ? itens.filter((item) =>
    normalizarBusca([item.codigo, item.descricao, item.tombamento, ...Object.values(item.dimensoes)].join(' ')).includes(termo)) : itens;
  const filtrosAtivos = Object.entries(filtros) as [Dimensao, string][];
  const filtrarRegistros = (ignorar?: Dimensao) => procurados.filter((item) =>
    filtrosAtivos.every(([campo, valor]) => campo === ignorar || item.dimensoes[campo] === valor));
  const selecionados = filtrarRegistros();
  const opcoes = (campo: Dimensao) => [...new Set(itens.map((item) => item.dimensoes[campo]).filter((v): v is string => Boolean(v)))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const ordenar = (grupos: GrupoGerencial[]) => grupos.sort((a, b) => b[metrica] - a[metrica] || a.nome.localeCompare(b.nome, 'pt-BR'));
  const comparar = ordenar(agruparRegistros(selecionados, dimensao));
  const totais = selecionados.reduce((acc, item) => {
    if (item.valor != null) {
      acc.comValor++;
      acc.centavos += Math.round(item.valor * 100);
    }
    if (item.duracaoDias != null) {
      acc.comDuracao++;
      acc.dias += item.duracaoDias;
    }
    if (item.aberto) acc.abertos++;
    if (item.concluido) acc.concluidos++;
    return acc;
  }, { centavos: 0, comValor: 0, dias: 0, comDuracao: 0, abertos: 0, concluidos: 0 });
  const faltaValores = selecionados.length - totais.comValor;
  const percentual = (valor: number) => selecionados.length ? `${formatarNumero(100 * valor / selecionados.length)}%` : '—';
  const qtd = (campo: Dimensao, condicao: string) => selecionados.filter((item) => item.dimensoes[campo] === condicao).length;
  const rotuloValor = modalidade ? 'Custo Final Registrado' : 'Valor de Aquisição';
  const universo = modalidade ? 'Chamados' : 'Bens';
  const escopo = modalidade === 'CIVIL' ? 'Manutenção Civil' : modalidade ? 'Manutenção de Equipamentos' : 'Inventário Patrimonial';
  const identificacao = [
    unidade.nome + ' · ' + escopo,
    modalidade ? `Abertura dos Chamados · ${formatoData(periodo.inicio) ?? 'Sem início definido'} a ${formatoData(periodo.fim) ?? 'Sem fim definido'}`
      : 'Bens da unidade proprietária · Valor de aquisição registrado',
    ...(busca ? ['Busca · ' + busca] : []),
    ...filtrosAtivos.map(([campo, valor]) => DIMENSOES[campo] + ' · ' + nomeDoGrupo(campo, valor)),
  ];

  function definirFiltro(campo: Dimensao, valor: string) {
    definirFiltros((atual) => {
      const proximos = { ...atual };
      if (valor && atual[campo] !== valor) proximos[campo] = valor;
      else delete proximos[campo];
      return proximos;
    });
    paginar(1);
  }
  function aplicarPeriodo(e: FormEvent) {
    e.preventDefault();
    if (rascunho.inicio && rascunho.fim && rascunho.inicio > rascunho.fim) return;
    definirPeriodo(rascunho);
    definirFiltros({});
    paginar(1);
  }
  function limparFiltros() {
    definirFiltros({});
    buscar('');
    buscarNoServidor('');
    definirPeriodo(PERIODO_VAZIO);
    preencherPeriodo(PERIODO_VAZIO);
    paginar(1);
  }

  const alertas = modalidade ? [
    { campo: 'sla', nome: SLA.vencido, tom: 'critico' },
    { campo: 'sla', nome: SLA.atencao, tom: 'atencao' },
    { campo: 'sla', nome: SLA.indefinido, tom: 'neutro' },
  ] as const : [
    { campo: 'status', nome: 'Em Manutenção', tom: 'atencao' },
    { campo: 'conservacao', nome: 'Ruim', tom: 'critico' },
    { campo: 'origem', nome: 'Emenda Parlamentar', tom: 'neutro' },
  ] as const;
  const totalPaginas = Math.max(1, Math.ceil(selecionados.length / POR_PAGINA));
  const paginaVisivel = Math.min(pagina, totalPaginas);
  const registrosVisiveis = selecionados.slice((paginaVisivel - 1) * POR_PAGINA, paginaVisivel * POR_PAGINA);
  const colunasRegistros = [modalidade ? 'Chamado' : 'Patrimônio', 'Descrição', ...(modalidade ? ['Patrimônio'] : []),
    ...dimensoes.filter((campo) => campo !== 'periodo').map((campo) => DIMENSOES[campo]),
    modalidade ? 'Data de Abertura' : 'Data de Aquisição', ...(modalidade ? ['Prazo do SLA'] : []), rotuloValor];
  const linha = (item: RegistroGerencial) => [item.codigo, item.descricao, ...(modalidade ? [item.tombamento] : []),
    ...dimensoes.filter((campo) => campo !== 'periodo').map((campo) => item.dimensoes[campo] ?? null),
    formatoData(item.data), ...(modalidade ? [mostrarPrazo(item.prazo)] : []), item.valor];

  return <section className="gerencial-unidade" aria-labelledby="gerencial-unidade-titulo">
    <header className="gerencial-cabecalho">
      <div><p className="gerencial-escopo">{escopo}</p><h3 id="gerencial-unidade-titulo" ref={tituloRef} tabIndex={-1}>{unidade.nome}</h3>
        <p>{[ROTULO_TIPO_UNIDADE[unidade.tipo], unidade.distrito, unidade.endereco].filter(Boolean).join(' · ')}</p></div>
      <button type="button" className="btn btn-outline" onClick={fechar}>Fechar Detalhes</button>
    </header>
    {modalidade && <form className="gerencial-periodo" onSubmit={aplicarPeriodo}>
      <label className="field">Abertura a Partir de<input type="date" value={rascunho.inicio} max={rascunho.fim || undefined}
        onChange={(e) => preencherPeriodo({ ...rascunho, inicio: e.target.value })} /></label>
      <label className="field">Abertura Até<input type="date" value={rascunho.fim} min={rascunho.inicio || undefined}
        onChange={(e) => preencherPeriodo({ ...rascunho, fim: e.target.value })} /></label>
      <button type="submit" className="btn btn-outline">Aplicar Período</button>
    </form>}
    {carga.carregando && <p role="status" className="gerencial-mensagem">Carregando dados da unidade…</p>}
    {carga.falha && <div role="alert" className="gerencial-mensagem">{carga.falha} <button type="button" className="btn btn-outline" onClick={carga.recarregar}>Tentar Novamente</button></div>}
    {carga.dados && !carga.carregando && !carga.falha && <>
      {carga.dados.truncado && <p role="status" className="gerencial-mensagem">
        A análise contém 5.000 registros. {modalidade ? 'Reduza o período para liberar a exportação.' : 'Busque por um termo do inventário para liberar a exportação.'}
      </p>}
      <div className="gerencial-controles">
        <label className="field">Buscar nos Registros<input type="search" value={busca} maxLength={200}
          placeholder={modalidade ? 'Chamado, patrimônio, assunto ou prestador' : 'Patrimônio, descrição ou tipo de item'}
          onChange={(e) => { buscar(e.target.value); paginar(1); }} /></label>
        {(['categoria', 'setor', modalidade ? 'prestador' : 'status'] as const).map((campo) => <label key={campo} className="field">{DIMENSOES[campo]}
          <select value={filtros[campo] ?? ''} onChange={(e) => definirFiltro(campo, e.target.value)}>
            <option value="">Todos</option>{opcoes(campo).map((valor) => <option key={valor}>{valor}</option>)}
          </select></label>)}
        <button type="button" className="btn btn-outline" onClick={limparFiltros}>Limpar Filtros da Unidade</button>
        {!modalidade && (carga.dados.truncado || buscaServidor) && <button type="button" className="btn btn-outline"
          disabled={!busca.trim() || busca.trim() === buscaServidor} onClick={() => {
            buscarNoServidor(busca.trim()); definirFiltros({}); paginar(1);
          }}>Buscar em Todo o Inventário da Unidade</button>}
      </div>
      {filtrosAtivos.length > 0 && <div className="gerencial-chips" aria-label="Filtros Aplicados">
        {filtrosAtivos.map(([campo, valor]) => <button key={campo} type="button" className="btn btn-outline"
          aria-label={`Remover filtro ${DIMENSOES[campo]} ${nomeDoGrupo(campo, valor)}`} onClick={() => definirFiltro(campo, '')}>
          {DIMENSOES[campo]} · {nomeDoGrupo(campo, valor)} <span aria-hidden="true">×</span>
        </button>)}
      </div>}
      <div className="gerencial-navegacao">
        <nav aria-label="Visões da Unidade">
          {([['painel', 'Visão Geral'], ['comparacao', 'Comparar Grupos'], ['registros', 'Registros']] as const).map(([id, nome]) =>
            <button key={id} type="button" className={visao === id ? 'btn btn-primary' : 'btn btn-outline'} onClick={() => mostrar(id)}
              aria-current={visao === id ? 'true' : undefined}>{nome}</button>)}
        </nav>
        {visao !== 'painel' && <ExportarRelatorio titulo={`${unidade.nome} — ${visao === 'comparacao' ? 'Relatório Consolidado' : 'Relatório Detalhado'}`}
          nome={`unidade-${modalidade?.toLowerCase() ?? 'patrimonio'}-${visao}`} usarCsv identificacao={identificacao}
          desabilitado={!selecionados.length || carga.dados.truncado}
          colunas={visao === 'comparacao' ? [DIMENSOES[dimensao], 'Quantidade', 'Participação (%)', 'Registros com Valor', rotuloValor] : colunasRegistros}
          obterLinhas={() => visao === 'comparacao' ? comparar.map((g) => [nomeDoGrupo(dimensao, g.nome), g.quantidade,
            Math.round(10000 * g.quantidade / selecionados.length) / 100, g.comValor, g.comValor ? g.centavos / 100 : null])
            : selecionados.map(linha)} />}
      </div>
      <p role="status" className="gerencial-contagem">{formatarNumero(selecionados.length)} de {formatarNumero(itens.length)} registros na seleção
        {buscaServidor ? ` · Consulta no inventário por “${buscaServidor}”` : ''}.</p>
      {selecionados.length === 0 && <p className="gerencial-mensagem">Nenhum registro corresponde à seleção.</p>}
      {visao === 'painel' && selecionados.length > 0 && <>
        <div className="gerencial-indicadores">
          <div><span>{universo} na Seleção</span><strong>{formatarNumero(selecionados.length)}</strong></div>
          {modalidade ? <>
            <div><span>Em Andamento</span><strong>{formatarNumero(totais.abertos)}</strong></div>
            <div><span>Concluídos</span><strong>{formatarNumero(totais.concluidos)}</strong><small>{percentual(totais.concluidos)} da seleção</small></div>
            <div><span>Tempo Médio para Concluir</span><strong>{totais.comDuracao ? `${formatarNumero(totais.dias / totais.comDuracao)} dias` : '—'}</strong>
              <small>{formatarNumero(totais.comDuracao)} com data de conclusão</small></div>
          </> : <>
            <div><span>Ativos</span><strong>{formatarNumero(qtd('status', 'Ativo'))}</strong></div>
            <div><span>Categorias</span><strong>{formatarNumero(new Set(selecionados.map((item) => item.dimensoes.categoria)).size)}</strong></div>
          </>}
          <div><span>{rotuloValor}</span><strong>{totais.comValor ? formatarMoeda(totais.centavos / 100) : '—'}</strong>
            <small>{formatarNumero(faltaValores)} registros sem valor</small></div>
        </div>
        <div className="gerencial-alertas" aria-label={modalidade ? 'Alertas de Prazo' : 'Pontos de Atenção do Inventário'}>
          {alertas.map(({ campo, nome, tom }) => <button type="button" key={nome} data-tom={tom} aria-pressed={filtros[campo] === nome}
            onClick={() => definirFiltro(campo, nome)} disabled={!qtd(campo, nome) && filtros[campo] !== nome}>
            <strong>{formatarNumero(qtd(campo, nome))}</strong><span>{nome}</span>
          </button>)}
        </div>
        <section className="gerencial-analise">
          <header><h4>Análise da Unidade</h4><label className="field">Indicador dos Gráficos
            <select value={metrica} onChange={(e) => medir(e.target.value as Metric)}>
              <option value="quantidade">Quantidade</option><option value="centavos">{rotuloValor}</option>
            </select></label></header>
          <div className="gerencial-grade-graficos">
            <Grafico titulo={modalidade ? 'Evolução por Mês de Abertura' : 'Aquisições por Mês'} dados={evolucaoMensal(agruparRegistros(filtrarRegistros('periodo'), 'periodo'))}
              dimensao="periodo" metrica={metrica} selecionado={filtros.periodo} filtrar={definirFiltro} colunas />
            {(['categoria', 'setor', modalidade ? 'prestador' : 'conservacao', 'status'] as const).map((campo) =>
              <Grafico key={campo} titulo={`Por ${DIMENSOES[campo]}`} dimensao={campo}
                dados={ordenar(agruparRegistros(filtrarRegistros(campo), campo)).slice(0, 7)} metrica={metrica}
                selecionado={filtros[campo]} filtrar={definirFiltro} />)}
          </div>
        </section>
      </>}
      {visao === 'comparacao' && <section className="gerencial-relatorio">
        <div className="gerencial-controles">
          <label className="field">Agrupar por<select value={dimensao} onChange={(e) => agruparPor(e.target.value as Dimensao)}>
            {dimensoes.map((campo) => <option key={campo} value={campo}>{DIMENSOES[campo]}</option>)}</select></label>
          <label className="field">Ordenar por<select value={metrica} onChange={(e) => medir(e.target.value as Metric)}>
            <option value="quantidade">Maior Quantidade</option><option value="centavos">Maior {rotuloValor}</option></select></label>
        </div>
        {comparar.length > 0 && <div className="gerencial-tabela" tabIndex={0} role="region" aria-label="Tabela do Relatório Consolidado">
          <table className="table"><thead><tr><th>{DIMENSOES[dimensao]}</th><th>Quantidade</th><th>Participação</th><th>Registros com Valor</th><th>{rotuloValor}</th></tr></thead>
            <tbody>{comparar.map((g) => <tr key={g.nome}><td><button type="button" className="gerencial-link" onClick={() => {
              if (filtros[dimensao] !== g.nome) definirFiltro(dimensao, g.nome);
              mostrar('registros');
            }}>{nomeDoGrupo(dimensao, g.nome)}</button></td><td>{formatarNumero(g.quantidade)}</td><td>{percentual(g.quantidade)}</td>
              <td>{formatarNumero(g.comValor)}</td><td>{g.comValor ? formatarMoeda(g.centavos / 100) : '—'}</td></tr>)}</tbody>
          </table></div>}
      </section>}
      {visao === 'registros' && registrosVisiveis.length > 0 && <section className="gerencial-relatorio">
        <div className="gerencial-tabela" tabIndex={0} role="region" aria-label="Tabela de Registros da Unidade">
          <table className="table"><thead><tr>{colunasRegistros.map((coluna) => <th key={coluna}>{coluna}</th>)}</tr></thead>
            <tbody>{registrosVisiveis.map((item) => <tr key={item.id}>
              <td><Link to={`/${modalidade ? 'manutencoes' : 'inventario'}/${item.id}`}>{item.codigo}</Link></td>
              {linha(item).slice(1, -1).map((valor, i) => <td key={colunasRegistros[i + 1]}>{valor ?? '—'}</td>)}
              <td>{formatarMoeda(item.valor)}</td>
            </tr>)}</tbody></table></div>
        <footer className="gerencial-paginacao">
          <button type="button" className="btn btn-outline" disabled={paginaVisivel <= 1} onClick={() => paginar(paginaVisivel - 1)}>Anterior</button>
          <span>Página {paginaVisivel} de {totalPaginas}</span>
          <button type="button" className="btn btn-outline" disabled={paginaVisivel >= totalPaginas} onClick={() => paginar(paginaVisivel + 1)}>Próxima</button>
        </footer>
      </section>}
    </>}
  </section>;
}
