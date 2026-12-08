import { useState } from 'react';
import { api } from '../../api/client';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { useCarga } from '../../hooks/useCarga';
import type { RelatorioManutencoes, Unidade } from '../../types';
import { formatarMoeda } from '../../utils/format';
import type { ResumoInventario } from '../InventarioPainel';
import malha from './malhaJoinville.json';
import './MapaJoinville.css';

const origem = { oeste: -49.23, norte: -26.05, largura: .54, altura: .43 };
const projetar = (latitude: number, longitude: number) => ({
  x: 100 * (longitude - origem.oeste) / origem.largura,
  y: 100 * (origem.norte - latitude) / origem.altura,
});
// Malha municipal de Joinville, código IBGE 4209102.
const contorno = malha.map((anel) => anel.map(([lon, lat], i) => {
  const { x, y } = projetar(lat, lon);
  return `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`;
}).join(' ') + ' Z').join(' ');
const numero = (valor: number) => valor.toLocaleString('pt-BR');
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function MapaJoinville({ modalidade }: { modalidade?: 'CIVIL' | 'EQUIPAMENTO' }) {
  const [unidadeSelecionada, setUnidadeSelecionada] = useState('');
  const [busca, setBusca] = useState('');
  const carga = useCarga(async () => {
    const unidades = api.get<Unidade[]>('/unidades?incluirInativos=true');
    if (modalidade) {
      const [lista, relatorio] = await Promise.all([
        unidades,
        api.get<RelatorioManutencoes>(`/relatorios/manutencoes?tipoManutencao=${modalidade}&exportar=true`),
      ]);
      return { lista, relatorio, inventario: null };
    }
    const [lista, inventario] = await Promise.all([unidades, api.get<ResumoInventario>('/equipamentos/painel')]);
    return { lista, relatorio: null, inventario };
  }, true, 'Não foi possível carregar o mapa.');
  if (carga.carregando) return <p role="status">Carregando dados do mapa…</p>;
  if (!carga.dados || carga.falha) return <div role="alert">{carga.falha ?? 'Mapa indisponível.'} <button className="btn btn-outline" onClick={carga.recarregar}>Tentar Novamente</button></div>;

  const { lista, relatorio, inventario } = carga.dados;
  const totais = new Map<string, { quantidade: number; concluidos: number; custo: number }>();
  const idsPorNome = new Map(lista.map(({ id, nome }) => [nome, id]));
  for (const item of relatorio?.itens ?? []) {
    const id = item.unidadeId ?? idsPorNome.get(item.unidade);
    if (!id) continue;
    const total = totais.get(id) ?? { quantidade: 0, concluidos: 0, custo: 0 };
    total.quantidade++;
    total.concluidos += Number(item.status === 'CONCLUIDA');
    total.custo += item.custoFinal ?? 0;
    totais.set(id, total);
  }
  for (const grupo of inventario?.porUnidade ?? []) {
    totais.set(grupo.id, { quantidade: grupo.quantidade, concluidos: 0, custo: 0 });
  }

  const pontos = lista.flatMap((unidade) => {
    if (!unidade.localizacao) return [];
    const { latitude, longitude } = unidade.localizacao;
    const ponto = projetar(latitude, longitude);
    return ponto.x >= 0 && ponto.x <= 100 && ponto.y >= 0 && ponto.y <= 100 ? [{ unidade, ...ponto }] : [];
  });
  const idsComPonto = new Set(pontos.map(({ unidade }) => unidade.id));
  const selecionada = lista.find((unidade) => unidade.id === unidadeSelecionada);
  const termo = normalizar(busca.trim());
  const filtradas = lista.filter(({ nome }) => normalizar(nome).includes(termo));
  const selecao = selecionada ? [selecionada] : filtradas;
  const quantidade = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.quantidade ?? 0), 0);
  const concluidos = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.concluidos ?? 0), 0);
  const custo = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.custo ?? 0), 0);
  const rotulo = modalidade ? 'Chamados' : 'Itens patrimoniais';
  function selecionar(id: string) { setUnidadeSelecionada((atual) => atual === id ? '' : id); }

  const temPontosFicticios = lista.some((unidade) => unidade.localizacaoFicticia);

  return <section className="mapa-relatorio" aria-label="Mapa de Joinville">
    <header className="mapa-relatorio-topo">
      <div>
        <div className="mapa-relatorio-titulo">
          <h3>Mapa de Joinville</h3>
          {temPontosFicticios && <span className="mapa-relatorio-simulacao">Simulação · Localizações fictícias</span>}
        </div>
        <p>Selecione uma unidade no mapa ou na lista para consultar seus indicadores.</p>
      </div>
      <ExportarRelatorio titulo="Mapa de Joinville — Indicadores por Unidade" nome={`mapa-joinville-${modalidade?.toLowerCase() ?? 'patrimonio'}`}
        colunas={['Unidade', rotulo, ...(modalidade ? ['Concluídos', 'Custo final (R$)'] : [])]}
        desabilitado={!selecao.length || Boolean(relatorio?.truncado)}
        obterLinhas={() => selecao.map(({ id, nome }) => [nome, totais.get(id)?.quantidade ?? 0,
          ...(modalidade ? [totais.get(id)?.concluidos ?? 0, totais.get(id)?.custo ?? 0] : [])])} />
    </header>
    {relatorio?.truncado && <p role="status">O relatório atingiu o limite de registros. Os indicadores do mapa são parciais.</p>}
    <div className="mapa-relatorio-kpis" aria-live="polite">
      <div><span>{selecionada?.nome ?? 'Unidades na exibição'}</span><strong>{selecionada ? numero(quantidade) : numero(selecao.length)}</strong>{selecionada && <small>{rotulo}</small>}</div>
      {!selecionada && <div><span>{rotulo}</span><strong>{numero(quantidade)}</strong></div>}
      {modalidade && <><div><span>Concluídos</span><strong>{numero(concluidos)}</strong></div><div><span>Custo final registrado</span><strong>{formatarMoeda(custo)}</strong></div></>}
      {!modalidade && !selecionada && <div><span>Unidades com localização</span><strong>{numero(selecao.filter(({ id }) => idsComPonto.has(id)).length)}</strong></div>}
    </div>
    <div className="mapa-relatorio-grade">
      <figure className="mapa-relatorio-figura">
        <div className="mapa-relatorio-area">
          <div className="mapa-relatorio-projecao">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={contorno} /></svg>
            {pontos.filter(({ unidade }) => filtradas.includes(unidade)).map(({ unidade, x, y }) =>
              <button type="button" className="mapa-relatorio-ponto" key={unidade.id}
                style={{ left: `${x}%`, top: `${y}%` }} title={unidade.nome}
                aria-label={`${unidade.nome}, ${totais.get(unidade.id)?.quantidade ?? 0} ${rotulo.toLowerCase()}`}
                aria-pressed={unidadeSelecionada === unidade.id} onClick={() => selecionar(unidade.id)}>
                {numero(totais.get(unidade.id)?.quantidade ?? 0)}
              </button>)}
          </div>
        </div>
        <figcaption>Limite municipal · <a href="https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html">IBGE</a></figcaption>
      </figure>
      <div className="mapa-relatorio-unidades">
        <label className="field">Buscar Unidade<input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); setUnidadeSelecionada(''); }} /></label>
        {selecionada && <button type="button" className="btn btn-outline" onClick={() => setUnidadeSelecionada('')}>Limpar Seleção</button>}
        {!filtradas.length && <p>Nenhuma unidade encontrada.</p>}
        <ul>{filtradas.map(({ id, nome }) => <li key={id}>
          <button type="button" className="btn btn-outline" onClick={() => selecionar(id)} aria-pressed={unidadeSelecionada === id}>
            <span>{nome}{!idsComPonto.has(id) && <small>Sem ponto no mapa</small>}</span>
            <strong>{numero(totais.get(id)?.quantidade ?? 0)}</strong>
          </button>
        </li>)}</ul>
      </div>
    </div>
  </section>;
}
