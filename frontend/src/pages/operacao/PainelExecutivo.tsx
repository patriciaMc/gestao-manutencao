import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { useCarga } from '../../hooks/useCarga';
import { formatarMoeda } from '../../utils/format';
import { areasExecutivas, type AreaExecutiva } from './acesso';
import { ChamadosUnidadeExecutivo } from './ChamadosUnidadeExecutivo';
import './PainelExecutivo.css';

const AREAS: Record<AreaExecutiva, string> = { PATRIMONIO: 'Patrimônio', CIVIL: 'Manutenção Civil', EQUIPAMENTO: 'Equipamentos' };
type Totais = { aberturas: number; concluidos: number; pendentes: number; medicoes: number; valor: number };
type Unidade = { id: string; nome: string };
type Movimento = Totais & { unidadeId: string; mes: string };
type Estoque = { unidadeId: string; bens: number; comValor: number; valor: number };
type Dados = { unidades: Unidade[]; movimentos: Movimento[]; inventario: Estoque[]; simulacao?: boolean };

const ZERO: Totais = { aberturas: 0, concluidos: 0, pendentes: 0, medicoes: 0, valor: 0 };
const inteiro = new Intl.NumberFormat('pt-BR');
const mesAtual = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
const rotuloMes = (mes: string) => mes.slice(5) + '/' + mes.slice(2, 4);

function somar(linhas: Movimento[]): Totais {
  return linhas.reduce((total, linha) => ({
    aberturas: total.aberturas + linha.aberturas, concluidos: total.concluidos + linha.concluidos,
    pendentes: total.pendentes + linha.pendentes, medicoes: total.medicoes + linha.medicoes, valor: total.valor + linha.valor,
  }), ZERO);
}

export function PainelExecutivo() {
  const { usuario } = useAuth();
  const areas = areasExecutivas(usuario);
  const [params, setParams] = useSearchParams();
  const area = areas.find(item => item === params.get('area')) ?? areas[0];
  if (!area) return <Navigate to="/" replace />;
  return <section className="gestao-page executivo" aria-labelledby="executivo-titulo">
    <header className="executivo-capa">
      <div><p>Gestão Setorial</p><h2 id="executivo-titulo">Modo Executivo</h2>
        <span>{AREAS[area]} · Indicadores por unidade</span></div>
    </header>
    {areas.length > 1 && <nav className="executivo-areas" aria-label="Painéis por setor">
      {areas.map(item => <button type="button" key={item} className={`btn ${area === item ? 'btn-primary' : 'btn-outline'}`}
        aria-pressed={area === item} onClick={() => setParams({ area: item })}>{AREAS[item]}</button>)}
    </nav>}
    <PainelSetorial key={area} area={area} />
  </section>;
}

