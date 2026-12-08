import type { ReactNode } from 'react';
import { NumeroChamado } from '../components/NumeroChamado';
import { usePrestadoresCronograma } from './PrestadorCronograma';
import { GradeDedetizacao, TITULO_DEDETIZACAO } from './GradeDedetizacao';
import { GradeRocada, TITULO_CALHAS, TITULO_ROCADA } from './GradeRocada';
import { ExportarRelatorio } from '../components/ExportarRelatorio';
import { EmitirVistoria, useEmitirVistoria } from './gestao-unidade/VistoriaUnidade';
import { CRONOGRAMAS_EQUIPAMENTOS, pertenceAoGrupo, tituloCronogramaEquipamentos } from '../utils/aberturaManutencao';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { pode } from '../utils/permissoes';
import { setorDaTriagem } from '../utils/perfisTriagem';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { api, baixarArquivoProtegido } from '../api/client';
import { MenuAcoes, type ItemAcao } from '../components/MenuAcoes';
import { StatusPill } from '../components/StatusPill';
import { useCarga } from '../hooks/useCarga';
import type { CategoriaCivil, Equipamento, Setor, Unidade } from '../types';
import { correspondeOpcao } from '../utils/buscaOpcao';
import { caminhoConversa } from '../utils/conversas';
import { codigoManutencao, statusManutencaoExibido } from '../utils/format';
import './PlanejamentoManutencao.css';
import { GradeLimpezaReservatorios } from './GradeLimpezaReservatorios';
import { mesesDepois, proximoDiaPermitido } from '../utils/datasReservatorios';
import { diasCronograma, periodosCronograma } from './configuracoes/RegrasCronogramaUnidade';

export type TipoProgramacao = 'PREVENTIVA' | 'ALTERACAO_LAYOUT';
const modalidades = { CIVIL: 'Civil', EQUIPAMENTO: 'Equipamentos' } as const;
type Modalidade = keyof typeof modalidades;
function modalidadeValida(valor: string | null): Modalidade | '' {
  return valor === 'CIVIL' || valor === 'EQUIPAMENTO' ? valor : '';
}
function consultaModalidade(modalidade: Modalidade | '') {
  return modalidade ? `?modalidade=${modalidade}` : '';
}

function caminhoCalendario(tipo: TipoProgramacao, modalidade: Modalidade | '', filtro?: { titulo?: string | null; grupo?: string | null }) {
  const parametros = new URLSearchParams({ visao: 'calendario' });
  if (modalidade) parametros.set('modalidade', modalidade);
  if (filtro?.titulo) parametros.set('titulo', filtro.titulo);
  if (filtro?.grupo) parametros.set('grupo', filtro.grupo);
  return `${caminhoCronograma(tipo)}?${parametros}`;
}

type EquipamentoInstalavel = Pick<Equipamento, 'id' | 'tombamento' | 'descricao'>;

interface EtapaPreventiva {
  etapa?: number | null;
  chamadoPreventiva?: { id: string; numero: number; status?: string } | null;
}

interface Programacao extends EtapaPreventiva {
  etapasGeradas?: EtapaPreventiva[];
  prestadoresPrevistos?: string[];
  modalidade?: Modalidade | null;
  iniciadaEm?: string | null;
  id: string; titulo: string; observacoes?: string; unidade: { id?: string; nome: string };
  equipamentoInstalacao?: EquipamentoInstalavel | null;
  setoresLayout?: string[]; servicosLayout?: string[]; processoSei?: string; pbaFormato?: string;
  dataPrevista: string; concluidaEm: string | null; canceladaEm?: string | null; motivoCancelamento?: string | null;
}
function chamadosDaPreventiva(item: Programacao) {
  const etapas = item.chamadoPreventiva ? [item, ...(item.etapasGeradas ?? [])] : (item.etapasGeradas ?? []);
  return etapas.map(({ etapa, chamadoPreventiva }) => ({ etapa: etapa ?? 1, chamadoPreventiva }))
    .sort((a, b) => a.etapa - b.etapa);
}

function AcoesPreventiva({ item, itens, ocupado }: { item: Programacao; itens: ItemAcao[]; ocupado: boolean }) {
  const modal = useRef<HTMLDialogElement>(null);
  const chamados = chamadosDaPreventiva(item);
  const rota = item.unidade.id ? `/unidades/${encodeURIComponent(item.unidade.id)}/gestao` : '';
  const vistoria = useEmitirVistoria(rota, item.titulo);
  return <>
    <MenuAcoes ocupado={ocupado} itens={[
      ...itens,
      { id: 'historico', rotulo: 'Ver Histórico de Chamados', aoEscolher: () => modal.current?.showModal() },
      ...(rota ? [{ id: 'vistoria', rotulo: vistoria.carregando ? 'Preparando Caderno…' : 'Emitir Caderno de Vistoria',
        aoEscolher: () => void vistoria.configurar(), desabilitada: vistoria.carregando }] : []),
    ]} />
    {vistoria.erro && <p role="alert">{vistoria.erro}</p>}
    {vistoria.modal}
    <dialog ref={modal} className="equipamento-secao cronograma-historico" aria-labelledby={`historico-${item.id}`}>
      <h3 id={`historico-${item.id}`}>Histórico de Chamados</h3>
      <p>{item.titulo} · {item.unidade.nome}</p>
      {chamados.length ? <ul>{chamados.map(({ etapa, chamadoPreventiva }) => chamadoPreventiva &&
        <li key={chamadoPreventiva.id}>
          Etapa {etapa} · <Link onClick={() => modal.current?.close()} to={`/manutencoes/${chamadoPreventiva.id}`}><NumeroChamado codigo={codigoManutencao(chamadoPreventiva.numero)} /></Link>
          {' '}{chamadoPreventiva.status && <StatusPill valor={chamadoPreventiva.status}>{statusManutencaoExibido({ status: chamadoPreventiva.status, programacoesPreventivas: [item] }).texto ?? chamadoPreventiva.status}</StatusPill>}
        </li>)}</ul> : <p>Nenhum chamado gerado.</p>}
      <button type="button" className="btn btn-outline" onClick={() => modal.current?.close()}>Fechar</button>
    </dialog>
  </>;
}

function SelecaoPlanejamento({ titulo, opcoes, ids, selecionar, aviso }: {
  titulo: string; opcoes: { id: string; nome: string }[]; ids: string[];
  selecionar: (ids: string[]) => void; aviso?: string;
}) {
  const [busca, setBusca] = useState('');
  const selecionadas = opcoes.filter(({ id }) => ids.includes(id));
  const visiveis = opcoes.filter(({ nome }) => correspondeOpcao(nome, busca))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const resumo = selecionadas.slice(0, 2).map(({ nome }) => nome).join(', ');
  return <details className="planejamento-recolhivel">
    <summary>
      <strong>{titulo}</strong>
      <span className="planejamento-resumo">{resumo || aviso || 'Nenhuma seleção'}
        {selecionadas.length > 2 && ` +${selecionadas.length - 2}`}
      </span>
    </summary>
    <div className="planejamento-conteudo">
      {aviso && <p role="status">{aviso}</p>}
      {!!opcoes.length && <>
        <input type="search" aria-label={`Buscar em ${titulo}`} placeholder="Digite para filtrar"
          value={busca} onChange={(evento) => setBusca(evento.target.value)} />
        {!visiveis.length && <p role="status">Nenhuma opção encontrada.</p>}
        <div className="planejamento-categorias-grade" role="group" aria-label={titulo}>
          {visiveis.map(({ id, nome }) => <label key={id} className="checkbox-linha">
            <input type="checkbox" checked={ids.includes(id)} onChange={(evento) =>
              selecionar(evento.target.checked ? [...ids, id] : ids.filter((atual) => atual !== id))} />
            <span>{nome}</span>
          </label>)}
        </div>
      </>}
    </div>
  </details>;
}

type LinhaLotePreventiva = { programacao: Programacao; etapa: string; marcada?: boolean; resultado?: ReactNode; sucesso?: boolean };

