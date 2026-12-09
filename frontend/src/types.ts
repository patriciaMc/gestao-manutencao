import type { ClassificacaoPatrimonial } from './utils/triagemPatrimonial';
export type TipoItemPreco = 'SERVICO' | 'MATERIAL' | 'COMPOSICAO';

export type Perfil = 'OPERADOR' | 'UNIDADE' | 'GALPAO' | 'TERCEIRIZADA' | 'SEM_ACESSO';

export type EstadoConservacao = 'OTIMO' | 'BOM' | 'REGULAR' | 'RUIM' | 'PESSIMO';
export type StatusEquipamento = 'ATIVO' | 'EM_MANUTENCAO' | 'EMPRESTADO' | 'BAIXADO' | 'CEDIDO';
export type MotivoBaixa = 'LEILAO' | 'EXTRAVIO' | 'ROUBO' | 'SUBSTITUICAO' | 'OUTRO';

export type TipoConta =
  | 'SAP' | 'GESTOR' | 'ADMINISTRADOR' | 'TECNICO' | 'APOIO' | 'COORDENACAO'
  | 'TRIAGEM_CIVIL' | 'TRIAGEM_EQUIPAMENTOS' | 'GESTOR_MANUTENCAO'
  | 'GESTOR_PATRIMONIO' | 'TRIAGEM_PATRIMONIO' | 'ADMINISTRATIVO' | 'ADMINISTRATIVO_PATRIMONIO' | 'ADMINISTRATIVO_CIVIL' | 'ADMINISTRATIVO_EQUIPAMENTOS' | 'DESENVOLVEDOR' | 'PROJETOS_PBA'
  | 'PRESTADOR_CIVIL' | 'PRESTADOR_EQUIPAMENTOS';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  matricula: string;
  numeroUsuarioPrefeitura?: string | null;
  setorId?: string | null;
  funcao?: string | null;
  usuarioSei?: string | null;
  perfil: Perfil;
  tipoConta?: TipoConta | null;
  ipFixo?: string | null;
  unidadeId: string | null;
  unidadeNome?: string | null;
  // Perfil Terceirizada: o prestador de serviço que o usuário representa
  prestadorId?: string | null;
  prestadorNome?: string | null;
  // Só no perfil OPERADOR: o que ele pode fazer
  permissoes?: string[];
  ativo?: boolean;
  // Conta de teste: só estas aparecem no "Entrar como"
  usuarioTeste?: boolean;
}

export type TipoUnidade =
  | 'UBSF'
  | 'UPA'
  | 'PA'
  | 'FARMACIA'
  | 'SERVICO_ESPECIAL'
  | 'SERVICO_VIGILANCIA'
  | 'UNIDADE_ADMINISTRATIVA'
  | 'GALPAO'
  | 'OUTRO';

export type ComplexidadeUnidade = 'BAIXA' | 'MEDIA' | 'ALTA' | 'APOIO';

export interface RegrasCronograma {
  dias: number[];
  periodo: 'LIVRE' | 'MANHA' | 'TARDE' | 'INTEGRAL';
  abastecimento: boolean;
}

export interface PredioCompartilhado {
  id: string;
  nome: string;
  distrito: string | null;
  endereco: string | null;
}

export interface Unidade {
  distrito?: string | null;
  predio?: string | null;
  unidadePrincipalId?: string | null;
  unidadePrincipal?: { id: string; nome: string } | null;
  predioCompartilhado?: PredioCompartilhado | null;
  predioCompartilhadoId?: string | null;
  localizacao?: { latitude: number; longitude: number } | null;
  localizacaoFicticia?: boolean;
  regrasCronograma?: RegrasCronograma;
  regrasPorCronograma?: Record<string, RegrasCronograma>;
  id: string;
  nome: string;
  tipo: TipoUnidade;
  complexidade?: ComplexidadeUnidade | null;
  endereco?: string | null;
  emailBase?: string | null;
  responsavelId?: string | null;
  responsavel?: { id: string; nome: string } | null;
  ativo: boolean;
}

