export function mesesDepois(iso: string, meses: number) {
  const data = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(+data) || data.toISOString().slice(0, 10) !== iso) return null;
  const proxima = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + meses, 1));
  const fimDoMes = new Date(Date.UTC(proxima.getUTCFullYear(), proxima.getUTCMonth() + 1, 0)).getUTCDate();
  proxima.setUTCDate(Math.min(data.getUTCDate(), fimDoMes));
  return proxima.toISOString().slice(0, 10);
}

export const seisMesesDepois = (iso: string) => mesesDepois(iso, 6);

export function proximoDiaPermitido(iso: string, dias: number[], calendario: Record<string, string[]>) {
  const data = new Date(`${iso}T00:00:00Z`);
  for (let tentativa = 0; tentativa < 14; tentativa++, data.setUTCDate(data.getUTCDate() + 1)) {
    const dia = data.toISOString().slice(0, 10);
    const feriados = calendario[dia.slice(0, 4)];
    if (!feriados?.length) return null;
    if (!feriados.includes(dia) && (!dias.length || dias.includes(data.getUTCDay()))) return dia;
  }
  return null;
}
