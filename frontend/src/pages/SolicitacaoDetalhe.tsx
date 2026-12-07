import { AMBIENTES_PATRIMONIAIS, IMPACTOS_PATRIMONIAIS, FINALIDADES_PATRIMONIAIS } from '../utils/triagemPatrimonial';
import { pode } from '../utils/permissoes';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { caminhoConversa } from '../utils/conversas';
import { HistoricoRecolhivel } from '../components/HistoricoRecolhivel';
import './Solicitacoes.css';
import { api } from '../api/client';
import { ImagemProtegida, LinkArquivoProtegido } from '../components/ArquivoProtegido';
import { useAuth } from '../auth/AuthContext';
import { StatusPill } from '../components/StatusPill';
import type { EventoSolicitacao, Solicitacao } from '../types';
import { codigoSolicitacao, formatarData, formatarDataHora, formatarMoeda, ROTULO_TIPO_SOLICITACAO } from '../utils/format';
import { nomeItem, rotuloEvento, statusExibido, tituloSolicitacao, TIPOS_COM_ATA } from '../utils/solicitacao';
import { useCarga } from '../hooks/useCarga';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { EsqueletoDetalhe } from '../components/Esqueletos';
import { type ItemAcao, MenuAcoes } from '../components/MenuAcoes';

type ConferenciaLayout = { indisponivel: true } | {
  indisponivel?: false;
  aprovado: number | null;
  temPba: boolean;
  inventario: number;
  comprometido: number;
  projetado: number;
  exigeExcecao: boolean;
};

export function SolicitacaoDetalhe() {
  const { id } = useParams();
  const [solicitacao, setSolicitacao] = useState<Solicitacao | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [historico, setHistorico] = useState<EventoSolicitacao[] | null>(null);
  const [falhaHistorico, setFalhaHistorico] = useState(false);
  const requisicao = useRef(0);

  const carregar = useCallback(() => {
    const idRequisicao = ++requisicao.current;
    setFalha(null);
    api
      .get<Solicitacao>(`/solicitacoes/${id}`)
      .then((dados) => {
        if (idRequisicao === requisicao.current) setSolicitacao(dados);
      })
      .catch((e) => {
        if (idRequisicao === requisicao.current) {
          setFalha(e instanceof Error ? e.message : 'Não foi possível carregar a solicitação.');
        }
      });
    // O histórico é complementar: se falhar, a página segue funcionando
    api
      .get<EventoSolicitacao[]>(`/solicitacoes/${id}/historico`)
      .then((eventos) => {
        if (idRequisicao !== requisicao.current) return;
        setHistorico(Array.isArray(eventos) ? eventos : []);
        setFalhaHistorico(false);
      })
      .catch(() => {
        if (idRequisicao === requisicao.current) setFalhaHistorico(true);
      });
  }, [id]);

  useEffect(() => {
    setSolicitacao(null);
    setHistorico(null);
    carregar();
    return () => {
      requisicao.current += 1;
    };
  }, [carregar]);

  if (falha) {
    return (
      <section className="gestao-page equipamento-pagina">
        <div className="error-banner" role="alert">{falha}</div>
        <button type="button" className="btn btn-outline" onClick={carregar}>
          Tentar Novamente
        </button>
      </section>
    );
  }

  if (!solicitacao) {
    return <EsqueletoDetalhe rotulo="Carregando solicitação…" />;
  }

  return (
    <ConteudoSolicitacao
      solicitacao={solicitacao}
      historico={historico}
      falhaHistorico={falhaHistorico}
      onAtualizado={() => {
        // Segue na página — dá pra continuar o fluxo (aprovar → reservar →
        // lançar no Branet...) sem reabrir a cada passo
        carregar();
      }}
    />
  );
}