export interface TipoEquipamento {
  nomesAlternativos?: string[];
  grupoChamado?: 'EQUIPAMENTO' | 'PERIFERICO';
  id: string;
  codigo: string;
  nome: string;
  descricao?: string | null;
  imagemUrl?: string | null;
  preco?: string | null;
  permitePreventiva?: boolean;
  permiteCorretiva?: boolean;
  requerHidraulica?: boolean;
  requerEletrica?: boolean;
  requerRede?: boolean;
  requerDrenoNovo?: boolean;
  categoriaId: string;
  categoria?: { nome: string };
  quantidadeEquipamentos?: number;
}

export interface Categoria {
  perguntasChamado?: string[];
  id: string;
  nome: string;
  descricao?: string | null;
  cor?: string | null;
  tipos: TipoEquipamento[];
}

export interface Movimentacao {
  id: string;
  tipo: string;
  descricao: string;
  criadoEm: string;
  unidadeOrigem?: { nome: string } | null;
  unidadeDestino?: { nome: string } | null;
  usuario?: { nome: string } | null;
}

type BemRelacionado = { id: string; tombamento: string; descricao: string };

export type EquipamentoChamado = Pick<Equipamento, 'id' | 'tombamento' | 'descricao' | 'estadoConservacao' | 'nomenclaturaEpublica' | 'unidade' | 'setor'> & {
  tipoEquipamento: TipoEquipamento & { categoria?: { nome: string; perguntasChamado?: string[] } };
};

export interface Equipamento {
  nomenclaturaEpublica?: string | null;
  setor?: { id: string; nome: string } | null;
  id: string;
  tombamento: string;
  descricao: string;
  estadoConservacao: EstadoConservacao;
  status: StatusEquipamento;
  motivoBaixa?: MotivoBaixa | null;
  emendaParlamentar: boolean;
  dataAquisicao: string | null;
  valorAquisicao?: string | number | null;
  observacoes: string | null;
  tipoEquipamento: TipoEquipamento & { categoria?: { nome: string } };
  unidade: { id: string; nome: string };
  unidadeTemporaria?: { id: string; nome: string } | null;
  movimentacoes?: Movimentacao[];
  fluxoPatrimonial?: {
    origem: { id: string; numero: number; status: string; anterior: BemRelacionado | null } | null;
    substituicoes: Array<{ id: string; numero: number; status: string; manutencaoOrigemId: string | null; itensGerados: BemRelacionado[] }>;
    instalacoesLayout: Array<{ id: string; titulo: string; concluidaEm: string | null; modalidade: TipoManutencao | null }>;
  } | null;
  manutencoes?: Array<{
    id: string;
    numero?: number;
    titulo?: string | null;
    laudoBaixa?: string | null;
    status: string;
    descricaoProblema: string;
    custoFinal: string | null;
    orcamentoValor: string | null;
    criadoEm: string;
    dataConclusao: string | null;
  }>;
}

export type TipoManutencao = 'EQUIPAMENTO' | 'CIVIL';
export type PrioridadeCivil = 'BAIXA' | 'MEDIA' | 'CRITICA';

export type TipoPergunta = 'OPCOES' | 'TEXTO';

export interface PerguntaCategoria {
  id: string;
  texto: string;
  tipo: TipoPergunta;
  opcoes: string[];
  obrigatoria: boolean;
  ordem: number;
  ativo: boolean;
}

// Categoria do chamado civil, cadastrada em Configurações, com as perguntas feitas na abertura
export interface CategoriaCivil {
  significado?: string | null;
  id: string;
  nome: string;
  ativo: boolean;
  ordem: number;
  perguntas: PerguntaCategoria[];
  _count?: { manutencoes: number };
}

export interface RespostaChamado {
  id: string;
  perguntaTexto: string;
  resposta: string;
  ordem: number;
}

// Outro problema da mesma categoria acrescentado ao chamado
export interface ProblemaExtra {
  id: string;
  descricao: string;
  fotos: string[];
  criadoEm: string;
  criadoPor: { nome: string };
}

// Chamado civil em aberto da mesma categoria, mostrado na abertura
export interface ChamadoAberto {
  id: string;
  numero: number;
  titulo: string | null;
  status: StatusManutencao;
  abertoPorContestacao?: boolean;
  localAfetado: string | null;
  criadoEm: string;
  aceitaProblemas: boolean;
}

