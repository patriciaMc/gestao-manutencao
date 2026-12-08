import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { BarraConsulta } from '../components/BarraConsulta';
import { EsqueletoTabela } from '../components/Esqueletos';
import { useCarga } from '../hooks/useCarga';
import type { Solicitacao } from '../types';
import { codigoSolicitacao, formatarData, ROTULO_TIPO_SOLICITACAO } from '../utils/format';
import { pode } from '../utils/permissoes';
import { AMBIENTES_PATRIMONIAIS, ORIENTACAO_TRIAGEM } from '../utils/triagemPatrimonial';
import './TriagemPatrimonial.css';

type Pendente = Pick<Solicitacao,
  'id' | 'numero' | 'titulo' | 'tipo' | 'criadoEm' | 'prioridadeTriagem' |
  'ambienteUso' | 'documentoExigenciaUrl' | 'equipamento' | 'tipoEquipamento'
> & { unidadeOrigem: Solicitacao['unidadeOrigem'] & { endereco: string | null; distrito?: string | null } };

const SEM_CADASTRAMENTO = 'Sem Cadastramento';
const FILAS = [
  { valor: '1', rotulo: 'P1', resumo: ORIENTACAO_TRIAGEM[1] },
  { valor: '2', rotulo: 'P2', resumo: ORIENTACAO_TRIAGEM[2] },
  { valor: '3', rotulo: 'P3', resumo: ORIENTACAO_TRIAGEM[3] },
  { valor: 'sem-cadastramento', rotulo: SEM_CADASTRAMENTO },
];
const POR_PAGINA = 10;