function GerarChamadosEmLote({ itens, aoAtualizar }: { itens: Programacao[]; aoAtualizar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [linhas, setLinhas] = useState<LinhaLotePreventiva[]>([]);
  const [fase, setFase] = useState<'ESTUDO' | 'AGENDADA'>('AGENDADA');
  const [gerando, setGerando] = useState(false);

  function abrir() {
    setLinhas(itens.map((programacao) => ({ programacao, etapa: '' })));
    setFase('AGENDADA');
    modal.current?.showModal();
  }

  function etapaValida(linha: LinhaLotePreventiva) {
    const etapa = Number(linha.etapa);
    return Number.isInteger(etapa) && etapa >= 1 && etapa <= 9999 &&
      !chamadosDaPreventiva(linha.programacao).some((chamado) => chamado.etapa === etapa);
  }

  function selecionar(linha: LinhaLotePreventiva, marcado: boolean) {
    const usadas = chamadosDaPreventiva(linha.programacao).map((chamado) => chamado.etapa);
    let proxima = linha.programacao.etapa ?? 1;
    while (usadas.includes(proxima)) proxima++;
    return { ...linha, marcada: marcado, etapa: marcado ? String(proxima) : '', resultado: undefined };
  }

  async function gerar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const selecionadas = linhas.filter((linha) => linha.marcada && !linha.sucesso);
    if (gerando || !selecionadas.length || selecionadas.some((linha) => !etapaValida(linha))) return;
    setGerando(true);
    try {
      for (const linha of selecionadas) {
        const { id } = linha.programacao;
        let atualizacao: Partial<LinhaLotePreventiva>;
        try {
          const dados = await api.patch<Programacao>(`/programacoes-manutencao/${id}/ativar`, { etapa: Number(linha.etapa), fase });
          const chamado = chamadosDaPreventiva(dados).find((item) => item.etapa === Number(linha.etapa))?.chamadoPreventiva;
          atualizacao = { sucesso: true, resultado: chamado ? <><NumeroChamado codigo={codigoManutencao(chamado.numero)} para={`/manutencoes/${chamado.id}`} /> gerado</> : 'Chamado gerado' };
        } catch (falha) {
          atualizacao = { resultado: falha instanceof Error ? falha.message : 'Não foi possível gerar o chamado.' };
        }
        setLinhas((atuais) => atuais.map((atual) => atual.programacao.id === id ? { ...atual, ...atualizacao } : atual));
      }
    } finally {
      setGerando(false);
    }
  }

  const pendentes = linhas.filter((linha) => linha.marcada && !linha.sucesso);
  return <>
    <button type="button" className="btn btn-primary" disabled={!itens.length} onClick={abrir}>Gerar Chamados em Lote</button>
    <dialog ref={modal} className="equipamento-secao cronograma-historico cronograma-lote" aria-labelledby="cronograma-lote-titulo"
      onCancel={(evento) => { if (gerando) evento.preventDefault(); }}
      onClose={() => { if (linhas.some((linha) => linha.sucesso)) aoAtualizar(); }}>
      <h3 id="cronograma-lote-titulo">Gerar Chamados em Lote</h3>
      <p>Selecione as programações desta página e informe uma etapa para cada uma.</p>
      <form onSubmit={(evento) => void gerar(evento)}>
        <fieldset disabled={gerando}>
          <label className="field">Situação Inicial
            <select value={fase} onChange={(evento) => setFase(evento.target.value === 'ESTUDO' ? 'ESTUDO' : 'AGENDADA')}>
              <option value="AGENDADA">Preventiva Agendada · Triagem</option>
              <option value="ESTUDO">Estudo de Preventiva · Avaliação Técnica</option>
            </select>
          </label>
          <button type="button" className="btn btn-outline" onClick={() =>
            setLinhas((atuais) => atuais.map((linha) => linha.sucesso || linha.marcada ? linha : selecionar(linha, true)))}>Selecionar Todas da Página</button>
          <ul className="cronograma-lote-linhas">
            {linhas.map((linha) => {
              const { id, titulo, unidade } = linha.programacao;
              return <li key={id}>
                <label className="checkbox-linha"><input type="checkbox" checked={Boolean(linha.marcada)} disabled={linha.sucesso}
                  onChange={(evento) => setLinhas((atuais) => atuais.map((atual) => atual.programacao.id === id
                    ? selecionar(atual, evento.target.checked) : atual))} />{titulo} · {unidade.nome}</label>
                {linha.marcada && <label className="field">Etapa
                  <input type="number" min={1} max={9999} value={linha.etapa} disabled={linha.sucesso}
                    onChange={(evento) => setLinhas((atuais) => atuais.map((atual) => atual.programacao.id === id
                      ? { ...atual, etapa: evento.target.value, resultado: undefined } : atual))} />
                </label>}
                {linha.marcada && !linha.sucesso && !etapaValida(linha) && <p role="status">Informe uma etapa válida ainda sem chamado.</p>}
                {linha.resultado && <p role="status">{linha.resultado}</p>}
              </li>;
            })}
          </ul>
          <button type="submit" className="btn btn-primary"
            disabled={!pendentes.length || pendentes.some((linha) => !etapaValida(linha))}>{gerando ? 'Gerando…' : 'Gerar Chamados Selecionados'}</button>
        </fieldset>
      </form>
      <button type="button" className="btn btn-outline" disabled={gerando} onClick={() => modal.current?.close()}>Fechar</button>
    </dialog>
  </>;
}

interface Resultado { itens: Programacao[]; total: number; porPagina: number }

export const caminhoCronograma = (tipo: TipoProgramacao) => `/programacoes/${tipo === 'PREVENTIVA' ? 'preventivas' : 'layout'}`;
const titulo = (tipo: TipoProgramacao) => tipo === 'PREVENTIVA' ? 'Cronograma de Preventivas' : 'Cronograma de Alterações de Layout';
const formatarDia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const tituloHidrantes = 'Inspeção de Hidrantes e Teste Hidrostático';
export const TIPOS_CRONOGRAMA = [
  ['RESERVATORIOS', 'Limpeza de Reservatórios de Água', 'Programação de limpeza de caixas-d’água e cisternas.'],
  ['ROÇADA', TITULO_ROCADA, 'Manutenção de gramados, canteiros e vegetação da unidade.'],
  ['DEDETIZAÇÃO', 'Dedetização', 'Controle de pragas com registro do serviço e laudo.'],
  ['PREVENTIVA_CIVIL', 'Preventiva civil', 'Inspeções e pequenos reparos prediais programados.'],
  ['CALHAS', TITULO_CALHAS, 'Limpeza, revisão e correção de calhas e escoamento pluvial.'],
  ['HIDRANTES', tituloHidrantes, 'Programação anual conjunta da inspeção dos hidrantes, abrigos e lacres e do teste hidrostático, com registro do laudo.'],
  ['LUZES_EMERGENCIA', 'Iluminação de emergência', 'Teste e manutenção das luminárias e sinalização de emergência.'],
  ['SPLASH_FONTANARIO', 'Splash ou fontanário', 'Limpeza, conservação e funcionamento dos pontos de água.'],
] as const;

const categoriaCivilPorCronograma: Record<string, string> = {
  'ROÇADA': 'Jardinagem / Poda de Pequeno Porte',
  PREVENTIVA_CIVIL: 'Manutenção preventiva predial',
  CALHAS: 'Calhas / Drenagem Pluvial',
};
const listaHidrantes = caminhoCronograma('PREVENTIVA') + '?' + new URLSearchParams({ modalidade: 'CIVIL', titulo: tituloHidrantes });
const novaInspecaoHidrantes = caminhoCronograma('PREVENTIVA') + '/nova?modalidade=CIVIL&categoria=HIDRANTES';
const normalizarCategoria = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export function EntradaCronogramas() {
  const [params] = useSearchParams();
  const { usuario } = useAuth();
  const setor = setorDaTriagem(usuario) ?? setorDaAdministracao(usuario);
  const modalidade = setor?.modalidade ?? modalidadeValida(params.get('modalidade'));
  const podeEditar = pode(usuario, 'PLANEJAMENTO_EDITAR');
  return <section className="gestao-page" aria-labelledby="titulo-cronogramas">
    <header className="page-header"><h2 id="titulo-cronogramas">Cronogramas{modalidade ? ` · ${modalidades[modalidade]}` : ''}</h2></header>
    <CartoesCronogramas modalidade={modalidade} podeEditar={podeEditar} />
  </section>;
}

function CartoesGestaoCronogramas({ modalidade, podeEditar }: { modalidade: Modalidade | ''; podeEditar: boolean }) {
  return (['PREVENTIVA', 'ALTERACAO_LAYOUT'] as const).map((tipo) => {
    return <Link className="cronograma-tipo-card" key={tipo} to={caminhoCronograma(tipo) + consultaModalidade(modalidade)}>
      <h4><strong>{tipo === 'PREVENTIVA' ? 'Preventivas' : 'Alterações de Layout'}</strong></h4>
      <span>{tipo === 'PREVENTIVA'
        ? modalidade === 'EQUIPAMENTO' ? 'Planeje inspeções e revisões dos equipamentos da unidade.' : 'Inspeções e pequenos reparos prediais programados.'
        : 'Planeje mudanças nos ambientes da unidade e registre o processo SEI, os serviços e os impactos previstos.'}</span>
      <small className="btn btn-outline">{podeEditar ? 'Gerenciar Cronogramas' : 'Consultar Cronogramas'}</small>
    </Link>;
  });
}

