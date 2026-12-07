export const prefixoFeriados = 'cronogramas.feriados.';
const fixos = ['01-01', '03-09', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
const moveis = { '2026': ['04-03', '06-04'], '2027': ['03-26', '05-27'] };

export function calendarioCronogramas(registros: { chave: string; valor: string }[]) {
  const anos: Record<string, string[]> = Object.fromEntries(Object.entries(moveis).map(([ano, datas]) =>
    [ano, [...fixos, ...datas].sort().map((data) => `${ano}-${data}`)]));
  for (const { chave, valor } of registros) {
    anos[chave.slice(prefixoFeriados.length)] = JSON.parse(valor) as string[];
  }
  return anos;
}
