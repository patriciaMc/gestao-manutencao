import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCarga } from '../hooks/useCarga';
import type { Solicitacao } from '../types';
import { codigoSolicitacao, ROTULO_TIPO_SOLICITACAO } from '../utils/format';
import { pode } from '../utils/permissoes';
import { AMBIENTES_PATRIMONIAIS, ORIENTACAO_TRIAGEM } from '../utils/triagemPatrimonial';
import './TriagemPatrimonial.css';

type Pendente = Pick<Solicitacao,
  'id' | 'numero' | 'titulo' | 'tipo' | 'criadoEm' | 'prioridadeTriagem' |
  'ambienteUso' | 'documentoExigenciaUrl' | 'equipamento' | 'tipoEquipamento'
> & { unidadeOrigem: Solicitacao['unidadeOrigem'] & { endereco: string | null; distrito?: string | null } };

const FILAS = [
  { valor: '', rotulo: 'Todas' },
  { valor: '1', rotulo: 'P1' },
  { valor: '2', rotulo: 'P2' },
  { valor: '3', rotulo: 'P3' },
  { valor: 'sem-classificacao', rotulo: 'Sem classificação' },
];

function fila(s: Pendente) {
  return s.prioridadeTriagem ? String(s.prioridadeTriagem) : 'sem-classificacao';
}

function rotaGeografica(solicitacao: Pendente) {
  return solicitacao.unidadeOrigem.distrito || 'Sem distrito cadastrado';
}

function normalizar(busca: string) {
  return busca.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
}

export function TriagemPatrimonial() {
  const { usuario } = useAuth();
  const autorizado = pode(usuario, 'SOLICITACOES_GERENCIAR');
  const carga = useCarga(() => api.get<Pendente[]>('/solicitacoes/triagem'), autorizado, 'Não foi possível carregar a triagem.');
  const [busca, setBusca] = useState('');
  const [prioridade, setPrioridade] = useState('');
  const [unidadeId, setUnidadeId] = useState('');

  if (!autorizado) return <p role="alert">Seu perfil não tem acesso à triagem patrimonial.</p>;

  const pendentes = carga.dados ?? [];
  const unidades = [...new Map(pendentes.map((s) => [s.unidadeOrigem.id, s.unidadeOrigem.nome]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const termo = normalizar(busca);
  const encontrados = pendentes.filter((s) =>
    (!unidadeId || s.unidadeOrigem.id === unidadeId) && normalizar([
      codigoSolicitacao(s.numero), s.titulo, s.unidadeOrigem.nome, s.unidadeOrigem.endereco, s.unidadeOrigem.distrito,
      s.equipamento?.tombamento, s.equipamento?.descricao, s.tipoEquipamento?.nome,
    ].join(' ')).includes(termo));
  const visiveis = encontrados.filter((s) => !prioridade || fila(s) === prioridade);
  visiveis.sort((a, b) => {
    const diferencaPrioridade = (a.prioridadeTriagem ?? 4) - (b.prioridadeTriagem ?? 4);
    if (diferencaPrioridade) return diferencaPrioridade;
    if (a.prioridadeTriagem !== 3) return 0;
    return rotaGeografica(a).localeCompare(rotaGeografica(b), 'pt-BR')
      || a.unidadeOrigem.nome.localeCompare(b.unidadeOrigem.nome, 'pt-BR');
  });

  return <section className="gestao-page equipamento-pagina triagem-patrimonial">
    <div className="equipamento-pagina-cabecalho">
      <h2>Triagem Patrimonial</h2>
      <Link className="btn btn-outline" to="/solicitacoes?modulo=patrimonio#buscar-chamados">Todos os Chamados</Link>
    </div>

    <section className="form-secao triagem-patrimonial-filtros" aria-label="Filtrar solicitações aguardando triagem">
      <div className="triagem-patrimonial-campos">
        <div className="field">
          <label htmlFor="busca-triagem-patrimonial">Buscar Solicitação</label>
          <input id="busca-triagem-patrimonial" type="search" placeholder="Número, título, unidade, distrito ou tombamento"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="unidade-triagem-patrimonial">Unidade</label>
          <select id="unidade-triagem-patrimonial" value={unidadeId} onChange={(e) => setUnidadeId(e.target.value)}>
            <option value="">Todas as unidades</option>
            {unidades.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </div>
      </div>
      <div className="triagem-patrimonial-opcoes" aria-label="Prioridade">
        {FILAS.map(({ valor, rotulo }) => <button type="button" key={valor} aria-pressed={prioridade === valor}
          className={`btn ${prioridade === valor ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setPrioridade(valor)}>
          {rotulo} · {valor ? encontrados.filter((s) => fila(s) === valor).length : encontrados.length}
        </button>)}
      </div>
    </section>

    <section className="form-secao" aria-labelledby="pendentes-patrimonio">
      <h3 id="pendentes-patrimonio">Aguardando Triagem</h3>
      {carga.falha ? <p role="alert">{carga.falha}</p> : carga.carregando ? <p role="status">Carregando solicitações…</p>
        : visiveis.length === 0 ? <p role="status">Nenhuma solicitação encontrada.</p>
          : <div className="triagem-patrimonial-tabela">
            <table>
              <thead><tr><th scope="col">Prioridade</th><th scope="col">Solicitação</th><th scope="col">Unidade</th>
                <th scope="col">Recebida em</th><th scope="col">Ação</th></tr></thead>
              <tbody>{visiveis.map((s, indice) => {
                const anterior = visiveis[indice - 1];
                const iniciaRota = s.prioridadeTriagem === 3 &&
                  (anterior?.prioridadeTriagem !== 3 || rotaGeografica(anterior) !== rotaGeografica(s));
                return <Fragment key={s.id}>
                  {iniciaRota && <tr className="triagem-patrimonial-rota">
                    <th colSpan={5}>P3 · {rotaGeografica(s)}</th>
                  </tr>}
                  <tr>
                <td>
                  <span className={`triagem-patrimonial-prioridade prioridade-${fila(s)}`}>
                    {s.prioridadeTriagem ? `P${s.prioridadeTriagem}` : 'Sem classificação'}
                  </span>
                  {s.prioridadeTriagem && <small>{ORIENTACAO_TRIAGEM[s.prioridadeTriagem]}</small>}
                </td>
                <td>
                  <strong>{codigoSolicitacao(s.numero)} · {s.titulo || s.tipoEquipamento?.nome || s.equipamento?.descricao || ROTULO_TIPO_SOLICITACAO[s.tipo]}</strong>
                  <small>{ROTULO_TIPO_SOLICITACAO[s.tipo]}{s.equipamento?.tombamento && ` · ${s.equipamento.tombamento}`}</small>
                  {s.documentoExigenciaUrl && <small>Comprovante legal anexado</small>}
                </td>
                <td>{s.unidadeOrigem.nome}
                  {s.ambienteUso && <small>{AMBIENTES_PATRIMONIAIS[s.ambienteUso]}</small>}
                  {s.unidadeOrigem.endereco && <small>{s.unidadeOrigem.endereco}</small>}
                </td>
                <td>{new Date(s.criadoEm).toLocaleDateString('pt-BR')}</td>
                <td><Link className="btn btn-outline" to={`/solicitacoes/${s.id}`}
                  aria-label={`Revisar ${codigoSolicitacao(s.numero)}`}>Revisar</Link></td>
                  </tr>
                </Fragment>;
              })}</tbody>
            </table>
          </div>}
    </section>
  </section>;
}
