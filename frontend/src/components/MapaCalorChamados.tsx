import { useState } from 'react';
import type { PrioridadeCivil } from '../types';
import './MapaCalorChamados.css';

const PRIORIDADES = {
  CRITICA: 'Crítica',
  MEDIA: 'Média',
  BAIXA: 'Baixa',
  SEM_PRIORIDADE: 'Sem prioridade',
} as const;

type Prioridade = keyof typeof PRIORIDADES;
type EixoLinha = 'unidadeId' | 'tipoUnidade';
type EixoColuna = 'prioridade' | 'categoria';

export type ChamadoMapa = {
  unidadeId: string;
  unidade: string;
  tipoUnidade?: string;
  categoria: string;
  prioridade?: PrioridadeCivil | null;
};

export type SelecaoMapa = {
  eixoLinha: EixoLinha;
  linha: string;
  eixoColuna: EixoColuna;
  coluna: string;
};

const prioridade = (chamado: ChamadoMapa) => chamado.prioridade ?? 'SEM_PRIORIDADE';
const tipoUnidade = (chamado: ChamadoMapa) => chamado.tipoUnidade ?? 'Tipo não informado';
const chaveLinha = (chamado: ChamadoMapa, eixo: EixoLinha) => eixo === 'unidadeId' ? chamado.unidadeId : tipoUnidade(chamado);
const chaveColuna = (chamado: ChamadoMapa, eixo: EixoColuna) => eixo === 'prioridade' ? prioridade(chamado) : chamado.categoria;

export function correspondeAoMapa(chamado: ChamadoMapa, selecao: SelecaoMapa) {
  return chaveLinha(chamado, selecao.eixoLinha) === selecao.linha &&
    chaveColuna(chamado, selecao.eixoColuna) === selecao.coluna;
}

export function MapaCalorChamados({ chamados, selecao, selecionar, carregando, falha }: {
  chamados: ChamadoMapa[];
  selecao: SelecaoMapa | null;
  selecionar: (selecao: SelecaoMapa | null) => void;
  carregando: boolean;
  falha: boolean;
}) {
  const [eixoLinha, setEixoLinha] = useState<EixoLinha>('unidadeId');
  const [eixoColuna, setEixoColuna] = useState<EixoColuna>('prioridade');
  const matriz = new Map<string, { nome: string; subtitulo?: string; total: number; contagens: Map<string, number> }>();
  const categorias = new Set<string>();
  let maximo = 1;

  for (const chamado of chamados) {
    const id = chaveLinha(chamado, eixoLinha);
    let linha = matriz.get(id);
    if (!linha) {
      linha = {
        nome: eixoLinha === 'unidadeId' ? chamado.unidade : tipoUnidade(chamado),
        subtitulo: eixoLinha === 'unidadeId' ? chamado.tipoUnidade : undefined,
        total: 0, contagens: new Map(),
      };
      matriz.set(id, linha);
    }
    const coluna = chaveColuna(chamado, eixoColuna);
    const quantidade = (linha.contagens.get(coluna) ?? 0) + 1;
    linha.contagens.set(coluna, quantidade);
    linha.total++;
    categorias.add(chamado.categoria);
    maximo = Math.max(maximo, quantidade);
  }

  const colunas: Array<[string, string]> = eixoColuna === 'prioridade'
    ? Object.entries(PRIORIDADES)
    : [...categorias].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => [nome, nome]);
  const linhas = [...matriz].sort(([, a], [, b]) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  const linhaSelecionada = selecao ? matriz.get(selecao.linha)?.nome : null;
  const colunaSelecionada = selecao?.eixoColuna === 'prioridade'
    ? PRIORIDADES[selecao.coluna as Prioridade] : selecao?.coluna;

  return <section id="chamados-mapa" className="chamados-mapa" aria-labelledby="chamados-mapa-titulo">
    <div className="chamados-mapa-cabecalho">
      <div>
        <h3 id="chamados-mapa-titulo">Mapa de Calor dos Chamados</h3>
        <p>{chamados.length} {chamados.length === 1 ? 'chamado nos filtros atuais' : 'chamados nos filtros atuais'}</p>
      </div>
      <div className="chamados-mapa-controles">
        <label className="field">Agrupar por
          <select value={eixoLinha} onChange={(evento) => {
            setEixoLinha(evento.target.value as EixoLinha);
            selecionar(null);
          }}>
            <option value="unidadeId">Unidade</option>
            <option value="tipoUnidade">Tipo de Unidade</option>
          </select>
        </label>
        <label className="field">Comparar por
          <select value={eixoColuna} onChange={(evento) => {
            setEixoColuna(evento.target.value as EixoColuna);
            selecionar(null);
          }}>
            <option value="prioridade">Prioridade</option>
            <option value="categoria">Categoria do Chamado</option>
          </select>
        </label>
      </div>
    </div>

    {carregando ? <p role="status">Carregando mapa…</p> : falha ? <p role="status">Não foi possível carregar o mapa.</p>
      : !linhas.length ? <p role="status">Nenhum chamado corresponde aos filtros atuais.</p> : <>
        <div className="chamados-mapa-tabela" role="region" aria-label="Contagem de chamados no mapa de calor" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">{eixoLinha === 'unidadeId' ? 'Unidade' : 'Tipo de Unidade'}</th>
              {colunas.map(([id, nome]) => <th scope="col" key={id}>{nome}</th>)}
              <th scope="col">Total</th>
            </tr></thead>
            <tbody>{linhas.map(([idLinha, linha]) => <tr key={idLinha}>
              <th scope="row">{linha.nome}{linha.subtitulo && <small>{linha.subtitulo}</small>}</th>
              {colunas.map(([idColuna, nome]) => {
                const total = linha.contagens.get(idColuna) ?? 0;
                const ativa = selecao?.linha === idLinha && selecao.coluna === idColuna;
                const intensidade = Math.ceil(4 * total / maximo);
                return <td key={idColuna} className="chamados-mapa-celula">
                  {total ? <button type="button" className="chamados-mapa-valor" data-intensidade={intensidade}
                    aria-pressed={ativa} aria-label={`${linha.nome}, ${nome}, ${total} ${total === 1 ? 'chamado' : 'chamados'}`}
                    onClick={() => selecionar(ativa ? null : { eixoLinha, linha: idLinha, eixoColuna, coluna: idColuna })}>{total}</button>
                    : <span className="chamados-mapa-zero">0</span>}
                </td>;
              })}
              <td className="chamados-mapa-total">{linha.total}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="chamados-mapa-legenda">Tons mais escuros indicam mais chamados. Selecione uma célula para filtrar a lista abaixo.</p>
      </>}
    {selecao && <div className="actions-row chamados-mapa-selecao">
      <span role="status">Lista filtrada por {linhaSelecionada ?? 'grupo selecionado'} · {colunaSelecionada}</span>
      <button type="button" className="btn btn-outline" onClick={() => selecionar(null)}>Limpar Seleção do Mapa</button>
    </div>}
  </section>;
}
