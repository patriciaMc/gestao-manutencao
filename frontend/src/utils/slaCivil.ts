export const TOLERANCIA_SLA_CIVIL_MINUTOS = 30;

export function limiteComToleranciaCivil(prazo: string) {
  return Date.parse(prazo) + TOLERANCIA_SLA_CIVIL_MINUTOS * 60_000;
}
