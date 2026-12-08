import { BuscaUnidade } from '../components/BuscaUnidade';
import { NumeroChamado } from '../components/NumeroChamado';
import { CamposPlaca, modeloPlaca, placaInicial, type VinculoVila } from '../components/CamposPlaca';
import { CampoPrioridadeCivil } from '../components/PrioridadeCivil';
import { contratosParaChamado, contratosVigentes, itemDaModalidade, rotuloItemContrato } from '../utils/coberturaContratual';
import { EscolhaAberturaPatrimonio, FORMULARIOS_PATRIMONIO } from './EscolhaAberturaPatrimonio';
import { EscolhaAberturaManutencao } from './EscolhaAberturaManutencao';
import { ATENDIMENTOS_CIVIS, ATENDIMENTOS_EQUIPAMENTOS, COMUNICADO_LAYOUT, GRUPOS_EQUIPAMENTOS, INFRAESTRUTURA_PATRIMONIO, categoriaDaInfraestrutura, pertenceAoGrupo } from '../utils/aberturaManutencao';
import { pode } from '../utils/permissoes';
import { setorDaTriagem } from '../utils/perfisTriagem';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useMensagemTemporaria } from '../hooks/useMensagemTemporaria';
import { semAlteracoes } from '../utils/form';
import type { Categoria, ChamadoAberto, Contrato, PrioridadeCivil, Equipamento, EquipamentoChamado, Setor, TipoSolicitacao as TipoSolicitacaoValor, Unidade } from '../types';
import { caminhoConversa } from '../utils/conversas';
import { codigoManutencao, ROTULO_ESTADO, ROTULO_TIPO_SOLICITACAO } from '../utils/format';
import { AMBIENTES_PATRIMONIAIS, FINALIDADES_PATRIMONIAIS, IMPACTOS_PATRIMONIAIS } from '../utils/triagemPatrimonial';
import './TriagemPatrimonial.css';
import './Ampliacao.css';
import { CampoAnexo } from '../components/CampoAnexo';
import { IconeFechar } from '../components/icons';
import { SelectEquipamento, SelectTipoEquipamento } from '../components/SelectItem';
import { ItemAusente } from '../components/ItemAusente';
import { CampoFotos, CamposManutencaoCivil, civilIncompleto, type DadosCivil } from '../components/CamposManutencaoCivil';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { HistoricoTriagem } from '../components/HistoricoTriagem';
import { useCarga } from '../hooks/useCarga';
import { useCategoriasCivis } from '../hooks/useCategoriasCivis';

const JUSTIFICATIVA_MAX = 500;
const SEM_CATEGORIA = 'sem-categoria';

// Manutenção é mais um tipo na tela, mas vira uma manutenção (MAN-0001), não uma solicitação (SOL-0001)
type TipoNovo = TipoSolicitacaoValor | 'MANUTENCAO' | 'MANUTENCAO_CIVIL';


// Tipos de solicitação disponíveis, com a descrição mostrada sob o seletor.
const CATALOGO_TIPOS: Array<{
  tipo: TipoNovo;
  descricao: string;
}> = [
  { tipo: 'SUBSTITUICAO', descricao: 'Solicite a troca de um bem já vinculado à unidade.' },
  { tipo: 'AMPLIACAO', descricao: 'Solicite novos bens para a unidade.' },
  { tipo: 'CESSAO_USO', descricao: 'Registre a cessão de um bem a uma entidade externa.' },
  { tipo: 'EMPRESTIMO', descricao: 'Registre o empréstimo temporário de um bem entre unidades.' },
  { tipo: 'RECOLHA', descricao: 'Solicite a retirada de um bem da unidade.' },
  { tipo: 'MANUTENCAO', descricao: 'Solicite manutenção em uma instalação ou equipamento.' },
];

export function NovaSolicitacao() {
  const { usuario } = useAuth();
  const [params] = useSearchParams();
  const modulo = params.get('modulo');
  const setor = setorDaTriagem(usuario);
  const naturezaParam = params.get('natureza');
  if (setor && (modulo !== setor.modulo || (setor.modalidade && naturezaParam && naturezaParam !== setor.modalidade))) {
    const pedidoDoSetor = !modulo && (setor.modalidade
      ? naturezaParam === setor.modalidade || (setor.modalidade === 'EQUIPAMENTO' && params.has('equipamento'))
      : FORMULARIOS_PATRIMONIO.some(formulario => formulario.tipo === params.get('tipo')));
    const ajuste = pedidoDoSetor ? new URLSearchParams(params) : new URLSearchParams();
    ajuste.set('modulo', setor.modulo);
    if (setor.modalidade) {
      ajuste.set('natureza', setor.modalidade);
      ajuste.set('tipo', 'MANUTENCAO');
    }
    return <Navigate to={`/solicitacoes/nova?${ajuste}`} replace />;
  }
  if (usuario?.perfil === 'TERCEIRIZADA') {
    const equipamentos = modulo === 'equipamentos' || params.get('natureza') === 'EQUIPAMENTO';
    return <Navigate replace to={`/solicitacoes?modulo=${equipamentos ? 'equipamentos' : 'civil'}`} />;
  }
  const podePatrimonio = pode(usuario, 'SOLICITACOES_GERENCIAR');
  const podeManutencao = pode(usuario, 'MANUTENCAO_ESCREVER');
  const aberturaPatrimonio = modulo === 'patrimonio' && (podePatrimonio || podeManutencao);
  const formularioPatrimonio = podePatrimonio && FORMULARIOS_PATRIMONIO.find(({ tipo }) => tipo === params.get('tipo'));
  if (aberturaPatrimonio && !formularioPatrimonio) {
    return <EscolhaAberturaPatrimonio podePatrimonio={podePatrimonio} podeManutencao={podeManutencao} />;
  }
  const natureza = params.get('natureza');
  const civil = modulo === 'civil' || natureza === 'CIVIL';
  const equipamentos = modulo === 'equipamentos' || natureza === 'EQUIPAMENTO';
  const atendimento = params.get('atendimento');
  const grupo = params.get('grupo');
  const podeProgramar = pode(usuario, 'MANUTENCAO_TRIAR');
  const perfilUnidade = usuario?.perfil === 'UNIDADE';
  const atendimentoValido = civil ? (perfilUnidade
    ? atendimento === 'CORRETIVA' || atendimento === COMUNICADO_LAYOUT.id
    : ATENDIMENTOS_CIVIS.some(({ id }) => id === atendimento))
    : ATENDIMENTOS_EQUIPAMENTOS.some(({ id }) => id === atendimento && id !== 'PREVENTIVA');
  const escolhe = (civil || equipamentos) && !params.get('equipamento') && (perfilUnidade || pode(usuario, 'MANUTENCAO_ESCREVER'));
  if (escolhe && (!atendimentoValido || (!civil && !GRUPOS_EQUIPAMENTOS.some(({ id }) => id === grupo)))) {
    const escolha = new URLSearchParams(params);
    if (atendimento === 'PREVENTIVA' && !podeProgramar) escolha.delete('atendimento');
    return <EscolhaAberturaManutencao civil={civil} parametros={escolha} podeProgramar={podeProgramar} perfilUnidade={perfilUnidade} />;
  }
  return <FormularioNovaSolicitacao key={aberturaPatrimonio ? params.get('tipo') : `${modulo}:${atendimento}:${grupo}:${params.get('infra')}:${params.get('equipamento')}`} />;
}

