import { setorDaTriagem } from '../utils/perfisTriagem';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { pode } from '../utils/permissoes';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Ata } from '../types';
import { analisarAta, ROTULO_SITUACAO_ATA, type SituacaoAta } from '../utils/cadastros';
import { formatarData, formatarMoeda } from '../utils/format';
import './Cadastros.css';
import { EsqueletoTabela } from '../components/Esqueletos';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { StatusPill } from '../components/StatusPill';
import { BarraConsulta } from '../components/BarraConsulta';
import { FiltroModalidadeContratual } from '../components/ContratosLayout';

const POR_PAGINA = 10;
const VISUALIZACOES: Array<{ valor: '' | SituacaoAta; rotulo: string }> = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'ATIVA', rotulo: 'Ativas' },
  { valor: 'VENCENDO', rotulo: 'Vencendo' },
  { valor: 'VENCIDA', rotulo: 'Vencidas' },
  { valor: 'INATIVA', rotulo: 'Inativas' },
];

export function Atas() {
  const [parametros] = useSearchParams();
  const { usuario } = useAuth();
  const setor = setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
  const valorModalidade = setor ? setor.modalidade : parametros.get('modalidade');
  const modalidade = valorModalidade === 'CIVIL' || valorModalidade === 'EQUIPAMENTO' ? valorModalidade : null;
  const sufixo = modalidade ? `?modalidade=${modalidade}` : '';
  const podeEditar = pode(usuario, 'ATAS_GERENCIAR');
  const permitido = podeEditar || pode(usuario, 'ATAS_CONSULTAR');
  const [atas, setAtas] = useState<Ata[]>([]);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'' | SituacaoAta>('');
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // Falhas de carregamento: alerta nativo + o estado inline da lista (com \"Tentar novamente\")
  useAlertaNativo(erro, () => undefined);

  function carregar() {
    setCarregando(true);
    setFalha(false);
    setErro(null);
    api
      .get<Ata[]>('/atas')
      .then(setAtas)
      .catch((e) => {
        setFalha(true);
        setErro(e instanceof Error ? e.message : 'Não foi possível carregar as atas.');
      })
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    if (permitido) carregar();
  }, [permitido]);



  const visiveis = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    return atas.filter((a) => {
      const buscaOk = !alvo || [a.numero, a.fornecedor, a.descricao, a.processoSei].some((v) => v?.toLowerCase().includes(alvo));
      return (a.modalidade ?? null) === modalidade && buscaOk && (!filtro || analisarAta(a).situacao === filtro);
    });
  }, [atas, busca, filtro, modalidade]);

  useEffect(() => {
    setPagina(1);
  }, [busca, filtro, modalidade]);

  if (!permitido) return <Navigate to="/" replace />;

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;

  return (
    <section className="gestao-page inventario-page cadastro-page" aria-labelledby="atas-titulo">
      <div className="page-header inventario-cabecalho">
        <div>
          <h2 id="atas-titulo">{modalidade === 'CIVIL' ? 'Atas de Manutenção Civil' : modalidade === 'EQUIPAMENTO' ? 'Atas de Equipamentos' : 'Atas'}</h2>
        </div>
        {podeEditar && <div className="inventario-lista-acoes">
          <Link to={`/atas/nova${sufixo}`} className="btn btn-primary">
            Nova Ata
          </Link>
        </div>}
      </div>


      <div className="cadastros-atalhos instrumentos-ferramentas">
        <FiltroModalidadeContratual atas />
      </div>
      <div className="gestao-lista inventario-lista">
        <BarraConsulta
          pesquisa="Pesquisar e filtrar atas"
          menu="Visualizações das atas"
          campoBusca="Buscar atas"
          visualizacoes={VISUALIZACOES}
          filtro={filtro}
          onFiltro={(valor) => setFiltro(valor as '' | SituacaoAta)}
          busca={busca}
          onBusca={setBusca}
        />

        <div className="gestao-tabela-scroll lista-cartoes lista-cartoes--atas" role="region" aria-label="Atas" tabIndex={0} aria-busy={carregando}>
          <table>
            <caption className="gestao-sr-only">Atas de registro de preços</caption>
            <thead>
              <tr>
                <th scope="col">Ata</th>
                <th scope="col">Valor Total</th>
                <th scope="col">Saldo</th>
                <th scope="col">Utilizado</th>
                <th scope="col">Vencimento</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {carregando && <EsqueletoTabela colunas={6} />}
              {!carregando &&
                !falha &&
                visiveis.slice(inicio, inicio + POR_PAGINA).map((ata) => {
                  const a = analisarAta(ata);
                  return (
                    <tr key={ata.id}>
                      <td className="gestao-equipamento cartao-nome">
                        {podeEditar ? <Link
                          className="inventario-equipamento-link"
                          to={`/atas/${ata.id}${sufixo}`}
                          aria-label={`Editar ata ${ata.numero}`}
                        >
                          {ata.numero}
                        </Link> : <strong>{ata.numero}</strong>}
                        <div className="cadastro-sub">
                          {ata.fornecedor || ata.descricao}
                          {ata.processoSei && ` · SEI ${ata.processoSei}`}
                          {ata.unidadeEspecifica ? ` · exclusiva ${ata.unidadeEspecifica.nome}` : ''}
                        </div>
                      </td>
                      <td className="inventario-data cartao-valor" data-label="Valor total">{formatarMoeda(a.valorTotal)}</td>
                      <td className="inventario-data cartao-saldo" data-label="Saldo">{formatarMoeda(a.saldo)}</td>
                      <td className="cartao-uso" data-label="Utilizado">
                        <div className="cadastro-progresso" aria-label={`${a.utilizado.toFixed(0)}% do saldo utilizado`}>
                          <div className="cadastro-progresso-fill" style={{ width: `${Math.min(100, a.utilizado)}%` }} />
                        </div>
                        <span className="cadastro-sub">{a.utilizado.toFixed(0)}%</span>
                      </td>
                      <td className="inventario-data cartao-vencimento" data-label="Vencimento">{formatarData(ata.vencimento)}</td>
                      <td className="cartao-status">
                        <div className="cadastro-selos">
                          <StatusPill valor={a.situacao}>{ROTULO_SITUACAO_ATA[a.situacao]}</StatusPill>
                          {a.saldoBaixo && <StatusPill valor="SALDO_BAIXO">Saldo baixo</StatusPill>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        {!carregando && (falha || visiveis.length === 0) && (
          <div className="empty-state inventario-vazio">
            <span className="inventario-vazio-mensagem" role="status">
              {falha
                  ? 'Não foi possível carregar as atas.'
                  : atas.length === 0
                    ? 'Nenhuma ata cadastrada'
                    : 'Nenhuma ata encontrada'}
            </span>
            {!carregando &&
              (falha ? (
                <button className="btn btn-outline inventario-vazio-acao" onClick={carregar}>
                  Tentar Novamente
                </button>
              ) : (
                atas.length > 0 &&
                (busca || filtro) && (
                  <button
                    className="btn btn-primary inventario-vazio-acao"
                    onClick={() => {
                      setBusca('');
                      setFiltro('');
                    }}
                  >
                    Limpar Filtros
                  </button>
                )
              ))}
          </div>
        )}
        <div className="gestao-rodape">
          <span role="status">
            {carregando ? (
              'Atualizando seleção…'
            ) : falha ? (
              'Atas indisponíveis'
            ) : (
              <>
                <strong>
                  {visiveis.length} ata{visiveis.length === 1 ? '' : 's'}
                </strong>
                {visiveis.length > 0 && (
                  <span>
                    {' '}
                    · Mostrando {inicio + 1}–{Math.min(inicio + POR_PAGINA, visiveis.length)}
                  </span>
                )}
              </>
            )}
          </span>
          <div className="gestao-paginacao" role="group" aria-label="Paginação das atas">
            <button
              type="button"
              className="btn btn-outline"
              disabled={carregando || falha || paginaAtual === 1}
              onClick={() => setPagina(paginaAtual - 1)}
              aria-label="Página anterior"
            >
              Anterior
            </button>
            <span>
              Página {paginaAtual} de {totalPaginas}
            </span>
            <button
              type="button"
              className="btn btn-outline"
              disabled={carregando || falha || paginaAtual === totalPaginas}
              onClick={() => setPagina(paginaAtual + 1)}
              aria-label="Próxima página"
            >
              Próxima
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
