export const AMBIENTES_PATRIMONIAIS = {
  REDE_FRIO: 'Sala de vacina / Rede de frio',
  EMERGENCIA: 'Emergência / Procedimentos',
  CONSULTORIO: 'Consultório / Triagem / Recepção',
  FARMACIA: 'Farmácia',
  ADMINISTRATIVO: 'Administrativo / Apoio',
};

export const IMPACTOS_PATRIMONIAIS = {
  PARALISA: 'Paralisa serviço essencial (único equipamento na unidade)',
  REDUZ: 'Reduz capacidade de atendimento (há outro operando)',
  SEM_IMPACTO: 'Sem impacto assistencial imediato (rotina / administrativo)',
};

export const FINALIDADES_PATRIMONIAIS = { INAUGURACAO: 'Inauguração', REFORMA: 'Reforma' };

export type ClassificacaoPatrimonial = {
  ambienteUso?: keyof typeof AMBIENTES_PATRIMONIAIS | null;
  impactoAtendimento?: keyof typeof IMPACTOS_PATRIMONIAIS | null;
  finalidadePatrimonial?: keyof typeof FINALIDADES_PATRIMONIAIS | null;
  prioridadeTriagem?: number | null;
  documentoExigenciaUrl?: string | null;
};

export const ORIENTACAO_TRIAGEM: Record<number, string> = {
  1: 'Atendimento via reserva técnica · 24–48 h',
  2: 'Próxima rota logística · 5–7 dias úteis',
  3: 'Fila ordinária · agrupada por distrito',
};