function PainelSetorial({ area }: { area: AreaExecutiva }) {
  const [fim, definirFim] = useState(mesAtual);
  const [periodo, definirPeriodo] = useState('6');
  const [unidade, selecionarUnidade] = useState('');
  const [mes, selecionarMes] = useState('');
  const [medida, definirMedida] = useState<'aberturas' | 'valor'>('aberturas');
  const patrimonio = area === 'PATRIMONIO';
  const demanda = patrimonio ? 'Solicitações' : 'Chamados';
  const periodoValido = /^20\d{2}-(0[1-9]|1[0-2])$/.test(fim);
  const query = new URLSearchParams({ area, fim, meses: periodo }).toString();
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Dados>('/painel-executivo?' + query), periodoValido, 'Não foi possível carregar o painel.', query);
  const [ano, mesFim] = fim.split('-').map(Number);
  const meses = periodoValido ? Array.from({ length: Number(periodo) }, (_, indice) =>
    new Date(Date.UTC(ano, mesFim - Number(periodo) + indice, 1)).toISOString().slice(0, 7)) : [];
  const linhas = dados?.movimentos ?? [];
  const unidades = dados?.unidades ?? [];
  const porUnidade = linhas.filter(linha => !unidade || linha.unidadeId === unidade);
  const nomes = new Map(unidades.map(item => [item.id, item.nome]));
  const recorte = porUnidade.filter(linha => !mes || linha.mes === mes)
    .sort((a, b) => a.mes.localeCompare(b.mes) || (nomes.get(a.unidadeId) ?? '').localeCompare(nomes.get(b.unidadeId) ?? '', 'pt-BR'));
  const total = somar(recorte);
  const estoque = (dados?.inventario ?? []).filter(item => !unidade || item.unidadeId === unidade)
    .reduce((soma, item) => ({ bens: soma.bens + item.bens, comValor: soma.comValor + item.comValor, valor: soma.valor + item.valor }),
      { bens: 0, comValor: 0, valor: 0 });
  const evolucao = meses.map(chave => somar(porUnidade.filter(linha => linha.mes === chave)));
  const ranking = unidades.map(item => ({ ...item, total: somar(linhas.filter(linha =>
    linha.unidadeId === item.id && (!mes || linha.mes === mes))) })).filter(item => item.total.aberturas || item.total.medicoes)
    .sort((a, b) => b.total[medida] - a.total[medida] || a.nome.localeCompare(b.nome, 'pt-BR'));
  const matriz = new Map(linhas.map(linha => [linha.unidadeId + ':' + linha.mes, linha]));
  const pico = linhas.reduce((maior, item) => Math.max(maior, item[medida]), 1);
  const maxEvolucao = Math.max(1, ...evolucao.map(item => item[medida]));
  const maxRanking = Math.max(1, ranking[0]?.total[medida] ?? 0);
  const formatar = medida === 'valor' ? formatarMoeda : inteiro.format;
  const situacoes = [
    { rotulo: 'Concluídos', valor: total.concluidos, cor: '#317f83' },
    { rotulo: 'Em Andamento', valor: total.pendentes, cor: '#426db6' },
    { rotulo: 'Outros Encerramentos', valor: total.aberturas - total.concluidos - total.pendentes, cor: '#9b85bc' },
  ];
  let acumulado = 0;
  const fatias = situacoes.map(item => {
    const inicio = acumulado;
    acumulado += item.valor / Math.max(1, total.aberturas);
    return `${item.cor} ${inicio}turn ${acumulado}turn`;
  });
  const indicador = medida === 'valor' ? 'Valor Aprovado' : demanda + ' Abertos';
  const nomeUnidade = unidades.find(item => item.id === unidade)?.nome;
  const cartoes = [
    { titulo: demanda + ' no Período', valor: inteiro.format(total.aberturas), nota: 'Por mês de abertura' },
    { titulo: 'Em Andamento', valor: inteiro.format(total.pendentes), nota: 'Situação atual das aberturas' },
    { titulo: 'Concluídos', valor: inteiro.format(total.concluidos), nota: 'Situação atual das aberturas' },
    ...(patrimonio
      ? [{ titulo: 'Valor de Aquisição', valor: formatarMoeda(estoque.valor), nota: `${inteiro.format(estoque.comValor)} de ${inteiro.format(estoque.bens)} bens com valor cadastrado · posição atual` }]
      : [{ titulo: 'Valor Aprovado', valor: formatarMoeda(total.valor), nota: `${inteiro.format(total.medicoes)} chamados com valor aprovado no período` }]),
  ];

  function limpar() { selecionarUnidade(''); selecionarMes(''); }

  function detalharUnidade(id: string, mesSelecionado?: string) {
    selecionarUnidade(id);
    if (mesSelecionado) selecionarMes(mesSelecionado);
    if (id && !patrimonio) requestAnimationFrame(() => document.getElementById('executivo-chamados')?.focus());
  }

  return <>
    <div className="executivo-filtros">
      <label className="field">Mês Final<input type="month" min="2000-01" max={mesAtual()} value={fim}
        onChange={e => { definirFim(e.target.value); selecionarMes(''); }} /></label>
      <label className="field">Período<select value={periodo} onChange={e => { definirPeriodo(e.target.value); selecionarMes(''); }}>
        <option value="3">3 meses</option><option value="6">6 meses</option><option value="12">12 meses</option>
      </select></label>
      <label className="field">Unidade<select value={unidade} onChange={e => detalharUnidade(e.target.value)}>
        <option value="">Todas as Unidades</option>{unidades.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
      </select></label>
      {!patrimonio && <label className="field">Indicador dos Gráficos<select value={medida} onChange={e => definirMedida(e.target.value === 'valor' ? 'valor' : 'aberturas')}>
        <option value="aberturas">Aberturas</option><option value="valor">Valores Aprovados</option>
      </select></label>}
      <button type="button" className="btn btn-outline" onClick={limpar} disabled={!unidade && !mes}>Limpar Recorte</button>
    </div>
    {carregando && <p role="status">Carregando indicadores…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {dados && meses.length > 0 && <>
      <div className="executivo-recorte"><strong>{nomeUnidade ?? 'Todas as Unidades'}</strong>
        <span>{mes ? rotuloMes(mes) : `${rotuloMes(meses[0])} a ${rotuloMes(fim)}`}{dados.simulacao && ' · Cenário fictício ilustrativo'}</span>
      </div>
      <div className="executivo-kpis">{cartoes.map(item => <article key={item.titulo}>
        <h3>{item.titulo}</h3><strong>{item.valor}</strong><p>{item.nota}</p>
      </article>)}</div>
      {area !== 'PATRIMONIO' && unidade && nomeUnidade && <ChamadosUnidadeExecutivo
        key={`${area}:${unidade}:${mes || fim}:${mes ? '1' : periodo}`}
        filtros={{ area, unidadeId: unidade, fim: mes || fim, meses: mes ? '1' : periodo }}
        nome={nomeUnidade} porAprovacao={medida === 'valor'} />}
      <div className="executivo-graficos">
        <section className="executivo-card">
          <h3>Evolução Mensal</h3><p>{indicador} · selecione um mês para detalhar</p>
          <div className="executivo-rolagem" tabIndex={0} role="region" aria-label="Gráfico de evolução mensal">
            <ol className="executivo-colunas">{meses.map((chave, indice) => {
              const valor = evolucao[indice][medida];
              return <li key={chave}><button type="button" aria-pressed={mes === chave} onClick={() => selecionarMes(mes === chave ? '' : chave)}>
                <small>{formatar(valor)}</small><span aria-hidden="true" className="executivo-trilho">
                  <i style={{ height: 100 * valor / maxEvolucao + '%' }} /></span><strong>{rotuloMes(chave)}</strong>
              </button></li>;
            })}</ol>
          </div>
        </section>
        <section className="executivo-card">
          <h3>Unidades em Destaque</h3><p>{indicador} · selecione uma unidade para detalhar</p>
          {ranking.length ? <ol className="executivo-ranking">{ranking.slice(0, 6).map(item =>
            <li key={item.id}><button type="button" aria-pressed={unidade === item.id}
              onClick={() => detalharUnidade(item.id)}>
              <span>{item.nome}</span><strong>{formatar(item.total[medida])}</strong>
              <i aria-hidden="true"><span style={{ width: 100 * item.total[medida] / maxRanking + '%' }} /></i>
            </button></li>)}</ol> : <p>Nenhuma movimentação no período.</p>}
        </section>
      </div>
      <div className="executivo-graficos executivo-graficos--situacao">
      <section className="executivo-card">
        <h3>Mapa de Calor por Unidade</h3><p>{indicador} · selecione uma célula para ver a unidade e o mês</p>
        {ranking.length ? <div className="executivo-rolagem" tabIndex={0} role="region" aria-label="Mapa de calor por unidade">
          <table className="executivo-matriz"><thead><tr><th scope="col">Unidade</th>
            {meses.map(chave => <th key={chave} scope="col">{rotuloMes(chave)}</th>)}</tr></thead>
            <tbody>{ranking.map(item => <tr key={item.id}><th scope="row">{item.nome}</th>{meses.map(chave => {
              const valor = matriz.get(item.id + ':' + chave)?.[medida] ?? 0;
              return <td key={chave}><button type="button" data-calor={Math.ceil(4 * valor / pico)}
                aria-pressed={unidade === item.id && mes === chave} aria-label={`${item.nome}, ${rotuloMes(chave)}, ${formatar(valor)}`}
                onClick={() => detalharUnidade(item.id, chave)}>{formatar(valor)}</button></td>;
            })}</tr>)}</tbody>
          </table>
        </div> : <p>Nenhuma movimentação no período.</p>}
      </section>
      <section className="executivo-card">
        <h3>Situação das Aberturas</h3><p>{demanda} do recorte pela situação atual</p>
        <div className="executivo-situacao">
          <div className="executivo-anel" aria-hidden="true" style={{ background: total.aberturas
            ? `conic-gradient(${fatias.join(',')})` : undefined }}><span>{inteiro.format(total.aberturas)}</span></div>
          <ul>{situacoes.map(item => <li key={item.rotulo}>
            <i aria-hidden="true" style={{ backgroundColor: item.cor }} /><span>{item.rotulo}</span><strong>{inteiro.format(item.valor)}</strong>
          </li>)}</ul>
        </div>
      </section>
      </div>
      <section className="executivo-card">
        <div className="executivo-acoes"><div><h3>Detalhamento do Recorte</h3>
          <p>{patrimonio ? 'Situação atual das solicitações abertas no recorte.' : 'Aberturas por mês do chamado e valores por mês da conferência da medição.'}</p></div>
          <ExportarRelatorio titulo={`Modo Executivo · ${AREAS[area]}`} nome="modo-executivo" usarCsv destacarPdf
            desabilitado={!recorte.length} identificacao={[nomeUnidade ?? 'Todas as Unidades', mes ?? `${meses[0]} a ${fim}`]}
            colunas={['Unidade', 'Mês', 'Aberturas', 'Em andamento', 'Concluídos', ...(!patrimonio ? ['Chamados com valor aprovado', 'Valor aprovado (R$)'] : [])]}
            obterLinhas={() => recorte.map(item => [nomes.get(item.unidadeId) ?? item.unidadeId, item.mes,
              item.aberturas, item.pendentes, item.concluidos, ...(!patrimonio ? [item.medicoes, item.valor.toFixed(2).replace('.', ',')] : [])])} />
        </div>
        <dl className="executivo-resumo">
          <div><dt>{patrimonio ? 'Bens no Inventário' : 'Chamados com Valor Aprovado'}</dt><dd>{inteiro.format(patrimonio ? estoque.bens : total.medicoes)}</dd></div>
          <div><dt>{patrimonio ? 'Bens sem Valor Cadastrado' : 'Valor Médio por Chamado Medido'}</dt>
            <dd>{patrimonio ? inteiro.format(estoque.bens - estoque.comValor) : total.medicoes ? formatarMoeda(total.valor / total.medicoes) : '—'}</dd></div>
        </dl>
        {recorte.length > 0 ? <details className="executivo-tabela">
          <summary>Ver Dados por Unidade e Mês</summary>
          <div className="executivo-rolagem" tabIndex={0} role="region" aria-label="Dados do recorte">
            <table><thead><tr>{['Unidade', 'Mês', 'Aberturas', 'Em Andamento', 'Concluídos', ...(!patrimonio ? ['Valor Aprovado'] : [])]
              .map(coluna => <th scope="col" key={coluna}>{coluna}</th>)}</tr></thead>
              <tbody>{recorte.map(item => <tr key={item.unidadeId + ':' + item.mes}>
                <th scope="row">{nomes.get(item.unidadeId)}</th><td>{rotuloMes(item.mes)}</td>
                <td>{inteiro.format(item.aberturas)}</td><td>{inteiro.format(item.pendentes)}</td><td>{inteiro.format(item.concluidos)}</td>
                {!patrimonio && <td>{formatarMoeda(item.valor)}</td>}
              </tr>)}</tbody>
            </table>
          </div>
        </details> : <p>Sem aberturas ou valores aprovados no recorte.</p>}
        {patrimonio ? <Link to="/inventario">Consultar Inventário</Link>
          : <Link to={area === 'CIVIL' ? '/sla/civil' : '/sla/equipamentos'}>Consultar Monitoramento de SLA</Link>}
      </section>
    </>}
  </>;
}