export interface LinhaRelatorio {
  origemPreco?: 'SINAPI' | 'ORCAMENTO' | 'LICITACAO' | null;
  bdiPercentual?: string | null;
  id: string;
  tipo: TipoItemPreco;
  descricao: string;
  unidadeMedida: string | null;
  quantidade: string;
  // Preço final: o da tabela SINAPI já com o desconto do item de contrato
  valorUnitario: string;
  codigoSinapi?: string | null;
  precoSinapi?: string | null;
  descontoPercentual?: string | null;
  criadoEm: string;
}

export interface Setor {
  pbaOficialId?: string | null;
  nomePbaPendente?: boolean;
  id: string;
  nome: string;
  ativo: boolean;
  unidadeId: string;
  unidade: { id: string; nome: string };
  _count?: { manutencoes: number };
}

export type RegimeMedicao = 'ATUAL' | 'SINAPI_SC_ANUAL' | 'ITENS_LICITADOS' | 'ORCAMENTOS';

export interface ItemSinapi {
  categoriaCivil?: { id: string; nome: string } | null;
  tabelaPreco?: { origem: 'SINAPI' | 'ORCAMENTO' | 'LICITACAO'; nome: string } | null;
  id: string;
  codigo: string;
  descricao: string;
  unidade: string;
  tipo: TipoItemPreco;
  preco: string;
  referencia: string;
}

export type StatusManutencao =
  | 'PENDENTE_APROVACAO'
  | 'AGUARDANDO_AVALIACAO_TECNICA'
  | 'AGUARDANDO_VISTORIA'
  | 'AVALIADO'
  | 'NEGADA'
  | 'ENCERRADA'
  | 'AGUARDANDO_ORCAMENTO'
  | 'ORCAMENTO_REGISTRADO'
  | 'AGUARDANDO_EXECUCAO'
  | 'EM_EXECUCAO'
  | 'EXECUTADO'
  | 'AGUARDANDO_RETORNO'
  | 'AGUARDANDO_MEDICAO'
  | 'REENCAMINHAMENTO_SOLICITADO'
  | 'BLOQUEADO'
  | 'CONCLUIDA'
  | 'BAIXADO';

// Uma etapa da trajetória do caso (cadeia de atendimentos ligados por reencaminhamento)
export interface EtapaDoCaso {
  id: string;
  numero: number;
  tipo: TipoManutencao;
  titulo: string | null;
  status: StatusManutencao;
  abertoPorContestacao?: boolean;
  criadoEm: string;
  dataConclusao: string | null;
  motivoReencaminhamento: string | null;
  reencaminhadoDeId: string | null;
  atual: boolean;
  // Sem acesso (prestador de outro contrato), a etapa aparece só como informação
  acessivel: boolean;
  prestador: string | null;
  baixa: { id: string; numero: number; status: string } | null;
}

export interface EventoManutencao {
  textoConfirmacao?: string;
  textoAnotacao?: string;
  id: string;
  acao: string;
  criadoEm: string;
  usuario: string | null;
  perfil?: string;
}

