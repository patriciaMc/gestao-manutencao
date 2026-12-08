import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { useCarga } from '../../hooks/useCarga';
import type { Unidade } from '../../types';
import { formatarMoeda } from '../../utils/format';
import type { ResumoInventario } from '../InventarioPainel';
import { PainelGerencialUnidade } from './PainelGerencialUnidade';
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

function abrirFoco(titulo: HTMLHeadingElement | null) {
  titulo?.focus({ preventScroll: true });
  titulo?.scrollIntoView?.({ block: 'start' });
}

export function MapaJoinville({ modalidade }: { modalidade?: 'CIVIL' | 'EQUIPAMENTO' }) {
  const [parametros, definirParametros] = useSearchParams();
  const unidadeSelecionada = parametros.get('unidade') ?? '';
  const [busca, setBusca] = useState('');
  const acionador = useRef<HTMLButtonElement | null>(null);
  const tituloPainel = useRef<HTMLHeadingElement>(null);
  const focarPainel = useRef(false);
  useEffect(() => {
    if (unidadeSelecionada && focarPainel.current && tituloPainel.current) {
      focarPainel.current = false;
      abrirFoco(tituloPainel.current);
    }
  }, [unidadeSelecionada]);
  const carga = useCarga(async () => {
    const unidades = api.get<Unidade[]>('/unidades?incluirInativos=true');
    const totais = modalidade
      ? api.get<Array<{ unidadeId: string; quantidade: number; concluidos: number; custo: number }>>(`/relatorios/manutencoes/mapa?tipoManutencao=${modalidade}`)
      : api.get<ResumoInventario>('/equipamentos/painel').then(({ porUnidade }) =>
        porUnidade.map(({ id, quantidade }) => ({ unidadeId: id, quantidade, concluidos: 0, custo: 0 })));
    const [lista, indicadores] = await Promise.all([unidades, totais]);
    return { lista, totais: new Map(indicadores.map((item) => [item.unidadeId, item])) };
  }, true, 'Não foi possível carregar o mapa.');
  if (carga.carregando) return <p role="status">Carregando dados do mapa…</p>;
  if (!carga.dados || carga.falha) return <div role="alert">{carga.falha ?? 'Mapa indisponível.'} <button className="btn btn-outline" onClick={carga.recarregar}>Tentar Novamente</button></div>;

  const { lista, totais } = carga.dados;

  const pontos = lista.flatMap((unidade) => {
    if (!unidade.localizacao) return [];
    const { latitude, longitude } = unidade.localizacao;
    const ponto = projetar(latitude, longitude);
    return ponto.x >= 0 && ponto.x <= 100 && ponto.y >= 0 && ponto.y <= 100 ? [{ unidade, ...ponto }] : [];
  });
  const idsComPonto = new Set(pontos.map(({ unidade }) => unidade.id));
  const selecionada = lista.find((unidade) => unidade.id === unidadeSelecionada);
  const termo = normalizar(busca.trim());
  const selecao = lista.filter(({ nome, distrito, predio }) => normalizar([nome, distrito, predio].join(' ')).includes(termo));
  const idsVisiveis = new Set(selecao.map(({ id }) => id));
  const quantidade = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.quantidade ?? 0), 0);
  const concluidos = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.concluidos ?? 0), 0);
  const custo = selecao.reduce((soma, { id }) => soma + (totais.get(id)?.custo ?? 0), 0);
  const rotulo = modalidade ? 'Chamados' : 'Itens Patrimoniais';
  function selecionar(id: string, botao?: HTMLButtonElement) {
    const novos = new URLSearchParams(parametros);
    if (id) {
      acionador.current = botao ?? null;
      if (unidadeSelecionada === id) {
        abrirFoco(tituloPainel.current);
        return;
      }
      focarPainel.current = true;
      novos.set('unidade', id);
    } else novos.delete('unidade');
    definirParametros(novos, { preventScrollReset: true });
    if (!id) acionador.current?.focus();
  }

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
        desabilitado={!selecao.length}
        obterLinhas={() => selecao.map(({ id, nome }) => [nome, totais.get(id)?.quantidade ?? 0,
          ...(modalidade ? [totais.get(id)?.concluidos ?? 0, totais.get(id)?.custo ?? 0] : [])])} />
    </header>
    <div className="mapa-relatorio-kpis" aria-live="polite">
      <div><span>Unidades na Exibição</span><strong>{numero(selecao.length)}</strong></div>
      <div><span>{rotulo}</span><strong>{numero(quantidade)}</strong></div>
      {modalidade && <><div><span>Concluídos</span><strong>{numero(concluidos)}</strong></div><div><span>Custo Final Registrado</span><strong>{formatarMoeda(custo)}</strong></div></>}
      {!modalidade && <div><span>Unidades com Localização</span><strong>{numero(selecao.filter(({ id }) => idsComPonto.has(id)).length)}</strong></div>}
    </div>
    <div className="mapa-relatorio-grade">
      <figure className="mapa-relatorio-figura">
        <div className="mapa-relatorio-area">
          <div className="mapa-relatorio-projecao">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={contorno} /></svg>
            {pontos.filter(({ unidade }) => idsVisiveis.has(unidade.id)).map(({ unidade, x, y }) =>
              <button type="button" className="mapa-relatorio-ponto" key={unidade.id}
                style={{ left: `${x}%`, top: `${y}%` }} title={unidade.nome}
                aria-label={`${unidade.nome}, ${totais.get(unidade.id)?.quantidade ?? 0} ${rotulo.toLowerCase()}`}
                aria-expanded={unidadeSelecionada === unidade.id} onClick={(e) => selecionar(unidade.id, e.currentTarget)}>
                {numero(totais.get(unidade.id)?.quantidade ?? 0)}
              </button>)}
          </div>
        </div>
        <figcaption>Limite municipal · <a href="https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html">IBGE</a></figcaption>
      </figure>
      <div className="mapa-relatorio-unidades">
        <label className="field">Buscar Unidade<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, distrito ou prédio" /></label>
        {!selecao.length && <p>Nenhuma unidade encontrada.</p>}
        <ul>{selecao.map(({ id, nome }) => <li key={id}>
          <button type="button" className="btn btn-outline" onClick={(e) => selecionar(id, e.currentTarget)} aria-expanded={unidadeSelecionada === id}>
            <span>{nome}{!idsComPonto.has(id) && <small>Sem ponto no mapa</small>}</span>
            <strong>{numero(totais.get(id)?.quantidade ?? 0)}</strong>
          </button>
        </li>)}</ul>
      </div>
    </div>
    {selecionada && <PainelGerencialUnidade key={selecionada.id} unidade={selecionada} modalidade={modalidade}
      tituloRef={tituloPainel} fechar={() => selecionar('')} />}
    {unidadeSelecionada && !selecionada && <p role="status">A unidade selecionada não está disponível neste mapa.</p>}
  </section>;
}