function CartoesCronogramas({ modalidade, podeEditar }: { modalidade: Modalidade | ''; podeEditar: boolean }) {
  return <>
    {modalidade === 'EQUIPAMENTO' && <section className="equipamento-secao cronograma-tipos" aria-label="Cronogramas por equipamento">
      <h3>Preventivas por Equipamento</h3>
      <div className="cronograma-tipos-grid">
        <CartoesGestaoCronogramas modalidade={modalidade} podeEditar={podeEditar} />
        {CRONOGRAMAS_EQUIPAMENTOS.map(({ id, titulo, descricao }) => (
          <Link key={id} className="cronograma-tipo-card" to={`/programacoes/preventivas?modalidade=EQUIPAMENTO&grupo=${id}`}>
            <strong>{titulo}</strong><span>{descricao}</span><small className="btn btn-outline">Consultar cronograma</small>
          </Link>
        ))}
      </div>
    </section>}
    {modalidade !== 'EQUIPAMENTO' && <section className="equipamento-secao cronograma-tipos" aria-label="Tipos de cronograma">
      <div className="unidade-secao-topo"><h3>Tipos de Manutenção Programada</h3>{podeEditar && <span>Escolha uma categoria para cadastrar</span>}</div>
      <div className="cronograma-tipos-grid">
        <CartoesGestaoCronogramas modalidade={modalidade} podeEditar={podeEditar} />
        <Link className="cronograma-tipo-card" to={podeEditar ? '/programacoes/preventivas/nova?modalidade=CIVIL&categoria=RESERVATORIOS'
          : '/programacoes/preventivas?modalidade=CIVIL&titulo=' + encodeURIComponent('Limpeza de Reservatórios de Água')}>
          <strong>Limpeza de Reservatórios de Água</strong>
          <span>Programação de limpeza de caixas-d’água e cisternas.</span>
          <small className="btn btn-outline">{podeEditar ? 'Abrir Planilha' : 'Ver Programações'}</small>
        </Link>
        {TIPOS_CRONOGRAMA.filter(([valor]) => valor !== 'RESERVATORIOS' && valor !== 'PREVENTIVA_CIVIL').map(([valor, nome, descricao]) =>
        <Link key={valor} className="cronograma-tipo-card" to={valor === 'HIDRANTES' ? listaHidrantes : !podeEditar
          ? `/programacoes/preventivas?modalidade=CIVIL&titulo=${encodeURIComponent(nome)}` : `${caminhoCronograma('PREVENTIVA')}/nova${modalidade ? `?modalidade=${modalidade}&` : '?'}categoria=${encodeURIComponent(valor)}`}>
          <strong>{nome}</strong><span>{descricao}</span><small className="btn btn-outline">{(valor === 'HIDRANTES' || !podeEditar) ? 'Ver Programações' : (valor === 'ROÇADA' || valor === 'DEDETIZAÇÃO' || valor === 'CALHAS') ? 'Abrir planilha' : 'Nova programação'}</small>
        </Link>)}
      </div>
    </section>}
  </>;
}

function CalendarioProgramacoes({ mes, itens, caminhoDetalhe }: {
  mes: string; itens: Programacao[]; caminhoDetalhe: (id: string) => string;
}) {
  const [ano, numeroMes] = mes.split('-').map(Number);
  const inicio = new Date(Date.UTC(ano, numeroMes - 1, 1)).getUTCDay();
  const dias = new Date(Date.UTC(ano, numeroMes, 0)).getUTCDate();
  const porDia = new Map<string, Programacao[]>();
  for (const item of itens) {
    const data = item.dataPrevista.slice(0, 10);
    porDia.set(data, [...(porDia.get(data) ?? []), item]);
  }
  return <section className="equipamento-secao cronograma-calendario" aria-label="Calendário mensal">
    <h3>{new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(ano, numeroMes - 1, 1)))}</h3>
    {!itens.length && <p>Nenhuma programação neste mês para os filtros selecionados.</p>}
    <div className="cronograma-calendario-grade">
      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia) => <strong className="cronograma-calendario-semana" key={dia}>{dia}</strong>)}
      {Array.from({ length: inicio }, (_, i) => <div key={`vazio-${i}`} className="cronograma-calendario-vazio" aria-hidden="true" />)}
      {Array.from({ length: dias }, (_, i) => {
        const data = `${mes}-${String(i + 1).padStart(2, '0')}`;
        return <div key={data} className="cronograma-calendario-dia">
          <time dateTime={data} aria-label={formatarDia(data)}>{i + 1}</time>
          {porDia.get(data)?.map((item) => <Link key={item.id} to={caminhoDetalhe(item.id)} className="cronograma-calendario-evento">
            <strong>{item.titulo}</strong><span>{item.unidade.nome}{item.canceladaEm ? ' · Cancelada' : item.concluidaEm ? ' · Concluída' : ''}</span>
          </Link>)}
        </div>;
      })}
    </div>
  </section>;
}

export function CronogramaManutencao({ tipo }: { tipo: TipoProgramacao }) {
  const [params, setParams] = useSearchParams();
  const { usuario } = useAuth();
  const setor = setorDaTriagem(usuario) ?? setorDaAdministracao(usuario);
  const modalidade = setor?.modalidade ?? modalidadeValida(params.get('modalidade'));
  const podeEditar = pode(usuario, 'PLANEJAMENTO_EDITAR');
  const calendario = params.get('visao') === 'calendario';
  const [mes, setMes] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7));
  const programacaoId = params.get('programacaoId');
  const porEquipamento = tipo === 'PREVENTIVA' && modalidade === 'EQUIPAMENTO';
  const grupoCronograma = porEquipamento && !programacaoId ? params.get('grupo') : null;
  const filtroTitulo = params.get('titulo');
  const listaInspecoes = tipo === 'PREVENTIVA' && filtroTitulo === tituloHidrantes;
  const tituloGrupo = grupoCronograma ? tituloCronogramaEquipamentos(grupoCronograma) : undefined;
  const caminhoEquipamentos = '/programacoes/preventivas?modalidade=EQUIPAMENTO';
  const nomeCalendario = filtroTitulo ?? tituloGrupo ?? titulo(tipo);
  const mesCalendario = formatarDia(`${mes}-01`).slice(3);
  const emailCalendario = `mailto:?subject=${encodeURIComponent(`Calendário · ${nomeCalendario} · ${mesCalendario}`)}&body=${encodeURIComponent(
    `Olá,

Segue o calendário de ${nomeCalendario} de ${mesCalendario}.

