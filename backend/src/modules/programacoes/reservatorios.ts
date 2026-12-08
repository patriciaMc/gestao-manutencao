import { z } from 'zod';

export const tituloReservatorios = 'Limpeza de Reservatórios de Água';
export const periodoReservatorios = z.enum(['MANHA', 'TARDE', 'INTEGRAL']);
export type PeriodoReservatorios = z.infer<typeof periodoReservatorios>;
export const periodosReservatorios = { MANHA: 'manhã', TARDE: 'tarde', INTEGRAL: 'dia inteiro' } as const;

export const registroAnteriorReservatorios = z.object({
  data: z.iso.date(),
  periodo: periodoReservatorios.optional(),
});
const cicloSchema = z.object({
  periodo: periodoReservatorios,
  anterior: registroAnteriorReservatorios.optional(),
});

export const filtroCiclosReservatorios = {
  titulo: tituloReservatorios, tipo: 'PREVENTIVA', modalidade: 'CIVIL',
  chamadoPreventivaId: { not: null }, canceladaEm: null,
} as const;
export const camposCiclosReservatorios = {
  unidadeId: true, dataPrevista: true, cicloReservatorios: true, observacoes: true,
  chamadoPreventiva: { select: { id: true, numero: true, status: true } },
} as const;
export const ordemCiclosReservatorios = [{ dataPrevista: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }] as const;

export function lerCicloReservatorios(registro: { cicloReservatorios: unknown; observacoes: string | null }) {
  const estruturado = cicloSchema.safeParse(registro.cicloReservatorios);
  if (estruturado.success) return estruturado.data;
  // Os lotes antigos gravavam o turno no texto "Agendamento: DD/MM/AAAA (turno)".
  const turno = /^Agendamento: \d{2}\/\d{2}\/\d{4} \((manhã|tarde|dia inteiro)\)/m.exec(registro.observacoes ?? '')?.[1];
  const periodo = periodoReservatorios.options.find(chave => periodosReservatorios[chave] === turno);
  return { periodo, anterior: undefined };
}
