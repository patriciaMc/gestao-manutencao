import '../Relatorios.css';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { StatusPill } from '../../components/StatusPill';
import { IconeBusca } from '../../components/icons';
import { FiltrosGerais, paramsFiltros, useOpcoesFiltro } from './filtros';
import type { EmprestimoRelatorio, RelatorioEmprestimos } from '../../types';
import { codigoSolicitacao, formatarData, ROTULO_STATUS_SOLICITACAO } from '../../utils/format';

function percentualDoTotal(dados: RelatorioEmprestimos | null, valor: number | undefined) {
  if (!dados || !valor || dados.total === 0) return 0;
  return Math.round((valor / dados.total) * 100);
}

// Relatório 2 — prazos e devoluções de Empréstimo.
export function RelatorioEmprestimos() {
  const [dados, setDados] = useState<RelatorioEmprestimos | null>(null);
  const { unidades, categorias, erro: erroOpcoes } = useOpcoesFiltro();
  const [erro, setErro] = useState<string | null>(null);
  const [filtros, setFiltros] = useState({
    dataInicio: '',
    dataFim: '',
    unidadeIds: [] as string[],
    tipoEquipamentoId: '',
    busca: '',
  });

  const carregar = useCallback(() => {
    const params = paramsFiltros(filtros);
    api
      .get<RelatorioEmprestimos>(`/relatorios/emprestimos?${params}`)
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [filtros]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const kpis = [
    { rotulo: 'Em andamento', valor: dados?.emAndamento, classe: 'andamento' },
    { rotulo: 'Concluídos', valor: dados?.concluida, classe: 'concluida' },
    { rotulo: 'Cancelados', valor: dados?.negadaCancelada, classe: 'negada' },
  ];

  return (
    <>
      {(erro ?? erroOpcoes) && <div className="error-banner" role="alert">{erro ?? erroOpcoes}</div>}
      <div className="card card-pad rel-filtros">
        <FiltrosGerais filtros={filtros} onChange={setFiltros} unidades={unidades} categorias={categorias} />
        <label className="rel-busca">
          <IconeBusca />
          <input
            type="text"
            aria-label="Buscar empréstimos"
            placeholder="Buscar por tombamento ou descrição"
            value={filtros.busca}
            onChange={(e) => setFiltros({ ...filtros, busca: e.target.value })}
          />
        </label>
      </div>

      <div className="stats-grid rel-kpis rel-kpis--cinco">
        <div className="card stat-card">
          <div className="stat-label">Total de empréstimos</div>
          <div className="stat-linha">
            <span className="stat-value">{dados?.total ?? '—'}</span>
          </div>
        </div>
        {kpis.map((k) => (
          <div className="card stat-card" key={k.classe}>
            <div className="stat-label">
              <span className={`stat-dot stat-dot--${k.classe}`} aria-hidden /> {k.rotulo}
            </div>
            <div className="stat-linha">
              <span className="stat-value">{k.valor ?? '—'}</span>
              <span className="stat-sub">{percentualDoTotal(dados, k.valor)}%</span>
            </div>
            <div className="stat-trilho" aria-hidden>
              <div
                className={`stat-trilho-fill stat-trilho-fill--${k.classe}`}
                style={{ width: `${percentualDoTotal(dados, k.valor)}%` }}
              />
            </div>
          </div>
        ))}
        <div className="card stat-card">
          <div className="stat-label">Devoluções em atraso</div>
          <div className="stat-linha">
            <span className="stat-value">{dados ? `${dados.percentualAtraso}%` : '—'}</span>
          </div>
        </div>
      </div>

      <div className="card rel-tabela">
        <div className="rel-cabecalho rel-cabecalho--tabela">
          <h3>Empréstimos</h3>
        </div>
        {dados && dados.itens.length > 0 ? (
          <div className="rel-tabela-scroll rel-cartoes rel-cartoes--emprestimos">
            <table>
              <thead>
                <tr>
                  <th scope="col">Solicitação</th>
                  <th scope="col">Tombamento</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Destino</th>
                  <th scope="col">Retorno Previsto</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((e: EmprestimoRelatorio) => (
                  <tr key={e.id}>
                    <td className="rc-principal">
                      <span className="rel-numero">{codigoSolicitacao(e.numero)}</span>
                      <div className="rel-tabela-principal">{e.titulo?.trim() || e.equipamento || '—'}</div>
                    </td>
                    <td className="rc-t" data-label="Tombamento">{e.tombamento ?? '—'}</td>
                    <td className="rc-a" data-label="Origem">{e.unidadeOrigem}</td>
                    <td className="rc-b" data-label="Destino">{e.unidadeDestino ?? '—'}</td>
                    <td className="rc-c" data-label="Retorno previsto">{e.dataRetornoPrevista ? formatarData(e.dataRetornoPrevista) : '—'}</td>
                    <td className="rc-status">
                      <div className="rel-tabela-status">
                        <StatusPill valor={e.status}>{ROTULO_STATUS_SOLICITACAO[e.status]}</StatusPill>
                        {e.atrasado && <StatusPill valor="ATRASADO">Atrasado</StatusPill>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">Sem empréstimos para os filtros selecionados</div>
        )}
      </div>
    </>
  );
}