export interface Manutencao {
  adequacaoPlaca?: { mudouLayout: 'SIM' | 'NAO' | 'NAO_SEI'; placaAntiga: 'SIM' | 'NAO' | 'NAO_SEI'; nomeSolicitado: string | null } | null;
  programacoesPreventivas?: {
    id: string; tipo?: 'PREVENTIVA' | 'ALTERACAO_LAYOUT'; setoresLayout?: string[];
    servicosLayout?: string[]; processoSei?: string | null;
  }[];
  semCoberturaContrato?: boolean;
  id: string;
  numero: number;
  tipo: TipoManutencao;
  // Nome dado a quem abre o pedido (opcional; sem ele vale o nome do equipamento)
  titulo?: string | null;
  status: StatusManutencao;
  // Manutenção civil: local, tipo de problema, fotos protegidas e andamento da conferência
  localAfetado?: string | null;
  categoriaCivil?: { id: string; nome: string } | null;
  categoriaCivilId?: string | null;
  respostas?: RespostaChamado[];
  problemasExtras?: ProblemaExtra[];
  fotos?: string[];
  parecerTecnico?: string | null;
  orientacoesTerceirizada?: string | null;
  // Setores afetados (um ou mais)
  setores?: Array<{ setor: { id: string; nome: string } }>;
  tipoEncerramento?: 'ENCERRADO' | 'DUPLICADO' | 'UNIFICADO' | null;
  motivoEncerramento?: string | null;
  chamadoOriginal?: { id: string; numero: number; titulo: string | null } | null;
  motivoAjuste?: string | null;
  contestacaoUnidade?: string | null;
  conferidoMedicaoEm?: string | null;
  valorMedicaoAprovado?: string | null;
  // Reencaminhamento: motivo escrito por quem atendia e a confirmação do Administrador
  motivoReencaminhamento?: string | null;
  reencaminhamentoConfirmadoEm?: string | null;
  reencaminhadoDeId?: string | null;
  abertoPorContestacao?: boolean;
  casoId?: string | null;
  linhasRelatorio?: LinhaRelatorio[];
  descricaoProblema: string;
  prioridadeCivil?: PrioridadeCivil | null;
  infraestruturaBemId?: string | null;
  tombamentoReferencia?: string | null;
  slaEquipamentoVenceEm?: string | null;
  slaCivilIniciadoEm?: string | null;
  slaCivilVenceEm?: string | null;
  // Só os chamados antigos têm justificativa; a abertura atual não pede mais
  justificativa?: string | null;
  motivoNegacao: string | null;
  motivoBloqueio?: string | null;
  ordemServico?: OrdemServico | null;
  medicaoPrestadorEmitida?: boolean;
  instrucoesOrcamento?: string | null;
  rodadaOrcamento?: number;
  motivoRejeicaoOrcamento?: string | null;
  cotacaoAprovadaId?: string | null;
  dispensaOrcamentoMotivo?: string | null;
  cotacoes?: CotacaoOrcamento[];
  informacoesSolicitadas?: string | null;
  parecerVistoria?: string | null;
  vistoriaAgendadaEm?: string | null;
  aguardandoRetornoEm?: string | null;
  resolvidoAutomaticamenteEm?: string | null;
  orcamentoValor: string | null;
  orcamentoDescricao: string | null;
  laudoBaixa: string | null;
  confirmadoUnidade: boolean;
  confirmadoGestor: boolean;
  custoFinal: string | null;
  criadoEm: string;
  dataConclusao: string | null;
  // Nulo na manutenção civil
  equipamento: {
    id: string;
    tombamento: string;
    descricao: string;
    tipoEquipamentoId?: string;
    tipoEquipamento?: { nome: string; categoriaId?: string; categoria?: { nome: string }; permitePreventiva?: boolean; permiteCorretiva?: boolean; preco?: string | null };
  } | null;
  unidade: { id: string; nome: string; tipo?: TipoUnidade };
  solicitanteRegistro?: {
    id: string; nome: string; perfil: string; origem: string; unidadeId?: string | null; unidadeNome?: string | null;
    unidadeRepresentada?: { id: string; nome: string };
  } | null;
  solicitante: { id?: string; nome: string; perfil?: string; unidade?: { nome:string } | null };
  contrato?: { id: string; numero: string; prestadorId?: string; prestador: { nome: string } } | null;
  contratoItem?: { id: string; valor: string; descontoPercentual?: string; servico: { nome: string; exigeOrcamentoPrevio?: boolean } } | null;
}

export type TipoSolicitacao = 'SUBSTITUICAO' | 'AMPLIACAO' | 'CESSAO_USO' | 'EMPRESTIMO' | 'RECOLHA';

export type StatusSolicitacao =
  | 'PENDENTE_APROVACAO'
  | 'NEGADA'
  | 'APROVADA'
  | 'APROVADA_AGUARDANDO_ATA'
  | 'AGUARDANDO_SAIDA'
  | 'AGUARDANDO_RECEBIMENTO'
  | 'AGUARDANDO_RETORNO'
  | 'AGUARDANDO_ENTREGA'
  | 'CONCLUIDA'
  | 'CANCELADA'
  | 'EXPIRADA'
  | 'RESERVADO'
  | 'AGUARDANDO_DISPONIBILIDADE'
  | 'AGUARDANDO_VALIDACAO';

