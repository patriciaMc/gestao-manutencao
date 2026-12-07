import type { EventoManutencao } from '../types';

const ROTULO_EVENTO: Record<string, string> = {
  REMOVER_MEDICAO_ASSINADA: 'PDF da medição assinada removido',
  ATIVAR_PREVENTIVA_CIVIL: 'Preventiva civil ativada',
  MENSAGEM_UNIDADE_PREVENTIVA: 'Mensagem da unidade durante a preventiva',
  ABRIR_MANUTENCAO: 'Manutenção solicitada',
  ABRIR_MANUTENCAO_CIVIL: 'Chamado de manutenção civil aberto',
  AGUARDAR_PROVIDENCIAS: 'Chamado aguardando providências',
  CONCLUIR_AVALIACAO_TECNICA: 'Avaliação técnica concluída',
  EDITAR_AVALIACAO_TECNICA: 'Chamado corrigido na avaliação técnica',
  ENCERRAR_NA_AVALIACAO: 'Chamado encerrado na avaliação técnica',
  INCLUIR_MATERIAL_AVALIACAO: 'Item previsto na avaliação',
  REMOVER_MATERIAL_AVALIACAO: 'Item previsto removido',
  REJEITAR_ORCAMENTO: 'Orçamento recusado',
  INCLUIR_LINHA_RELATORIO: 'Serviço ou material incluído',
  REMOVER_LINHA_RELATORIO: 'Serviço ou material removido',
  REVISAR_ORCAMENTO: 'Revisão do orçamento solicitada',
  CONTESTAR_EXECUCAO: 'Execução contestada pela unidade',
  AUTORIZAR_MEDICAO: 'Medição autorizada',
  SOLICITAR_AVALIACAO_TECNICA: 'Avaliação técnica solicitada',
  AGENDAR_VISTORIA: 'Visita agendada',
  REGISTRAR_ANOTACAO_TECNICA: 'Anotação técnica registrada',
  COMPARTILHAR_ANOTACAO_TECNICA: 'Anotação compartilhada com a equipe técnica',
  ARQUIVAR_ANOTACAO_TECNICA: 'Anotação arquivada',
  DESARQUIVAR_ANOTACAO_TECNICA: 'Anotação desarquivada',
  PRIVAR_ANOTACAO_TECNICA: 'Compartilhamento de anotação revogado',
  APROVAR_MANUTENCAO: 'Manutenção aprovada',
  NEGAR_MANUTENCAO: 'Manutenção negada',
  TROCAR_ITEM_CONTRATO: 'Item de contrato alterado',
  REGISTRAR_ORCAMENTO: 'Orçamento registrado',
  APROVAR_ORCAMENTO: 'Orçamento aprovado',
  EMITIR_LAUDO_BAIXA: 'Laudo de baixa emitido',
  REGISTRAR_RETORNO_MANUTENCAO: 'Retorno do equipamento registrado',
  INICIAR_EXECUCAO: 'Execução iniciada pelo prestador',
  SOLICITAR_AJUSTES: 'Ajustes solicitados pelo administrador',
  CONCLUIR_MANUTENCAO: 'Manutenção concluída',
  SOLICITAR_REENCAMINHAMENTO: 'Reencaminhamento solicitado',
  CONFIRMAR_REENCAMINHAMENTO: 'Reencaminhamento confirmado pelo administrador',
  REENCAMINHAR_MANUTENCAO: 'Reencaminhado em um novo chamado',
  ABRIR_MANUTENCAO_REENCAMINHADA: 'Chamado aberto por reencaminhamento',
};

// Texto do evento no histórico; no civil, retorno/confirmação usam rótulos do fluxo de resolução.
export function rotuloEventoManutencao(evento: EventoManutencao, tipo?: 'EQUIPAMENTO' | 'CIVIL') {
  const civil = tipo === 'CIVIL';
  if (evento.acao === 'CONFIRMAR_RETORNO_MANUTENCAO') {
    if (civil) return 'Resolução confirmada pela unidade';
    return evento.perfil === 'UNIDADE'
      ? 'Retorno confirmado pela unidade'
      : 'Retorno confirmado pelo administrador';
  }
  if (civil && evento.acao === 'REGISTRAR_RETORNO_MANUTENCAO') {
    return 'Finalização do reparo registrada';
  }
  const conhecido = ROTULO_EVENTO[evento.acao];
  if (conhecido) return conhecido;
  const texto = evento.acao.toLowerCase().replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Como a manutenção é chamada nas listas e no detalhe: o título dado a ela ou, sem título, o nome do equipamento. */
type ComEquipamento = {
  localAfetado?: string | null;
  equipamento: { descricao: string; tipoEquipamento?: { nome: string } } | null;
};

export function tituloManutencao(m: ComEquipamento & { titulo?: string | null }) {
  return m.titulo?.trim() || nomeEquipamento(m);
}

/** Nome do equipamento; no chamado civil (sem equipamento) vale o local afetado. */
export function nomeEquipamento(m: ComEquipamento) {
  if (!m.equipamento) return m.localAfetado ?? 'Manutenção civil';
  return m.equipamento.tipoEquipamento?.nome ?? m.equipamento.descricao;
}

