import { acessosOperacao } from './operacao/acesso';
import { useEmitirVistoria } from './gestao-unidade/VistoriaUnidade';
import { ResumoAberturaChamado } from '../components/ResumoAberturaChamado';
import { ConferirExecucaoOS } from '../components/ConferirExecucaoOS';
import { NumeroChamado } from '../components/NumeroChamado';
import { ConferenciaMedicao, emConferenciaMedicao } from '../components/ConferenciaMedicao';
import { IconeConversas } from '../components/icons';
import { contratoDaTriagem, PrestadorTriagem } from '../components/PrestadorTriagem';
import { limiteComToleranciaCivil } from '../utils/slaCivil';
import { contratosParaChamado } from '../utils/coberturaContratual';
import { pode } from '../utils/permissoes';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { api } from '../api/client';
import { LinkArquivoProtegido } from '../components/ArquivoProtegido';
import { ProblemasCivil } from '../components/ProblemasCivil';
import { OrdemServicoCivil, PaineisOS, STATUS_COM_DOCUMENTOS } from '../components/OrdemServicoCivil';
import { OrcamentoCivil } from '../components/OrcamentoCivil';
import { useAuth } from '../auth/AuthContext';
import { StatusPill } from '../components/StatusPill';
import { CampoAnexo } from '../components/CampoAnexo';
import { caminhoConversa } from '../utils/conversas';
import { HistoricoTriagem } from '../components/HistoricoTriagem';
import { AnotacoesChamado } from '../components/AnotacoesChamado';
import { HistoricoRecolhivel } from '../components/HistoricoRecolhivel';
import type { Contrato, EventoManutencao, Manutencao, StatusManutencao } from '../types';
import {
  formatarDataHora,
  formatarMoeda,
  ROTULO_ESTADO,
  statusManutencaoExibido,
  codigoManutencao,
} from '../utils/format';
import { nomeEquipamento, rotuloEventoManutencao, tituloManutencao } from '../utils/manutencao';
import { ROTULO_PRIORIDADE_CIVIL } from '../components/PrioridadeCivil';
import './Solicitacoes.css';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { EsqueletoDetalhe } from '../components/Esqueletos';
import { AvaliacaoTecnica, LinhasEditaveis, ResumoAvaliacaoTecnica } from '../components/AvaliacaoTecnica';
import { useEdicaoAvaliacao } from '../hooks/useEdicaoAvaliacao';
import { AcoesCivil, GradeFotosCivil } from '../components/ManutencaoCivil';
import { type ItemAcao, MenuAcoes } from '../components/MenuAcoes';
import { AcoesReencaminhamento, MotivoReencaminhamento, situacaoReencaminhamento, TrajetoriaCaso } from '../components/Reencaminhamento';