export interface EventoSolicitacao {
  id: string;
  acao: string;
  criadoEm: string;
  usuario: string | null;
  recebimentoOk?: boolean;
}

export interface Solicitacao extends ClassificacaoPatrimonial {
  processoSei?: string | null;
  layoutProjetoId?: string | null;
  programacaoLayoutId?: string | null;
  layoutProjeto?: { titulo: string } | null;
  programacaoLayout?: { titulo: string } | null;
  motivoExcecaoLayout?: string | null;
  id: string;
  numero: number;
  // Nome dado a quem abre o pedido (opcional; sem ele vale o nome do item)
  titulo?: string | null;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  justificativa: string;
  motivoNegacao: string | null;
  quantidade: number | null;
  origemRecurso: 'REGULAR' | 'EMENDA_PARLAMENTAR' | null;
  anexoUrl?: string | null;
  entidadeExternaNome?: string | null;
  numerosPatrimonio?: string[];
  dataRetornoPrevista: string | null;
  automatica: boolean;
  criadoEm: string;
  valorVinculado: string | null;
  unidadeOrigem: { id: string; nome: string };
  unidadeDestino?: { id: string; nome: string; tipo?: TipoUnidade } | null;
  equipamento?: {
    id: string;
    tombamento: string;
    descricao: string;
    tipoEquipamento?: { nome: string };
  } | null;
  tipoEquipamento?: { id: string; nome: string; codigo: string } | null;
  ata?: { id: string; numero: string } | null;
  criadoPor?: { nome: string } | null;
  disponivelParaReserva?: boolean;
  numeroPedidoBranet?: string | null;
  pedidoEntregaRegistradoEm?: string | null;
  prioridade?: number | null;
  recebimentoOk?: boolean | null;
  observacaoRecebimento?: string | null;
  itensGerados?: Array<{ id: string; tombamento: string; descricao: string }>;
}

export interface Ata {
  modalidade?: 'CIVIL' | 'EQUIPAMENTO' | null;
  processoSei?: string | null;
  prestadorId?: string | null;
  prestador?: { id: string; nome: string } | null;
  id: string;
  numero: string;
  fornecedor: string;
  descricao: string;
  valorTotal: string;
  saldo: string;
  vencimento: string;
  unidadeEspecifica?: { id: string; nome: string } | null;
  ativo: boolean;
}

export interface EstoqueItem {
  id: string;
  quantidade: number;
  // Calculado (não incrementado manualmente) — soma das solicitações
  // Reservado/Aguardando Entrega/Aguardando Validação desse tipo, agregada
  // entre todos os galpões (a reserva não fica presa a um galpão específico)
  reservado: number;
  ultimaEntradaEm: string | null;
  tipoEquipamento: TipoEquipamento & { categoria?: { nome: string; cor: string | null } };
  unidade: { id: string; nome: string };
}

export interface EstoqueAguardandoItem {
  tipoEquipamento: TipoEquipamento & { categoria?: { nome: string; cor: string | null } };
  quantidade: number;
  solicitacoes: number;
  aguardandoDesde: string | null;
}

export interface ResumoItem {
  itemNome: string;
  entregue: number;
  pendente: number;
  demandaQuantidade: number;
  demandaValor: number;
}

export interface MovimentacaoEstoque {
  id: string;
  tipo: 'ENTRADA' | 'SAIDA';
  quantidade: number;
  atualizadoNoBranet: boolean;
  criadoEm: string;
  estoque: { tipoEquipamento: { nome: string; codigo: string } };
  unidadeDestino: { id: string; nome: string } | null;
  usuario: { id: string; nome: string } | null;
}

export interface Alerta {
  tipo: string;
  severidade: 'AVISO' | 'CRITICO';
  mensagem: string;
  contagem: number;
  href: string;
}

