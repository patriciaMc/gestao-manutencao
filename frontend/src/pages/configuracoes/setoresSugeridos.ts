const comuns = ['Recepção', 'Sala de espera', 'Farmácia', 'Sala de procedimentos', 'Almoxarifado', 'Expurgo', 'Sala de utilidades'];

export const setoresSugeridos = {
  UBSF: [...comuns, 'Consultório médico', 'Consultório de enfermagem', 'Consultório odontológico',
    'Sala de vacinação', 'Sala de curativos', 'Sala de coleta', 'Sala de atividades coletivas'],
  UPA: [...comuns, 'Classificação de risco', 'Consultório de pronto atendimento', 'Sala vermelha',
    'Observação adulta', 'Observação pediátrica', 'Sala de medicação', 'Sala de isolamento', 'Raio X'],
} as const;

export function normalizarNomeSetor(nome: string) {
  return nome.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}