export function ManutencaoDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { search } = useLocation();
  const [manutencao, setManutencao] = useState<Manutencao | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [historico, setHistorico] = useState<EventoManutencao[] | null>(null);
  const [falhaHistorico, setFalhaHistorico] = useState(false);
  const requisicao = useRef(0);

  const carregar = useCallback(() => {
    const idRequisicao = ++requisicao.current;
    setFalha(null);
    api
      .get<Manutencao>(`/manutencoes/${id}`)
      .then((dados) => {
        if (idRequisicao !== requisicao.current) return;
        setManutencao(dados);
        if (emConferenciaMedicao(usuario, dados, search)) {
          setHistorico([]);
          setFalhaHistorico(false);
          return;
        }
        // O histórico é complementar: se falhar, a página segue funcionando
        api
          .get<EventoManutencao[]>(`/manutencoes/${id}/historico`)
          .then((eventos) => {
            if (idRequisicao !== requisicao.current) return;
            setHistorico(Array.isArray(eventos) ? eventos : []);
            setFalhaHistorico(false);
          })
          .catch(() => {
            if (idRequisicao === requisicao.current) setFalhaHistorico(true);
          });
      })
      .catch((e) => {
        if (idRequisicao === requisicao.current) {
          setFalha(e instanceof Error ? e.message : 'Não foi possível carregar a manutenção.');
        }
      });
  }, [id, usuario, search]);

  useEffect(() => {
    setManutencao(null);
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

  if (!manutencao) {
    return <EsqueletoDetalhe rotulo="Carregando manutenção…" />;
  }

  return (
    <ConteudoManutencao
      manutencao={manutencao}
      historico={historico}
      falhaHistorico={falhaHistorico}
      onAtualizado={() => carregar()}
    />
  );
}

// Painel de ação aberto pelo menu "Ações" (cada um pede os dados da ação)
// Status em que a triagem pode bloquear o chamado (igual ao backend)
const STATUS_BLOQUEAVEIS: StatusManutencao[] = ['PENDENTE_APROVACAO', 'AGUARDANDO_AVALIACAO_TECNICA', 'AGUARDANDO_VISTORIA', 'AVALIADO', 'AGUARDANDO_ORCAMENTO', 'ORCAMENTO_REGISTRADO', 'AGUARDANDO_EXECUCAO'];

type Acao = 'encaminhar-avaliado' | 'aprovar' | 'negar' | 'rejeitar' | 'orcamento' | 'finalizar' | 'retorno' | 'contestar' | 'ajustes' | 'reencaminhar' | 'decidir' | 'bloquear' | 'vistoria' | 'gerar-os' | 'preparar-os' | 'executado' | 'recusar-os';

function ConteudoManutencao({
  manutencao: m,
  historico,
  falhaHistorico,
  onAtualizado,
}: {
  manutencao: Manutencao;
  historico: EventoManutencao[] | null;
  falhaHistorico: boolean;
  onAtualizado: () => void;
}) {
  const { usuario } = useAuth();
  const [erro, setErro] = useState<string | null>(null);
  useAlertaNativo(erro, () => setErro(null));
  const [visibilidadeDados, setVisibilidadeDados] = useState<{ id: string; ocultos: boolean }>();
  const [fotosAbertas, setFotosAbertas] = useState(false);
  const [painelConferenciaOS, setPainelConferenciaOS] = useState(false);
  const fecharConferenciaOS = useCallback(() => setPainelConferenciaOS(false), []);
  const caixaFotos = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [acao, setAcao] = useState<Acao | null>(null);
  const [motivo, setMotivo] = useState('');
  const [laudo, setLaudo] = useState<File | null>(null);
  const [orcamento, setOrcamento] = useState('');
  const [descricaoOrcamento, setDescricaoOrcamento] = useState('');
  const [custoFinal, setCustoFinal] = useState('');
  const [estadoPos, setEstadoPos] = useState('BOM');
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [contratoIdTriagem, setContratoIdTriagem] = useState('');

  // Cada decisão do Operador depende da sua permissão (o backend confere de novo)
  const podeTriar = pode(usuario, 'MANUTENCAO_TRIAR');
  const podeAvaliar = pode(usuario, 'MANUTENCAO_AVALIAR');
  // Na avaliação técnica, os dados do chamado exibidos abaixo viram campos editáveis
  const editando = podeAvaliar && m.status === 'AGUARDANDO_AVALIACAO_TECNICA';
  const edicao = useEdicaoAvaliacao(m, editando);
  const podeFiscalizar = pode(usuario, 'MANUTENCAO_FISCALIZAR');
  const podeVistoriar = pode(usuario, 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_AVALIAR');
  const ehTerceirizada = usuario?.perfil === 'TERCEIRIZADA';
  const { search } = useLocation();
  const conferenciaMedicao = emConferenciaMedicao(usuario, m, search);
  // Itens elegíveis: contrato vigente. O saldo não bloqueia a triagem (é conferido no orçamento ou na finalização)
  const contratosComItens = contratosParaChamado(contratos, m);
  const selecaoTriagem = contratoDaTriagem(contratosComItens, m, contratoIdTriagem);
  const contratoItemId = selecaoTriagem.item?.id;
  const emTriagem = podeTriar && (m.status === 'PENDENTE_APROVACAO' || m.status === 'AVALIADO');
  const ehUnidadeDona = usuario?.perfil === 'UNIDADE' && usuario.unidadeId === m.unidade.id;
  const programacaoVistoria = m.programacoesPreventivas?.[0];
  const tipoVistoria = programacaoVistoria?.tipo ?? 'PREVENTIVA';
  const podeEmitirCaderno = (Boolean(programacaoVistoria) || m.tipo === 'CIVIL') &&
    pode(usuario, 'CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR');
  const caderno = useEmitirVistoria(
    podeEmitirCaderno ? `/unidades/${encodeURIComponent(m.unidade.id)}/gestao` : '',
    [codigoManutencao(m.numero), m.titulo].filter(Boolean).join(' · '),
    tipoVistoria,
    m.setores?.length ? m.setores.map(({ setor }) => setor.id) : programacaoVistoria?.setoresLayout,
    programacaoVistoria?.processoSei ?? undefined,
  );
  const titulo = tituloManutencao(m);
  // Só mostra a confirmação enquanto o lado de quem está vendo ainda não confirmou
  const podeConfirmarRetorno = (podeFiscalizar && !m.confirmadoGestor) || (ehUnidadeDona && !m.confirmadoUnidade);

  useEffect(() => {
    if (emTriagem && m.tipo !== 'CIVIL') {
      api
        .get<Contrato[]>('/manutencoes/contratos-abertura')
        .then(setContratos)
        .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os contratos.'));
    }
  }, [emTriagem, m.tipo, setErro]);

  // A página fica aberta entre uma ação e outra: ao mudar o status, os formulários
  // de ação voltam ao estado inicial.
  useEffect(() => {
    setAcao(null);
    setMotivo('');
    setLaudo(null);
    setOrcamento('');
    setDescricaoOrcamento('');
    setCustoFinal('');
    setContratoIdTriagem('');
  }, [m.status, m.contratoItem?.id]);

  async function executar(operacao: () => Promise<unknown>) {
    setErro(null);
    setOcupado(true);
    try {
      await operacao();
      onAtualizado();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro');
    } finally {
      setOcupado(false);
    }
  }

  const abrir = (proxima: Acao) => {
    setAcao(proxima);
    if (proxima === 'negar' && m.tipo === 'CIVIL') {
      requestAnimationFrame(() => document.getElementById('triagem-decisao')?.scrollIntoView({ block: 'start' }));
    }
  };
  const fechar = () => setAcao(null);

  const enviarLaudo = async (caminho: string, extra?: Record<string, string>) => {
    const dados = new FormData();
    Object.entries(extra ?? {}).forEach(([chave, valor]) => dados.append(chave, valor));
    if (laudo) dados.append('laudo', laudo);
    await api.post(`/manutencoes/${m.id}/${caminho}`, dados);
  };



  // Rejeitar o orçamento exige o laudo; vira um cartão próprio, no padrão dos demais blocos de ação
  const campoLaudo = (
    <div className="laudo-baixa" role="group" aria-labelledby="man-laudo-rotulo">
      <div id="man-laudo-rotulo" className="laudo-baixa-titulo">
        Laudo de baixa (PDF) *
      </div>
      <p className="laudo-baixa-ajuda">
        Obrigatório para rejeitar o orçamento. O equipamento será baixado e uma solicitação de substituição será aberta
        automaticamente.
      </p>
      <CampoAnexo
        arquivo={laudo}
        preview={null}
        onSelecionar={setLaudo}
        onRemover={() => setLaudo(null)}
        accept="application/pdf"
        dica="PDF até 5MB"
      />
    </div>
  );

  // Orçamento a partir de 50% do preço de referência do tipo de item: o reparo não é sugerido
  const precoReferencia = Number(m.equipamento?.tipoEquipamento?.preco ?? 0);
  const valorOrcamento = Number(m.orcamentoValor ?? 0);
  const orcamentoAltoDemais = precoReferencia > 0 && valorOrcamento > 0 && valorOrcamento >= precoReferencia * 0.5;
  const percentualDoPreco = precoReferencia > 0 ? Math.round((valorOrcamento / precoReferencia) * 100) : 0;

  const rotuloSimNao = (confirmado: boolean) => (confirmado ? 'Confirmado' : 'Pendente');

  // O que o usuário pode fazer neste chamado agora (menu "Ações"): ações diretas executam na hora; as que pedem dados abrem um painel
  const civil = m.tipo === 'CIVIL';
  // OS assinada em vigor (a que o fiscal pode recusar): o último documento desse tipo que não foi recusado
  const osAssinada = (m.ordemServico?.documentos ?? []).filter((d) => d.tipo === 'OS_ASSINADA' && !d.recusadoEm).at(-1);
  const reenc = situacaoReencaminhamento(m, podeTriar, ehTerceirizada);
  const itensMenu: ItemAcao[] = [];
  const item = (id: string, rotulo: string, aoEscolher: () => void, extra: Partial<ItemAcao> = {}) =>
    itensMenu.push({ id, rotulo, aoEscolher, ...extra });
  const direta = (operacao: () => Promise<unknown>) => () => void executar(operacao);
  const podeConferirOS = civil && m.ordemServico && (ehUnidadeDona || pode(usuario, 'MANUTENCAO_CONSULTAR'));
  const ultimaConferencia = civil && (ehUnidadeDona || pode(usuario, 'MANUTENCAO_CONSULTAR'))
    ? historico?.slice().reverse().find(evento => evento.textoConfirmacao) : undefined;
  if (podeConferirOS) item('conferir-os', 'Conferir execução da OS', () => setPainelConferenciaOS(true));
  if (podeEmitirCaderno) item('caderno-vistoria', 'Emitir caderno de vistoria', () => void caderno.configurar(), { desabilitada: caderno.carregando });
  const baixarArquivoOS = direta(async () => {
    const { abrirImpressaoOrdemServico } = await import('../components/OrdemServicoPdf');
    await abrirImpressaoOrdemServico(m);
  });
  const gerarArquivoOS = baixarArquivoOS;

  if (podeTriar && m.status === 'PENDENTE_APROVACAO') {
    item('negar', 'Negar chamado', () => abrir('negar'));
  }
  if (podeVistoriar && m.status === 'AGUARDANDO_VISTORIA') item('vistoria', 'Registrar vistoria', () => abrir('vistoria'));
  if (podeTriar && STATUS_BLOQUEAVEIS.includes(m.status)) item('bloquear', 'Bloquear chamado', () => abrir('bloquear'));
  if (podeTriar && m.status === 'BLOQUEADO') {
    item('desbloquear', 'Desbloquear chamado', direta(() => api.post(`/manutencoes/${m.id}/desbloquear`, {})));
  }
  const podeGerarOS = ehTerceirizada && !m.ordemServico && !m.conferidoMedicaoEm &&
    (['AGUARDANDO_EXECUCAO', 'EM_EXECUCAO'].includes(m.status) ||
      !civil && (['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'].includes(m.status) ||
        m.status === 'CONCLUIDA' && m.confirmadoUnidade && m.confirmadoGestor));
  if (podeGerarOS) item('gerar-os', 'Gerar ordem de serviço', () => abrir('gerar-os'));
  // Chamado civil: as cotações são enviadas e decididas no bloco “Orçamento prévio”, não por este menu
  if (ehTerceirizada && m.status === 'AGUARDANDO_ORCAMENTO' && !civil) item('orcamento', 'Registrar orçamento', () => abrir('orcamento'));
  if (podeAvaliar && m.status === 'ORCAMENTO_REGISTRADO' && !civil) {
    item('aprovar-orcamento', 'Aprovar orçamento', direta(() => enviarLaudo('validar-orcamento', { aprovado: 'true' })));
    item('rejeitar', 'Rejeitar orçamento', () => abrir('rejeitar'));
  }
  if (ehTerceirizada && m.status === 'EM_EXECUCAO' && m.ordemServico) {
    if (civil) {
      const aoMarcar = m.motivoAjuste ? direta(() => api.post(`/manutencoes/${m.id}/registrar-retorno`, {})) : () => abrir('executado');
      item('executado', 'Marcar como executado', aoMarcar);
    } else {
      item('finalizar', 'Finalizar', () => abrir('finalizar'));
    }
  }
  if (m.status === 'AGUARDANDO_RETORNO' && podeConfirmarRetorno) {
    if (civil && ehUnidadeDona) {
      item('resolvido', 'Problema resolvido', direta(() => api.post(`/manutencoes/${m.id}/confirmar-retorno`, {})));
      item('contestar', 'Contestar', () => abrir('contestar'));
    } else if (!civil) {
      item('retorno', 'Confirmar retorno', () => abrir('retorno'));
    }
  }
  if (civil && podeFiscalizar && m.status === 'AGUARDANDO_MEDICAO') {
    item('aprovar-medicao', 'Aprovar medição', () => document.getElementById('decisao-medicao-titulo')?.focus());
    item('ajustes', 'Solicitar ajustes', () => abrir('ajustes'));
  }
  const osConcluidaPrestador = ehTerceirizada && civil && Boolean(m.ordemServico?.executadaEm);
  const imprimirDireto = ehTerceirizada && Boolean(m.ordemServico) && !osConcluidaPrestador;
  if (m.ordemServico && !imprimirDireto && !osConcluidaPrestador) item('imprimir-os', 'Ver OS', gerarArquivoOS);
  if (podeFiscalizar && osAssinada && !m.conferidoMedicaoEm && (STATUS_COM_DOCUMENTOS.includes(m.status) || !civil && m.status === 'CONCLUIDA')) item('recusar-os', 'Recusar OS assinada', () => abrir('recusar-os'));
  if (reenc.podePedir) item('reencaminhar', 'Reencaminhar', () => abrir('reencaminhar'));
  if (reenc.confirmando) {
    item('confirmar-reenc', 'Confirmar reencaminhamento', direta(() => api.post(`/manutencoes/${m.id}/confirmar-reencaminhamento`)));
  }
  if (reenc.decidindo) item('decidir', 'Decidir destino do chamado', () => abrir('decidir'));

  const fotosChamado = [...new Set([...(m.fotos ?? []), ...(m.problemasExtras ?? []).flatMap((problema) => problema.fotos ?? [])])]
    .filter((caminho) => !/(?:^|\/)arte-[^/]+$/.test(caminho));
  const mostrarMedicaoNoTopo = ehTerceirizada && civil && Boolean(m.ordemServico?.executadaEm)
    && (STATUS_COM_DOCUMENTOS.includes(m.status) || m.status === 'CONCLUIDA');
  const ocultarInformacoes = visibilidadeDados?.id === m.id ? visibilidadeDados.ocultos : false;
  const problemasChamado = civil && (
    <ProblemasCivil
      m={m}
      integrado
      fotosEmGaleria
      podeAcrescentar={ehUnidadeDona || pode(usuario, 'MANUTENCAO_ESCREVER')}
      executar={executar}
      ocupado={ocupado}
    />
  );

  const dadosChamado = (
    <section className={`equipamento-secao solicitacao-informacoes${conferenciaMedicao ? ' conferencia-informacoes' : ''}`}>
      <div className="manutencao-informacoes-topo">
        <h3>{conferenciaMedicao ? 'Informações do Chamado' : 'Informações da Manutenção'}</h3>
        {!editando && <button type="button" className="btn btn-outline" aria-controls="manutencao-dados" aria-expanded={!ocultarInformacoes}
          onClick={() => setVisibilidadeDados({ id: m.id, ocultos: !ocultarInformacoes })}>{ocultarInformacoes ? 'Mostrar Dados do Chamado' : 'Ocultar Dados do Chamado'}</button>}
      </div>
      <dl id="manutencao-dados" hidden={!editando && ocultarInformacoes} className={`equipamento-dados${editando ? ' equipamento-dados--edicao' : ''}`}>
        {editando ? (
          <LinhasEditaveis m={m} edicao={edicao} />
        ) : (
          <>
            <ResumoAberturaChamado m={m} />
            <div>
              <dt>Unidade</dt>
              <dd>{m.unidade.nome}</dd>
            </div>
            {(m.tipo === 'CIVIL' ? m.localAfetado : (m.setores ?? []).length > 0) && (
              <div>
                <dt>Setor Afetado</dt>
                <dd>{m.tipo === 'CIVIL' ? m.localAfetado : (m.setores ?? []).map((x) => x.setor.nome).join(', ')}</dd>
              </div>
            )}
            {m.equipamento ? (
              <div>
                <dt>Item</dt>
                <dd>
                  {nomeEquipamento(m)}
                  <span className="dado-apoio">{m.equipamento.tombamento}</span>
                </dd>
              </div>
            ) : null}
          </>
        )}
        <div>
          <dt>Solicitado em</dt>
          <dd>{formatarDataHora(m.criadoEm)}</dd>
        </div>
        {m.contrato && (
          <div>
            <dt>Contrato</dt>
            <dd>
              {m.contrato.numero} · {m.contrato.prestador.nome}
            </dd>
          </div>
        )}
        {m.orcamentoValor && (
          <div>
            <dt>Orçamento</dt>
            <dd>{formatarMoeda(m.orcamentoValor)}{!civil && m.orcamentoDescricao && <p>{m.orcamentoDescricao}</p>}</dd>
          </div>
        )}
        {m.custoFinal && (
          <div>
            <dt>Custo Final</dt>
            <dd>{formatarMoeda(m.custoFinal)}</dd>
          </div>
        )}
        {m.tipo === 'CIVIL' && ['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(m.status) && (
          <>
            <div>
              <dt>Problema Resolvido (Unidade)</dt>
              <dd>{rotuloSimNao(m.confirmadoUnidade)}</dd>
            </div>
            <div>
              <dt>Medição Autorizada</dt>
              <dd>{m.conferidoMedicaoEm ? formatarDataHora(m.conferidoMedicaoEm) : 'Pendente'}</dd>
            </div>
          </>
        )}
        {m.tipo !== 'CIVIL' && m.status === 'AGUARDANDO_RETORNO' && (
          <>
            <div>
              <dt>Confirmação da Unidade</dt>
              <dd>{rotuloSimNao(m.confirmadoUnidade)}</dd>
            </div>
            <div>
              <dt>Confirmação do Administrador</dt>
              <dd>{rotuloSimNao(m.confirmadoGestor)}</dd>
            </div>
          </>
        )}
        {civil && m.prioridadeCivil && (
          <>
            <div><dt>Prioridade</dt><dd>{ROTULO_PRIORIDADE_CIVIL[m.prioridadeCivil]}</dd></div>
            <div><dt>Prazo do Prestador</dt><dd>{
              !m.slaCivilIniciadoEm ? 'Aguardando liberação ao prestador'
                : m.slaCivilVenceEm ? `${formatarDataHora(m.slaCivilVenceEm)} · tolerância até ${formatarDataHora(new Date(limiteComToleranciaCivil(m.slaCivilVenceEm)))}` : 'Programada · sem prazo automático'
            }</dd></div>
          </>
        )}
        {m.status === 'AGUARDANDO_VISTORIA' && m.vistoriaAgendadaEm && (
          <div><dt>Visita Agendada</dt><dd>{formatarDataHora(m.vistoriaAgendadaEm)}</dd></div>
        )}
        {m.dataConclusao && (
          <div>
            <dt>Concluída em</dt>
            <dd>{formatarDataHora(m.dataConclusao)}</dd>
          </div>
        )}
      </dl>
      {civil && <div hidden={ocultarInformacoes} className="manutencao-complementos-integrados">{problemasChamado}</div>}
    </section>
  );
  const linkFotos = fotosChamado.length > 0 && (
    <a className="btn btn-outline" href="#fotos-chamado" aria-haspopup="dialog"
      onClick={(evento) => {
        evento.preventDefault();
        setFotosAbertas(true);
        caixaFotos.current?.showModal();
      }}>Ver fotos</a>
  );
  const painelOS = (
    <OrdemServicoCivil key={m.id} m={m} ehTerceirizada={ehTerceirizada} executar={executar} ocupado={ocupado}
      dadosChamado={mostrarMedicaoNoTopo && (
        <details className="medicao-mais-informacoes">
          <summary>Ver Mais Informações</summary>
          <div className="medicao-contexto-chamado">
            {linkFotos}
            {m.parecerTecnico || m.parecerVistoria || m.orientacoesTerceirizada
              ? <ResumoAvaliacaoTecnica m={m} /> : <p>Nenhuma anotação da avaliação técnica registrada.</p>}
          </div>
        </details>
      )}
    />
  );
  const acaoPrincipalPrestador = ehTerceirizada
    ? itensMenu.find(({ id }) => ['gerar-os', 'executado', 'orcamento', 'finalizar'].includes(id))
    : undefined;

  return (
    <section className="gestao-page equipamento-pagina" aria-labelledby="manutencao-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div>
          <div className="equipamento-titulo-linha">
            <h2 id="manutencao-titulo">{titulo}</h2>
            <NumeroChamado codigo={codigoManutencao(m.numero)} para={`/manutencoes/${m.id}`} />
            <StatusPill valor={statusManutencaoExibido(m).valor}>{statusManutencaoExibido(m).texto}</StatusPill>
            {podeTriar && m.status === 'PENDENTE_APROVACAO' && <span className="triagem-fase triagem-fase--pendente">Solicitação Aguardando Aprovação</span>}
            {podeTriar && m.status === 'AVALIADO' && <span className="triagem-fase triagem-fase--aprovada">Chamado Avaliado</span>}
            {podeTriar && m.contrato && !['PENDENTE_APROVACAO', 'AVALIADO', 'NEGADA', 'ENCERRADA'].includes(m.status) &&
              <span className="triagem-fase triagem-fase--aprovada">Chamado Aprovado</span>}

          </div>
        </div>
        <div className="inventario-lista-acoes">
          {podeTriar && m.programacoesPreventivas?.[0] && <Link className="btn btn-outline"
            to={`/programacoes/${tipoVistoria === 'ALTERACAO_LAYOUT' ? 'layout' : 'preventivas'}?modalidade=${m.tipo}&programacaoId=${m.programacoesPreventivas[0].id}`}>
            Ver no Cronograma
          </Link>}
          {acessosOperacao(usuario).historico && (m.infraestruturaBemId || m.equipamento?.id) &&
            <Link className="btn btn-outline" to={`/historico-do-bem/${m.infraestruturaBemId || m.equipamento?.id}`}>Histórico e Comunicação do Bem</Link>}
          {!mostrarMedicaoNoTopo && linkFotos}
          <Link className={ehTerceirizada ? 'btn btn-primary' : 'btn btn-outline'} to={caminhoConversa('manutencao', m.id, ehTerceirizada)}>
            {ehTerceirizada ? <><IconeConversas /> Falar com o setor da manutenção</> : 'Conversar'}
          </Link>
          {m.contrato && usuario?.perfil === 'OPERADOR' && pode(usuario, 'MANUTENCAO_CONSULTAR') &&
            (podeTriar || podeFiscalizar || pode(usuario, civil ? 'CONVERSAS_CIVIL_RECEBER' : 'CONVERSAS_EQUIPAMENTOS_RECEBER')) &&
            <Link className="btn btn-outline" to={caminhoConversa('manutencao', m.id, true)}><IconeConversas /> Falar com o Prestador</Link>}
          {emTriagem && <a className="btn btn-primary" href="#triagem-decisao"
            onClick={() => { if (acao === 'negar') fechar(); }}>Ir para Decisão da Triagem</a>}
          {imprimirDireto && <button type="button"
            className={`btn ${acaoPrincipalPrestador && !acaoPrincipalPrestador.desabilitada ? 'btn-outline' : 'btn-primary'}`}
            disabled={ocupado} onClick={gerarArquivoOS}>Ver OS</button>}
          {acaoPrincipalPrestador && <button type="button" className="btn btn-primary"
            disabled={ocupado || acaoPrincipalPrestador.desabilitada} title={acaoPrincipalPrestador.dica}
            onClick={acaoPrincipalPrestador.aoEscolher}>{acaoPrincipalPrestador.rotulo}</button>}
          <MenuAcoes itens={itensMenu.filter((acao) => acao !== acaoPrincipalPrestador)} ocupado={ocupado} secundaria={imprimirDireto || Boolean(acaoPrincipalPrestador)} />
        </div>
      </div>


      {podeEmitirCaderno && <>
        {caderno.erro && <p role="alert">{caderno.erro}</p>}
        {caderno.modal}
      </>}

      {fotosChamado.length > 0 && <section className="equipamento-secao chamado-imagens-visiveis" aria-label="Imagens anexadas ao chamado">
        <h3>Imagens do Chamado <span>({fotosChamado.length})</span></h3>
        <GradeFotosCivil fotos={fotosChamado} />
      </section>}
      {m.adequacaoPlaca && <section className="equipamento-secao">
        <h3>Adequação de Placa e PBA</h3>
        <dl>
          <dt>Houve Mudança de Layout?</dt><dd>{m.adequacaoPlaca.mudouLayout === 'SIM' ? 'Sim' : m.adequacaoPlaca.mudouLayout === 'NAO' ? 'Não' : 'Não informado'}</dd>
          <dt>A Placa Diverge da PBA?</dt><dd>{m.adequacaoPlaca.placaAntiga === 'SIM' ? 'Sim' : m.adequacaoPlaca.placaAntiga === 'NAO' ? 'Não' : 'Não informado'}</dd>
          {m.adequacaoPlaca.nomeSolicitado && <><dt>Novo Nome Solicitado</dt><dd>{m.adequacaoPlaca.nomeSolicitado}</dd></>}
        </dl>
        {m.adequacaoPlaca.nomeSolicitado && <p>Projetos confere o nome na planta e registra o processo SEI aprovado. A Manutenção pode orientar o encaminhamento.</p>}
        {pode(usuario, 'PROJETOS_GERENCIAR', 'MANUTENCAO_TRIAR') && <Link className="btn btn-outline"
          to={`/manutencao/unidades/${encodeURIComponent(m.unidade.id)}#conferencia-pba`}>Conferir PBA da Unidade</Link>}
      </section>}

      {civil && (painelConferenciaOS || new URLSearchParams(search).has('conferirOS')) && (
        <ConferirExecucaoOS key={m.id} m={m} aoRegistrar={onAtualizado}
          aoCancelar={painelConferenciaOS ? fecharConferenciaOS : undefined} />
      )}
      {ultimaConferencia && !painelConferenciaOS && !new URLSearchParams(search).has('conferirOS') && (
        <section className="equipamento-secao">
          <h3>Última Resposta sobre a Execução</h3>
          <p className="historico-anotacao-texto">{ultimaConferencia.textoConfirmacao}</p>
          <time dateTime={ultimaConferencia.criadoEm}>{formatarDataHora(ultimaConferencia.criadoEm)}</time>
        </section>
      )}
      {conferenciaMedicao && <>{dadosChamado}<ConferenciaMedicao key={m.id} m={m}
        aoConferir={podeFiscalizar || !civil && pode(usuario, 'MANUTENCAO_MEDICAO_CONFERIR') ? onAtualizado : undefined}
        podeEnviarCopia={pode(usuario, 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR')} /></>}
      {mostrarMedicaoNoTopo && <div className="equipamento-secao manutencao-medicao-topo">{painelOS}</div>}

      {fotosChamado.length > 0 && <dialog ref={caixaFotos} id="fotos-chamado" className="equipamento-secao manutencao-fotos-dialogo"
        aria-labelledby="fotos-chamado-titulo" onClose={() => setFotosAbertas(false)}>
        <h3 id="fotos-chamado-titulo">Fotos do Chamado</h3>
        {fotosAbertas && <GradeFotosCivil fotos={fotosChamado} />}
        <button className="btn btn-outline" type="button" onClick={() => caixaFotos.current?.close()}>Fechar</button>
      </dialog>}

      <div className="solicitacao-lateral">
          <div className="solicitacao-acoes">
            {podeTriar && STATUS_BLOQUEAVEIS.includes(m.status) && acao === 'bloquear' && (
              <div className="actions-box">
                <div className="actions-title">Bloquear chamado</div>
                <div className="field">
                  <label htmlFor="man-motivo-bloqueio">Motivo do Bloqueio *</label>
                  <input id="man-motivo-bloqueio" autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                </div>
                <div className="actions-row">
                  <button type="button" className="btn btn-outline" onClick={fechar}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={ocupado || motivo.trim().length < 3}
                    onClick={() => executar(() => api.post(`/manutencoes/${m.id}/bloquear`, { motivo }))}
                  >
                    Confirmar Bloqueio
                  </button>
                </div>
              </div>
            )}
            {podeFiscalizar && osAssinada && acao === 'recusar-os' && (
              <div className="actions-box">
                <div className="actions-title">Recusar OS assinada</div>
                <div className="field">
                  <label htmlFor="man-recusa-os">Motivo da Recusa *</label>
                  <input id="man-recusa-os" autoFocus maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                </div>
                <div className="actions-row">
                  <button type="button" className="btn btn-outline" onClick={fechar}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={ocupado || motivo.trim().length < 3}
                    onClick={() => executar(() => api.post(`/manutencoes/${m.id}/documentos/${osAssinada.id}/recusar`, { motivo: motivo.trim() }))}
                  >
                    Confirmar Recusa
                  </button>
                </div>
              </div>
            )}
            {ehTerceirizada && <PaineisOS m={m} painel={acao} fechar={fechar} executar={executar} ocupado={ocupado}
              solicitarReencaminhamento={reenc.podePedir ? () => abrir('reencaminhar') : undefined} />}

            {podeVistoriar && m.status === 'AGUARDANDO_VISTORIA' && acao === 'vistoria' && (
              <div className="actions-box">
                <div className="actions-title">Registrar vistoria</div>
                <div className="field">
                  <label htmlFor="man-parecer-vistoria">Parecer da Vistoria *</label>
                  <textarea id="man-parecer-vistoria" rows={3} maxLength={1000} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                </div>
                <div className="actions-row">
                  <button type="button" className="btn btn-outline" onClick={fechar}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={ocupado || motivo.trim().length < 3}
                    onClick={() => executar(() => api.post(`/manutencoes/${m.id}/registrar-vistoria`, { parecer: motivo.trim() }))}
                  >
                    Registrar e Voltar à Avaliação
                  </button>
                </div>
              </div>
            )}

          {civil && !emTriagem && <AcoesCivil m={m} executar={executar} ocupado={ocupado} podeTriar={podeTriar}
            podeFiscalizar={podeFiscalizar} ehUnidadeDona={ehUnidadeDona} painel={acao} fechar={fechar} />}

            {m.tipo !== 'CIVIL' && (
              <>
                {podeTriar && m.status === 'PENDENTE_APROVACAO' && acao === 'negar' && (
                  <div className="actions-box">
                    <div className="actions-title">Negar Solicitação</div>
                    <label className="field">Motivo da Negação *
                      <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                    </label>
                    <div className="actions-row">
                      <button type="button" className="btn btn-outline" onClick={fechar}>Cancelar</button>
                      <button type="button" className="btn btn-primary" disabled={ocupado || !motivo.trim()}
                        onClick={() => void executar(() => api.post(`/manutencoes/${m.id}/negar`, { motivo }))}>Confirmar Negação</button>
                    </div>
                  </div>
                )}

                {ehTerceirizada && m.status === 'AGUARDANDO_ORCAMENTO' && acao === 'orcamento' && (
                  <div className="actions-box">
                    <div className="actions-title">Registrar orçamento próprio</div>
                    <label className="field">Serviços e Peças
                      <textarea maxLength={4000} value={descricaoOrcamento} onChange={e => setDescricaoOrcamento(e.target.value)} />
                    </label>
                    <div className="field">
                      <label htmlFor="man-orcamento">Valor do Orçamento (R$) *</label>
                      <input
                        id="man-orcamento"
                        type="number"
                        step="0.01"
                        min="0"
                        autoFocus
                        value={orcamento}
                        onChange={(e) => setOrcamento(e.target.value)}
                      />
                    </div>
                    <div className="actions-row">
                      <button type="button" className="btn btn-outline" onClick={fechar}>
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={ocupado || orcamento === ''}
                        onClick={() => executar(() => api.post(`/manutencoes/${m.id}/orcamento`, { valor: Number(orcamento), descricao: descricaoOrcamento.trim() }))}
                      >
                        Registrar Orçamento
                      </button>
                    </div>
                  </div>
                )}

                {/* Alerta de custo: orçamento a partir de 50% do preço de referência do item — manutenção não sugerida */}
                {podeAvaliar && m.status === 'ORCAMENTO_REGISTRADO' && orcamentoAltoDemais && (
                  <div className="aviso-manutencao" role="alert">
                    <strong>Manutenção Não Sugerida</strong>
                    <p>
                      O orçamento de {formatarMoeda(m.orcamentoValor)} corresponde a {percentualDoPreco}% do preço de
                      referência do item ({formatarMoeda(precoReferencia)}). Com orçamento igual ou superior a 50% do
                      preço de referência, o reparo não é sugerido: avalie rejeitar o orçamento e baixar o equipamento.
                    </p>
                  </div>
                )}

                {/* Validação do orçamento: aprovar direto (menu) ou rejeitar anexando o laudo de baixa */}
                {podeAvaliar && m.status === 'ORCAMENTO_REGISTRADO' && acao === 'rejeitar' && (
                  <div className="actions-box">
                    <div className="actions-title">Rejeitar orçamento</div>
                    {campoLaudo}
                    <div className="actions-row">
                      <button type="button" className="btn btn-outline" onClick={fechar}>
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={ocupado || !laudo}
                        onClick={() => executar(() => enviarLaudo('validar-orcamento', { aprovado: 'false' }))}
                      >
                        Confirmar Rejeição
                      </button>
                    </div>
                  </div>
                )}

                {/* Terceirizada: confirma que o reparo terminou (depois, Unidade e Administrador confirmam o retorno) */}
                {ehTerceirizada && m.status === 'EM_EXECUCAO' && acao === 'finalizar' && (
                  <div className="actions-box">
                    <div className="actions-title">Finalizar</div>
                    <div className="field">
                      <label htmlFor="man-custo">Custo Final (R$)</label>
                      <input
                        id="man-custo"
                        type="number"
                        step="0.01"
                        min="0.01"
                        autoFocus
                        placeholder={m.orcamentoValor ?? ''}
                        value={custoFinal}
                        onChange={(e) => setCustoFinal(e.target.value)}
                      />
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
                          executar(() =>
                            api.post(`/manutencoes/${m.id}/registrar-retorno`, {
                              ...(Number(custoFinal) > 0 ? { custoFinal: Number(custoFinal) } : {}),
                            }),
                          )
                        }
                      >
                        Finalizar
                      </button>
                    </div>
                  </div>
                )}

                {/* Confirmação dupla do retorno: Unidade e Administrador */}
                {m.status === 'AGUARDANDO_RETORNO' && podeConfirmarRetorno && acao === 'retorno' && (
                  <div className="actions-box">
                    <div className="actions-title">Confirmar retorno</div>
                    <div className="field">
                      <label htmlFor="man-estado">Estado do Equipamento Pós-manutenção</label>
                      <select id="man-estado" value={estadoPos} onChange={(e) => setEstadoPos(e.target.value)}>
                        {Object.entries(ROTULO_ESTADO).map(([valor, rotulo]) => (
                          <option key={valor} value={valor}>
                            {rotulo}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="actions-row">
                      <button type="button" className="btn btn-outline" onClick={fechar}>
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={ocupado}
                        onClick={() => executar(() => api.post(`/manutencoes/${m.id}/confirmar-retorno`, { estadoPosManutencao: estadoPos }))}
                      >
                        Confirmar Retorno
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            <AcoesReencaminhamento
              m={m}
              executar={executar}
              ocupado={ocupado}
              podeTriar={podeTriar}
              painel={acao}
              fechar={fechar}
            />
          </div>
        </div>

      <div className={podeTriar && !conferenciaMedicao ? "manutencao-com-historico" : undefined}>
        {podeTriar && !conferenciaMedicao && <HistoricoTriagem key={m.id} caminho={`/manutencoes/${m.id}/historico-triagem`} unidade={m.unidade.nome} categoria={m.categoriaCivil?.nome ?? m.equipamento?.tipoEquipamento?.categoria?.nome} />}
      <div className="solicitacao-layout">
        {!conferenciaMedicao && dadosChamado}

        <div className="solicitacao-textos">




          {civil && emTriagem && <AcoesCivil m={m} executar={executar} ocupado={ocupado} podeTriar={podeTriar}
            podeFiscalizar={podeFiscalizar} ehUnidadeDona={ehUnidadeDona} painel={acao} fechar={fechar} />}

          {!civil && emTriagem && <section className="equipamento-secao triagem-decisao" id="triagem-decisao">
            <h3>Decisão da Triagem</h3>
            <PrestadorTriagem contratos={contratosComItens} contratoId={selecaoTriagem.contrato?.id} alterar={setContratoIdTriagem} />
            <div className="actions-row">
              {m.status === 'PENDENTE_APROVACAO' && <button type="button" className="btn btn-avaliacao-tecnica" disabled={ocupado}
                onClick={direta(() => api.post(`/manutencoes/${m.id}/solicitar-avaliacao`, { contratoItemId }))}>Pedir Avaliação Técnica</button>}
              <button type="button" className="btn btn-primary" disabled={ocupado || !contratoItemId}
                onClick={direta(() => api.post(`/manutencoes/${m.id}/${m.status === 'AVALIADO' ? 'encaminhar-avaliado' : 'aprovar'}`, { contratoItemId }))}>Confirmar Encaminhamento</button>
            </div>
          </section>}

          <OrcamentoCivil m={m} ehTerceirizada={ehTerceirizada} podeFiscalizar={podeFiscalizar} executar={executar} ocupado={ocupado} />

          {!mostrarMedicaoNoTopo && !conferenciaMedicao && painelOS}

          <AvaliacaoTecnica m={m} edicao={edicao} executar={executar} ocupado={ocupado} />

          {!mostrarMedicaoNoTopo && !editando && <ResumoAvaliacaoTecnica m={m} />}

          <MotivoReencaminhamento m={m} />

          {m.contestacaoUnidade && (m.status === 'EM_EXECUCAO' || m.status === 'CONCLUIDA') && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Contestação da Unidade</h3>
              <p>{m.contestacaoUnidade}</p>
            </section>
          )}

          {m.motivoAjuste && m.status === 'EM_EXECUCAO' && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Ajustes Solicitados</h3>
              <p>{m.motivoAjuste}</p>
            </section>
          )}


          {m.justificativa && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Justificativa</h3>
              <p>{m.justificativa}</p>
            </section>
          )}

          {m.status === 'PENDENTE_APROVACAO' && m.informacoesSolicitadas && (
            <section className="equipamento-secao solicitacao-secao-texto" role="status">
              <h3>A Avaliação Técnica Pediu Informações</h3>
              <p>{m.informacoesSolicitadas}</p>
            </section>
          )}

          {m.status === 'BLOQUEADO' && m.motivoBloqueio && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Motivo do Bloqueio</h3>
              <p>{m.motivoBloqueio}</p>
            </section>
          )}

          {m.motivoNegacao && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Motivo da Negação</h3>
              <p>{m.motivoNegacao}</p>
            </section>
          )}

          {m.laudoBaixa && (
            <section className="equipamento-secao solicitacao-secao-texto">
              <h3>Laudo de Baixa</h3>
              <LinkArquivoProtegido caminho={m.laudoBaixa}>Ver laudo em PDF</LinkArquivoProtegido>
            </section>
          )}

          {!conferenciaMedicao && <TrajetoriaCaso manutencaoId={m.id} status={m.status} />}
        </div>

        {!conferenciaMedicao && <HistoricoRecolhivel id="historico-manutencao" titulo="Histórico do Chamado"
          complemento={podeVistoriar && <AnotacoesChamado chamadoId={m.id} aoAtualizar={onAtualizado} />}>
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
                    <strong>{evento.textoAnotacao ? 'Anotação técnica arquivada · acesso restrito' : evento.textoConfirmacao ? 'Conferência da execução da OS' : rotuloEventoManutencao(evento, m.tipo)}</strong>
                    <p>
                      {evento.usuario ? `${evento.usuario} · ` : ''}
                      <time dateTime={evento.criadoEm}>{formatarDataHora(evento.criadoEm)}</time>
                    </p>
                    {evento.acao === 'MENSAGEM_UNIDADE_PREVENTIVA' && (
                      <Link to={caminhoConversa('manutencao', m.id)}>Abrir Conversa da Preventiva</Link>
                    )}
                    {evento.textoConfirmacao && <p className="historico-anotacao-texto">{evento.textoConfirmacao}</p>}
                    {evento.textoAnotacao && <p className="historico-anotacao-texto">{evento.textoAnotacao}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </HistoricoRecolhivel>}
      </div>
      </div>
    </section>
  );
}