[Anexe o PDF do calendário antes de enviar.]
`,
  )}`;
  const [unidadeId, setUnidadeId] = useState('');
  const [situacao, setSituacao] = useState(programacaoId || calendario || listaInspecoes ? 'todas' : 'abertas');
  const [pagina, setPagina] = useState(1);
  const [atualizar, setAtualizar] = useState(0);
  const [dados, setDados] = useState<Resultado | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [ativando, setAtivando] = useState('');
  const [etapa, setEtapa] = useState('');
  const [fase, setFase] = useState<'ESTUDO' | 'AGENDADA'>('ESTUDO');
  const [gravandoAtivacao, setGravandoAtivacao] = useState(false);
  const [cancelando, setCancelando] = useState('');
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [gravandoCancelamento, setGravandoCancelamento] = useState(false);
  const [concluindo, setConcluindo] = useState<string | null>(null);
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    const filtros = new URLSearchParams({ tipo, situacao, pagina: String(pagina) });
    if (modalidade) filtros.set('modalidade', modalidade);
    if (programacaoId) filtros.set('programacaoId', programacaoId);
    if (filtroTitulo || tituloGrupo) filtros.set('titulo', filtroTitulo || tituloGrupo!);
    if (unidadeId) filtros.set('unidadeId', unidadeId);
    async function consultar() {
      const buscar = () => api.get<Resultado>(`/programacoes-manutencao?${filtros}`);
      if (!calendario) return buscar();
      filtros.set('mes', mes);
      filtros.set('pagina', '1');
      const primeira = await buscar();
      const itens = [...primeira.itens];
      for (let atual = 2; ativo && atual <= Math.ceil(primeira.total / primeira.porPagina); atual++) {
        filtros.set('pagina', String(atual));
        const resultado = await buscar();
        itens.push(...resultado.itens);
      }
      return { ...primeira, itens };
    }
    consultar()
      .then((valor) => { if (ativo) setDados(valor); })
      .catch((falha: Error) => { if (ativo) setErro(falha.message); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [tipo, modalidade, unidadeId, situacao, pagina, atualizar, programacaoId, tituloGrupo, filtroTitulo, calendario, mes]);

  async function cancelar(evento: FormEvent<HTMLFormElement>, id: string) {
    evento.preventDefault();
    if (gravandoCancelamento || motivoCancelamento.trim().length < 3) return;
    setGravandoCancelamento(true);
    setErro('');
    try {
      await api.patch(`/programacoes-manutencao/${id}/cancelar`, { motivo: motivoCancelamento.trim() });
      setCancelando('');
      setMotivoCancelamento('');
      setPagina(1);
      setAtualizar((valor) => valor + 1);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível cancelar a preventiva.');
    } finally {
      setGravandoCancelamento(false);
    }
  }

  async function concluir(id: string) {
    setConcluindo(id);
    setErro('');
    try {
      await api.patch(`/programacoes-manutencao/${id}/concluir`, {});
      if (dados?.itens.length === 1 && pagina > 1) setPagina(pagina - 1);
      else setAtualizar((valor) => valor + 1);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir a programação.');
    } finally {
      setConcluindo(null);
    }
  }

  async function ativar(evento: FormEvent<HTMLFormElement>, id: string) {
    evento.preventDefault();
    setGravandoAtivacao(true);
    setErro('');
    try {
      await api.patch(`/programacoes-manutencao/${id}/ativar`, { fase, etapa: Number(etapa) });
      setAtivando('');
      setAtualizar((valor) => valor + 1);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível gerar o chamado preventivo.');
    } finally {
      setGravandoAtivacao(false);
    }
  }

  async function baixarPba(item: Programacao) {
    try {
      const url = await baixarArquivoProtegido(`/programacoes-manutencao/${item.id}/pba`);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${item.titulo === tituloHidrantes ? 'laudo-hidrantes' : 'pba'}.${item.pbaFormato}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o PBA.');
    }
  }

  useEffect(() => { setPagina(1); }, [grupoCronograma]);

  return <section className="gestao-page" aria-labelledby="titulo-cronograma">
    <header className="page-header">
      <h2 id="titulo-cronograma">{calendario ? 'Calendário · ' : ''}{filtroTitulo ?? tituloGrupo ?? (porEquipamento ? 'Cronogramas de Equipamentos' : titulo(tipo))}</h2>
      <div className="cronograma-cabecalho-acoes">
        <Link className="btn btn-outline" to={'/programacoes' + consultaModalidade(modalidade)}>Todos os Cronogramas</Link>
        {!calendario && <Link className="btn btn-outline"
          to={caminhoCalendario(tipo, modalidade, { titulo: filtroTitulo, grupo: grupoCronograma })}>Gerar Calendário</Link>}
        {calendario && <ExportarRelatorio titulo={`Calendário · ${filtroTitulo ?? tituloGrupo ?? titulo(tipo)}`} nome="calendario-manutençao"
          somentePdf rotuloPdf="Gerar Calendário em PDF" desabilitado={carregando || Boolean(erro) || !dados?.itens.length}
          identificacao={[formatarDia(`${mes}-01`).slice(3)]}
          colunas={['Data Prevista', 'Programação', 'Unidade', 'Situação']}
          obterLinhas={() => (dados?.itens ?? []).map((item) => [
            formatarDia(item.dataPrevista), item.titulo, item.unidade.nome,
            item.canceladaEm ? 'Cancelada' : item.concluidaEm ? 'Concluída' : item.iniciadaEm ? 'Ativa' : 'Programada',
          ])} />}
        {calendario && !carregando && !erro && Boolean(dados?.itens.length) &&
          <a className="btn btn-outline" href={emailCalendario}>Preparar E-mail</a>}
        {calendario && <Link className="btn btn-outline" to={`${caminhoCronograma(tipo)}?${new URLSearchParams(
          [...params].filter(([chave]) => chave !== 'visao'),
        )}`}>Gerenciar Cronogramas</Link>}
        {programacaoId && <Link className="btn btn-outline" to={caminhoCronograma(tipo) + consultaModalidade(modalidade)}>Ver Cronograma Completo</Link>}
        {grupoCronograma && <Link className="btn btn-outline" to={caminhoEquipamentos}>Preventivas por Equipamento</Link>}
        {podeEditar && !calendario && (!porEquipamento || grupoCronograma) && <Link className="btn btn-primary" to={listaInspecoes ? novaInspecaoHidrantes : `${caminhoCronograma(tipo)}/nova${consultaModalidade(modalidade)}${grupoCronograma ? `&grupo=${encodeURIComponent(grupoCronograma)}` : ''}`}>{listaInspecoes ? 'Adicionar Programação' : tipo === 'PREVENTIVA' ? 'Nova Preventiva' : 'Nova Alteração de Layout'}</Link>}
      </div>
    </header>
    <section className="equipamento-secao planejamento-filtros" aria-label="Filtros do cronograma">
      {calendario && <label className="field">Mês do Calendário
        <input type="month" value={mes} onChange={(e) => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMes(e.target.value); }} />
      </label>}
      <div className="field"><label htmlFor="cronograma-unidade">Unidade</label>
        <select id="cronograma-unidade" value={unidadeId} onChange={(evento) => { setPagina(1); setUnidadeId(evento.target.value); }}>
          <option value="">Todas as Unidades</option>{unidades.dados?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
        </select></div>
      <div className="field"><label htmlFor="cronograma-modalidade">Modalidade</label>
        <select id="cronograma-modalidade" value={modalidade} onChange={(evento) => {
          setPagina(1);
          const selecionada = modalidadeValida(evento.target.value);
          const novos = new URLSearchParams(params);
          if (selecionada) novos.set('modalidade', selecionada);
          else novos.delete('modalidade');
          setParams(novos);
        }}>
          <option value="">Todas as Modalidades</option>
          {Object.entries(modalidades).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
        </select></div>
      <div className="field"><label htmlFor="cronograma-situacao">Situação</label>
        <select id="cronograma-situacao" value={situacao} onChange={(evento) => { setPagina(1); setSituacao(evento.target.value); }}>
          <option value="abertas">Programadas</option><option value="concluidas">Concluídas</option>{tipo === 'PREVENTIVA' && <option value="canceladas">Canceladas</option>}<option value="todas">Todas</option>
        </select></div>
      {unidades.falha && <p role="status">{unidades.falha}</p>}
    </section>
    {carregando && <p role="status">Carregando cronograma…</p>}
    {erro && <p role="alert">{erro} <button className="btn btn-outline" type="button" onClick={() => setAtualizar((valor) => valor + 1)}>Atualizar Cronograma</button></p>}
    {!carregando && !erro && dados && calendario && <CalendarioProgramacoes mes={mes} itens={dados.itens}
      caminhoDetalhe={(id) => `${caminhoCronograma(tipo)}?${new URLSearchParams({ programacaoId: id, ...(modalidade && { modalidade }) })}`} />}
    {!carregando && dados && !calendario && <>
      {!erro && dados.itens.length === 0 && <p>Nenhuma programação para os filtros selecionados.</p>}
      {podeEditar && tipo === 'PREVENTIVA' && modalidade !== 'EQUIPAMENTO' && dados.itens.some((item) => item.modalidade === 'CIVIL' && !item.concluidaEm && !item.canceladaEm) &&
        <div className="cronograma-lote-acoes">
          <GerarChamadosEmLote itens={dados.itens.filter((item) => item.modalidade === 'CIVIL' && !item.concluidaEm && !item.canceladaEm)}
            aoAtualizar={() => setAtualizar((valor) => valor + 1)} />
        </div>}
      <div className="planejamento-lista">{dados.itens.map((item) => {
        const podeCancelar = podeEditar && tipo === 'PREVENTIVA' && !item.iniciadaEm && !item.chamadoPreventiva && !item.concluidaEm && !item.canceladaEm;
        const podeAtivar = podeEditar && tipo === 'PREVENTIVA' && item.modalidade === 'CIVIL' && !item.concluidaEm && !item.canceladaEm;
        const etapasUsadas = chamadosDaPreventiva(item).map((chamado) => chamado.etapa);
        const etapaRepetida = etapasUsadas.includes(Number(etapa));
        const confirmando = podeAtivar && ativando === item.id;
        const status = item.canceladaEm ? { valor: 'CANCELADA', texto: 'Cancelada' }
          : item.concluidaEm ? { valor: 'CONCLUIDA', texto: 'Concluída' }
          : !item.iniciadaEm ? { valor: 'PROGRAMADA', texto: 'Programada' }
          : item.chamadoPreventiva?.status === 'AGUARDANDO_AVALIACAO_TECNICA' ? { valor: 'AGUARDANDO_AVALIACAO_TECNICA', texto: 'Estudo de preventiva' }
          : item.chamadoPreventiva?.status === 'PENDENTE_APROVACAO' ? { valor: 'PENDENTE_APROVACAO', texto: 'Preventiva agendada' }
          : { valor: 'EM_EXECUCAO', texto: 'Ativa' };
        const acoes: ItemAcao[] = [];
        if (podeAtivar) acoes.push({ id: 'gerar', rotulo: 'Gerar Chamado Preventivo', aoEscolher: () => {
          setCancelando('');
          setAtivando(item.id);
          setFase('ESTUDO');
          setEtapa(etapasUsadas.length ? '' : String(item.etapa ?? 1));
        } });
        const dedetizacaoEmPlanilha = item.titulo === TITULO_DEDETIZACAO && /^Executada: (Sim|Não)$/m.test(item.observacoes ?? '');
        if (podeEditar && !item.concluidaEm && !item.canceladaEm && !dedetizacaoEmPlanilha) {
          acoes.push({ id: 'concluir', rotulo: 'Marcar Como Concluída', aoEscolher: () => void concluir(item.id) });
        }
        if (podeCancelar) acoes.push({ id: 'cancelar', rotulo: 'Cancelar Preventiva', aoEscolher: () => {
          setAtivando('');
          setCancelando(item.id);
          setMotivoCancelamento('');
        } });
        return <article className="equipamento-secao planejamento-item cronograma-cartao" key={item.id}>
        <div className="planejamento-item-topo">
          <div className="cronograma-identificacao">
            <h3>{item.titulo}{tipo !== 'PREVENTIVA' && item.etapa ? ` · Etapa ${item.etapa}` : ''}</h3>
            <p>{item.unidade.nome} · {item.modalidade ? modalidades[item.modalidade] : 'Modalidade não informada'}</p>
          </div>
          <div className="cronograma-situacao">
            <StatusPill valor={status.valor}>{status.texto}</StatusPill>
            <div className="cronograma-data-prevista">
              <span>{tipo === 'PREVENTIVA' ? 'Início Previsto' : 'Data Prevista'}</span>
              <time dateTime={item.dataPrevista.slice(0, 10)}>{formatarDia(item.dataPrevista)}</time>
            </div>
          </div>
        </div>
        {item.canceladaEm && <p style={{ whiteSpace: 'pre-wrap' }}><strong>Motivo do Cancelamento</strong> · {item.motivoCancelamento}</p>}
        {!!item.setoresLayout?.length && <p><strong>Setores</strong> · {item.setoresLayout.join(', ')}</p>}
        {!!item.servicosLayout?.length && <p><strong>Serviços</strong> · {item.servicosLayout.join(', ')}</p>}
        {!!item.prestadoresPrevistos?.length && <p><strong>Prestadores Envolvidos</strong> · {item.prestadoresPrevistos.join(', ')}</p>}
        {item.processoSei && <p><strong>Processo SEI</strong> · {item.processoSei}</p>}
        {item.equipamentoInstalacao && <p><strong>Instalação de Item do Patrimônio</strong> ·{' '}
          <Link to={`/inventario/${item.equipamentoInstalacao.id}`}>{item.equipamentoInstalacao.tombamento} · {item.equipamentoInstalacao.descricao}</Link>
        </p>}
        {item.pbaFormato && <button className="btn btn-outline" type="button" onClick={() => void baixarPba(item)}>{item.titulo === tituloHidrantes ? 'Baixar Laudo' : 'Baixar Planta ou Foto'}</button>}
        {item.observacoes && <p style={{ whiteSpace: 'pre-wrap' }}>{item.observacoes}</p>}
        {item.chamadoPreventiva && <p>
          <Link to={`/manutencoes/${item.chamadoPreventiva.id}`}><NumeroChamado codigo={codigoManutencao(item.chamadoPreventiva.numero)} /></Link>
          {' · '}<Link to={caminhoConversa('manutencao', item.chamadoPreventiva.id)}>Conversar sobre a Preventiva</Link>
        </p>}
        {podeCancelar && cancelando === item.id ? <form className="planejamento-formulario cronograma-acoes"
          onSubmit={(evento) => void cancelar(evento, item.id)}>
          <label className="field">Motivo do Cancelamento *
            <textarea required autoFocus rows={3} maxLength={500} value={motivoCancelamento}
              onChange={(e) => setMotivoCancelamento(e.target.value)} />
          </label>
          <div className="actions-row">
            <button type="button" className="btn btn-outline" disabled={gravandoCancelamento} onClick={() => setCancelando('')}>Voltar</button>
            <button type="submit" className="btn btn-outline cronograma-confirmar-cancelamento" disabled={gravandoCancelamento || motivoCancelamento.trim().length < 3}>Confirmar Cancelamento</button>
          </div>
        </form> : confirmando ? <form className="planejamento-formulario cronograma-acoes" onSubmit={(evento) => void ativar(evento, item.id)}>
            <div className="field">
              <label htmlFor={`etapa-${item.id}`}>Número da Etapa</label>
              <input id={`etapa-${item.id}`} type="number" required min={1} max={9999} step={1}
                value={etapa} onChange={(evento) => setEtapa(evento.target.value)} />
              {etapaRepetida && <p role="alert">Já existe um chamado para esta etapa.</p>}
            </div>
            <label className="field">Situação Inicial
              <select value={fase} onChange={(e) => setFase(e.target.value === 'AGENDADA' ? 'AGENDADA' : 'ESTUDO')}>
                <option value="ESTUDO">Estudo de Preventiva · Avaliação Técnica</option>
                <option value="AGENDADA">Preventiva Agendada · Triagem</option>
              </select>
            </label>
            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={gravandoAtivacao || !etapa || etapaRepetida}>Gerar Chamado</button>
              <button type="button" className="btn btn-outline" disabled={gravandoAtivacao} onClick={() => setAtivando('')}>Cancelar</button>
            </div>
          </form> : <div className="cronograma-acoes cronograma-botoes">
            {tipo === 'PREVENTIVA'
              ? <AcoesPreventiva item={item} itens={acoes} ocupado={concluindo !== null || gravandoAtivacao || gravandoCancelamento} />
              : <>
                {acoes.length > 0 && <button className="btn btn-outline" type="button" disabled={concluindo !== null}
                  onClick={() => void concluir(item.id)}>Marcar Como Concluída</button>}
                {item.unidade.id && <EmitirVistoria rota={`/unidades/${encodeURIComponent(item.unidade.id)}/gestao`}
                  contexto={item.titulo} tipo="ALTERACAO_LAYOUT" setores={item.setoresLayout} processoSei={item.processoSei} />}
              </>}
          </div>}
        </article>;
      })}</div>
      {dados.total > dados.porPagina && <div className="planejamento-paginacao">
        <button className="btn btn-outline" type="button" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina} de {Math.ceil(dados.total / dados.porPagina)}</span>
        <button className="btn btn-outline" type="button" disabled={pagina * dados.porPagina >= dados.total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>}
    </>}
  </section>;
}

type EquipamentoPreventiva = EquipamentoInstalavel & {
  setor?: { nome: string } | null;
  tipoEquipamento: { nome?: string; categoria?: { nome: string } | null };
};

function EquipamentosDaPreventiva({ unidadeId, grupo }: { unidadeId: string; grupo: string | null }) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<EquipamentoPreventiva[]>(`/programacoes-manutencao/equipamentos-preventiva?unidadeId=${encodeURIComponent(unidadeId)}`),
    Boolean(unidadeId),
    'Não foi possível carregar os equipamentos da unidade.',
  );
  const grupos = new Map<string, EquipamentoPreventiva[]>();
  const itensVisiveis = (dados ?? []).filter((item) => pertenceAoGrupo(grupo, {
    nome: item.tipoEquipamento.nome ?? item.descricao, categoria: item.tipoEquipamento.categoria,
  }));
  for (const item of itensVisiveis) {
    const categoria = item.tipoEquipamento.categoria?.nome || 'Sem categoria';
    const grupo = grupos.get(categoria);
    if (grupo) grupo.push(item);
    else grupos.set(categoria, [item]);
  }

  return <section className="preventiva-equipamentos" aria-labelledby="preventiva-equipamentos-titulo">
    <h3 id="preventiva-equipamentos-titulo">Equipamentos da Unidade</h3>
    {!unidadeId && <p>Selecione uma unidade para consultar o inventário.</p>}
    {carregando && <p role="status">Carregando equipamentos…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {!carregando && !falha && dados && (itensVisiveis.length ? <>
      <p>{itensVisiveis.length} {itensVisiveis.length === 1 ? 'equipamento no inventário' : 'equipamentos no inventário'}. Abra uma categoria para consultar os itens.</p>
      {Array.from(grupos).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([categoria, itens]) => (
        <details key={categoria}>
          <summary>{categoria} <span>({itens.length})</span></summary>
          <ul>{itens.map((item) => <li key={item.id}>
            <strong>{item.descricao}</strong>
            <span>Patrimônio {item.tombamento}{item.setor ? ` · ${item.setor.nome}` : ''}</span>
          </li>)}</ul>
        </details>
      ))}
    </> : <p>Nenhum equipamento encontrado nesta unidade para a seleção.</p>)}
  </section>;
}

