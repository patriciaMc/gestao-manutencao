import type { ComplexidadeUnidade } from '../types';

export function formatarData(data: string | Date | null | undefined) {
  if (!data) return '—';
  return new Date(data).toLocaleDateString('pt-BR');
}

export function formatarDataHora(data: string | Date | null | undefined) {
  if (!data) return '—';
  return new Date(data).toLocaleString('pt-BR');
}

export function formatarMoeda(valor: number | string | null | undefined) {
  if (valor === null || valor === undefined || valor === '') return '—';
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const conectivos = new Set('um uma uns umas a à às as ao aos com da das de do dos e em entre na nas no nos o os ou para pela pelas pelo pelos por sem sob sobre'.split(' '));

export function capitalizarPalavras(texto: string) {
  return texto.replace(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu, (palavra, posicao: number) => {
    const minuscula = palavra.toLocaleLowerCase('pt-BR');
    if (posicao > 0 && texto.slice(0, posicao).trim() && conectivos.has(minuscula) && palavra !== 'OS') return minuscula;
    return palavra.charAt(0).toLocaleUpperCase('pt-BR') + palavra.slice(1);
  });
}

export const ROTULO_ESTADO: Record<string, string> = {
  OTIMO: 'Ótimo',
  BOM: 'Bom',
  REGULAR: 'Regular',
  RUIM: 'Ruim',
  PESSIMO: 'Péssimo',
};

export const ROTULO_STATUS_EQUIPAMENTO: Record<string, string> = {
  ATIVO: 'Ativo',
  EM_MANUTENCAO: 'Em Manutenção',
  EMPRESTADO: 'Emprestado',
  BAIXADO: 'Baixado',
  CEDIDO: 'Cedido (externo)',
};

export const ROTULO_COMPLEXIDADE_UNIDADE: Record<ComplexidadeUnidade, string> = {
  BAIXA: 'Baixa complexidade',
  MEDIA: 'Média complexidade',
  ALTA: 'Alta complexidade',
  APOIO: 'Apoio',
};

export const ROTULO_TIPO_UNIDADE: Record<string, string> = {
  UBSF: 'UBSF',
  UPA: 'UPA',
  PA: 'PA',
  FARMACIA: 'Farmácia',
  SERVICO_ESPECIAL: 'Serviço Especial',
  SERVICO_VIGILANCIA: 'Serviço de Vigilância',
  UNIDADE_ADMINISTRATIVA: 'Unidade Administrativa',
  GALPAO: 'Galpão',
  OUTRO: 'Outro',
};

export const ROTULO_STATUS_MANUTENCAO: Record<string, string> = {
  PENDENTE_APROVACAO: 'Novo',
  // Pseudo-status: o chamado aberto pela contestação da Unidade, enquanto espera a triagem (ver statusManutencaoExibido)
  CONTESTADO: 'Contestado',
  AGUARDANDO_AVALIACAO_TECNICA: 'Aguardando Avaliação Técnica',
  AGUARDANDO_VISTORIA: 'Aguardando Vistoria',
  AVALIADO: 'Avaliado, a encaminhar',
  NEGADA: 'Negada',
  ENCERRADA: 'Encerrada',
  AGUARDANDO_ORCAMENTO: 'Aguardando Orçamento',
  ORCAMENTO_REGISTRADO: 'Orçamento Registrado',
  AGUARDANDO_EXECUCAO: 'Aguardando Execução',
  EM_EXECUCAO: 'Em Andamento',
  EXECUTADO: 'Executado',
  AGUARDANDO_RETORNO: 'Aguardando Retorno',
  AGUARDANDO_MEDICAO: 'Aguardando Medição',
  REENCAMINHAMENTO_SOLICITADO: 'Reencaminhamento Solicitado',
  BLOQUEADO: 'Bloqueado',
  CONCLUIDA: 'Concluída',
  BAIXADO: 'Baixado',
};

// APROVADA, APROVADA_AGUARDANDO_ATA e CANCELADA ficaram no enum do banco só
// por compatibilidade (evitar migration destrutiva) — nenhum fluxo atual
// atribui esses status a uma solicitação, então saíram daqui pra não aparecer
// como opção morta no filtro (feedback 20/08).
export const ROTULO_STATUS_SOLICITACAO: Record<string, string> = {
  PENDENTE_APROVACAO: 'Pendente Aprovação',
  NEGADA: 'Negada',
  AGUARDANDO_SAIDA: 'Aguardando Saída',
  AGUARDANDO_RECEBIMENTO: 'Aguardando Recebimento',
  AGUARDANDO_RETORNO: 'Aguardando Retorno',
  AGUARDANDO_ENTREGA: 'Aguardando Entrega',
  CONCLUIDA: 'Concluída',
  EXPIRADA: 'Expirada (SLA)',
  RESERVADO: 'Reservado',
  AGUARDANDO_DISPONIBILIDADE: 'Aguardando Disponibilidade',
  AGUARDANDO_VALIDACAO: 'Aguardando Validação',
};

export const ROTULO_TIPO_SOLICITACAO: Record<string, string> = {
  SUBSTITUICAO: 'Substituição',
  AMPLIACAO: 'Ampliação',
  CESSAO_USO: 'Cessão de Uso',
  EMPRESTIMO: 'Empréstimo',
  RECOLHA: 'Recolhimento',
  // Manutenção é tratada como mais um tipo de solicitação nas telas, mas segue o próprio fluxo (MAN-0001)
  MANUTENCAO: 'Manutenção',
};

export const ROTULO_PERFIL: Record<string, string> = {
  OPERADOR: 'Operador',
  UNIDADE: 'Unidade de Atendimento',
  GALPAO: 'Galpão',
  TERCEIRIZADA: 'Terceiros',
  SEM_ACESSO: 'Sem Acesso',
};

export const ROTULO_MOVIMENTACAO: Record<string, string> = {
  CADASTRO: 'Cadastro',
  IMPORTACAO_CSV: 'Importação CSV',
  ENVIO_MANUTENCAO: 'Envio para manutenção',
  RETORNO_MANUTENCAO: 'Retorno de manutenção',
  BAIXA: 'Baixa',
  CESSAO_USO: 'Cessão de uso',
  EMPRESTIMO: 'Empréstimo',
  DEVOLUCAO_EMPRESTIMO: 'Devolução de empréstimo',
  RECOLHA: 'Recolhimento',
  DESPACHO_GALPAO: 'Despacho do galpão',
  RECEBIMENTO_GALPAO: 'Recebimento no galpão',
  ATUALIZACAO_CADASTRO: 'Atualização de cadastro',
};

// Código legível da requisição (SOL-0012 / MAN-0007), usado para referenciá-la em conversas e relatos.
export const codigoSolicitacao = (numero: number) => `SOL-${String(numero).padStart(4, '0')}`;
export const codigoManutencao = (numero: number) => `MAN-${String(numero).padStart(4, '0')}`;

/** Status mostrado de um chamado: o que nasceu da contestação da Unidade aparece como "Contestado" até a triagem decidir. */
export function statusManutencaoExibido(m: { status: string; abertoPorContestacao?: boolean; programacoesPreventivas?: unknown[] }) {
  const valor = m.status === 'PENDENTE_APROVACAO' && m.abertoPorContestacao ? 'CONTESTADO' : m.status;
  const preventiva = Boolean(m.programacoesPreventivas?.length);
  const texto = preventiva && valor === 'AGUARDANDO_AVALIACAO_TECNICA' ? 'Estudo de preventiva'
    : preventiva && valor === 'PENDENTE_APROVACAO' ? 'Preventiva agendada' : ROTULO_STATUS_MANUTENCAO[valor];
  return { valor, texto };
}