function FormularioNovaSolicitacao() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Vindo do detalhe do equipamento (ou do QR), o item já chega escolhido nos tipos que usam um equipamento existente
  const [params] = useSearchParams();
  const atendimento = usuario?.perfil === 'UNIDADE' || pode(usuario, 'MANUTENCAO_ESCREVER') ? params.get('atendimento') : null;
  const comunicadoLayout = usuario?.perfil === 'UNIDADE' && atendimento === COMUNICADO_LAYOUT.id;
  const [processoSei, setProcessoSei] = useState('');
  const exibirSei = comunicadoLayout || (usuario?.perfil === 'UNIDADE' && (atendimento === 'INSTALACAO' || atendimento === 'DESINSTALACAO'));
  const grupoEquipamento = atendimento ? params.get('grupo') : null;
  const nomeGrupo = GRUPOS_EQUIPAMENTOS.find(({ id }) => id === grupoEquipamento && id !== 'TODOS')?.nome;
  const opcaoCivil = comunicadoLayout ? COMUNICADO_LAYOUT : ATENDIMENTOS_CIVIS.find(({ id }) => id === atendimento);
  const opcaoEquipamento = ATENDIMENTOS_EQUIPAMENTOS.find(({ id }) => id === atendimento);
  const equipamentoInicial = params.get('equipamento') ?? '';
  const naturezaInicial = params.get('natureza');
  const modulo = params.get('modulo');
  const noPatrimonio = modulo === 'patrimonio';
  const operadorAbreManutencao = !noPatrimonio && pode(usuario, 'MANUTENCAO_ESCREVER');
  const noModuloManutencao = modulo === 'civil' || modulo === 'equipamentos';
  const aberturaCivilDireta = modulo === 'civil' || (params.get('tipo') === 'MANUTENCAO' && naturezaInicial === 'CIVIL');
  const patrimonial = noPatrimonio && pode(usuario, 'SOLICITACOES_GERENCIAR')
    ? FORMULARIOS_PATRIMONIO.find(({ tipo }) => tipo === params.get('tipo')) : undefined;
  const infraestrutura = operadorAbreManutencao && aberturaCivilDireta
    ? INFRAESTRUTURA_PATRIMONIO.find(({ id }) => id === params.get('infra')) : undefined;
  const [categoriaSugerida, setCategoriaSugerida] = useState(false);
  const tipoPredefinido = noModuloManutencao || aberturaCivilDireta || Boolean(patrimonial);
  const dialogoCategorias = useRef<HTMLDialogElement>(null);
  const podeAbrirManutencao = !noPatrimonio && (operadorAbreManutencao || usuario?.perfil === 'UNIDADE');
  const listaDestino = noPatrimonio || noModuloManutencao ? `/solicitacoes?modulo=${modulo}` : '/solicitacoes';
  const [unidadeTriagem, setUnidadeTriagem] = useState(params.get('atendimento') === 'PLACAS' ? params.get('unidade') ?? '' : '');
  // Vindo do inventário ("Abrir manutenção"), o tipo já chega escolhido
  // Manutenção é um só tipo na tela; "civil" ou "patrimonial" se escolhe logo abaixo
  const [tipoBase, setTipo] = useState<TipoNovo | null>(
    patrimonial?.tipo ?? ((params.get('tipo') === 'MANUTENCAO' || noModuloManutencao) && podeAbrirManutencao ? 'MANUTENCAO' : null),
  );
  const [tipoFormularioCivil, setTipoFormularioCivil] = useState<'CORRETIVA' | null>(
    atendimento || params.get('formulario') === 'CORRETIVA' ? 'CORRETIVA' : null,
  );
  const [manutencaoCivil, setManutencaoCivil] = useState(modulo === 'civil' || (modulo !== 'equipamentos' && naturezaInicial === 'CIVIL'));
  const tipo: TipoNovo | null = tipoBase === 'MANUTENCAO' && manutencaoCivil ? 'MANUTENCAO_CIVIL' : tipoBase;
  const equipamentoDoInventario = Boolean(tipo === 'MANUTENCAO' && equipamentoInicial);
  const fichaEquipamento = useCarga(
    () => api.get<EquipamentoChamado>(`/equipamentos/para-chamado/${encodeURIComponent(equipamentoInicial)}`),
    equipamentoDoInventario, 'Não foi possível carregar os dados do equipamento.',
  );
  const itemVinculadoAoFormulario = equipamentoDoInventario && !fichaEquipamento.carregando && !fichaEquipamento.falha
    ? fichaEquipamento.dados : null;
  const unidadeManutencao = equipamentoDoInventario ? itemVinculadoAoFormulario?.unidade.id
    : operadorAbreManutencao ? unidadeTriagem : usuario?.unidadeId;
  const consultaPreventiva = usuario?.perfil === 'UNIDADE' && tipo === 'MANUTENCAO_CIVIL';
  const { dados: preventiva, carregando: verificandoPreventiva, falha: falhaPreventiva, recarregar: reverPreventiva } = useCarga(
    () => api.get<{ titulo: string; chamadoPreventiva: { id: string; numero: number } | null } | null>('/programacoes-manutencao/preventiva-ativa'),
    consultaPreventiva, 'Não foi possível consultar a preventiva da unidade.',
  );
  const bloqueioPreventiva = consultaPreventiva && Boolean(preventiva);
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [respostasPorEquipamento, setRespostasPorEquipamento] = useState<Record<string, Record<string, string>>>({});
  const [ambienteUso, setAmbienteUso] = useState('');
  const [impactoAtendimento, setImpactoAtendimento] = useState('');
  const [finalidadePatrimonial, setFinalidadePatrimonial] = useState('');
  const [exigenciaLegal, setExigenciaLegal] = useState(false);
  const [anexo, setAnexo] = useState<File | null>(null);
  const inicial = {
    unidadeDestinoId: '',
    tipoEquipamentoId: '',
    quantidade: 1,
    // Ampliação: seleção de múltiplos itens numa única tela — vira uma
    // solicitação por item internamente (feedback do cliente 17/08)
    itensAmpliacao: [{ tipoEquipamentoId: '', quantidade: 1 }],
    // Substituição: mesmo padrão de lista repetível da Ampliação, mas cada
    // linha também escolhe o equipamento existente a ser substituído
    // (feedback do cliente 25/08 — formulário ficou inconsistente com o de
    // Ampliação e não permitia substituir vários equipamentos de uma vez).
    // Justificativa e anexo são por item — cada equipamento pode ter um
    // defeito/motivo diferente (feedback do cliente 25/08).
    itensSubstituicao: [
      {
        equipamentoId: equipamentoInicial,
        tipoEquipamentoId: '',
        quantidade: 1,
        justificativa: '',
        anexo: null as File | null,
        anexoPreview: null as string | null,
      },
    ],
    // Recolha: lista repetível de equipamentos existentes a recolher — sem
    // escolher o galpão de destino, que agora é o Gestor quem define ao
    // aprovar (feedback do cliente 26/08).
    itensRecolha: [{ equipamentoId: equipamentoInicial }],
    // Empréstimo: mesmo padrão de lista repetível da Recolha — a unidade
    // escolhe um ou mais equipamentos próprios para emprestar de uma vez à
    // mesma unidade de destino.
    itensEmprestimo: [{ equipamentoId: equipamentoInicial }],
    // Cessão de Uso: mesmo padrão de lista repetível da Ampliação — o Gestor
    // escolhe um ou mais tipos de equipamento e a quantidade, reservando do
    // estoque de galpão (não escolhe um equipamento específico de uma
    // unidade).
    itensCessao: [{ tipoEquipamentoId: '', numeroPatrimonio: '' }],
    dataRetornoPrevista: '',
    titulo: '',
    justificativa: '',
    entidadeExternaNome: '',
    // Manutenção: o equipamento da própria unidade e o que está acontecendo com ele
    equipamentoManutencaoId: equipamentoInicial,
    buscaTombamento: '',
    categoriaEquipamentoId: '',
    tipoEquipamentoManutencaoId: '',
    setorEquipamentoId: '',
    descricaoProblema: '',
    // Manutenção civil: local e tipo do problema (a descrição é a mesma de cima)
    setorIds: [] as string[],
    localAfetado: '',
    categoriaCivilId: '',
    respostas: {} as DadosCivil['respostas'],
    extras: [] as DadosCivil['extras'],
  };
  const [form, setForm] = useState(inicial);
  const [placa, setPlaca] = useState(placaInicial);
  const [cadastroPlaca, setCadastroPlaca] = useState<{ unidade: string; vila?: VinculoVila }>();
  const podeDefinirAtendimento = operadorAbreManutencao && (tipo === 'MANUTENCAO_CIVIL' || tipo === 'MANUTENCAO');
  const solicitaVistoria = podeDefinirAtendimento && tipo === 'MANUTENCAO_CIVIL' && opcaoCivil?.id === 'VISTORIA';
  const [responsavelVistoria, setResponsavelVistoria] = useState<'MANUTENCAO' | 'PRESTADOR'>('MANUTENCAO');
  const vistoriaInterna = solicitaVistoria && responsavelVistoria === 'MANUTENCAO';
  const [prestadorId, setPrestadorId] = useState('');
  const [itemContratoId, setItemContratoId] = useState('');
  const [prioridade, setPrioridade] = useState<PrioridadeCivil | ''>('');
  const { categorias: categoriasCivis, falha: falhaCategoriasCivis } = useCategoriasCivis(tipo === 'MANUTENCAO_CIVIL');
  const categoriaPlaca = categoriasCivis.find(({ nome }) => nome.trim().toLocaleLowerCase('pt-BR') === 'confecção de placas');
  const formularioPlaca = tipo === 'MANUTENCAO_CIVIL' && opcaoCivil?.id === 'PLACAS';
  const solicitaPlaca = tipo === 'MANUTENCAO_CIVIL' && (formularioPlaca || Boolean(categoriaPlaca && form.categoriaCivilId === categoriaPlaca.id));
  const cargaContratos = useCarga(() => api.get<Contrato[]>('/manutencoes/contratos-abertura'), podeDefinirAtendimento && !vistoriaInterna, 'Não foi possível consultar os contratos.');
  const modalidadeContrato = tipo === 'MANUTENCAO_CIVIL' ? 'CIVIL' : 'EQUIPAMENTO';
  const contratos = contratosVigentes(cargaContratos.dados ?? []).map((contrato) => ({
    ...contrato, itens: (contrato.itens ?? []).filter((item) => itemDaModalidade(item, modalidadeContrato) &&
      (!solicitaPlaca || !item.modalidade || item.categoriaCivilId === categoriaPlaca?.id)),
  })).filter((contrato) => contrato.prestador?.id && contrato.itens.length);
  const prestadores = [...new Map(contratos.map(({ prestador }) => [prestador.id, prestador])).values()]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const contratosPrestador = contratos.filter(({ prestador }) => prestador.id === prestadorId);
  const itensPrestador = contratosPrestador.flatMap(({ itens }) => itens);
  useEffect(() => {
    if (!solicitaPlaca || !unidadeManutencao) return;
    let atual = true;
    api.get<{ vilaSaude: VinculoVila }>(`/manutencoes/civil/modelo-placa?unidadeId=${encodeURIComponent(unidadeManutencao)}`)
      .then(({ vilaSaude }) => { if (atual) setCadastroPlaca({ unidade: unidadeManutencao, vila: vilaSaude }); })
      .catch(() => { if (atual) setCadastroPlaca({ unidade: unidadeManutencao }); });
    return () => { atual = false; };
  }, [solicitaPlaca, unidadeManutencao]);
  const consultandoPlaca = Boolean(unidadeManutencao && cadastroPlaca?.unidade !== unidadeManutencao);
  const vilaPlaca = cadastroPlaca?.unidade === unidadeManutencao ? cadastroPlaca?.vila : undefined;
  const [fotosCivil, setFotosCivil] = useState<File[]>([]);
  // Setores ativos do cadastro compartilhado com Patrimônio.
  const [setoresDaUnidade, setSetoresDaUnidade] = useState<Setor[]>([]);
  // Tipos de problema cadastrados (com perguntas) e chamados já abertos do tipo escolhido
  const categoriasCivisDisponiveis = formularioPlaca ? (categoriaPlaca ? [categoriaPlaca] : []) : prestadorId ? categoriasCivis.filter(({ id }) =>
    itensPrestador.some((item) => !item.modalidade || item.categoriaCivilId === id)) : categoriasCivis;
  const [abertos, setAbertos] = useState<ChamadoAberto[]>([]);
  const [acrescentarEm, setAcrescentarEm] = useState<ChamadoAberto | null>(null);
  // Manutenção de equipamento: o solicitante confirma que o item está mesmo na unidade antes de abrir
  const [itemNaUnidade, setItemNaUnidade] = useState(true);
  const [previewAnexo, setPreviewAnexo] = useState<string | null>(null);
  const [erro, setErro] = useMensagemTemporaria();
  useAlertaNativo(erro, () => setErro(null));
  useEffect(() => {
    if (formularioPlaca && categoriaPlaca) setForm((atual) => atual.categoriaCivilId === categoriaPlaca.id ? atual : {
      ...atual, categoriaCivilId: categoriaPlaca.id, respostas: {},
    });
  }, [categoriaPlaca, formularioPlaca]);
  useEffect(() => {
    if (!infraestrutura || categoriaSugerida || !categoriasCivis.length) return;
    const categoria = categoriasCivis.find(({ nome }) => categoriaDaInfraestrutura(infraestrutura, nome));
    if (categoria) setForm((atual) => atual.categoriaCivilId ? atual : { ...atual, categoriaCivilId: categoria.id });
    setCategoriaSugerida(true);
  }, [infraestrutura, categoriasCivis, categoriaSugerida]);

  useEffect(() => {
    if (equipamentoDoInventario) return;
    if ((tipo !== 'MANUTENCAO_CIVIL' && tipo !== 'MANUTENCAO') || (operadorAbreManutencao && !unidadeTriagem)) return;
    let ativo = true;
    const rota = operadorAbreManutencao ? `/setores?unidadeId=${encodeURIComponent(unidadeTriagem)}` : '/setores';
    api.get<Setor[]>(rota)
      .then((lista) => { if (ativo) setSetoresDaUnidade(Array.isArray(lista) ? lista.filter((setor) => setor.ativo !== false) : []); })
      .catch(() => { if (ativo) setSetoresDaUnidade([]); });
    return () => { ativo = false; };
  }, [tipo, operadorAbreManutencao, unidadeTriagem, equipamentoDoInventario]);

  useEffect(() => {
    if (falhaCategoriasCivis) setErro(falhaCategoriasCivis);
  }, [falhaCategoriasCivis, setErro]);

  useEffect(() => {
    setAcrescentarEm(null);
    if (tipo !== 'MANUTENCAO_CIVIL' || !form.categoriaCivilId || (operadorAbreManutencao && !unidadeTriagem)) {
      setAbertos([]);
      return;
    }
    let atual = true;
    const filtros = new URLSearchParams({ categoriaCivilId: form.categoriaCivilId });
    if (operadorAbreManutencao) filtros.set('unidadeId', unidadeTriagem);
    api
      .get<ChamadoAberto[]>(`/manutencoes/civil/abertos?${filtros}`)
      .then((l) => atual && setAbertos(Array.isArray(l) ? l : []))
      .catch(() => atual && setAbertos([])); // é só um aviso: falhar não impede a abertura
    return () => {
      atual = false;
    };
  }, [tipo, form.categoriaCivilId, operadorAbreManutencao, unidadeTriagem]);

  useEffect(() => {
    if (equipamentoDoInventario) return;
    const falhou = (e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os dados do formulário.');
    api.get<Equipamento[]>('/equipamentos?status=ATIVO').then(setEquipamentos).catch(falhou);
    api.get<Unidade[]>('/unidades').then(setUnidades).catch(falhou);
    api.get<Categoria[]>('/categorias').then(setCategorias).catch(falhou);
  }, [equipamentoDoInventario, setErro]);

  // Sempre volta pra página em que o usuário estava antes; se a tela foi
  // aberta direto (sem histórico de navegação no app), cai na lista.
  function voltar() {
    if (location.key !== 'default') {
      void navigate(-1);
    } else {
      void navigate(listaDestino);
    }
  }

  type ChaveItens =
    | 'itensAmpliacao'
    | 'itensSubstituicao'
    | 'itensRecolha'
    | 'itensEmprestimo'
    | 'itensCessao';

  function editarItem(chave: ChaveItens, indice: number, parcial: Record<string, unknown>) {
    setForm((atual) => ({
      ...atual,
      [chave]: (atual[chave] as Array<Record<string, unknown>>).map((item, j) =>
        j === indice ? { ...item, ...parcial } : item,
      ),
    }) as typeof atual);
  }

  function removerItem(chave: ChaveItens, indice: number) {
    setForm((atual) => ({
      ...atual,
      [chave]: (atual[chave] as unknown[]).filter((_, j) => j !== indice),
    }) as typeof atual);
  }

  function adicionarItem(chave: ChaveItens, vazio: Record<string, unknown>) {
    setForm((atual) => ({ ...atual, [chave]: [...(atual[chave] as unknown[]), vazio] }) as typeof atual);
  }

  // Ids já escolhidos nas outras linhas — não aparecem de novo nas opções.
  function idsEmUso(chave: ChaveItens, campo: string, indice: number) {
    return (form[chave] as Array<Record<string, unknown>>)
      .filter((_, j) => j !== indice)
      .map((item) => String(item[campo] ?? ''))
      .filter(Boolean);
  }

  const botaoRemover = (chave: ChaveItens, indice: number) =>
    form[chave].length > 1 ? (
      <button
        type="button"
        className="itens-remover"
        aria-label={`Remover item ${indice + 1}`}
        title="Remover item"
        onClick={() => removerItem(chave, indice)}
      >
        <IconeFechar />
      </button>
    ) : (
      <span />
    );

  const botaoAdicionar = (chave: ChaveItens, vazio: Record<string, unknown>) => (
    <button type="button" className="btn btn-outline itens-adicionar" onClick={() => adicionarItem(chave, vazio)}>
      + Adicionar Item
    </button>
  );

  const eManutencao = tipo === 'MANUTENCAO' || tipo === 'MANUTENCAO_CIVIL';
  const aceitaLayoutPatrimonial = tipo === 'AMPLIACAO' || tipo === 'SUBSTITUICAO';
  const operadorPatrimonio = Boolean(tipo && !eManutencao && tipo !== 'CESSAO_USO' && pode(usuario, 'SOLICITACOES_GERENCIAR'));
  const unidadePatrimonio = operadorPatrimonio ? unidadeTriagem : usuario?.unidadeId;
  const unidadePatrimonialPendente = operadorPatrimonio && !unidadePatrimonio;
  const unidadeVinculada = unidades.find(unidade => unidade.id === usuario?.unidadeId)?.nome ?? usuario?.unidadeNome;
  const exigeSeiPatrimonial = aceitaLayoutPatrimonial || tipo === 'EMPRESTIMO';
  const [layoutPatrimonial, setLayoutPatrimonial] = useState('');
  const cargaLayouts = useCarga(() => api.get<Array<{
    id: string; origem: 'PROJETOS' | 'CRONOGRAMAS'; titulo: string; processoSei: string | null;
  }>>('/solicitacoes/layouts-elegiveis' + (operadorPatrimonio ? `?unidadeId=${encodeURIComponent(unidadeTriagem)}` : '')),
    aceitaLayoutPatrimonial && !unidadePatrimonialPendente, 'Não foi possível carregar as alterações de layout.', unidadePatrimonio);
  const layouts = cargaLayouts.dados ?? [];
  const layoutSelecionado = layouts.find((item) => item.id === layoutPatrimonial);
  const faltaSei = (comunicadoLayout || exigeSeiPatrimonial) && !processoSei.trim();
  const exigeClassificacao = Boolean(tipo && !eManutencao && tipo !== 'CESSAO_USO');
  const anexosDoPedido = tipo === 'SUBSTITUICAO' ? form.itensSubstituicao.map((item) => item.anexo) : [anexo];
  const anexoComprovante = exigeClassificacao && exigenciaLegal
    ? anexosDoPedido.find((arquivo) => arquivo && arquivo.size > 0 && arquivo.size <= 5 * 1024 * 1024
      && ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type))
    : null;
  const classificacaoIncompleta = exigeClassificacao &&
    (!ambienteUso || !impactoAtendimento || (exigenciaLegal && !anexoComprovante));

  const nomeCategoriaCivil = categoriasCivis.find(item => item.id === form.categoriaCivilId)?.nome ?? '';
  const entupimento = tipo === 'MANUTENCAO_CIVIL' && !solicitaPlaca &&
    /\bentup(?:imento(?:s)?|id[oa]s?|iu)\b/i.test(`${nomeCategoriaCivil} ${form.descricaoProblema}`);
  const faltaFoto = eManutencao && !entupimento && fotosCivil.length === 0;
  const placaIncompleta = solicitaPlaca && (consultandoPlaca || !placa.producao || !placa.mudouLayout || !placa.placaAntiga ||
    (placa.producao === 'SIM' && !placa.setor) || Boolean(placa.largura) !== Boolean(placa.altura) ||
    (placa.solicitarNome && (placa.nomeSolicitado.trim().length < 2 || form.setorIds.length !== 1)));

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (classificacaoIncompleta || unidadePatrimonialPendente) return;
    if (vinculoIncompleto || (solicitaVistoria && !vistoriaInterna && !prestadorId)) return;
    if (faltaSei || !tipo || bloqueioPreventiva || (consultaPreventiva && verificandoPreventiva) || (tipo === 'MANUTENCAO' && !equipamentoSelecionado)) return;
    const descricaoComSei = exibirSei && processoSei.trim()
      ? `Processo SEI: ${processoSei.trim()}\n\n${form.descricaoProblema}` : form.descricaoProblema;
    if (faltaFoto || placaIncompleta) return;
    if (solicitaPlaca && placa.arte && (placa.arte.size > 5 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(placa.arte.type))) {
      setErro('Anexe a arte em PDF, JPEG, PNG ou WebP, com até 5 MB.');
      return;
    }
    const descricaoFinal = solicitaPlaca ? [
      descricaoComSei,
      `Vila da Saúde: ${vilaPlaca === 'SIM' ? 'Sim' : vilaPlaca === 'NAO' ? 'Não' : 'Não informado'}`,
      `Modelo da arte: ${modeloPlaca(vilaPlaca)}`,
      placa.largura && placa.altura ? `Tamanho: ${placa.largura} × ${placa.altura} cm (largura × altura)` : '',
      `Produzir arte: ${placa.producao === 'SIM' ? 'Sim' : 'Não'}`,
      placa.setor ? `Setor responsável pela arte: ${placa.setor}` : '',
    ].filter(Boolean).join('\n') : solicitaVistoria
      ? `${descricaoComSei}\n\nResponsável pela vistoria: ${vistoriaInterna ? 'Setor de Manutenção' : 'Prestador'}`
      : descricaoComSei;
    if (descricaoFinal.length > 2000) {
      setErro('Reduza a descrição para que o registro tenha até 2.000 caracteres.');
      return;
    }
    setErro(null);
    try {
      if (tipo === 'MANUTENCAO_CIVIL') {
        // Envia um problema (descrição e fotos) a um chamado que já existe
        const enviarProblema = (chamadoId: string, descricao: string, fotos: File[]) => {
          const p = new FormData();
          p.append('descricao', descricao.trim());
          fotos.forEach((foto) => p.append('fotos', foto));
          return api.post(`/manutencoes/${chamadoId}/problemas`, p);
        };
        const problemas = [{ descricao: form.descricaoProblema, fotos: fotosCivil }, ...form.extras];
        if (acrescentarEm && !prestadorId && !prioridade) {
          for (const p of problemas) await enviarProblema(acrescentarEm.id, p.descricao, p.fotos);
          void navigate(`/manutencoes/${acrescentarEm.id}`);
          return;
        }
        const dados = new FormData();
        const categoria = categoriasCivis.find((item) => item.id === form.categoriaCivilId);
        if (!categoria) return;
        const titulo = solicitaPlaca ? categoria.nome : infraestrutura ? infraestrutura.nome : opcaoCivil && opcaoCivil.id !== 'CORRETIVA' ? `${opcaoCivil.nome} · ${categoria.nome}` : categoria.nome;
        dados.append('titulo', titulo.trim().slice(0, 80).trimEnd());
        dados.append('descricaoProblema', descricaoFinal);
        if (solicitaPlaca) {
          dados.append('adequacaoPlaca', JSON.stringify({ mudouLayout: placa.mudouLayout, placaAntiga: placa.placaAntiga,
            nomeSolicitado: placa.solicitarNome ? placa.nomeSolicitado.trim() : null }));
          if (placa.arte) dados.append('artePlaca', placa.arte);
        }
        if (podeDefinirAtendimento && itemVinculado) dados.append('contratoItemId', itemVinculado);
        if (vistoriaInterna) dados.append('vistoriaInterna', 'true');
        if (podeDefinirAtendimento && prioridade) dados.append('prioridadeCivil', prioridade);
        if (setoresDaUnidade.length > 0) form.setorIds.forEach((setorId) => dados.append('setorIds', setorId));
        else dados.append('localAfetado', form.localAfetado.trim());
        dados.append('categoriaCivilId', form.categoriaCivilId);
        if (operadorAbreManutencao) dados.append('unidadeId', unidadeTriagem);
        dados.append('respostas', JSON.stringify(form.respostas));
        fotosCivil.forEach((foto) => dados.append('fotos', foto));
        const criado = await api.post<{ id: string }>('/manutencoes/civil', dados);
        // Os outros problemas vão depois do chamado criado; se algum falhar, o chamado já existe e o usuário é avisado
        try {
          for (const p of form.extras) await enviarProblema(criado.id, p.descricao, p.fotos);
        } catch (falha) {
          window.alert(
            `O chamado foi aberto, mas nem todos os outros problemas foram enviados: ${falha instanceof Error ? falha.message : 'erro'}. Acrescente-os no chamado.`,
          );
          void navigate(`/manutencoes/${criado.id}`);
          return;
        }
        void navigate(vistoriaInterna ? (pode(usuario, 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR') ? '/avaliacao-tecnica/agenda?tipo=CIVIL' : `/manutencoes/${criado.id}`) : listaDestino);
        return;
      }
      if (tipo === 'MANUTENCAO') {
        const dados = new FormData();
        dados.append('equipamentoId', equipamentoSelecionado!.id);
        if (itemVinculadoAoFormulario) {
          dados.append('unidadeEsperadaId', itemVinculadoAoFormulario.unidade.id);
          dados.append('setorEsperadoId', itemVinculadoAoFormulario.setor?.id ?? '');
        } else if (operadorAbreManutencao && unidadeManutencao) {
          dados.append('unidadeEsperadaId', unidadeManutencao);
        }
        if (podeDefinirAtendimento && itemVinculado) dados.append('contratoItemId', itemVinculado);
        const titulo = `${opcaoEquipamento && opcaoEquipamento.id !== 'CORRETIVA' ? opcaoEquipamento.nome + ' · ' : ''}${equipamentoSelecionado!.tipoEquipamento.nome} — ${form.descricaoProblema.trim().replace(/\s+/g, ' ')}`;
        dados.append('titulo', titulo.slice(0, 80).trimEnd());
        dados.append('descricaoProblema', descricaoComSei);
        if (perguntasEquipamento.length) dados.append('respostasEquipamento', JSON.stringify(perguntasEquipamento.flatMap(pergunta => {
          const resposta = Object.hasOwn(respostasEquipamento, pergunta) ? respostasEquipamento[pergunta].trim() : '';
          return resposta ? [{ pergunta, resposta }] : [];
        })));
        fotosCivil.forEach(foto => dados.append('fotos', foto));
        await api.post('/manutencoes', dados);
        void navigate(listaDestino);
        return;
      }
      const solicitacao = {
        tipo,
        ...(operadorPatrimonio && { unidadeOrigemId: unidadePatrimonio }),
        ...(exigeClassificacao ? {
          ambienteUso,
          impactoAtendimento,
          finalidadePatrimonial: finalidadePatrimonial || undefined,
          exigenciaLegal,
        } : {}),
        titulo: form.titulo.trim(),
        ...(exigeSeiPatrimonial && { processoSei: processoSei.trim() }),
        ...(aceitaLayoutPatrimonial && layoutSelecionado && {
          layout: { id: layoutSelecionado.id, origem: layoutSelecionado.origem },
        }),
        // Substituição carrega justificativa por item, não aqui (feedback do
        // cliente 25/08) — os demais tipos continuam com uma só, global.
        ...(tipo !== 'SUBSTITUICAO' ? { justificativa: form.justificativa } : {}),
        ...(tipo === 'AMPLIACAO'
          ? {
              itens: form.itensAmpliacao.map((item) => ({
                tipoEquipamentoId: item.tipoEquipamentoId,
                quantidade: Number(item.quantidade),
              })),
            }
          : {}),
        ...(tipo === 'SUBSTITUICAO'
          ? {
              itens: form.itensSubstituicao.map((item) => ({
                equipamentoId: item.equipamentoId,
                tipoEquipamentoId: item.tipoEquipamentoId,
                quantidade: Number(item.quantidade),
                justificativa: item.justificativa,
              })),
            }
          : {}),
        ...(tipo === 'RECOLHA'
          ? {
              itens: form.itensRecolha.map((item) => ({
                equipamentoId: item.equipamentoId,
              })),
            }
          : {}),
        ...(tipo === 'EMPRESTIMO'
          ? {
              unidadeDestinoId: form.unidadeDestinoId,
              dataRetornoPrevista: form.dataRetornoPrevista,
              itens: form.itensEmprestimo.map((item) => ({
                equipamentoId: item.equipamentoId,
              })),
            }
          : {}),
        ...(tipo === 'CESSAO_USO'
          ? {
              entidadeExternaNome: form.entidadeExternaNome,
              // Reserva 1 unidade do estoque de galpão por item — a origem
              // vem do galpão que tinha saldo, não de uma unidade escolhida.
              itens: form.itensCessao.map((item) => ({
                tipoEquipamentoId: item.tipoEquipamentoId,
                numerosPatrimonio: [item.numeroPatrimonio],
              })),
            }
          : {}),
      };
      let dadosCriacao: typeof solicitacao | FormData = solicitacao;
      if (anexoComprovante) {
        const dados = new FormData();
        dados.append('dados', JSON.stringify(solicitacao));
        dados.append('documento', anexoComprovante);
        dadosCriacao = dados;
      }
      const { ids } = await api.post<{ ids: string[] }>('/solicitacoes', dadosCriacao);
      if (tipo === 'SUBSTITUICAO') {
        // Anexo por item — cada id criado corresponde, na mesma ordem, ao
        // item da lista que o gerou (ver solicitacoes.service.ts)
        await Promise.all(
          form.itensSubstituicao.map((item, i) => {
            if (!item.anexo || item.anexo === anexoComprovante) return null;
            const dados = new FormData();
            dados.append('anexo', item.anexo);
            return api.post(`/solicitacoes/${ids[i]}/anexo`, dados);
          }),
        );
      } else if (anexo && anexo !== anexoComprovante) {
        await Promise.all(
          ids.map((id) => {
            const dados = new FormData();
            dados.append('anexo', anexo);
            return api.post(`/solicitacoes/${id}/anexo`, dados);
          }),
        );
      }
      void navigate(listaDestino);
    } catch (err) {
      if (consultaPreventiva && err instanceof ApiError && err.status === 409) reverPreventiva();
      setErro(err instanceof Error ? err.message : 'Erro');
    }
  }

  const tiposDisponiveis = CATALOGO_TIPOS
    // Cessão de Uso envolve entidade externa à secretaria — só o Gestor
    // de Patrimônio pode abrir.
    .filter((item) => item.tipo !== 'CESSAO_USO' || pode(usuario, 'SOLICITACOES_GERENCIAR'))
    // O operador autorizado pode abrir manutenção para a unidade selecionada.
    .filter((item) => item.tipo !== 'MANUTENCAO' || podeAbrirManutencao)
    .filter((item) => !noModuloManutencao || item.tipo === 'MANUTENCAO');
  // Itens emprestados à unidade aparecem no inventário, mas só a unidade dona abre manutenção
  const combinaGrupo = (item: Equipamento) => pertenceAoGrupo(grupoEquipamento, {
    ...item.tipoEquipamento,
    categoria: item.tipoEquipamento.categoria ?? categorias.find(({ id }) => id === item.tipoEquipamento.categoriaId),
  });
  const cobreEquipamento = (equipamento: Equipamento) => !prestadorId || modalidadeContrato !== 'EQUIPAMENTO' ||
    itensPrestador.some((item) => !item.modalidade || (item.categoriaEquipamentoId === equipamento.tipoEquipamento.categoriaId &&
      (!item.tipoEquipamentoId || item.tipoEquipamentoId === equipamento.tipoEquipamento.id)));
  const equipamentosDaUnidade = equipamentos.filter((eq) => eq.unidade.id === unidadeManutencao && combinaGrupo(eq) && cobreEquipamento(eq));
  const equipamentosDoSetor = equipamentosDaUnidade.filter((eq) => !form.setorEquipamentoId || eq.setor?.id === form.setorEquipamentoId);
  const codigoCategoria = (item: Equipamento) => item.tipoEquipamento.categoriaId || SEM_CATEGORIA;
  const categoriasDaUnidade = [...new Map(equipamentosDoSetor.map((item) => {
    const id = codigoCategoria(item);
    const nome = item.tipoEquipamento.categoria?.nome ?? categorias.find((categoria) => categoria.id === id)?.nome
      ?? 'Equipamentos sem categoria';
    return [id, nome] as const;
  })).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const explicacoesCategorias = categoriasDaUnidade.map(([id, nome]) => {
    const cadastro = categorias.find((categoria) => categoria.id === id);
    const exemplos = [...new Set(equipamentosDoSetor.filter((item) => codigoCategoria(item) === id)
      .map((item) => item.tipoEquipamento.nome))].slice(0, 3);
    return { id, nome, descricao: cadastro?.descricao?.trim(), exemplos: exemplos.join(', ') };
  });
  const categoriaEscolhida = explicacoesCategorias.find((categoria) => categoria.id === form.categoriaEquipamentoId);
  const [consultaEquipamentos, setConsultaEquipamentos] = useState<{ chave: string; itens?: Equipamento[]; falha?: boolean }>();
  const categoriaId = form.categoriaEquipamentoId;
  const chaveConsulta = tipo === 'MANUTENCAO' && unidadeManutencao && categoriaId ? `${unidadeManutencao}:${categoriaId}` : '';
  useEffect(() => {
    if (!chaveConsulta || !unidadeManutencao) return;
    let ativa = true;
    setConsultaEquipamentos(undefined);
    const filtros = new URLSearchParams({ status: 'ATIVO', unidadeId: unidadeManutencao });
    if (categoriaId !== SEM_CATEGORIA) filtros.set('categoriaId', categoriaId);
    api.get<Equipamento[]>(`/equipamentos?${filtros}`)
      .then((itens) => {
        if (ativa) setConsultaEquipamentos({ chave: chaveConsulta, itens: itens.filter((item) =>
          item.unidade.id === unidadeManutencao && (item.tipoEquipamento.categoriaId || SEM_CATEGORIA) === categoriaId) });
      })
      .catch(() => { if (ativa) setConsultaEquipamentos({ chave: chaveConsulta, falha: true }); });
    return () => { ativa = false; };
  }, [chaveConsulta, unidadeManutencao, categoriaId]);

  const resultadoCategoria = consultaEquipamentos?.chave === chaveConsulta ? consultaEquipamentos : undefined;
  const itemVindoDaFicha = !categoriaId && form.equipamentoManutencaoId === equipamentoInicial
    ? equipamentosDaUnidade.find((item) => item.id === equipamentoInicial) : undefined;
  const equipamentosDaCategoria = (resultadoCategoria?.itens ?? (itemVindoDaFicha ? [itemVindoDaFicha] : []))
    .filter((item) => combinaGrupo(item) && cobreEquipamento(item) && (!form.setorEquipamentoId || item.setor?.id === form.setorEquipamentoId));
  const numeroPatrimonio = form.buscaTombamento.trim();
  const chavePatrimonio = tipo === 'MANUTENCAO' && unidadeManutencao && numeroPatrimonio
    ? JSON.stringify([unidadeManutencao, numeroPatrimonio]) : '';
  const [buscaManual, setBuscaManual] = useState(false);
  const [consultaPatrimonio, setConsultaPatrimonio] = useState<{ chave: string; item?: Equipamento | null; falha?: boolean }>();
  useEffect(() => {
    if (!chavePatrimonio || !unidadeManutencao) return;
    let ativa = true;
    setConsultaPatrimonio(undefined);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ numero: numeroPatrimonio, unidadeId: unidadeManutencao });
      api.get<Equipamento | null>(`/equipamentos/por-patrimonio?${params}`)
        .then((item) => { if (ativa) setConsultaPatrimonio({ chave: chavePatrimonio, item }); })
        .catch(() => { if (ativa) setConsultaPatrimonio({ chave: chavePatrimonio, falha: true }); });
    }, 250);
    return () => { ativa = false; window.clearTimeout(timer); };
  }, [chavePatrimonio, numeroPatrimonio, unidadeManutencao]);

  const resultadoPatrimonio = consultaPatrimonio?.chave === chavePatrimonio ? consultaPatrimonio : undefined;
  const localizadoPorPatrimonio = resultadoPatrimonio?.item;
  const itemPorPatrimonio = localizadoPorPatrimonio && combinaGrupo(localizadoPorPatrimonio) && cobreEquipamento(localizadoPorPatrimonio) ? localizadoPorPatrimonio : null;
  const equipamentoSelecionado = equipamentoDoInventario ? itemVinculadoAoFormulario : numeroPatrimonio ? itemPorPatrimonio
    : equipamentosDaCategoria.find((eq) => eq.id === form.equipamentoManutencaoId);
  const alvoContrato = tipo === 'MANUTENCAO_CIVIL' ? form.categoriaCivilId : equipamentoSelecionado;
  const itensElegiveis = alvoContrato ? contratosParaChamado(contratosPrestador, {
    tipo: modalidadeContrato, equipamento: equipamentoSelecionado ? { ...equipamentoSelecionado, tipoEquipamentoId: equipamentoSelecionado.tipoEquipamento.id } : null, categoriaCivilId: form.categoriaCivilId,
  }) : [];
  const idsElegiveis = itensElegiveis.flatMap(({ itens }) => itens.map(({ id }) => id));
  const itemVinculado = idsElegiveis.includes(itemContratoId) ? itemContratoId : idsElegiveis.length === 1 ? idsElegiveis[0] : '';
  const vinculoIncompleto = Boolean(podeDefinirAtendimento && prestadorId && !itemVinculado);
  const categoriaEquipamento = categorias.find((categoria) => categoria.id === equipamentoSelecionado?.tipoEquipamento.categoriaId);
  const perguntasEquipamento = itemVinculadoAoFormulario?.tipoEquipamento.categoria?.perguntasChamado ?? categoriaEquipamento?.perguntasChamado ?? [];
  const idEquipamentoSelecionado = equipamentoSelecionado?.id ?? '';
  const respostasEquipamento = respostasPorEquipamento[idEquipamentoSelecionado] ?? Object.create(null) as Record<string, string>;
  const subtituloEquipamento = equipamentoSelecionado?.tipoEquipamento.grupoChamado === 'PERIFERICO' ? 'Periférico' : 'Equipamento';
  const tiposDaCategoria = [...new Map(equipamentosDaCategoria.map(({ tipoEquipamento }) =>
    [tipoEquipamento.id, tipoEquipamento] as const)).values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const equipamentosParaManutencao = equipamentosDaCategoria.filter((item) => !form.tipoEquipamentoManutencaoId || item.tipoEquipamento.id === form.tipoEquipamentoManutencaoId);
  const filtrarEquipamentos = (filtros: Partial<typeof form>) => {
    setForm((atual) => ({ ...atual, buscaTombamento: '', ...filtros, equipamentoManutencaoId: '' }));
  };
  const categoriaHistorico = tipo === 'MANUTENCAO_CIVIL'
    ? categoriasCivis.find((item) => item.id === form.categoriaCivilId)
    : categorias.find((item) => item.id === equipamentoSelecionado?.tipoEquipamento.categoriaId);
  const unidadeHistorico = itemVinculadoAoFormulario?.unidade.nome ?? unidades.find((item) => item.id === unidadeManutencao)?.nome
    ?? (operadorAbreManutencao ? undefined : usuario?.unidadeNome ?? undefined);
  const paramsHistorico = new URLSearchParams({ tipo: tipo === 'MANUTENCAO_CIVIL' ? 'CIVIL' : 'EQUIPAMENTO' });
  if (unidadeManutencao) paramsHistorico.set('unidadeId', unidadeManutencao);
  const categoriaIdHistorico = categoriaHistorico?.id ?? itemVinculadoAoFormulario?.tipoEquipamento.categoriaId;
  if (categoriaIdHistorico) paramsHistorico.set('categoriaId', categoriaIdHistorico);
  const caminhoHistorico = unidadeManutencao ? `/manutencoes/historico-triagem?${paramsHistorico}` : undefined;
  const manutencaoIncompleta =
    (eManutencao && operadorAbreManutencao && !unidadeManutencao) ||
    (tipo === 'MANUTENCAO' && (!equipamentoSelecionado || form.descricaoProblema.trim().length < 5 || !itemNaUnidade)) ||
    vinculoIncompleto || (solicitaVistoria && !vistoriaInterna && !prestadorId) ||
    placaIncompleta || faltaFoto ||
    (tipo === 'MANUTENCAO_CIVIL' && civilIncompleto(form, setoresDaUnidade.length > 0, categoriasCivis, acrescentarEm !== null));

  const infoTipo = CATALOGO_TIPOS.find((item) => item.tipo === tipoBase);
  const parametrosSelecao = new URLSearchParams(params);
  parametrosSelecao.delete('equipamento');
  parametrosSelecao.delete('grupo');
  if (!parametrosSelecao.get('atendimento')) parametrosSelecao.set('atendimento', 'CORRETIVA');
  if (operadorAbreManutencao && unidadeManutencao) parametrosSelecao.set('unidadeId', unidadeManutencao);

  const exibirAjuda = !pode(usuario, 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR',
    'MANUTENCAO_FISCALIZAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR');
  const camposTipo = <>
    {tipoPredefinido && tipo === 'SUBSTITUICAO' && <div className="field nova-solicitacao-campo-tipo">
      <label htmlFor="nova-solicitacao-tipo-fixo">Tipo</label>
      <input id="nova-solicitacao-tipo-fixo" value="Substituição" readOnly />
      {infoTipo?.descricao && <p className="nova-solicitacao-descricao">{infoTipo.descricao}</p>}
    </div>}
    {!tipoPredefinido && <div className="field nova-solicitacao-campo-tipo">
      <label htmlFor="nova-solicitacao-tipo">{noPatrimonio ? 'Tipo de Solicitação' : 'Tipo'}</label>
      <select
        id="nova-solicitacao-tipo"
        value={tipoBase ?? ''}
        disabled={noModuloManutencao}
        onChange={(e) => setTipo((e.target.value || null) as TipoNovo | null)}
        required
      >
        <option value="">{noPatrimonio ? 'Selecione o Tipo de Solicitação' : 'Selecione…'}</option>
        {tiposDisponiveis.map(({ tipo: valor }) => (
          <option key={valor} value={valor}>
            {ROTULO_TIPO_SOLICITACAO[valor as keyof typeof ROTULO_TIPO_SOLICITACAO]}
          </option>
        ))}
      </select>
      {infoTipo?.descricao && <p className="nova-solicitacao-descricao">{infoTipo.descricao}</p>}
    </div>}
    {!tipoPredefinido && tipoBase === 'MANUTENCAO' && (
      <div className="field nova-solicitacao-campo-tipo">
        <label htmlFor="nova-solicitacao-manutencao">Natureza</label>
        <select
          id="nova-solicitacao-manutencao"
          value={manutencaoCivil ? 'CIVIL' : 'PATRIMONIAL'}
          disabled={noModuloManutencao}
          onChange={(e) => setManutencaoCivil(e.target.value === 'CIVIL')}
        >
          <option value="PATRIMONIAL">Equipamentos</option>
          <option value="CIVIL">Civil</option>
        </select>
      </div>
    )}
  </>;
  const campoProcessoSei = <div className="field">
    <label htmlFor="processo-sei-chamado">Número do Processo SEI{comunicadoLayout ? ' *' : ' (Opcional)'}</label>
    <input id="processo-sei-chamado" value={processoSei} maxLength={60} required={comunicadoLayout}
      aria-describedby={comunicadoLayout ? 'orientacao-processo-sei' : undefined}
      onChange={(evento) => setProcessoSei(evento.target.value)} />
    {comunicadoLayout && <small id="orientacao-processo-sei">Informe o número do processo em que a unidade já solicitou a alteração no SEI.</small>}
  </div>;

  return (
    <section className={`gestao-page equipamento-pagina nova-solicitacao${eManutencao ? ' nova-solicitacao--manutencao' : ` nova-solicitacao--patrimonio${tipo === 'SUBSTITUICAO' ? ' nova-solicitacao--substituicao' : ''}`}`} aria-labelledby="nova-solicitacao-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div className="equipamento-titulo-linha">
          <h2 id="nova-solicitacao-titulo">
            {(comunicadoLayout ? COMUNICADO_LAYOUT.nome : undefined) ?? infraestrutura?.nome ?? patrimonial?.nome ?? (tipo === 'MANUTENCAO_CIVIL' ? 'Abrir Chamado Civil'
              : tipo === 'MANUTENCAO' ? 'Abrir Chamado de Equipamentos' : noPatrimonio ? 'Nova Solicitação Patrimonial' : 'Nova Solicitação')}
          </h2>
        </div>
        <div className="nova-solicitacao-acoes">
          {exibirAjuda && <Link className="btn btn-outline" to="/conversas" target="_blank" rel="noopener noreferrer">
            Ajuda
          </Link>}
          <button type="button" className="btn btn-outline" onClick={voltar}>
            {atendimento ? 'Voltar' : 'Cancelar'}
          </button>
          <button
            type="submit"
            form="form-nova-solicitacao"
            className="btn btn-primary"
            disabled={faltaSei || !tipo || bloqueioPreventiva || (consultaPreventiva && verificandoPreventiva) || (!eManutencao && !form.titulo.trim()) || manutencaoIncompleta || classificacaoIncompleta || unidadePatrimonialPendente || semAlteracoes(inicial, form)}
          >
            {comunicadoLayout ? 'Enviar Comunicado' : noPatrimonio ? 'Enviar Solicitação' : 'Enviar'}
          </button>
        </div>
      </div>


      {bloqueioPreventiva && preventiva && <div className="error-banner" role="alert">
        <p><strong>Sua unidade está em preventiva civil.</strong> Comunique o que precisa pelo chat do chamado da preventiva.</p>
        {preventiva.chamadoPreventiva && <>
          <NumeroChamado codigo={codigoManutencao(preventiva.chamadoPreventiva.numero)} para={`/manutencoes/${preventiva.chamadoPreventiva.id}`} />
          <Link className="btn btn-outline" to={caminhoConversa('manutencao', preventiva.chamadoPreventiva.id)}>Conversar no Chamado</Link>
        </>}
      </div>}
      {consultaPreventiva && falhaPreventiva && <p role="status">
        {falhaPreventiva} <button type="button" className="btn btn-outline" onClick={reverPreventiva}>Consultar Novamente</button>
      </p>}

      {modulo === 'civil' && !tipoFormularioCivil ? <section className="equipamento-secao formulario-escolha-civil" aria-labelledby="escolha-formulario-civil">
        <h3 id="escolha-formulario-civil">Tipo de Atendimento</h3>
        <p className="campo-ajuda">Escolha o tipo de atendimento. Preventivas, limpeza, dedetização e roçada seguem o cronograma da Manutenção.</p>
        <div className="cronograma-tipos-grid">
          <button type="button" className="cronograma-tipo-card" onClick={() => { setTipoFormularioCivil('CORRETIVA'); setTipo('MANUTENCAO'); setManutencaoCivil(true); }}>
            <strong>Manutenção Corretiva</strong><span>Comunicar um problema que precisa de reparo.</span><small>Abrir Formulário</small>
          </button>
          <Link className="cronograma-tipo-card" to="/programacoes/preventivas?modalidade=CIVIL"><strong>Manutenção Preventiva</strong><span>Serviço programado conforme cronograma.</span><small>Ver Cronograma</small></Link>
          <Link className="cronograma-tipo-card" to="/programacoes/layout?modalidade=CIVIL"><strong>Alteração de Layout</strong><span>Alteração de salas, setores ou circulação.</span><small>Abrir Formulário</small></Link>
          <Link className="cronograma-tipo-card" to="/programacoes/preventivas?modalidade=CIVIL&categoria=CAIXA_DAGUA"><strong>Limpeza de Caixa d’Água</strong><span>Agendamento periódico dos reservatórios.</span><small>Ver Cronograma</small></Link>
          <Link className="cronograma-tipo-card" to="/programacoes/preventivas?modalidade=CIVIL&categoria=DEDETIZAÇÃO"><strong>Dedetização</strong><span>Controle de pragas conforme programação.</span><small>Ver Cronograma</small></Link>
          <Link className="cronograma-tipo-card" to="/programacoes/preventivas?modalidade=CIVIL&categoria=ROÇADA"><strong>Roçada</strong><span>Manutenção de áreas externas da unidade.</span><small>Ver Cronograma</small></Link>
        </div>
      </section> : <div className={eManutencao ? 'manutencao-com-historico manutencao-historico-sob-demanda' : undefined}>
      {eManutencao && <HistoricoTriagem comoBotao key={caminhoHistorico ?? tipo ?? ''} caminho={caminhoHistorico} unidade={unidadeHistorico} categoria={categoriaHistorico?.nome} />}
      <form id="form-nova-solicitacao" onSubmit={aoEnviar}>
        {exibirSei && !comunicadoLayout && <section className="equipamento-secao">{campoProcessoSei}</section>}
        {(tipo !== 'MANUTENCAO' || !noModuloManutencao || operadorAbreManutencao) &&
          <section className={`equipamento-secao${comunicadoLayout ? ' comunicado-layout-dados' : ''}`}>
          <h3>{comunicadoLayout ? 'Dados do Comunicado' : eManutencao ? 'Dados do Chamado' : 'Dados da Solicitação'}</h3>
          {eManutencao && camposTipo}
          {eManutencao && operadorAbreManutencao && !equipamentoDoInventario && (
            <div className="nova-solicitacao-campo-tipo">
              <BuscaUnidade id="manutencao-unidade" rotulo="Unidade Solicitante" unidades={unidades} valor={unidadeTriagem} required onChange={id => {
                setUnidadeTriagem(id);
                setBuscaManual(false);
                setSetoresDaUnidade([]);
                setAbertos([]);
                setAcrescentarEm(null);
                setForm({ ...form, setorIds: [], setorEquipamentoId: '', localAfetado: '', equipamentoManutencaoId: '', buscaTombamento: '', categoriaEquipamentoId: '', tipoEquipamentoManutencaoId: '' });
              }} />
            </div>
          )}
          {eManutencao && !operadorAbreManutencao && !equipamentoDoInventario && unidadeVinculada && <div className="field nova-solicitacao-campo-tipo">
            <label htmlFor="manutencao-unidade-vinculada">Unidade Solicitante</label>
            <input id="manutencao-unidade-vinculada" readOnly value={unidadeVinculada} />
          </div>}
          {comunicadoLayout && campoProcessoSei}
          {tipo === 'MANUTENCAO_CIVIL' && !comunicadoLayout && <div className="field nova-solicitacao-campo-tipo">
            <label htmlFor="civil-tipo-manutencao">Tipo de Manutenção</label>
            <input id="civil-tipo-manutencao" value={infraestrutura?.nome ?? opcaoCivil?.nome ?? 'Corretiva'} readOnly disabled={usuario?.perfil === 'UNIDADE'} />
          </div>}
          {solicitaVistoria && <div className="field nova-solicitacao-campo-tipo">
            <label htmlFor="abertura-responsavel-vistoria">Responsável pela Vistoria</label>
            <select id="abertura-responsavel-vistoria" value={responsavelVistoria} onChange={(e) => {
              setResponsavelVistoria(e.target.value === 'PRESTADOR' ? 'PRESTADOR' : 'MANUTENCAO');
              setPrestadorId('');
              setItemContratoId('');
              setPrioridade('');
            }}>
              <option value="MANUTENCAO">Setor de Manutenção</option>
              <option value="PRESTADOR">Prestador</option>
            </select>
          </div>}
          {podeDefinirAtendimento && !vistoriaInterna && <>
            <div className="field nova-solicitacao-campo-tipo">
              <label htmlFor="abertura-prestador">Prestador</label>
              <select id="abertura-prestador" value={prestadorId} onChange={(e) => {
                setPrestadorId(e.target.value);
                setItemContratoId('');
                setAcrescentarEm(null);
                setForm({ ...form, categoriaCivilId: categoriaPlaca?.id ?? '', respostas: solicitaPlaca ? form.respostas : {}, categoriaEquipamentoId: '',
                  tipoEquipamentoManutencaoId: '', equipamentoManutencaoId: '', buscaTombamento: '' });
              }}>
                <option value="">{solicitaVistoria ? 'Selecione o Prestador' : 'Definir Depois na Triagem'}</option>
                {prestadores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
              {cargaContratos.falha && <p role="status">Não foi possível consultar os prestadores.</p>}
            </div>
            {tipo === 'MANUTENCAO_CIVIL' && <CampoPrioridadeCivil id="abertura-prioridade-civil" valor={prioridade} onChange={(valor) => { setPrioridade(valor); if (valor) setAcrescentarEm(null); }} />}
            {prestadorId && alvoContrato && <div className="field nova-solicitacao-campo-tipo">
              <label htmlFor="abertura-item-contrato">Item do Contrato</label>
              <select id="abertura-item-contrato" value={itemVinculado} onChange={(e) => setItemContratoId(e.target.value)}>
                <option value="">Selecione um Item</option>
                {itensElegiveis.map((c) => <optgroup key={c.id} label={c.numero}>
                  {c.itens.map((item) => <option key={item.id} value={item.id}>{rotuloItemContrato(item)}</option>)}
                </optgroup>)}
              </select>
              {!idsElegiveis.length && <p role="status">O prestador selecionado não tem cobertura para este chamado.</p>}
            </div>}
          </>}
          {!eManutencao && <>
            <div className="patrimonio-abertura-campos patrimonio-identificacao">
              {camposTipo}
              {operadorPatrimonio ? <BuscaUnidade id="patrimonio-unidade" rotulo="Unidade Solicitante *" required
                unidades={unidades.filter(unidade => unidade.ativo !== false)} valor={unidadeTriagem} onChange={id => { setUnidadeTriagem(id);
                  setLayoutPatrimonial('');
                  setForm(atual => ({ ...atual, unidadeDestinoId: '',
                    itensSubstituicao: atual.itensSubstituicao.map(item => ({ ...item, equipamentoId: '' })),
                    itensRecolha: atual.itensRecolha.map(item => ({ ...item, equipamentoId: '' })),
                    itensEmprestimo: atual.itensEmprestimo.map(item => ({ ...item, equipamentoId: '' })),
                  })); }} />
                : unidadeVinculada && tipo !== 'CESSAO_USO' && <div className="field">
                  <label htmlFor="patrimonio-unidade-vinculada">Unidade Solicitante</label>
                  <input id="patrimonio-unidade-vinculada" readOnly value={unidadeVinculada} />
                </div>}
            </div>
            {tipo && <div className="patrimonio-abertura-campos">
              <div className="field nova-solicitacao-campo-titulo">
                <label htmlFor="nova-solicitacao-titulo-campo">{noPatrimonio ? 'Título da Solicitação' : 'Título'}</label>
                <input
                  id="nova-solicitacao-titulo-campo"
                  placeholder="Ex.: Cadeiras para a recepção"
                  maxLength={80}
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  required
                />
              </div>
              {exigeClassificacao && <div className="field">
                <label htmlFor="patrimonio-ambiente">Ambiente de Uso *</label>
                <select id="patrimonio-ambiente" value={ambienteUso} onChange={(e) => setAmbienteUso(e.target.value)} required>
                  <option value="">Selecione a sala ou setor…</option>
                  {Object.entries(AMBIENTES_PATRIMONIAIS).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                </select>
              </div>}
              {exigeSeiPatrimonial && <div className="field">
                <label htmlFor="patrimonio-sei">Número do Processo SEI *</label>
                <input id="patrimonio-sei" value={processoSei} maxLength={60} required
                  onChange={(e) => setProcessoSei(e.target.value)} />
              </div>}
            </div>}
          {exigeClassificacao && <details className="patrimonio-dados-complementares">
            <summary>Dados Complementares</summary>
            <div className="patrimonio-abertura-campos">
          <div className="field patrimonio-finalidade">
            <label htmlFor="patrimonio-finalidade">Finalidade (Opcional)</label>
            <select id="patrimonio-finalidade" value={finalidadePatrimonial} onChange={(e) => setFinalidadePatrimonial(e.target.value)}>
              <option value="">Nenhuma das opções</option>
              {Object.entries(FINALIDADES_PATRIMONIAIS).map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
            </select>
          </div>
          {aceitaLayoutPatrimonial && <div className="field">
            <label htmlFor="patrimonio-layout">Alteração de Layout</label>
            <select id="patrimonio-layout" disabled={cargaLayouts.carregando || Boolean(cargaLayouts.falha)}
              value={layoutPatrimonial} onChange={(e) => {
                const id = e.target.value;
                setLayoutPatrimonial(id);
                const sei = layouts.find((item) => item.id === id)?.processoSei;
                if (sei) setProcessoSei(sei);
              }}>
              <option value="">Sem Vínculo</option>
              {layouts.map((item) => <option key={item.id} value={item.id}>
                {item.titulo} · {item.origem === 'PROJETOS' ? 'Projetos' : 'Cronogramas'}
              </option>)}
            </select>
            {cargaLayouts.falha && <small role="alert">{cargaLayouts.falha}</small>}
          </div>}
            </div>
          </details>}
          </>}
        </section>}

        {exigeClassificacao && <section className="equipamento-secao patrimonio-impacto" aria-labelledby="patrimonio-impacto-titulo">
          <h3 id="patrimonio-impacto-titulo">Classificação de Impacto</h3>
          <fieldset className="opcoes-radio opcoes-radio--grupo">
            <legend>Impacto no Atendimento Atual *</legend>
            {Object.entries(IMPACTOS_PATRIMONIAIS).map(([valor, rotulo]) => (
              <label className="opcao-radio" key={valor}>
                <input type="radio" name="impacto-patrimonial" value={valor} checked={impactoAtendimento === valor}
                  onChange={() => setImpactoAtendimento(valor)} required />
                {rotulo}
              </label>
            ))}
          </fieldset>
          <label className="opcao-radio">
            <input type="checkbox" checked={exigenciaLegal} onChange={(e) => setExigenciaLegal(e.target.checked)} />
            Decorre de notificação sanitária ou determinação judicial (anexar documento)
          </label>
        </section>}

        {tipo && (
          <>
          <div className={`form-colunas${tipo === 'SUBSTITUICAO' || tipo === 'MANUTENCAO' || tipo === 'MANUTENCAO_CIVIL' ? ' form-colunas-unica' : ''}`}>
          <div className="form-coluna">
          {tipo === 'SUBSTITUICAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Substituir</div>
              {exigenciaLegal && <p className="patrimonio-comprovante" role="status">
                {anexoComprovante ? 'Comprovante legal anexado.' : 'Anexe o comprovante legal em pelo menos um item. PDF, PNG, JPG ou WebP até 5 MB.'}
              </p>}
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr) 112px 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item a substituir</span>
                  <span>Item para reposição</span>
                  <span>Justificativa</span>
                  <span>Anexo</span>
                  <span />
                </div>
                {form.itensSubstituicao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item a substituir">
                      <SelectEquipamento
                        label="Item a Substituir"
                        equipamentos={equipamentos.filter(item => item.unidade.id === unidadePatrimonio)}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensSubstituicao', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensSubstituicao', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Item para reposição">
                      <SelectTipoEquipamento
                        label="Item para Reposição"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        onChange={(id) => editarItem('itensSubstituicao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Justificativa">
                      <input
                        aria-label="Justificativa"
                        maxLength={JUSTIFICATIVA_MAX}
                        placeholder="Motivo da substituição"
                        value={item.justificativa}
                        onChange={(e) => editarItem('itensSubstituicao', i, { justificativa: e.target.value })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Anexo">
                      <CampoAnexo
                        compacto
                        arquivo={item.anexo}
                        preview={item.anexoPreview}
                        onSelecionar={(arquivo) =>
                          editarItem('itensSubstituicao', i, {
                            anexo: arquivo,
                            anexoPreview:
                              arquivo.type === 'application/pdf' ? null : URL.createObjectURL(arquivo),
                          })
                        }
                        onRemover={() => editarItem('itensSubstituicao', i, { anexo: null, anexoPreview: null })}
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensSubstituicao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensSubstituicao', {
                equipamentoId: '',
                tipoEquipamentoId: '',
                quantidade: 1,
                justificativa: '',
                anexo: null,
                anexoPreview: null,
              })}
            </div>
          )}

          {tipo === 'AMPLIACAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens Solicitados</div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 96px 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Tipo de item</span>
                  <span>Quantidade</span>
                  <span />
                </div>
                {form.itensAmpliacao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Tipo de item">
                      <SelectTipoEquipamento
                        label="Tipo de Item"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        idsExcluidos={idsEmUso('itensAmpliacao', 'tipoEquipamentoId', i)}
                        onChange={(id) => editarItem('itensAmpliacao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Quantidade">
                      <input
                        type="number"
                        min="1"
                        aria-label="Quantidade"
                        value={item.quantidade}
                        onChange={(e) => editarItem('itensAmpliacao', i, { quantidade: Number(e.target.value) })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensAmpliacao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensAmpliacao', { tipoEquipamentoId: '', quantidade: 1 })}
            </div>
          )}

          {tipo === 'RECOLHA' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Recolher</div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span />
                </div>
                {form.itensRecolha.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectEquipamento
                        label="Item"
                        equipamentos={equipamentos.filter(item => item.unidade.id === unidadePatrimonio)}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensRecolha', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensRecolha', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensRecolha', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensRecolha', { equipamentoId: '' })}
            </div>
          )}

          {tipo === 'EMPRESTIMO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Emprestar</div>
              <div className="info-grid itens-alinhado">
                <BuscaUnidade id="emprestimo-unidade" rotulo="Unidade de Destino *"
                  unidades={unidades.filter(unidade => unidade.id !== unidadePatrimonio)} valor={form.unidadeDestinoId}
                  onChange={id => setForm({ ...form, unidadeDestinoId: id })} required />
                <div className="field">
                  <label htmlFor="emprestimo-data">Data Final do Empréstimo *</label>
                  <input
                    id="emprestimo-data"
                    type="date"
                    value={form.dataRetornoPrevista}
                    onChange={(e) => setForm({ ...form, dataRetornoPrevista: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span />
                </div>
                {form.itensEmprestimo.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectEquipamento
                        label="Item"
                        equipamentos={equipamentos.filter(item => item.unidade.id === unidadePatrimonio)}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensEmprestimo', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensEmprestimo', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensEmprestimo', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensEmprestimo', { equipamentoId: '' })}
            </div>
          )}

          {tipo === 'MANUTENCAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">{equipamentoDoInventario ? 'Equipamento Selecionado' : 'Identificar Equipamento'}</div>
              {opcaoEquipamento && <p><strong>{opcaoEquipamento.nome}</strong>{nomeGrupo && ` · ${nomeGrupo}`}. {opcaoEquipamento.ajuda}</p>}
              {equipamentoDoInventario && <div className="actions-row">
                <Link className="btn btn-outline" to={`/solicitacoes/nova?${parametrosSelecao}`}>Trocar Equipamento</Link>
                {fichaEquipamento.falha && <button type="button" className="btn btn-outline" onClick={fichaEquipamento.recarregar}>Tentar Novamente</button>}
              </div>}
              {equipamentoDoInventario && fichaEquipamento.carregando && <p role="status">Carregando dados do equipamento…</p>}
              {equipamentoDoInventario && fichaEquipamento.falha && <p role="alert">{fichaEquipamento.falha}</p>}
              {!equipamentoDoInventario && <>
              {localizadoPorPatrimonio && !itemPorPatrimonio && <p role="status">Este patrimônio pertence a outro grupo. Volte à escolha de atendimento para trocar o grupo.</p>}
              <div className="field">
                <label htmlFor="manutencao-busca-tombamento">Número de Patrimônio</label>
                <input id="manutencao-busca-tombamento" placeholder="Digite o número completo da etiqueta" maxLength={200} value={form.buscaTombamento}
                  onChange={(e) => { setBuscaManual(false); filtrarEquipamentos({ buscaTombamento: e.target.value }); }} />
              </div>
              {chavePatrimonio && !resultadoPatrimonio && <p role="status">Buscando patrimônio na unidade…</p>}
              {resultadoPatrimonio?.falha && <p role="alert">Não foi possível consultar o patrimônio.</p>}
              {resultadoPatrimonio?.item === null && <p role="status">Nenhum equipamento ativo com esse patrimônio na unidade.</p>}
              {!itemPorPatrimonio && <button className="btn btn-outline" type="button"
                aria-expanded={buscaManual} aria-controls="manutencao-busca-manual" onClick={() => {
                  if (!buscaManual && numeroPatrimonio) filtrarEquipamentos({ buscaTombamento: '' });
                  setBuscaManual(!buscaManual);
                }}>
                {buscaManual ? 'Recolher Busca por Setor e Categoria' : 'Buscar por Setor e Categoria'}
              </button>}
              <div id="manutencao-busca-manual" hidden={!buscaManual}>
                {buscaManual && <>
                  {setoresDaUnidade.length > 0 && <div className="field">
                    <label htmlFor="manutencao-setor-equipamento">Setor do Equipamento</label>
                    <select id="manutencao-setor-equipamento" value={form.setorEquipamentoId}
                      onChange={(e) => filtrarEquipamentos({ setorEquipamentoId: e.target.value, categoriaEquipamentoId: '', tipoEquipamentoManutencaoId: '' })}>
                      <option value="">Todos os Setores da Unidade</option>
                      {setoresDaUnidade.map((setor) => <option key={setor.id} value={setor.id}>{setor.nome}</option>)}
                    </select>
                    {form.setorEquipamentoId && !equipamentosDoSetor.length &&
                      <small role="status">Nenhum equipamento ativo cadastrado neste setor.</small>}
                  </div>}
                  {!numeroPatrimonio && categoriasDaUnidade.length > 0 && <div className="field manutencao-categoria-campo">
                    <label htmlFor="manutencao-categoria">Categoria do Equipamento</label>
                    <select id="manutencao-categoria" value={form.categoriaEquipamentoId}
                      onChange={(e) => filtrarEquipamentos({ categoriaEquipamentoId: e.target.value, tipoEquipamentoManutencaoId: '' })}>
                      <option value="">Selecione a Categoria</option>
                      {categoriasDaUnidade.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                    </select>
                    {categoriaEscolhida && <small className="manutencao-categoria-nota">
                      {categoriaEscolhida.descricao && `${categoriaEscolhida.descricao} `}Exemplos: {categoriaEscolhida.exemplos}.
                    </small>}
                    <button className="btn btn-outline manutencao-categoria-consultar" type="button"
                      onClick={() => dialogoCategorias.current?.showModal()}>Consultar Categorias</button>
                    <dialog ref={dialogoCategorias} className="manutencao-categorias-dialogo"
                      aria-labelledby="manutencao-categorias-titulo">
                      <div className="historico-cabecalho">
                        <h3 id="manutencao-categorias-titulo">Categorias da Unidade</h3>
                        <button type="button" className="btn btn-outline" onClick={() => dialogoCategorias.current?.close()}>Fechar</button>
                      </div>
                      <ul>
                        {explicacoesCategorias.map((categoria) => <li key={categoria.id}>
                          <button type="button" onClick={() => {
                            filtrarEquipamentos({ categoriaEquipamentoId: categoria.id, tipoEquipamentoManutencaoId: '' });
                            dialogoCategorias.current?.close();
                          }}>
                            <strong>{categoria.nome}</strong>
                            <span>{categoria.descricao && `${categoria.descricao} `}Exemplos: {categoria.exemplos}.</span>
                          </button>
                        </li>)}
                      </ul>
                    </dialog>
                  </div>}
                  {!numeroPatrimonio && form.categoriaEquipamentoId && tiposDaCategoria.length > 1 && <div className="field">
                    <label htmlFor="manutencao-tipo-equipamento">Tipo de Equipamento</label>
                    <select id="manutencao-tipo-equipamento" value={form.tipoEquipamentoManutencaoId}
                      onChange={(e) => filtrarEquipamentos({ tipoEquipamentoManutencaoId: e.target.value })}>
                      <option value="">Todos os Tipos</option>
                      {(['EQUIPAMENTO', 'PERIFERICO'] as const).map((grupo) => {
                        const tipos = tiposDaCategoria.filter((tipo) => (tipo.grupoChamado ?? 'EQUIPAMENTO') === grupo);
                        return tipos.length > 0 && <optgroup key={grupo} label={grupo === 'PERIFERICO' ? 'Periféricos' : 'Equipamentos'}>
                          {tipos.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
                        </optgroup>;
                      })}
                    </select>
                  </div>}
                  <div className="field">
                    <label htmlFor="manutencao-equipamento">Equipamento *</label>
                    <select
                      id="manutencao-equipamento"
                      disabled={!equipamentosParaManutencao.length}
                      value={equipamentoSelecionado?.id ?? ''}
                      onChange={(e) => setForm({ ...form, equipamentoManutencaoId: e.target.value })}
                      required
                    >
                      <option value="">{!numeroPatrimonio && !categoriaId && !itemVindoDaFicha ? 'Selecione Primeiro a Categoria' : 'Selecione o Equipamento'}</option>
                      {equipamentosParaManutencao.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {eq.tipoEquipamento.nome} — {eq.tombamento}
                        </option>
                      ))}
                    </select>
                  </div>
                  {chaveConsulta && !resultadoCategoria && <p role="status">Buscando equipamentos da unidade…</p>}
                  {resultadoCategoria?.falha && <p role="alert">Não foi possível buscar os equipamentos. Selecione novamente a categoria.</p>}
                  {!numeroPatrimonio && resultadoCategoria?.itens && !equipamentosParaManutencao.length && <p role="status">Nenhum equipamento encontrado nesta seleção.</p>}
                </>}
              </div>
              </>}
              {equipamentoSelecionado && <dl className="equipamento-dados" aria-label="Dados do equipamento encontrado">
                <div><dt>Equipamento</dt><dd>{equipamentoSelecionado.tipoEquipamento.nome}</dd></div>
                <div><dt>Patrimônio</dt><dd>{equipamentoSelecionado.tombamento}</dd></div>
                {equipamentoSelecionado.descricao && equipamentoSelecionado.descricao !== equipamentoSelecionado.tipoEquipamento.nome &&
                  <div><dt>Descrição</dt><dd>{equipamentoSelecionado.descricao}</dd></div>}
                <div><dt>Categoria</dt><dd>{equipamentoSelecionado.tipoEquipamento.categoria?.nome ?? 'Sem categoria cadastrada'}</dd></div>
                <div><dt>Unidade</dt><dd>{equipamentoSelecionado.unidade.nome}</dd></div>
                <div><dt>Setor</dt><dd>{equipamentoSelecionado.setor?.nome ?? 'Sem setor cadastrado'}</dd></div>
                <div><dt>Conservação</dt><dd>{ROTULO_ESTADO[equipamentoSelecionado.estadoConservacao] ?? 'Não informada'}</dd></div>
                {equipamentoSelecionado.nomenclaturaEpublica &&
                  <div><dt>Nomenclatura EPública</dt><dd>{equipamentoSelecionado.nomenclaturaEpublica}</dd></div>}
              </dl>}
              <div className="field">
                <label className="checkbox-linha interruptor-linha" htmlFor="manutencao-item-na-unidade">
                  <input
                    id="manutencao-item-na-unidade"
                    type="checkbox"
                    role="switch"
                    checked={itemNaUnidade}
                    onChange={(e) => setItemNaUnidade(e.target.checked)}
                  />
                  <span>O item está na minha unidade{unidadeHistorico ? `: ${unidadeHistorico}` : ''}</span>
                </label>
              </div>
              {equipamentoSelecionado && categoriaEquipamento && <h3>
                {categoriaEquipamento.nome} · {subtituloEquipamento} · {equipamentoSelecionado.tipoEquipamento.nome}
              </h3>}
              {perguntasEquipamento.length > 0 && <fieldset>
                <legend>Perguntas da Categoria</legend>
                {perguntasEquipamento.map((pergunta, indice) => <div className="field" key={pergunta}>
                  <label htmlFor={`manutencao-equipamento-pergunta-${indice}`}>{pergunta}</label>
                  <input id={`manutencao-equipamento-pergunta-${indice}`} maxLength={500}
                    value={Object.hasOwn(respostasEquipamento, pergunta) ? respostasEquipamento[pergunta] : ''}
                    onChange={(e) => setRespostasPorEquipamento((atuais) => ({
                      ...atuais, [idEquipamentoSelecionado]: { ...atuais[idEquipamentoSelecionado], [pergunta]: e.target.value },
                    }))} />
                </div>)}
              </fieldset>}
              <div className="field">
                <label htmlFor="manutencao-problema">{opcaoEquipamento && opcaoEquipamento.id !== 'CORRETIVA' ? 'Descrição do Serviço' : 'Descrição do Problema'} *</label>
                <textarea
                  id="manutencao-problema"
                  placeholder={opcaoEquipamento?.id === 'INSTALACAO' ? 'Informe o local de instalação e a infraestrutura disponível.'
                    : opcaoEquipamento?.id === 'DESINSTALACAO' ? 'Informe o local atual, o motivo da retirada e o destino, se conhecido.' : undefined}
                  rows={3}
                  value={form.descricaoProblema}
                  onChange={(e) => setForm({ ...form, descricaoProblema: e.target.value })}
                  required
                />
              </div>
              <CampoFotos id="equipamento-fotos" fotos={fotosCivil} onFotos={setFotosCivil} rotulo="Fotos do Equipamento *" />
            </div>
          )}

          {tipo === 'MANUTENCAO_CIVIL' && (
            <CamposManutencaoCivil
              setores={setoresDaUnidade}
              categorias={categoriasCivisDisponiveis}
              categoriaFixa={formularioPlaca}
              tituloSecao={comunicadoLayout ? 'Dados da Alteração Solicitada' : undefined}
              rotuloCategoria={comunicadoLayout ? 'Categoria da Alteração' : undefined}
              rotuloFotos={comunicadoLayout ? `Fotos do Ambiente${entupimento ? '' : ' *'}` : undefined}
              rotuloDescricao={comunicadoLayout ? 'Descrição da Alteração Solicitada' : solicitaPlaca ? 'Dados da Placa'
                : opcaoCivil?.id === 'VISTORIA' ? 'Motivo da Vistoria' : undefined}
              exemploDescricao={infraestrutura?.ajuda ?? (opcaoCivil?.id === 'PLACAS' ? 'Informe o texto da placa, a quantidade e a sala ou setor.'
                : opcaoCivil?.id === 'VISTORIA' ? 'Informe o que precisa ser avaliado e por quê.'
                : comunicadoLayout ? 'Descreva a alteração pedida no SEI e o ambiente envolvido.' : undefined)}
              abertos={solicitaPlaca || prestadorId || prioridade || infraestrutura || (opcaoCivil && opcaoCivil.id !== 'CORRETIVA') ? [] : abertos}
              acrescentarEm={acrescentarEm}
              onAcrescentar={setAcrescentarEm}
              valor={form}
              onChange={(v) => {
                setForm({ ...form, ...v });
                if (v.categoriaCivilId !== form.categoriaCivilId) setItemContratoId('');
              }}
              fotos={fotosCivil}
              onFotos={setFotosCivil}
              fotoObrigatoria={!entupimento}
            />
          )}

          {solicitaPlaca && !categoriaPlaca && categoriasCivis.length > 0 &&
            <p role="alert">A categoria Confecção de Placas precisa estar ativa no cadastro de manutenção civil.</p>}
          {solicitaPlaca && <CamposPlaca dados={placa} alterar={setPlaca} vila={vilaPlaca}
            consultando={consultandoPlaca} falha={Boolean(unidadeManutencao && !consultandoPlaca && !vilaPlaca)}
          />}
          {solicitaPlaca && placa.solicitarNome && form.setorIds.length !== 1 &&
            <p role="status">Selecione um único setor cadastrado para solicitar a alteração do nome.</p>}

          {tipo === 'CESSAO_USO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Ceder</div>
              <div className="field itens-alinhado">
                <label htmlFor="cessao-entidade">Entidade Externa *</label>
                <input
                  id="cessao-entidade"
                  placeholder="Ex: Hospital Regional (outro município)"
                  value={form.entidadeExternaNome}
                  onChange={(e) => setForm({ ...form, entidadeExternaNome: e.target.value })}
                  required
                />
              </div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span>Nº de patrimônio</span>
                  <span />
                </div>
                {form.itensCessao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectTipoEquipamento
                        label="Item"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        idsExcluidos={idsEmUso('itensCessao', 'tipoEquipamentoId', i)}
                        onChange={(id) => editarItem('itensCessao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Nº de patrimônio">
                      <input
                        aria-label="Nº de patrimônio"
                        value={item.numeroPatrimonio}
                        onChange={(e) => editarItem('itensCessao', i, { numeroPatrimonio: e.target.value })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensCessao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensCessao', { tipoEquipamentoId: '', numeroPatrimonio: '' })}
            </div>
          )}
          </div>

          {tipo !== 'SUBSTITUICAO' && tipo !== 'MANUTENCAO' && tipo !== 'MANUTENCAO_CIVIL' && (
          <div className="form-coluna">
          <div className="form-secao">
            <div className="form-secao-titulo">
              Justificativa e Anexos
            </div>
            <div className="field">
              <label htmlFor="justificativa">Justificativa *</label>
              <textarea
                id="justificativa"
                rows={3}
                maxLength={JUSTIFICATIVA_MAX}
                placeholder="Explique o motivo da solicitação..."
                value={form.justificativa}
                onChange={(e) => setForm({ ...form, justificativa: e.target.value })}
                required
              />
              <div className="campo-contador">
                {form.justificativa.length}/{JUSTIFICATIVA_MAX} caracteres
              </div>
            </div>
            <div className="field">
              <span className="campo-rotulo">{exigeClassificacao && exigenciaLegal ? 'Anexo Obrigatório' : 'Anexo'}</span>
              {exigeClassificacao && exigenciaLegal && !anexoComprovante &&
                <small role="status">Anexe a notificação sanitária ou a determinação judicial para enviar.</small>}
              <CampoAnexo
                arquivo={anexo}
                preview={previewAnexo}
                onSelecionar={(arquivo) => {
                  setAnexo(arquivo);
                  setPreviewAnexo(arquivo.type === 'application/pdf' ? null : URL.createObjectURL(arquivo));
                }}
                onRemover={() => {
                  setAnexo(null);
                  setPreviewAnexo(null);
                }}
              />
            </div>
          </div>
          </div>
          )}
          </div>
          {(tipo === 'SUBSTITUICAO' || tipo === 'RECOLHA' || tipo === 'EMPRESTIMO' || tipo === 'MANUTENCAO') && <ItemAusente />}
          </>
        )}
        </form>
      </div>}
    </section>
  );
}