export interface AvisoUsuario {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  href: string | null;
  solicitacaoId: string | null;
  manutencaoId: string | null;
  lidaEm: string | null;
  criadoEm: string;
}

export interface ListaAvisos {
  itens: AvisoUsuario[];
  total: number;
}

export interface VisaoGeralTipo {
  // Manutenção entra como mais um "tipo" ao lado dos de solicitação
  tipo: TipoSolicitacao | 'MANUTENCAO';
  emAndamento: number;
  concluida: number;
  negadaCancelada: number;
}

export interface RankingUnidadeTipo {
  unidadeId: string;
  unidade: string;
  SUBSTITUICAO: number;
  AMPLIACAO: number;
  EMPRESTIMO: number;
  RECOLHA: number;
  MANUTENCAO: number;
}

export interface EmprestimoRelatorio {
  id: string;
  numero: number;
  titulo: string | null;
  equipamento: string | null;
  tombamento: string | null;
  unidadeOrigem: string;
  unidadeDestino: string | null;
  dataRetornoPrevista: string | null;
  status: StatusSolicitacao;
  atrasado: boolean;
  criadoEm: string;
}

export interface RelatorioEmprestimos {
  total: number;
  emAndamento: number;
  concluida: number;
  negadaCancelada: number;
  percentualAtraso: number;
  itens: EmprestimoRelatorio[];
}

export interface CessaoRelatorio {
  id: string;
  numero: number;
  titulo: string | null;
  entidadeExternaNome: string | null;
  tipoEquipamento: string | null;
  numerosPatrimonio: string[];
  preco: number | null;
  unidadeOrigem: string;
  status: StatusSolicitacao;
  numeroPedidoBranet: string | null;
  dataConclusao: string | null;
  criadoEm: string;
}

export interface RelatorioCessoes {
  total: number;
  concluida: number;
  aguardandoBranet: number;
  valorTotal: number;
  itens: CessaoRelatorio[];
}

export type StatusContrato = 'ATIVO' | 'RENOVACAO_PENDENTE' | 'EXPIRADO';

export interface ContratoItem {
  somenteCobertura?: boolean;
  categoriaManual?: string | null;
  tipoEquipamentoManual?: string | null;
  tipoEquipamentoId?: string | null;
  tipoEquipamento?: { id: string; nome: string } | null;
  preventiva?: boolean | null;
  corretiva?: boolean | null;
  forneceMateriais?: boolean | null;
  modalidade?: TipoManutencao | null;
  categoriaCivilId?: string | null;
  categoriaEquipamentoId?: string | null;
  categoriaCivil?: { id: string; nome: string } | null;
  categoriaEquipamento?: { id: string; nome: string } | null;
  id: string;
  servicoId: string;
  valor: string;
  // Desconto da proposta sobre a tabela SINAPI, em %
  descontoPercentual: string;
  // Valor do item menos o já comprometido pelas manutenções vinculadas
  saldo: number | null;
  servico: { id: string; nome: string; escopo?: string; exigeAvaliacaoTecnica?: boolean; exigeOrcamentoPrevio?: boolean };
}

export interface Contrato {
  regraSinapi?: string;
  orientacaoSinapi?: string | null;
  escopoServicos?: string[];
  processoSei?: string | null;
  id: string;
  numero: string;
  prestadorId: string;
  prestador: { id: string; nome: string };
  objeto: string;
  saldoGlobal?: boolean;
  saldoDisponivelGlobal?: number | null;
  // Valor global informado ou soma dos itens
  valorTotal: string | null;
  status: StatusContrato;
  itens: ContratoItem[];
  vigenciaInicio: string;
  vigenciaFim: string;
  ativo: boolean;
}

export interface PrestadorServico {
  categoriasCivisIds?: string[];
  categoriasEquipamentosIds?: string[];
  manutencaoPredial?: boolean | null;
  id: string;
  nome: string;
  cnpj: string | null;
  telefone: string | null;
  email: string | null;
  _count: { contratos: number; atas?: number };
}

export interface ServicoContrato {
  id: string;
  nome: string;
  descricao: string | null;
  exigeAvaliacaoTecnica: boolean;
  exigeOrcamentoPrevio: boolean;
  _count: { itens: number };
}