function ConteudoSolicitacao({
  solicitacao: s,
  historico,
  falhaHistorico,
  onAtualizado,
}: {
  solicitacao: Solicitacao;
  historico: EventoSolicitacao[] | null;
  falhaHistorico: boolean;
  onAtualizado: () => void;
}) {
  const { usuario } = useAuth();
  const [erro, setErro] = useState<string | null>(null);
  useAlertaNativo(erro, () => setErro(null));
  const [motivo, setMotivo] = useState('');
  const [autorizarExcecao, setAutorizarExcecao] = useState(false);
  const [motivoExcecao, setMotivoExcecao] = useState('');
  const [prioridade, setPrioridade] = useState('');
  // Painel de ação aberto pelo menu "Ações" (cada um pede os dados da ação)
  const [acaoPendente, setAcaoPendente] = useState<'aprovar' | 'negar' | 'branet' | 'ajuste' | 'recebimento' | null>(null);
  // Gestor: aprovar Recolha exige escolher direto em qual das duas etapas ela
  // já está — não escolhe mais um galpão (feedback 27/08)
  const [etapaRecolha, setEtapaRecolha] = useState<'PATRIMONIO' | 'BRANET' | ''>('');
  // Gestor: lançar no Branet (número do pedido + tombamento de cada item)
  const [numeroPedidoBranet, setNumeroPedidoBranet] = useState('');
  const [itensBranet, setItensBranet] = useState(
    Array.from({ length: s.quantidade ?? 1 }, () => ({ tombamento: '', descricao: '' })),
  );
  // Unidade: confirmar recebimento (OK/Não OK + tombamento de cada item)
  const [recebimentoOk, setRecebimentoOk] = useState<boolean | null>(null);
  const [observacaoRecebimento, setObservacaoRecebimento] = useState('');
  const [tombamentosConfirmados, setTombamentosConfirmados] = useState<Record<string, string>>({});
  // Gestor: ajustar tombamento (corrigir divergência antes de concluir)
  const [itensAjuste, setItensAjuste] = useState(
    () => (s.itensGerados ?? []).map((eq) => ({ equipamentoId: eq.id, tombamento: eq.tombamento })),
  );

  // A página fica aberta entre uma ação e outra (feedback 18/08 — não precisa
  // reabrir pra cada passo do fluxo), então os formulários de ação precisam
  // resetar sozinhos sempre que o status muda, senão ficam com lixo da etapa anterior
  useEffect(() => {
    setAcaoPendente(null);
    setMotivo('');
    setPrioridade('');
    setNumeroPedidoBranet('');
    setItensBranet(Array.from({ length: s.quantidade ?? 1 }, () => ({ tombamento: '', descricao: '' })));
    setRecebimentoOk(null);
    setObservacaoRecebimento('');
    setTombamentosConfirmados({});
    setItensAjuste((s.itensGerados ?? []).map((eq) => ({ equipamentoId: eq.id, tombamento: eq.tombamento })));
    setEtapaRecolha('');
  }, [s.status]);

  // O ajuste de tombamento não muda o status, então o efeito acima não roda:
  // sincroniza os campos com os tombamentos recarregados do servidor.
  const chaveItensGerados = (s.itensGerados ?? []).map((eq) => `${eq.id}:${eq.tombamento}`).join('|');
  useEffect(() => {
    setItensAjuste((s.itensGerados ?? []).map((eq) => ({ equipamentoId: eq.id, tombamento: eq.tombamento })));
  }, [chaveItensGerados]);

  const ehAdministrador = pode(usuario, 'SOLICITACOES_GERENCIAR');
  // Confirmação de recebimento de Ampliação/Substituição, saída e retorno de
  // Empréstimo/Cessão são só da Unidade de origem — nem o Gestor de
  // Patrimônio pode fazer isso por ela (feedback 18/08)
  const souUnidadeOrigem = usuario?.perfil === 'UNIDADE' && usuario.unidadeId === s.unidadeOrigem.id;

  const [ocupado, setOcupado] = useState(false);

  async function executar(acao: () => Promise<unknown>) {
    setErro(null);
    setOcupado(true);
    try {
      await acao();
      onAtualizado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro');
    } finally {
      setOcupado(false);
    }
  }

  const temLayout = Boolean(s.layoutProjetoId || s.programacaoLayoutId);
  const precisaPrioridadeManual = TIPOS_COM_ATA.includes(s.tipo) && !s.prioridadeTriagem;
  const aprovacaoPedeDados = precisaPrioridadeManual || s.tipo === 'RECOLHA' || temLayout;
  const consultandoLayout = ehAdministrador && s.status === 'PENDENTE_APROVACAO' && temLayout && acaoPendente === 'aprovar';
  const cargaLayout = useCarga(
    () => api.get<ConferenciaLayout | null>(`/solicitacoes/${s.id}/conferencia-layout`),
    consultandoLayout, 'Não foi possível conferir o padrão da PBA.',
  );
  const conferencia = cargaLayout.dados?.indisponivel ? null : cargaLayout.dados;
  const exigeExcecao = Boolean(conferencia?.exigeExcecao);
  const excecaoIncompleta = temLayout && (
    cargaLayout.carregando || !conferencia || Boolean(cargaLayout.falha)
    || (exigeExcecao && (!autorizarExcecao || motivoExcecao.trim().length < 5))
  );

  function aprovarDireto() {
    return executar(() => api.post(`/solicitacoes/${s.id}/aprovar`, {}));
  }

  const ajustandoTombamento = acaoPendente === 'ajuste';
  const fechar = () => setAcaoPendente(null);

  // Leva o foco ao primeiro campo da ação aberta
  useEffect(() => {
    if (!acaoPendente) return;
    const alvo = {
      aprovar: 'solicitacao-prioridade',
      negar: 'solicitacao-motivo',
      branet: 'branet-pedido',
      ajuste: 'ajuste-tombamento-0',
      recebimento: '',
    }[acaoPendente];
    if (alvo) document.getElementById(alvo)?.focus({ preventScroll: true });
  }, [acaoPendente]);

  const pendente = s.status === 'PENDENTE_APROVACAO';
  const aguardandoDisponibilidade = s.status === 'AGUARDANDO_DISPONIBILIDADE';

  // O que o usuário pode fazer nesta solicitação agora (menu "Ações"): ações diretas executam na hora;
  // as que pedem dados abrem um painel logo abaixo do cabeçalho
  const itensMenu: ItemAcao[] = [];
  const item = (id: string, rotulo: string, aoEscolher: () => void, extra: Partial<ItemAcao> = {}) =>
    itensMenu.push({ id, rotulo, aoEscolher, ...extra });
  const direta = (operacao: () => Promise<unknown>) => () => void executar(operacao);
  if (ehAdministrador && pendente) {
    item('aprovar', 'Aprovar solicitação', () => {
      if (!aprovacaoPedeDados) {
        void aprovarDireto();
        return;
      }
      setAutorizarExcecao(false);
      setMotivoExcecao('');
      setAcaoPendente('aprovar');
    });
    item('negar', 'Negar solicitação', () => setAcaoPendente('negar'));
  }
  if (ehAdministrador && aguardandoDisponibilidade) {
    item('reservar', 'Reservar do estoque', direta(() => api.post(`/solicitacoes/${s.id}/tentar-reservar-estoque`)), {
      desabilitada: !s.disponivelParaReserva,
      dica: !s.disponivelParaReserva ? 'Ainda não há estoque disponível' : undefined,
    });
  }
  if (ehAdministrador && s.status === 'RESERVADO') item('branet', 'Lançar no Branet', () => setAcaoPendente('branet'));
  if (ehAdministrador && s.status === 'AGUARDANDO_VALIDACAO') {
    if ((s.itensGerados?.length ?? 0) > 0) item('ajuste', 'Ajustar tombamento', () => setAcaoPendente('ajuste'));
    item('concluir', 'Concluir solicitação', direta(() => api.post(`/solicitacoes/${s.id}/concluir`)));
  }
  if (s.tipo === 'EMPRESTIMO' && s.status === 'AGUARDANDO_SAIDA' && souUnidadeOrigem) {
    item('saida', 'Confirmar saída', direta(() => api.post(`/solicitacoes/${s.id}/confirmar-saida`)));
  }
  if (TIPOS_COM_ATA.includes(s.tipo) && s.status === 'AGUARDANDO_ENTREGA' && souUnidadeOrigem) {
    item('recebimento', 'Confirmar recebimento', () => setAcaoPendente('recebimento'));
  }
  if (s.tipo === 'EMPRESTIMO' && s.status === 'AGUARDANDO_RETORNO' && souUnidadeOrigem) {
    item('retorno', 'Confirmar retorno do item', direta(() => api.post(`/solicitacoes/${s.id}/confirmar-retorno`)));
  }
  if (s.tipo === 'RECOLHA' && s.status === 'AGUARDANDO_ENTREGA' && souUnidadeOrigem) {
    item('recolha', 'Confirmar recolha', direta(() => api.post(`/solicitacoes/${s.id}/confirmar-recolha`)));
  }

  const statusAtual = statusExibido(s);
  const tipoTexto = ROTULO_TIPO_SOLICITACAO[s.tipo];

  return (
    <section className="gestao-page equipamento-pagina" aria-labelledby="solicitacao-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div>
          <div className="equipamento-titulo-linha">
            <h2 id="solicitacao-titulo">{tituloSolicitacao(s)}</h2>
            <span className="req-numero req-numero--titulo" aria-label={`Número ${codigoSolicitacao(s.numero)}`}>{codigoSolicitacao(s.numero)}</span>
            <StatusPill valor={statusAtual.valor}>{statusAtual.texto}</StatusPill>
          </div>
        </div>
        <div className="inventario-lista-acoes">
          <Link className="btn btn-outline" to={caminhoConversa('solicitacao', s.id)}>
            Conversar
          </Link>
          <MenuAcoes itens={itensMenu} ocupado={ocupado} />
        </div>
      </div>


      <div className="solicitacao-lateral">
        <div className="solicitacao-acoes">
          {/* Aprovar (quando pede dados: prioridade ou etapa) ou negar — sem escolher ata aqui (o sistema decide sozinho
              se reserva do estoque ou fica aguardando disponibilidade) */}
          {ehAdministrador && pendente && (acaoPendente === 'aprovar' || acaoPendente === 'negar') && (
            <div className="actions-box">
              <div className="actions-title">{acaoPendente === 'aprovar' ? 'Aprovar solicitação' : 'Negar solicitação'}</div>
              {acaoPendente === 'aprovar' && (
                <>
                  {precisaPrioridadeManual && (
                    <div className="field">
                      <label htmlFor="solicitacao-prioridade">Prioridade *</label>
                      <select id="solicitacao-prioridade" value={prioridade} onChange={(e) => setPrioridade(e.target.value)} required>
                        <option value="" disabled>
                          Selecione...
                        </option>
                        <option value="1">1 — Alta</option>
                        <option value="2">2 — Média</option>
                        <option value="3">3 — Baixa</option>
                      </select>
                    </div>
                  )}
                  {temLayout && <div className="field">
                    {cargaLayout.carregando && <span role="status">Conferindo o padrão da PBA…</span>}
                    {cargaLayout.falha && <span role="alert">{cargaLayout.falha}</span>}
                    {cargaLayout.dados?.indisponivel && <span role="alert">A alteração de layout vinculada está indisponível.</span>}
                    {conferencia && !cargaLayout.carregando && !cargaLayout.falha && <>
                      <strong>Quantitativo da unidade</strong>
                      <span>Inventário: {conferencia.inventario} · Comprometido: {conferencia.comprometido} · Após o pedido: {conferencia.projetado}</span>
                      <span>{conferencia.aprovado !== null ? `Limite aprovado na PBA: ${conferencia.aprovado}`
                        : conferencia.temPba ? 'O tipo de item não consta na PBA da unidade.' : 'A unidade ainda não tem um padrão PBA cadastrado.'}</span>
                      {exigeExcecao && <>
                        <label className="opcao-radio">
                          <input type="checkbox" checked={autorizarExcecao}
                            onChange={(e) => setAutorizarExcecao(e.target.checked)} />
                          Autorizar inclusão fora do padrão para esta alteração de layout
                        </label>
                        {autorizarExcecao && <div className="field">
                          <label htmlFor="motivo-excecao-layout">Justificativa da autorização *</label>
                          <textarea id="motivo-excecao-layout" rows={3} maxLength={1000}
                            value={motivoExcecao} onChange={(e) => setMotivoExcecao(e.target.value)} />
                        </div>}
                      </>}
                    </>}
                    <div><button type="button" className="btn btn-outline" disabled={ocupado || cargaLayout.carregando}
                      onClick={cargaLayout.recarregar}>Atualizar quantitativo</button></div>
                  </div>}
                  {s.tipo === 'RECOLHA' && (
                    <fieldset className="opcoes-radio opcoes-radio--grupo">
                      <legend>Etapa da Recolha</legend>
                      <label className="opcao-radio">
                        <input type="radio" name="etapa-recolha" checked={etapaRecolha === 'PATRIMONIO'} onChange={() => setEtapaRecolha('PATRIMONIO')} />
                        Aguardando Recolha pelo Patrimônio
                      </label>
                      <label className="opcao-radio">
                        <input type="radio" name="etapa-recolha" checked={etapaRecolha === 'BRANET'} onChange={() => setEtapaRecolha('BRANET')} />
                        Aguardando Recolha pelo Branet
                      </label>
                    </fieldset>
                  )}
                </>
              )}
              {acaoPendente === 'negar' && (
                <div className="field">
                  <label htmlFor="solicitacao-motivo">Motivo da Negação *</label>
                  <input id="solicitacao-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                </div>
              )}
              <div className="actions-row">
                <button type="button" className="btn btn-outline" onClick={fechar}>
                  Cancelar
                </button>
                {acaoPendente === 'aprovar' ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={ocupado || excecaoIncompleta || (precisaPrioridadeManual && !prioridade) || (s.tipo === 'RECOLHA' && !etapaRecolha)}
                    onClick={() =>
                      executar(() =>
                        api.post(`/solicitacoes/${s.id}/aprovar`, {
                          ...(prioridade ? { prioridade: Number(prioridade) } : {}),
                          ...(etapaRecolha ? { etapaRecolha } : {}),
                          ...(exigeExcecao && autorizarExcecao && { motivoExcecaoLayout: motivoExcecao.trim() }),
                        }),
                      )
                    }
                  >
                    {exigeExcecao ? 'Autorizar e aprovar' : 'Confirmar aprovação'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={ocupado || !motivo.trim()}
                    onClick={() => executar(() => api.post(`/solicitacoes/${s.id}/negar`, { motivo }))}
                  >
                    Confirmar Negação
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Reservado: informa o número do pedido Branet. Ampliação/Substituição também informam o tombamento de cada
              item, o que já cadastra os equipamentos e avança pra Aguardando Entrega (feedback do cliente 17/08: quem
              lida com o tombamento agora é o Gestor, não mais o Galpão depois). Cessão de Uso reservou do estoque na
              própria criação e não gera tombamento novo (destino externo) — só registra o número do pedido e já conclui. */}
          {ehAdministrador && s.status === 'RESERVADO' && acaoPendente === 'branet' && (
            <div className="actions-box">
              <div className="actions-title">Lançar no Branet</div>
              <div className="field">
                <label htmlFor="branet-pedido">Número do Pedido *</label>
                <input id="branet-pedido" value={numeroPedidoBranet} onChange={(e) => setNumeroPedidoBranet(e.target.value)} />
              </div>
              {s.tipo !== 'CESSAO_USO' && (
                <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) minmax(0,1.4fr)' } as React.CSSProperties}>
                  <div className="itens-cabecalho" aria-hidden>
                    <span>Tombamento</span>
                    <span>Descrição</span>
                  </div>
                  {itensBranet.map((item, i) => (
                    <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                      <div className="itens-celula" data-rotulo="Tombamento">
                        <input
                          aria-label={`Tombamento do item ${i + 1}`}
                          value={item.tombamento}
                          onChange={(e) => {
                            const novos = [...itensBranet];
                            novos[i] = { ...item, tombamento: e.target.value };
                            setItensBranet(novos);
                          }}
                        />
                      </div>
                      <div className="itens-celula" data-rotulo="Descrição">
                        <input
                          aria-label={`Descrição do item ${i + 1}`}
                          value={item.descricao}
                          onChange={(e) => {
                            const novos = [...itensBranet];
                            novos[i] = { ...item, descricao: e.target.value };
                            setItensBranet(novos);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="actions-row">
                <button type="button" className="btn btn-outline" onClick={fechar}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={ocupado || !numeroPedidoBranet || (s.tipo !== 'CESSAO_USO' && itensBranet.some((i) => !i.tombamento || !i.descricao))}
                  onClick={() =>
                    executar(() =>
                      api.post(`/solicitacoes/${s.id}/lancar-branet`, {
                        numeroPedidoBranet,
                        ...(s.tipo !== 'CESSAO_USO' ? { itens: itensBranet } : {}),
                      }),
                    )
                  }
                >
                  Lançar no Branet
                </button>
              </div>
            </div>
          )}

          {/* Validação final: ajustar o tombamento (concluir é uma ação direta do menu) */}
          {ehAdministrador && s.status === 'AGUARDANDO_VALIDACAO' && ajustandoTombamento && (
            <div className="actions-box">
              <div className="actions-title">Ajustar tombamento</div>
              <div className="field">
                <span id="ajuste-tombamento-rotulo" className="rotulo-campo">
                  Tombamento *
                </span>
                <div className="campos-empilhados" role="group" aria-labelledby="ajuste-tombamento-rotulo">
                  {itensAjuste.map((item, i) => (
                    <input
                      key={item.equipamentoId}
                      id={`ajuste-tombamento-${i}`}
                      aria-label={`Tombamento do item ${i + 1}`}
                      value={item.tombamento}
                      onChange={(e) => {
                        const novos = [...itensAjuste];
                        novos[i] = { ...item, tombamento: e.target.value };
                        setItensAjuste(novos);
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="actions-row">
                <button type="button" className="btn btn-outline" onClick={fechar}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={ocupado}
                  onClick={() =>
                    executar(async () => {
                      await api.patch(`/solicitacoes/${s.id}/ajustar-tombamento`, { itens: itensAjuste });
                      setAcaoPendente(null);
                    })
                  }
                >
                  Salvar Ajuste
                </button>
              </div>
            </div>
          )}

          {/* Ampliação/Substituição: a unidade solicitante confirma o recebimento do item (já com tombamento, lançado
              pelo Gestor) — OK/Não OK binário; se OK, confirma o tombamento de cada item pra bater com o cadastrado
              (feedback do cliente 17/08). Não conclui sozinho, aguarda validação. Só a Unidade — nem o Administrador
              confirma isso por ela (feedback 18/08). */}
          {TIPOS_COM_ATA.includes(s.tipo) && s.status === 'AGUARDANDO_ENTREGA' && souUnidadeOrigem && acaoPendente === 'recebimento' && (
            <div className="actions-box">
              <div className="actions-title">Confirmar recebimento</div>
              <fieldset className="opcoes-radio">
                <legend className="gestao-sr-only">Situação do Recebimento</legend>

                <div>
                  <label className="opcao-radio">
                    <input type="radio" name="recebimento" checked={recebimentoOk === true} onChange={() => setRecebimentoOk(true)} />
                    Recebido Corretamente
                  </label>
                  {recebimentoOk === true && (s.itensGerados ?? []).length > 0 && (
                    <div className="opcao-radio-detalhe">
                      <span id="recebimento-patrimonio" className="rotulo-campo">
                        Confirme o nº de patrimônio *
                      </span>
                      <div className="campos-empilhados" role="group" aria-labelledby="recebimento-patrimonio">
                        {(s.itensGerados ?? []).map((eq, i) => (
                          <input
                            key={eq.id}
                            aria-label={`Nº de patrimônio do item ${i + 1}`}
                            value={tombamentosConfirmados[eq.id] ?? ''}
                            onChange={(e) => setTombamentosConfirmados({ ...tombamentosConfirmados, [eq.id]: e.target.value })}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="opcao-radio">
                    <input type="radio" name="recebimento" checked={recebimentoOk === false} onChange={() => setRecebimentoOk(false)} />
                    Com Divergência
                  </label>
                  {recebimentoOk === false && (
                    <div className="opcao-radio-detalhe">
                      <div className="field">
                        <label htmlFor="recebimento-observacao">Qual a Divergência? *</label>
                        <input id="recebimento-observacao" value={observacaoRecebimento} onChange={(e) => setObservacaoRecebimento(e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              </fieldset>
              <div className="actions-row">
                <button type="button" className="btn btn-outline" onClick={fechar}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    ocupado ||
                    recebimentoOk === null ||
                    (recebimentoOk === false && !observacaoRecebimento.trim()) ||
                    (recebimentoOk === true && (s.itensGerados ?? []).some((eq) => !tombamentosConfirmados[eq.id]?.trim()))
                  }
                  onClick={() =>
                    executar(() =>
                      api.post(`/solicitacoes/${s.id}/confirmar-recebimento`, {
                        ok: recebimentoOk,
                        ...(recebimentoOk === false ? { observacao: observacaoRecebimento } : {}),
                        ...(recebimentoOk === true
                          ? {
                              itens: (s.itensGerados ?? []).map((eq) => ({
                                equipamentoId: eq.id,
                                tombamentoConfirmado: tombamentosConfirmados[eq.id],
                              })),
                            }
                          : {}),
                      }),
                    )
                  }
                >
                  Confirmar Recebimento
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="solicitacao-layout">
          <section className="equipamento-secao solicitacao-informacoes">
            <h3>Informações da Solicitação</h3>
            <dl className="equipamento-dados">
              {/* Unidade e solicitante sempre abrem a tabela */}
              <div>
                <dt>Unidade</dt>
                <dd>{s.unidadeOrigem.nome}</dd>
              </div>
              {s.ambienteUso && <div><dt>Ambiente de uso</dt><dd>{AMBIENTES_PATRIMONIAIS[s.ambienteUso]}</dd></div>}
              {s.impactoAtendimento && <div><dt>Impacto no atendimento</dt><dd>{IMPACTOS_PATRIMONIAIS[s.impactoAtendimento]}</dd></div>}
              {s.finalidadePatrimonial && <div><dt>Finalidade</dt><dd>{FINALIDADES_PATRIMONIAIS[s.finalidadePatrimonial]}</dd></div>}
              {s.prioridadeTriagem && <div><dt>Prioridade da triagem</dt><dd>P{s.prioridadeTriagem}</dd></div>}
              {/* Recolha sempre vai pro galpão padrão — não é informação relevante
                  pra mostrar (feedback do cliente 27/08) */}
              {s.unidadeDestino && s.tipo !== 'RECOLHA' && (
                <div>
                  <dt>Unidade de Destino</dt>
                  <dd>{s.unidadeDestino.nome}</dd>
                </div>
              )}
              {s.criadoPor && (
                <div>
                  <dt>Solicitado por</dt>
                  <dd>{s.criadoPor.nome}</dd>
                </div>
              )}
              {s.entidadeExternaNome && (
                <div>
                  <dt>Entidade Externa</dt>
                  <dd>{s.entidadeExternaNome}</dd>
                </div>
              )}
              <div>
                <dt>Tipo</dt>
                <dd>{tipoTexto}</dd>
              </div>
              <div>
                <dt>Item</dt>
                <dd>
                  {nomeItem(s)}
                  {(s.equipamento?.tombamento ?? s.tipoEquipamento?.codigo) && (
                    <span className="dado-apoio">{s.equipamento?.tombamento ?? s.tipoEquipamento?.codigo}</span>
                  )}
                </dd>
              </div>
              {s.prioridade && (
                <div>
                  <dt>Prioridade</dt>
                  <dd>{s.prioridade}</dd>
                </div>
              )}
              {s.quantidade && s.tipo !== 'CESSAO_USO' && (
                <div>
                  <dt>Quantidade</dt>
                  <dd>{s.quantidade}</dd>
                </div>
              )}
              {s.numerosPatrimonio && s.numerosPatrimonio.length > 0 && (
                <div>
                  <dt>{s.numerosPatrimonio.length > 1 ? 'Nºs de Patrimônio' : 'Nº de Patrimônio'}</dt>
                  <dd>{s.numerosPatrimonio.join(', ')}</dd>
                </div>
              )}
              <div>
                <dt>Solicitado em</dt>
                <dd>{formatarData(s.criadoEm)}</dd>
              </div>
              {s.dataRetornoPrevista && (
                <div>
                  <dt>Retorno Previsto</dt>
                  <dd>{formatarData(s.dataRetornoPrevista)}</dd>
                </div>
              )}
              {s.processoSei && <div><dt>Processo SEI</dt><dd>{s.processoSei}</dd></div>}
              {temLayout && <div><dt>Alteração de layout</dt><dd>{s.layoutProjeto?.titulo ?? s.programacaoLayout?.titulo ?? 'Vinculada'}</dd></div>}
              {s.motivoExcecaoLayout && <div><dt>Inclusão fora do padrão autorizada</dt><dd>{s.motivoExcecaoLayout}</dd></div>}
              {s.ata && ehAdministrador && (
                <div>
                  <dt>Ata Vinculada</dt>
                  <dd>
                    {s.ata.numero} {s.valorVinculado && `(${formatarMoeda(s.valorVinculado)})`}
                  </dd>
                </div>
              )}
            </dl>
          </section>

        <div className="solicitacao-textos">
          <section className="equipamento-secao solicitacao-secao-texto">
            <h3>Justificativa</h3>
            <p>{s.justificativa}</p>
          </section>

          <section className="equipamento-secao solicitacao-secao-texto">
            <h3>Anexos</h3>
            {s.documentoExigenciaUrl && <p><LinkArquivoProtegido caminho={s.documentoExigenciaUrl}>
              Abrir comprovante de exigência legal
            </LinkArquivoProtegido></p>}
            {s.anexoUrl ? (
              s.anexoUrl.endsWith('.pdf') ? (
                <LinkArquivoProtegido caminho={s.anexoUrl}>Ver anexo (PDF)</LinkArquivoProtegido>
              ) : (
                <ImagemProtegida caminho={s.anexoUrl} alt="Anexo da solicitação" className="solicitacao-anexo-imagem" />
              )
            ) : !s.documentoExigenciaUrl && (
              <div className="equipamento-historico-vazio">Sem arquivos anexados</div>
            )}
          </section>

          {s.motivoNegacao && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Motivo da Negação</h3>
              <p>{s.motivoNegacao}</p>
            </section>
          )}

          {s.recebimentoOk === false && s.observacaoRecebimento && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Divergência no Recebimento</h3>
              <p>{s.observacaoRecebimento}</p>
            </section>
          )}

          <HistoricoRecolhivel id="historico">
            {falhaHistorico && !historico ? (
              <div className="equipamento-historico-vazio" role="status">
                Não foi possível carregar o histórico.
              </div>
            ) : !historico ? (
              <div className="equipamento-historico-vazio" role="status">
                Carregando histórico…
              </div>
            ) : (
              <ol className="equipamento-historico historico-lista">
                {historico.map((evento) => (
                  <li className="equipamento-evento" key={evento.id}>
                    <div>
                      <strong>{rotuloEvento(evento)}</strong>
                      <p>
                        {evento.usuario ? `${evento.usuario} · ` : ''}
                        <time dateTime={evento.criadoEm}>{formatarDataHora(evento.criadoEm)}</time>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </HistoricoRecolhivel>
        </div>
      </div>
    </section>
  );
}
