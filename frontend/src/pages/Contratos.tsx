import { setorDaTriagem } from '../utils/perfisTriagem';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { setorDoPrestador } from '../utils/perfisPrestador';
import { pode, podeConsultarMedicao } from '../utils/permissoes';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Contrato } from '../types';
import { analisarContrato, ROTULO_STATUS_CONTRATO } from '../utils/cadastros';
import { formatarData, formatarMoeda } from '../utils/format';
import './Cadastros.css';
import { EsqueletoTabela } from '../components/Esqueletos';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { StatusPill } from '../components/StatusPill';
import { BarraConsulta } from '../components/BarraConsulta';
import { FiltroModalidadeContratual } from '../components/ContratosLayout';
import { comModalidadeContratual, modalidadeContratual } from '../utils/contratosNavegacao';

const POR_PAGINA = 10;
const SECOES_FINANCEIRAS = [
  ['aditivos', 'Aditivos'], ['empenhos', 'Empenhos'], ['dotacoes', 'Dotações'],
] as const;
const VISUALIZACOES = [
  { valor: '', rotulo: 'Todos' },
  ...Object.entries(ROTULO_STATUS_CONTRATO).map(([valor, rotulo]) => ({ valor, rotulo })),
];

export function Contratos() {
  const { usuario } = useAuth();
  const [parametros] = useSearchParams();
  const setor = setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
  const modalidadeDaConta = setorDoPrestador(usuario)?.modalidade ?? setor?.modalidade;
  const modalidade = modalidadeDaConta ?? modalidadeContratual(parametros.get('modalidade'));
  const ehPrestador = usuario?.perfil === 'TERCEIRIZADA';
  const prestadorId = ehPrestador ? usuario.prestadorId : parametros.get('prestadorId');
  const permitido =
    pode(usuario, 'CONTRATOS_GERENCIAR', 'CONTRATOS_CONSULTAR') || usuario?.perfil === 'TERCEIRIZADA';
  // A terceirizada consulta os contratos do próprio prestador, sem cadastrar nem editar
  const somenteLeitura = Boolean(setor) || usuario?.perfil === 'TERCEIRIZADA' || (usuario?.perfil === 'OPERADOR' && !pode(usuario, 'CONTRATOS_GERENCIAR'));
  const podeConsultarFinanceiro = pode(usuario, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR');
  const [prestadoresAlternados, setPrestadoresAlternados] = useState<string[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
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
      .get<Contrato[]>('/contratos')
      .then(setContratos)
      .catch((e) => {
        setFalha(true);
        setErro(e instanceof Error ? e.message : 'Não foi possível carregar os contratos.');
      })
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    if (permitido && setor?.modulo !== 'patrimonio') carregar();
  }, [permitido, setor?.modulo]);



  const visiveis = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    return contratos.filter((c) => {
      if ((ehPrestador || prestadorId) && (!prestadorId || (c.prestadorId ?? c.prestador?.id) !== prestadorId)) return false;
      if ((modalidade === 'CIVIL' || modalidade === 'EQUIPAMENTO') && !modalidadeDaConta && !c.itens.some((item) => item.modalidade === modalidade)) return false;
      const buscaOk =
        !alvo ||
        [c.numero, c.processoSei, c.objeto].some((valor) => valor?.toLowerCase().includes(alvo)) ||
        c.prestador.nome.toLowerCase().includes(alvo) ||
        c.itens.some((i) => i.servico.nome.toLowerCase().includes(alvo));
      return buscaOk && (!filtro || c.status === filtro);
    }).sort((a, b) => a.prestador.nome.localeCompare(b.prestador.nome, 'pt-BR'));
  }, [contratos, busca, filtro, prestadorId, modalidade, ehPrestador, modalidadeDaConta]);

  useEffect(() => {
    setPagina(1);
    setPrestadoresAlternados([]);
  }, [busca, filtro, prestadorId, modalidade]);

  if (!permitido) return <Navigate to="/" replace />;
  if (setor?.modulo === 'patrimonio') return <Navigate to="/atas" replace />;

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;
  const gruposDaPagina = new Map<string, { nome: string; contratos: Contrato[] }>();
  for (const contrato of visiveis.slice(inicio, inicio + POR_PAGINA)) {
    const chave = contrato.prestadorId ?? contrato.prestador.id;
    const grupo = gruposDaPagina.get(chave);
    if (grupo) grupo.contratos.push(contrato);
    else gruposDaPagina.set(chave, { nome: contrato.prestador.nome, contratos: [contrato] });
  }

  return (
    <section className="gestao-page inventario-page cadastro-page contratos-page" aria-labelledby="contratos-titulo">
      <div className="page-header inventario-cabecalho">
        <div>
          <h2 id="contratos-titulo">{ehPrestador ? 'Meus Contratos' : modalidade === 'CIVIL' ? 'Contratos Civis' : modalidade === 'EQUIPAMENTO' ? 'Contratos de Equipamentos' : 'Contratos'}</h2>
        </div>
        {!somenteLeitura && (
          <div className="inventario-lista-acoes">
            <Link to={`/contratos/novo${modalidade ? `?modalidade=${modalidade}` : ''}`} className="btn btn-primary">
              {modalidade === 'CIVIL' ? 'Novo Contrato Civil' : modalidade === 'EQUIPAMENTO' ? 'Novo Contrato de Equipamentos' : 'Novo Contrato'}
            </Link>
          </div>
        )}
      </div>


      {!ehPrestador && <div className="cadastros-atalhos instrumentos-ferramentas">
        <FiltroModalidadeContratual />
        {(prestadorId || !somenteLeitura) && <nav className="actions-row" aria-label="Atalhos de Contratos">
          {prestadorId && <Link to={modalidade ? `/contratos?modalidade=${modalidade}` : '/contratos'} className="btn btn-outline">Todos os Prestadores</Link>}
          {!somenteLeitura && <>
            <Link className="btn btn-outline" to={comModalidadeContratual('/contratos/prestadores', modalidade)}>Cadastro de Prestadores</Link>
            <Link className="btn btn-outline" to={comModalidadeContratual('/contratos/prestadores/tipos', modalidade)}>Serviços de Contrato</Link>
          </>}
        </nav>}
      </div>}
      <div className="gestao-lista inventario-lista">
        <BarraConsulta
          pesquisa="Pesquisar e filtrar contratos"
          menu="Visualizações dos contratos"
          campoBusca="Buscar Contratos"
          visualizacoes={VISUALIZACOES}
          filtro={filtro}
          onFiltro={setFiltro}
          busca={busca}
          onBusca={setBusca}
        />

        <div className="gestao-tabela-scroll lista-cartoes lista-cartoes--atas" role="region" aria-label="Contratos" tabIndex={0} aria-busy={carregando}>
          <table>
            <caption className="gestao-sr-only">Contratos de manutenção e serviços</caption>
            <thead>
              <tr>
                <th scope="col">Prestadores e Contratos</th>
                <th scope="col">Valor Total</th>
                <th scope="col">Saldo</th>
                <th scope="col">Utilizado</th>
                <th scope="col">Vencimento</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            {carregando && <tbody><EsqueletoTabela colunas={6} /></tbody>}
            {!carregando && !falha && Array.from(gruposDaPagina, ([chave, grupo]) => {
              const aberto = Boolean(busca.trim() || filtro || prestadorId) !== prestadoresAlternados.includes(chave);
              return <tbody key={chave}>
                {!ehPrestador && <tr className="contratos-prestador">
                  <th scope="rowgroup" colSpan={6}>
                    <div className="contratos-prestador-acoes">
                      <button type="button" className="btn btn-outline contratos-prestador-toggle" aria-expanded={aberto}
                        onClick={() => setPrestadoresAlternados((lista) => lista.includes(chave)
                          ? lista.filter((id) => id !== chave) : [...lista, chave])}>
                        <span className="contratos-prestador-nome">
                          <strong>{grupo.nome}</strong>
                        </span>
                        <span className="contratos-prestador-total">
                          {grupo.contratos.length} {grupo.contratos.length === 1 ? 'contrato' : 'contratos'}
                          <span aria-hidden="true">{aberto ? '▾' : '▸'}</span>
                        </span>
                      </button>
                      {aberto && !somenteLeitura && <Link className="btn btn-outline"
                        to={comModalidadeContratual(`/contratos/prestadores/${encodeURIComponent(chave)}`, modalidade)}>Ficha do Prestador</Link>}
                    </div>
                  </th>
                </tr>}
                {(ehPrestador || aberto) && grupo.contratos.map((c) => {
                  const a = analisarContrato(c);
                  return (
                    <tr className="contratos-linha" key={c.id}>
                      <td className="gestao-equipamento cartao-nome">
                        <Link
                          className="inventario-equipamento-link"
                          to={comModalidadeContratual(`/contratos/${c.id}`, modalidade)}
                          aria-label={`${somenteLeitura ? 'Ver' : 'Editar'} contrato ${c.numero}`}
                        >
                          {c.numero}
                        </Link>
                        {c.processoSei && <div className="cadastro-sub">SEI {c.processoSei}</div>}
                        <div className="contratos-atalhos-financeiros">
                          {podeConsultarFinanceiro && SECOES_FINANCEIRAS.map(([aba, rotulo]) => <Link key={aba} className="btn btn-outline"
                            to={`/contratos/${c.id}/financeiro?aba=${aba}${modalidade ? `&modalidade=${modalidade}` : ''}`}>{rotulo}</Link>)}
                        {podeConsultarMedicao(usuario) && <>
                          {(!modalidade || modalidade === 'CIVIL') && c.itens.some((item) => item.modalidade === 'CIVIL') &&
                            <Link className="btn btn-outline" to={`/medicao/civil?contratoId=${c.id}`}>Medição Civil</Link>}
                          {(!modalidade || modalidade === 'EQUIPAMENTO') && c.itens.some((item) => item.modalidade === 'EQUIPAMENTO') &&
                            <Link className="btn btn-outline" to={`/medicao/equipamentos?contratoId=${c.id}`}>Medição de Equipamentos</Link>}
                        </>}
                        </div>
                      </td>
                      <td className="inventario-data cartao-valor" data-label="Valor total">
                        {a.valorTotal === null ? '—' : formatarMoeda(a.valorTotal)}
                      </td>
                      <td className="inventario-data cartao-saldo" data-label="Saldo">
                        {a.saldo === null ? '—' : formatarMoeda(a.saldo)}
                      </td>
                      <td className="cartao-uso" data-label="Utilizado">
                        {a.utilizado === null ? (
                          '—'
                        ) : (
                          <>
                            <div className="cadastro-progresso" aria-label={`${a.utilizado.toFixed(0)}% do saldo utilizado`}>
                              <div className="cadastro-progresso-fill" style={{ width: `${Math.min(100, a.utilizado)}%` }} />
                            </div>
                            <span className="cadastro-sub">{a.utilizado.toFixed(0)}%</span>
                          </>
                        )}
                      </td>
                      <td className="inventario-data cartao-vencimento" data-label="Vencimento">{formatarData(c.vigenciaFim)}</td>
                      <td className="cartao-status">
                        <div className="cadastro-selos">
                          <StatusPill valor={c.status}>{ROTULO_STATUS_CONTRATO[c.status]}</StatusPill>
                          {a.saldoBaixo && <StatusPill valor="SALDO_BAIXO">Saldo baixo</StatusPill>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>;
            })}
          </table>
        </div>
        {!carregando && (falha || visiveis.length === 0) && (
          <div className="empty-state inventario-vazio">
            <span className="inventario-vazio-mensagem" role="status">
              {falha
                  ? 'Não foi possível carregar os contratos.'
                  : contratos.length === 0
                    ? 'Nenhum contrato cadastrado'
                    : 'Nenhum contrato encontrado'}
            </span>
            {!carregando &&
              (falha ? (
                <button className="btn btn-outline inventario-vazio-acao" onClick={carregar}>
                  Tentar Novamente
                </button>
              ) : (
                contratos.length > 0 &&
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
              'Contratos indisponíveis'
            ) : (
              <>
                <strong>
                  {visiveis.length} contrato{visiveis.length === 1 ? '' : 's'}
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
          <div className="gestao-paginacao" role="group" aria-label="Paginação dos contratos">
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
