export type ReferenciaMedicao = { competencia: string; inicio: string; fechamento: string };
export type PeriodoMedicao = ReferenciaMedicao & { id: string; numero: number };

export const dataPeriodoMedicao = (data: string) => data.slice(0, 10).split('-').reverse().join('/');
export const mesMedicao = (competencia: string) => competencia.split('-').reverse().join('/');
export const intervaloMedicao = ({ inicio, fechamento }: ReferenciaMedicao) =>
  `${dataPeriodoMedicao(inicio)} a ${dataPeriodoMedicao(fechamento)}`;
