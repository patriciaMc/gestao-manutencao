import { NumeroChamado } from './NumeroChamado';
import { useId, useState } from 'react';
import { IconeChevron } from './icons';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { Manutencao } from '../types';
import { codigoManutencao, formatarData, statusManutencaoExibido } from '../utils/format';
import { StatusPill } from './StatusPill';

type Linha = Pick<Manutencao, 'id' | 'numero' | 'titulo' | 'descricaoProblema' | 'status' | 'abertoPorContestacao' | 'criadoEm'>;
interface Resultado { total: number; chamados: Linha[]; mesmaCategoria: boolean }

export function HistoricoTriagem({ caminho, unidade, categoria, comoBotao = false }: { caminho?: string; unidade?: string; categoria?: string; comoBotao?: boolean }) {
  const [aberto, setAberto] = useState(!comoBotao);
  const conteudoId = useId();
  const { dados, carregando, falha } = useCarga(
    async () => {
      const resultado = await api.get<Resultado>(caminho!);
      if (!Array.isArray(resultado?.chamados)) throw new Error('Resposta inválida.');
      return resultado;
    },
    Boolean(caminho) && (aberto || !comoBotao),
    'Não foi possível carregar os chamados relacionados.',
  );
  const titulo = (categoria || dados?.mesmaCategoria) ? 'Histórico de chamados da unidade na mesma categoria' : 'Histórico de chamados da unidade';
  return (
    <>
      {comoBotao && <div className="manutencao-historico-atalho">
        <button type="button" className="btn btn-outline" disabled={!caminho}
          aria-expanded={aberto} aria-controls={conteudoId} onClick={() => setAberto(!aberto)}>
          {aberto ? 'Ocultar Histórico de Chamados' : 'Ver Histórico de Chamados'}
        </button>
        {!caminho && <small>Selecione a unidade para consultar os chamados relacionados.</small>}
      </div>}
      <aside className="equipamento-secao manutencao-historico-lateral" aria-label={titulo} hidden={comoBotao && !aberto}>
      <div className="historico-cabecalho">
        <h3>{titulo}</h3>
        {!comoBotao && <button type="button" className={`historico-alternar${aberto ? ' aberto' : ''}`}
          onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-controls={conteudoId}
          aria-label={aberto ? 'Recolher histórico relacionado' : 'Expandir histórico relacionado'}><IconeChevron /></button>}
      </div>
      <div id={conteudoId} className="manutencao-historico-corpo" hidden={!aberto}>
        {unidade && <p>{unidade}{categoria ? ` · ${categoria}` : ''}</p>}
        {!caminho && <p>Selecione a unidade para consultar os chamados relacionados.</p>}
        {carregando && <p role="status">Buscando chamados…</p>}
        {falha && <p role="alert">Não foi possível carregar os chamados relacionados.</p>}
        {dados && (dados.total === 0 ? <p>Nenhum outro chamado encontrado.</p> : (
          <>
            <p>{dados.chamados.length} de {dados.total} {dados.mesmaCategoria ? 'na mesma categoria' : 'na unidade'}</p>
            <ul>
              {dados.chamados.map((item) => {
                const status = statusManutencaoExibido(item);
                return (
                  <li key={item.id}>
                    <Link to={`/manutencoes/${item.id}`}><NumeroChamado codigo={codigoManutencao(item.numero)} />{item.titulo && ` · ${item.titulo}`}</Link>
                    <div><StatusPill valor={status.valor}>{status.texto}</StatusPill><time dateTime={item.criadoEm}>{formatarData(item.criadoEm)}</time></div>
                    <p>{item.descricaoProblema}</p>
                  </li>
                );
              })}
            </ul>
          </>
        ))}
      </div>
    </aside>
    </>
  );
}