function fila(s: Pendente) {
  return s.prioridadeTriagem ? String(s.prioridadeTriagem) : 'sem-cadastramento';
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
  const [pagina, setPagina] = useState(1);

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

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;
  const exibidas = visiveis.slice(inicio, inicio + POR_PAGINA);
  const filtrosAtivos = Boolean(busca || unidadeId || prioridade);
  const contagens = new Map<string, number>();
  for (const solicitacao of encontrados) {
    const chave = fila(solicitacao);
    contagens.set(chave, (contagens.get(chave) ?? 0) + 1);
  }
  function limparFiltros() {
    setBusca('');
    setPrioridade('');
    setUnidadeId('');
    setPagina(1);
  }

  return <section className="gestao-page inventario-page triagem-patrimonial" aria-labelledby="triagem-patrimonial-titulo">
    <div className="page-header inventario-cabecalho">
      <h2 id="triagem-patrimonial-titulo">Triagem Patrimonial</h2>
      <div className="inventario-lista-acoes">
        <Link className="btn btn-outline" to="/solicitacoes?modulo=patrimonio#buscar-chamados">Todos os Chamados</Link>
      </div>
    </div>

    <div className="gestao-lista inventario-lista">
      <div className="triagem-patrimonial-filas" role="group" aria-label="Prioridades da Triagem">
        {FILAS.map(({ valor, rotulo, resumo }) => {
          const total = contagens.get(valor) ?? 0;
          const contagem = carga.carregando || carga.falha ? '—' : total;
          return <button key={valor} type="button" className={`triagem-patrimonial-fila prioridade-${valor}`}
            aria-label={`${rotulo} · ${contagem}`} aria-pressed={valor === prioridade}
            onClick={() => { setPrioridade(prioridade === valor ? '' : valor); setPagina(1); }}>
            <span className={`triagem-patrimonial-prioridade prioridade-${valor}`}>{rotulo}</span>
            <strong>{contagem}</strong>
            {resumo && <small>{resumo}</small>}
          </button>;
        })}
      </div>
      <BarraConsulta pesquisa="Pesquisar na Triagem Patrimonial"
        campoBusca="Buscar Solicitação" placeholderBusca="Número, título, unidade, distrito ou tombamento"
        busca={busca} onBusca={(valor) => { setBusca(valor); setPagina(1); }} />
      <div className="triagem-patrimonial-filtros">
        <div className="field">
          <label htmlFor="unidade-triagem-patrimonial">Unidade</label>
          <select id="unidade-triagem-patrimonial" value={unidadeId}
            onChange={(e) => { setUnidadeId(e.target.value); setPagina(1); }}>
            <option value="">Todas as Unidades</option>
            {unidades.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </div>
        <button className="btn btn-outline" type="button" disabled={!filtrosAtivos} onClick={limparFiltros}>Limpar Filtros</button>
      </div>
      <div className="gestao-tabela-scroll lista-cartoes lista-cartoes--fluxo triagem-patrimonial-tabela"
        role="region" aria-label="Aguardando Triagem" tabIndex={0} aria-busy={carga.carregando}>
        <table>
          <caption className="gestao-sr-only">Solicitações Aguardando Triagem</caption>
          <thead>
            <tr>
              <th scope="col">Solicitação</th>
              <th scope="col">Tipo</th>
              <th scope="col">Unidade</th>
              <th scope="col">Prioridade</th>
              <th scope="col">Recebida em</th>
              <th scope="col">Ação</th>
            </tr>
          </thead>
          <tbody>
            {carga.carregando && <EsqueletoTabela colunas={6} />}
            {!carga.carregando && !carga.falha && exibidas.map((s, indice) => {
              const anterior = exibidas[indice - 1];
              const iniciaRota = s.prioridadeTriagem === 3 &&
                (anterior?.prioridadeTriagem !== 3 || rotaGeografica(anterior) !== rotaGeografica(s));
              const codigo = codigoSolicitacao(s.numero);
              const caminho = `/solicitacoes/${s.id}`;
              const tipo = ROTULO_TIPO_SOLICITACAO[s.tipo];
              return <Fragment key={s.id}>
                {iniciaRota && <tr className="triagem-patrimonial-rota">
                  <th colSpan={6}>P3 · {rotaGeografica(s)}</th>
                </tr>}
                <tr>
                  <td className="gestao-equipamento cartao-larga">
                    <span className="req-numero">{codigo}</span>
                    <Link className="inventario-equipamento-link" to={caminho}>
                      {s.titulo || s.tipoEquipamento?.nome || s.equipamento?.descricao || tipo}
                    </Link>
                    {s.documentoExigenciaUrl && <small>Comprovante legal anexado</small>}
                  </td>
                  <td data-label="Tipo">
                    {tipo}
                    {s.equipamento?.tombamento && <small>{s.equipamento.tombamento}</small>}
                  </td>
                  <td data-label="Unidade">
                    {s.unidadeOrigem.nome}
                    {s.ambienteUso && <small>{AMBIENTES_PATRIMONIAIS[s.ambienteUso]}</small>}
                    {s.unidadeOrigem.endereco && <small>{s.unidadeOrigem.endereco}</small>}
                  </td>
                  <td data-label="Prioridade">
                    <span className={`triagem-patrimonial-prioridade prioridade-${fila(s)}`}>
                      {s.prioridadeTriagem ? `P${s.prioridadeTriagem}` : SEM_CADASTRAMENTO}
                    </span>
                    {s.prioridadeTriagem && <small>{ORIENTACAO_TRIAGEM[s.prioridadeTriagem]}</small>}
                  </td>
                  <td data-label="Recebida em">{formatarData(s.criadoEm)}</td>
                  <td className="triagem-patrimonial-acao">
                    <Link className="btn btn-outline" to={caminho} aria-label={`Revisar ${codigo}`}>Revisar</Link>
                  </td>
                </tr>
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>

      {!carga.carregando && (carga.falha || visiveis.length === 0) && (
        <div className="empty-state inventario-vazio">
          {carga.falha ? <>
            <span className="inventario-vazio-mensagem" role="alert">{carga.falha}</span>
            <button type="button" className="btn btn-outline inventario-vazio-acao" onClick={carga.recarregar}>Tentar Novamente</button>
          </> : (
            <span className="inventario-vazio-mensagem" role="status">
              {filtrosAtivos ? 'Nenhuma solicitação encontrada para os filtros selecionados.' : 'Nenhuma solicitação aguardando triagem.'}
            </span>
          )}
        </div>
      )}

      <div className="gestao-rodape">
        <span role="status">
          {carga.carregando ? 'Carregando solicitações…' : carga.falha ? 'Solicitações indisponíveis' : <>
            <strong>{visiveis.length} {visiveis.length === 1 ? 'solicitação' : 'solicitações'}</strong>
            {visiveis.length > 0 && ` · Mostrando ${inicio + 1}–${inicio + exibidas.length}`}
          </>}
        </span>
        <div className="gestao-paginacao" role="group" aria-label="Paginação das solicitações">
          <button type="button" className="btn btn-outline" aria-label="Página anterior"
            disabled={carga.carregando || Boolean(carga.falha) || paginaAtual === 1}
            onClick={() => setPagina(paginaAtual - 1)}>Anterior</button>
          <span>Página {paginaAtual} de {totalPaginas}</span>
          <button type="button" className="btn btn-outline" aria-label="Próxima página"
            disabled={carga.carregando || Boolean(carga.falha) || paginaAtual === totalPaginas}
            onClick={() => setPagina(paginaAtual + 1)}>Próxima</button>
        </div>
      </div>
    </div>
  </section>;
}