export function NovaProgramacaoManutencao({ tipo }: { tipo: TipoProgramacao }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const modalidadeInicial = modalidadeValida(params.get('modalidade'));
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');
  const layout = tipo === 'ALTERACAO_LAYOUT';
  const equipamentoInicial = layout ? params.get('equipamentoId') ?? '' : '';
  const unidadeInicial = equipamentoInicial ? params.get('unidadeId') ?? '' : '';
  const [form, setForm] = useState({ modalidade: modalidadeInicial, unidadeId: unidadeInicial, titulo: '', dataPrevista: '', observacoes: '' });
  const unidadeSelecionada = unidades.dados?.find((unidade) => unidade.id === form.unidadeId);
  const preventivaCivil = !layout && form.modalidade === 'CIVIL';
  const grupoEquipamento = params.get('grupo');
  const tituloPreventivaEquipamentos = tituloCronogramaEquipamentos(grupoEquipamento);
  const consultaEquipamento = !layout && form.modalidade === 'EQUIPAMENTO' && grupoEquipamento
    ? `&grupo=${encodeURIComponent(grupoEquipamento)}` : '';
  const categoriaUrl = params.get('categoria');
  const categoria = categoriaUrl === 'CAIXA_DAGUA' || categoriaUrl === 'CISTERNA' ? 'RESERVATORIOS'
    : categoriaUrl === 'TESTE_HIDROSTATICO' ? 'HIDRANTES' : categoriaUrl;
  const servicoCronograma = preventivaCivil ? TIPOS_CRONOGRAMA.find(([codigo]) => codigo === categoria) : undefined;
  const tipoRegra = layout ? 'ALTERACAO_LAYOUT' : form.modalidade === 'EQUIPAMENTO' ? 'PREVENTIVA_EQUIPAMENTOS' : servicoCronograma?.[0] ?? 'PREVENTIVA_CIVIL';
  const regras = unidadeSelecionada?.regrasPorCronograma?.[tipoRegra] ??
    (tipoRegra === 'HIDRANTES' ? unidadeSelecionada?.regrasPorCronograma?.TESTE_HIDROSTATICO : undefined);
  const anual = tipoRegra === 'HIDRANTES';
  const iluminacao = tipoRegra === 'LUZES_EMERGENCIA';
  const fontanario = tipoRegra === 'SPLASH_FONTANARIO';
  const tituloAnual = anual ? servicoCronograma?.[1] : undefined;
  const [sugestaoAnual, setSugestaoAnual] = useState('');
  const [avisoAnual, setAvisoAnual] = useState('');
  useEffect(() => {
    setSugestaoAnual('');
    setAvisoAnual('');
    if (!tituloAnual || !form.unidadeId) return;
    let ativo = true;
    const filtros = new URLSearchParams({ tipo: 'PREVENTIVA', modalidade: 'CIVIL', situacao: 'validas', unidadeId: form.unidadeId, ordem: 'desc' });
    Promise.all([
      Promise.all([tituloAnual, 'Inspeção de hidrantes', 'Teste hidrostático'].map((titulo) =>
        api.get<Resultado>(`/programacoes-manutencao?${filtros}&titulo=${encodeURIComponent(titulo)}`))),
      api.get<Record<string, string[]>>('/programacoes-manutencao/feriados'),
    ]).then(([resultados, calendario]) => {
      if (!ativo) return;
      const ultima = resultados.flatMap(({ itens }) => itens[0]?.dataPrevista ? [itens[0].dataPrevista] : []).sort().at(-1);
      if (!ultima) { setAvisoAnual('Informe a data do primeiro agendamento.'); return; }
      const base = mesesDepois(ultima.slice(0, 10), 12);
      const sugestao = base && proximoDiaPermitido(base, regras?.dias ?? [], calendario);
      if (sugestao) setSugestaoAnual(sugestao);
      else setAvisoAnual('Confira o calendário de feriados para calcular a próxima data.');
    }).catch(() => { if (ativo) setAvisoAnual('Não foi possível consultar o agendamento anterior.'); });
    return () => { ativo = false; };
  }, [tituloAnual, form.unidadeId, regras]);
  const dataIncompativel = form.dataPrevista && regras?.dias.length &&
    !regras.dias.includes(new Date(`${form.dataPrevista}T00:00:00Z`).getUTCDay());
  const limpezaReservatorios = servicoCronograma?.[0] === 'RESERVATORIOS';
  const usaCategoriasCivis = layout || (preventivaCivil && !limpezaReservatorios && !anual && !iluminacao && !fontanario);
  const preventivaEquipamentos = !layout && form.modalidade === 'EQUIPAMENTO';
  const [setores, setSetores] = useState<Setor[]>([]);
  const [erroSetores, setErroSetores] = useState('');
  const [setoresIds, setSetoresIds] = useState<string[]>([]);
  const [servicosIds, setServicosIds] = useState<string[]>([]);
  const [categoriasPreventiva, setCategoriasPreventiva] = useState<string[]>();
  const [prestadoresIds, setPrestadoresIds] = useState<string[]>([]);
  const prestadores = usePrestadoresCronograma(Boolean(form.modalidade));
  const [processoSei, setProcessoSei] = useState('');
  const [impactos, setImpactos] = useState({
    'Local atual': '', 'Novo ambiente': '', 'Aprovação no SEI': '',
    'PBA aprovado': '', 'Mudança na rota de fuga': '', 'Reaprovação do PPCI': '',
  });
  const observacoesLayout = [...Object.entries(impactos).map(([campo, valor]) => `${campo}: ${valor.trim() || 'Não informado'}`), form.observacoes.trim()].filter(Boolean).join('\n');
  const [vaiInstalar, setVaiInstalar] = useState(Boolean(equipamentoInicial));
  const [equipamentoInstalacaoId, setEquipamentoInstalacaoId] = useState(equipamentoInicial);
  const [equipamentos, setEquipamentos] = useState<EquipamentoInstalavel[]>([]);
  const [buscandoEquipamentos, setBuscandoEquipamentos] = useState(false);
  const [erroEquipamentos, setErroEquipamentos] = useState('');
  const [atividadeFontanario, setAtividadeFontanario] = useState('');
  const [periodoFontanario, setPeriodoFontanario] = useState('');
  const periodoFontanarioIncompativel = fontanario && Boolean(periodoFontanario && regras && regras.periodo !== 'LIVRE' && regras.periodo !== periodoFontanario);
  const fontanarioInvalido = fontanario && (!atividadeFontanario || !periodoFontanario || periodoFontanarioIncompativel);
  const [luzes, setLuzes] = useState({ luminarias: '', placas: '', substituir: '', data: '', periodo: '' });
  const iluminacaoInvalida = iluminacao && (!luzes.luminarias || !luzes.placas || !luzes.substituir
    || (luzes.substituir === 'SIM' && (!luzes.data || !luzes.periodo || luzes.data < form.dataPrevista)));
  const [pba, setPba] = useState<File>();
  const [laudo, setLaudo] = useState<File>();
  const [ultimoTeste, setUltimoTeste] = useState('');
  const [mangueiras, setMangueiras] = useState([{ id: 1, quantidade: '', metragem: '' }]);
  const proximaLinhaMangueira = useRef(2);
  const testeInvalido = anual && (Boolean(ultimoTeste && form.dataPrevista && ultimoTeste >= form.dataPrevista)
    || mangueiras.some(({ quantidade, metragem }) => !Number.isInteger(Number(quantidade)) || Number(quantidade) < 1 ||
      Number(quantidade) > 10000 || Number(metragem) <= 0 || Number(metragem) > 1000));
  const categorias = useCarga(() => api.get<CategoriaCivil[]>('/categorias-civis'), usaCategoriasCivis, 'Não foi possível carregar os tipos de serviço.');
  const nomeCategoriaAutomatica = categoriaCivilPorCronograma[tipoRegra] ?? servicoCronograma?.[1] ??
    (preventivaCivil ? 'Manutenção preventiva predial' : 'Preventiva de equipamentos');
  const categoriaAutomatica = preventivaCivil ? categorias.dados?.find((item) =>
    item.ativo && normalizarCategoria(item.nome) === normalizarCategoria(nomeCategoriaAutomatica)) : undefined;

  const categoriasSelecionadas = categoriasPreventiva ?? (categoriaAutomatica ? [categoriaAutomatica.id] : []);

  useEffect(() => {
    if (!layout || !form.unidadeId) return;
    let ativo = true;
    api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(form.unidadeId)}`)
      .then((lista) => { if (ativo) setSetores(lista.filter((setor) => setor.ativo && setor.unidadeId === form.unidadeId)); })
      .catch(() => { if (ativo) setErroSetores('Não foi possível carregar os setores da unidade.'); });
    return () => { ativo = false; };
  }, [layout, form.unidadeId]);
  useEffect(() => {
    if (!layout || !vaiInstalar || !form.unidadeId) return;
    let ativo = true;
    setBuscandoEquipamentos(true);
    setErroEquipamentos('');
    api.get<EquipamentoInstalavel[]>(`/programacoes-manutencao/equipamentos-instalacao?unidadeId=${encodeURIComponent(form.unidadeId)}`)
      .then((itens) => {
        if (!ativo) return;
        setEquipamentos(itens);
        setEquipamentoInstalacaoId((id) => itens.some((item) => item.id === id) ? id : '');
      })
      .catch(() => { if (ativo) setErroEquipamentos('Não foi possível carregar o inventário da unidade.'); })
      .finally(() => { if (ativo) setBuscandoEquipamentos(false); });
    return () => { ativo = false; };
  }, [layout, vaiInstalar, form.unidadeId]);

  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (gravando || dataIncompativel || testeInvalido || iluminacaoInvalida || fontanarioInvalido || (layout && observacoesLayout.length > 2000)) return;
    setGravando(true);
    setErro('');
    try {
      const dados = { ...form, categoriaCronograma: servicoCronograma?.[0], observacoes: layout ? observacoesLayout : form.observacoes, titulo: layout ? form.titulo : servicoCronograma?.[1] ?? (preventivaCivil ? 'Preventiva civil' : tituloPreventivaEquipamentos), tipo,
        servicosIds: layout ? servicosIds : preventivaCivil ? categoriasSelecionadas : [],
        ...(fontanario && { fontanario: { atividade: atividadeFontanario, periodo: periodoFontanario } }),
        ...(iluminacao && { iluminacao: { luminarias: Number(luzes.luminarias), placas: Number(luzes.placas),
          substituicao: luzes.substituir === 'SIM' ? { data: luzes.data, periodo: luzes.periodo } : null } }),
        ...(anual && { hidrantes: { ultimoTeste: ultimoTeste || undefined,
          mangueiras: mangueiras.map(({ quantidade, metragem }) => ({ quantidade: Number(quantidade), metragem: Number(metragem) })) } }),
        prestadoresIds, ...(layout && { setoresIds, processoSei,
        ...(vaiInstalar && { equipamentoInstalacaoId }),
      }) };
      const anexo = anual ? laudo : pba;
      if (anexo) {
        const corpo = new FormData();
        corpo.set('dados', JSON.stringify(dados));
        corpo.set('pba', anexo);
        await api.post('/programacoes-manutencao', corpo);
      } else {
        await api.post('/programacoes-manutencao', dados);
      }
      void navigate(anual ? listaHidrantes : caminhoCronograma(tipo) + consultaModalidade(form.modalidade) + consultaEquipamento, { replace: true });
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a programação.');
      setGravando(false);
    }
  }
  if (tipo === 'PREVENTIVA' && (categoria === 'ROÇADA' || categoria === 'DEDETIZAÇÃO' || categoria === 'CALHAS') && modalidadeInicial !== 'EQUIPAMENTO') {
    return <section className="gestao-page">
      {unidades.carregando && <p role="status">Carregando unidades…</p>}
      {unidades.falha && <p role="alert">{unidades.falha}</p>}
      {unidades.dados && (categoria === 'DEDETIZAÇÃO' ? <GradeDedetizacao unidades={unidades.dados} /> : <GradeRocada unidades={unidades.dados} categoria={categoria} />)}
    </section>;
  }
  if (limpezaReservatorios) return <section className="gestao-page" aria-labelledby="titulo-programacao">
    <header className="page-header">
      <h2 id="titulo-programacao">Limpeza de Reservatórios de Água</h2>
      <div className="cronograma-cabecalho-acoes">
        <Link className="btn btn-outline" to={caminhoCalendario(tipo, 'CIVIL', { titulo: servicoCronograma?.[1] })}>Gerar Calendário</Link>
        <Link className="btn btn-outline" to="/programacoes/preventivas?modalidade=CIVIL">Voltar aos Cronogramas</Link>
      </div>
    </header>
    {unidades.carregando && <p role="status">Carregando unidades…</p>}
    {unidades.falha && <p role="alert">{unidades.falha}</p>}
    {unidades.dados && <GradeLimpezaReservatorios unidades={unidades.dados} />}
  </section>;
  return <section className="gestao-page" aria-labelledby="titulo-programacao">
    <header className="page-header"><h2 id="titulo-programacao">{servicoCronograma?.[1] ?? (tipo === 'PREVENTIVA' ? (preventivaEquipamentos ? tituloPreventivaEquipamentos : 'Nova Preventiva') : 'Nova Alteração de Layout')}</h2>
      <div className="cronograma-cabecalho-acoes">
        {(servicoCronograma || grupoEquipamento) && <Link className="btn btn-outline" to={caminhoCronograma(tipo) + '?' + new URLSearchParams({
          modalidade: form.modalidade,
          ...(servicoCronograma && { titulo: servicoCronograma[1] }),
          ...(grupoEquipamento && { grupo: grupoEquipamento }),
        })}>Ver Programações</Link>}
        <Link className="btn btn-outline" to={caminhoCalendario(tipo, form.modalidade, {
          titulo: servicoCronograma?.[1], grupo: grupoEquipamento,
        })}>Gerar Calendário</Link>
        {form.unidadeId && <EmitirVistoria rota={`/unidades/${encodeURIComponent(form.unidadeId)}/gestao`} contexto={titulo(tipo)} tipo={tipo} setores={layout ? setoresIds : undefined} processoSei={layout ? processoSei : undefined} />}
      </div>
    </header>
    <form className={`equipamento-secao planejamento-formulario${layout || anual || iluminacao || fontanario ? ' planejamento-layout-form' : ''}`} onSubmit={salvar}>
      {layout && form.modalidade === 'EQUIPAMENTO' && <p>Use este formulário para incluir um equipamento novo naquele ambiente e registrar as adequações necessárias no local.</p>}
      {limpezaReservatorios && <p>Categoria <strong>Limpeza de Reservatórios de Água</strong></p>}
      {layout && <div className="field"><label htmlFor="programacao-titulo">Título</label>
        <input id="programacao-titulo" value={form.titulo} required minLength={3} maxLength={120} onChange={(evento) => setForm({ ...form, titulo: evento.target.value })} /></div>}
      {!anual && !iluminacao && !fontanario && <div className="field"><label htmlFor="programacao-modalidade">Modalidade</label>
        <select id="programacao-modalidade" value={form.modalidade} required disabled={Boolean(grupoEquipamento && modalidadeInicial === 'EQUIPAMENTO' && !layout)} onChange={(evento) => setForm({ ...form, modalidade: modalidadeValida(evento.target.value) })}>
          <option value="">Selecione uma Modalidade</option>
          {Object.entries(modalidades).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
        </select></div>}
      <div className="field"><label htmlFor="programacao-unidade">Unidade</label>
        <select id="programacao-unidade" value={form.unidadeId} required onChange={(evento) => {
          setSetores([]);
          setEquipamentos([]);
          setEquipamentoInstalacaoId('');
          setSetoresIds([]);
          setImpactos((atuais) => ({ ...atuais, 'Local atual': '', 'Novo ambiente': '' }));
          setErroSetores('');
          if (anual) {
            setUltimoTeste('');
            setLaudo(undefined);
            setMangueiras([{ id: 1, quantidade: '', metragem: '' }]);
          }
          setForm({ ...form, unidadeId: evento.target.value, ...(anual && { dataPrevista: '' }) });
        }}>
          <option value="">{unidades.carregando ? 'Carregando Unidades…' : 'Selecione uma Unidade'}</option>
          {unidades.dados?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
        </select></div>
      {preventivaEquipamentos &&
        <EquipamentosDaPreventiva key={form.unidadeId} unidadeId={form.unidadeId} grupo={grupoEquipamento} />}
      {anual && <div className="field planejamento-campo-compacto">
        <label htmlFor="hidrantes-ultimo-teste">Data do Último Teste</label>
        <input id="hidrantes-ultimo-teste" type="date" value={ultimoTeste} onChange={(evento) => setUltimoTeste(evento.target.value)} />
      </div>}
      <div className="field"><label htmlFor="programacao-data">{anual ? 'Data do Próximo Teste' : iluminacao ? 'Data da Vistoria' : 'Data Prevista'}</label>
        <input id="programacao-data" type="date" required value={form.dataPrevista} onChange={(evento) => setForm({ ...form, dataPrevista: evento.target.value })} /></div>
      {layout && <div className="field"><label htmlFor="programacao-sei">Número do Processo SEI *</label>
          <input id="programacao-sei" required value={processoSei} maxLength={80} onChange={(e) => setProcessoSei(e.target.value)} /></div>}
      {fontanario && <>
        <div className="field planejamento-campo-compacto">
          <label htmlFor="fontanario-periodo">Período</label>
          <select id="fontanario-periodo" required value={periodoFontanario} onChange={(evento) => setPeriodoFontanario(evento.target.value)}>
            <option value="">Selecione o Período</option>
            {Object.entries(periodosCronograma).filter(([valor]) => valor !== 'LIVRE').map(([valor, nome]) =>
              <option key={valor} value={valor}>{nome}</option>)}
          </select>
        </div>
        <div className="field planejamento-campo-compacto">
          <label htmlFor="fontanario-atividade">Tipo de Atividade</label>
          <select id="fontanario-atividade" required value={atividadeFontanario} onChange={(evento) => setAtividadeFontanario(evento.target.value)}>
            <option value="">Selecione a Atividade</option>
            <option value="MANUTENCAO">Manutenção</option>
            <option value="CONTROLE_PH">Controle de PH</option>
            <option value="ROTINA_MENSAL">Rotina Mensal</option>
          </select>
        </div>
        {periodoFontanarioIncompativel && <p role="alert">Escolha o período permitido para esta unidade.</p>}
      </>}
      {iluminacao && <>
        <div className="field planejamento-campo-compacto">
          <label htmlFor="iluminacao-luminarias">Quantidade de Luminárias de Emergência</label>
          <input id="iluminacao-luminarias" type="number" min={0} max={10000} step={1} required value={luzes.luminarias}
            onChange={(evento) => setLuzes({ ...luzes, luminarias: evento.target.value })} />
        </div>
        <div className="field planejamento-campo-compacto">
          <label htmlFor="iluminacao-placas">Quantidade de Placas Refletivas de Saída</label>
          <input id="iluminacao-placas" type="number" min={0} max={10000} step={1} required value={luzes.placas}
            onChange={(evento) => setLuzes({ ...luzes, placas: evento.target.value })} />
        </div>
        <div className="field planejamento-campo-compacto">
          <label htmlFor="iluminacao-substituir">Precisa de Substituição?</label>
          <select id="iluminacao-substituir" required value={luzes.substituir}
            onChange={(evento) => setLuzes({ ...luzes, substituir: evento.target.value, data: '', periodo: '' })}>
            <option value="">Selecione</option><option value="SIM">Sim</option><option value="NAO">Não</option>
          </select>
        </div>
        {luzes.substituir === 'SIM' && <>
          <div className="field planejamento-campo-compacto">
            <label htmlFor="iluminacao-data">Data da Substituição</label>
            <input id="iluminacao-data" type="date" required min={form.dataPrevista || undefined} value={luzes.data}
              onChange={(evento) => setLuzes({ ...luzes, data: evento.target.value })} />
          </div>
          <div className="field planejamento-campo-compacto">
            <label htmlFor="iluminacao-periodo">Período da Substituição</label>
            <select id="iluminacao-periodo" required value={luzes.periodo} onChange={(evento) => setLuzes({ ...luzes, periodo: evento.target.value })}>
              <option value="">Selecione</option><option value="MANHA">Manhã</option>
              <option value="TARDE">Tarde</option><option value="INTEGRAL">Dia Inteiro</option>
            </select>
          </div>
          {luzes.data && luzes.data < form.dataPrevista && <p role="alert">A substituição deve ser na data da vistoria ou depois.</p>}
        </>}
      </>}
      {anual && <>
        {ultimoTeste && form.dataPrevista && ultimoTeste >= form.dataPrevista && <p role="alert">A data do próximo teste deve ser posterior à do último.</p>}
        <section className="hidrantes-mangueiras" aria-label="Mangueiras">
          <h3>Mangueiras</h3>
          {mangueiras.map((linha, indice) => <div key={linha.id} className="hidrantes-mangueira">
            <label className="field">Quantidade
              <input aria-label={`Quantidade de mangueiras da linha ${indice + 1}`} required type="number" min={1} max={10000} step={1}
                value={linha.quantidade} onChange={(evento) => setMangueiras((atuais) => atuais.map((item) =>
                  item.id === linha.id ? { ...item, quantidade: evento.target.value } : item))} />
            </label>
            <label className="field">Comprimento por Mangueira (M)
              <input aria-label={`Comprimento por mangueira da linha ${indice + 1}`} required type="number" min={0.01} max={1000} step={0.01}
                value={linha.metragem} onChange={(evento) => setMangueiras((atuais) => atuais.map((item) =>
                  item.id === linha.id ? { ...item, metragem: evento.target.value } : item))} />
            </label>
            {mangueiras.length > 1 && <button type="button" className="btn btn-outline" aria-label={`Remover linha ${indice + 1}`}
              onClick={() => setMangueiras((atuais) => atuais.filter((item) => item.id !== linha.id))}>Remover</button>}
          </div>)}
          <div className="actions-row">
            <button type="button" className="btn btn-outline" disabled={mangueiras.length >= 50} onClick={() => {
              const id = proximaLinhaMangueira.current++;
              setMangueiras((atuais) => [...atuais, { id, quantidade: '', metragem: '' }]);
            }}>Adicionar Metragem</button>
            <span>Total de mangueiras: {mangueiras.reduce((total, item) => total + (Number(item.quantidade) || 0), 0)}</span>
          </div>
        </section>
        <div className="field">
          <label htmlFor="hidrantes-laudo">Anexar Laudo do Teste</label>
          <input key={form.unidadeId} id="hidrantes-laudo" type="file" accept=".pdf,application/pdf" aria-describedby="hidrantes-laudo-ajuda"
            onChange={(evento) => {
              const arquivo = evento.target.files?.[0];
              evento.target.setCustomValidity(arquivo && arquivo.size > 2 * 1024 * 1024 ? 'O laudo deve ter até 2 MB.' : '');
              evento.target.reportValidity();
              setLaudo(arquivo);
            }} />
          <small id="hidrantes-laudo-ajuda">PDF de até 2 MB.</small>
        </div>
      </>}
      {form.modalidade && <SelecaoPlanejamento titulo="Prestadores Envolvidos" opcoes={prestadores.dados ?? []}
        ids={prestadoresIds} selecionar={setPrestadoresIds}
        aviso={prestadores.falha || (prestadores.carregando ? 'Carregando prestadores…' : prestadores.dados?.length === 0 ? 'Nenhum prestador cadastrado.' : undefined)} />}
      {anual && <div>
        <p><strong>Periodicidade Anual</strong> · Uma vez por ano</p>
        {avisoAnual && <p role="status">{avisoAnual}</p>}
        {sugestaoAnual && <button type="button" className="btn btn-outline"
          onClick={() => setForm((atual) => ({ ...atual, dataPrevista: sugestaoAnual }))}>
          Usar Data Sugerida · {formatarDia(sugestaoAnual)}
        </button>}
      </div>}
      {form.unidadeId && (!layout || regras) && <fieldset>
        <legend>Regras da Unidade</legend>
        {regras ? <>
          <p>{regras.dias.length ? regras.dias.map((dia) => diasCronograma[dia]).join(', ') : 'Qualquer dia'} · {periodosCronograma[regras.periodo]}</p>
          {limpezaReservatorios && <p>{regras.abastecimento ? 'Precisa de abastecimento de água.' : 'Sem abastecimento adicional.'}</p>}
        </> : <p>Nenhuma regra cadastrada em Configurações de Unidades.</p>}
        {dataIncompativel && <p role="alert">Escolha uma data que corresponda aos dias permitidos.</p>}
      </fieldset>}
      {preventivaCivil && !anual && !iluminacao && !fontanario && <>
        <fieldset className="planejamento-categorias">
          <legend>Categorias da Preventiva</legend>
          {categorias.carregando && <p role="status">Carregando categorias…</p>}
          {categorias.falha && <p role="alert">{categorias.falha}</p>}
          <div className="planejamento-categorias-grade">
            {categorias.dados?.filter((categoria) => categoria.ativo).map(({ id, nome }) =>
              <label className="checkbox-linha" key={id}>
                <input type="checkbox" checked={categoriasSelecionadas.includes(id)}
                  onChange={(evento) => setCategoriasPreventiva(evento.target.checked
                    ? [...categoriasSelecionadas, id] : categoriasSelecionadas.filter((selecionada) => selecionada !== id))} />
                <span>{nome}</span>
              </label>)}
          </div>
        </fieldset>
      </>}
      {preventivaEquipamentos && <fieldset>
        <legend>Categoria da Preventiva</legend>
        <p>{nomeCategoriaAutomatica}</p>
      </fieldset>}
      {layout && <>
        <SelecaoPlanejamento key={form.unidadeId} titulo="Setores Afetados" opcoes={setores} ids={setoresIds} selecionar={setSetoresIds}
          aviso={erroSetores || (!form.unidadeId ? 'Selecione primeiro a unidade.' : undefined)} />
        <SelecaoPlanejamento titulo="Categorias de Serviço Necessárias *" opcoes={categorias.dados?.filter(({ ativo }) => ativo) ?? []}
          ids={servicosIds} selecionar={setServicosIds}
          aviso={categorias.falha || (categorias.carregando ? 'Carregando categorias…' : undefined)} />
      </>}
      {layout && <>
        <details className="planejamento-recolhivel">
          <summary><strong>Ambientes e Impactos da Alteração</strong></summary>
          <div className="planejamento-conteudo planejamento-impactos-grade">
          {Object.entries(impactos).map(([campo, valor], indice) => <label className="field" key={campo}>{campo}
            {indice < 2 ? <input value={valor} maxLength={160} onChange={(e) => setImpactos({ ...impactos, [campo]: e.target.value })} />
              : <select value={valor} onChange={(e) => setImpactos({ ...impactos, [campo]: e.target.value })}>
                <option value="">Não Informado</option><option>Sim</option><option>Não</option><option>A Verificar</option>
              </select>}
          </label>)}
          </div>
        </details>
        {observacoesLayout.length > 2000 && <p role="alert">Reduza as observações para que o registro completo tenha até 2.000 caracteres.</p>}

        <label className="checkbox-linha">
          <input type="checkbox" checked={vaiInstalar} onChange={(e) => {
            setVaiInstalar(e.target.checked);
            setEquipamentos([]);
            setEquipamentoInstalacaoId('');
          }} />
          Inclui Instalação de Item Já Fornecido pelo Patrimônio
        </label>
        {vaiInstalar && <div className="field">
          <label htmlFor="programacao-equipamento">Equipamento do Inventário da Unidade *</label>
          <select id="programacao-equipamento" value={equipamentoInstalacaoId} required
            disabled={!form.unidadeId || buscandoEquipamentos || Boolean(erroEquipamentos)}
            onChange={(e) => setEquipamentoInstalacaoId(e.target.value)}>
            <option value="">{!form.unidadeId ? 'Selecione a Unidade' : buscandoEquipamentos ? 'Carregando Equipamentos…'
              : equipamentos.length ? 'Selecione o Equipamento' : 'Nenhum Equipamento Disponível'}</option>
            {equipamentos.map((item) => <option key={item.id} value={item.id}>
              {item.tombamento} · {item.descricao}
            </option>)}
          </select>
          {erroEquipamentos && <p role="alert">{erroEquipamentos}</p>}
        </div>}
        <div className="field"><label htmlFor="programacao-pba">Anexar Planta (PBA) ou Foto</label>
          <input id="programacao-pba" type="file" accept=".pdf,.jpeg,.jpg,.png,.webp"
            aria-describedby="programacao-pba-ajuda" onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.setCustomValidity(arquivo && arquivo.size > 2 * 1024 * 1024 ? 'O PBA deve ter até 2 MB.' : '');
              e.target.reportValidity();
              setPba(arquivo);
            }} />
          <small id="programacao-pba-ajuda">PDF, JPEG, PNG ou WebP de até 2 MB.</small></div>
      </>}
      <div className="field"><label htmlFor="programacao-observacao">{layout ? 'Descrição da Alteração de Layout' : 'Observações'}</label>
        <textarea id="programacao-observacao" placeholder={layout ? 'Descreva o que será alterado e por quê.' : undefined} rows={3} maxLength={2000} value={form.observacoes} onChange={(evento) => setForm({ ...form, observacoes: evento.target.value })} /></div>
      {(erro || unidades.falha) && <p role="alert">{erro || unidades.falha}</p>}
      <div className="actions-row"><Link className="btn btn-outline" to={anual ? listaHidrantes : caminhoCronograma(tipo) + consultaModalidade(modalidadeInicial)}>Cancelar</Link>
        <button className="btn btn-primary" type="submit" disabled={gravando || testeInvalido || iluminacaoInvalida || fontanarioInvalido || (preventivaCivil && !anual && !iluminacao && !fontanario && (categorias.carregando || Boolean(categorias.falha))) || Boolean(dataIncompativel) || !form.unidadeId || !form.modalidade || (layout && (observacoesLayout.length > 2000 || !processoSei.trim() || !servicosIds.length || (vaiInstalar && !equipamentoInstalacaoId)))}>Salvar Programação</button></div>
    </form>
  </section>;
}