export interface MensagemChat {
  id: string;
  texto: string;
  criadoEm: string;
  autor: { id: string; nome: string; perfil: Perfil };
}

export interface ConversaResumo {
  canalPrestador?: boolean;
  setor?: string;
  contexto: 'solicitacao' | 'manutencao';
  id: string;
  numero: number;
  titulo?: string | null;
  tipoSolicitacao: string | null;
  item: string | null;
  unidade: string | null;
  ultimaEm: string;
  ultimoTexto: string;
  ultimoAutor: string;
  ultimoAutorPerfil?: Perfil;
  emAcompanhamento?: boolean;
  // Mensagens de outras pessoas ainda não lidas por quem está logado
  naoLidas: number;
}

export interface ChamadoParecido {
  id: string;
  numero: number;
  titulo: string | null;
  status: StatusManutencao;
  abertoPorContestacao?: boolean;
  localAfetado: string | null;
  criadoEm: string;
}

export type SituacaoManutencao = 'EM_ANDAMENTO' | 'CONCLUIDA' | 'NEGADA' | 'BAIXADO';

export interface ManutencaoRelatorio {
  unidadeId?: string;
  id: string;
  numero: number;
  titulo: string | null;
  status: StatusManutencao;
  abertoPorContestacao?: boolean;
  tipo: TipoManutencao;
  equipamento: string;
  tombamento: string | null;
  setor?: string | null;
  categoria?: string | null;
  tipoItem?: string | null;
  slaVenceEm?: string | null;
  unidade: string;
  prestador: string | null;
  contrato: string | null;
  orcamento: number | null;
  custoFinal: number | null;
  // Orçamento a partir de 50% do preço de referência do item: reparo não sugerido
  naoSugerida: boolean;
  criadoEm: string;
  dataConclusao: string | null;
}

export interface RelatorioManutencoes {
  total: number;
  // A soma considerou só os registros mais recentes (limite do servidor)
  truncado: boolean;
  emAndamento: number;
  concluidas: number;
  negadas: number;
  baixadas: number;
  custoTotal: number;
  tempoMedioDias: number | null;
  orcamentosAltos: number;
  porMes: Array<{ mes: string; quantidade: number; custo: number }>;
  porPrestador: Array<{ prestadorId: string; prestador: string; quantidade: number; custo: number }>;
  porItem: Array<{ tipoEquipamentoId: string; nome: string; quantidade: number; custo: number }>;
  itensTotal: number;
  itens: ManutencaoRelatorio[];
}

export interface DocumentoOS {
  id: string;
  tipo: 'OS_ASSINADA' | 'RELATORIO' | 'LAUDO_LIMPEZA' | 'MEDICAO_LIMPEZA';
  arquivo: string;
  enviadoEm: string;
  recusadoEm: string | null;
  motivoRecusa: string | null;
}

// Ordem de serviço do chamado civil (uma por chamado), com a execução e os documentos enviados depois
export interface OrdemServico {
  id: string;
  numero: number;
  equipe: string;
  dataPrevista: string;
  escopo: string;
  anotacaoEquipe?: string | null;
  geradaEm: string;
  entradaEm: string | null;
  saidaEm: string | null;
  resultado: 'TOTAL' | 'PARCIAL' | null;
  observacaoExecucao: string | null;
  relatorioExecucao?: string | null;
  executadaEm: string | null;
  documentos: DocumentoOS[];
}

// Um dos PDFs do orçamento prévio do chamado civil (cada envio do prestador é uma rodada)
export interface CotacaoOrcamento {
  id: string;
  rodada: number;
  arquivo: string;
  enviadoEm: string;
}

export type StatusRelato = 'ABERTO' | 'EM_ANALISE' | 'RESOLVIDO';

export interface RelatoProblema {
  id: string;
  perfil: Perfil;
  tela: string;
  esperado: string | null;
  aconteceu: string;
  navegador: string | null;
  anexos: string[];
  status: StatusRelato;
  criadoEm: string;
  atualizadoEm: string;
  usuario: { id: string; nome: string; email: string };
}
