export type TipoInstrumento = 'contratos' | 'atas';
export type Aba = 'itens' | 'empenhos' | 'notas' | 'certificacoes';
export type Linha = { linha?: number; campos: Record<string, string> };
export type Dados = Record<Aba, Linha[]> & { observacoes: string };
export type Versao = { versao: number; arquivo: string | null; criadoEm: string; autorNome?: string | null };
export type Registro = Versao & { dados: Dados };
export type Instrumento = {
  id: string; numero: string; fornecedor: string; processoSei: string | null; inicio: string | null;
  fim: string | null; valorOficial: string | null; saldoOficial: string | null; situacao: string;
};

export const VAZIO: Dados = { itens: [], empenhos: [], notas: [], certificacoes: [], observacoes: '' };
export const ABAS: Record<Aba, string> = {
  itens: 'Itens do Instrumento', empenhos: 'Itens de Empenho', notas: 'Notas Fiscais', certificacoes: 'Certificação',
};

interface Coluna {
  chave: string;
  rotulo: string;
  excel?: string;
  tipo: 'texto' | 'quantidade' | 'valor';
}

function coluna(chave: string, rotulo: string, excel?: string, tipo: Coluna['tipo'] = 'texto'): Coluna {
  return { chave, rotulo, excel, tipo };
}

export const COLUNAS: Record<Aba, Coluna[]> = {
  itens: [
    coluna('periodo', 'Período', 'A'), coluna('vigencia', 'Vigência Registrada'),
    coluna('lote', 'Lote', 'B'), coluna('item', 'Item', 'C'), coluna('descricao', 'Material ou Serviço', 'D'),
    coluna('unidade', 'Unidade de Medida', 'E'), coluna('quantidade', 'Qtd. Licitada', 'F', 'quantidade'),
    coluna('unitario', 'Valor Unitário', 'G', 'valor'), coluna('total', 'Valor Total', 'H', 'valor'),
    coluna('resumo', 'Resumo do Item', 'I'), coluna('qtdAnulada', 'Qtd. Anulada', 'J', 'quantidade'),
    coluna('anulado', 'Valor Anulado', 'K', 'valor'), coluna('qtdEmpenhada', 'Qtd. Empenhada', 'L', 'quantidade'),
    coluna('empenhado', 'Valor Empenhado', 'M', 'valor'), coluna('qtdAEmpenhar', 'Qtd. a Empenhar', 'N', 'quantidade'),
    coluna('aEmpenhar', 'Saldo a Empenhar', 'O', 'valor'),
  ],
  empenhos: [
    coluna('periodo', 'Período', 'A'), coluna('dotacao', 'Dotação', 'B'), coluna('numero', 'Número do Empenho', 'C'),
    coluna('item', 'Item', 'D'), coluna('descricao', 'Descrição', 'E'), coluna('unitario', 'Valor Unitário', 'F', 'valor'),
    coluna('quantidade', 'Qtd. Empenhada', 'G', 'quantidade'), coluna('total', 'Valor Empenhado', 'H', 'valor'),
    coluna('qtdAnulada', 'Qtd. Anulada', 'J', 'quantidade'), coluna('anulado', 'Valor Anulado', 'K', 'valor'),
    coluna('qtdUtilizada', 'Qtd. Utilizada', 'M', 'quantidade'), coluna('utilizado', 'Valor Utilizado', 'N', 'valor'),
    coluna('qtdSaldo', 'Qtd. em Saldo', 'P', 'quantidade'), coluna('saldo', 'Saldo do Empenho', 'Q', 'valor'),
  ],
  notas: [
    coluna('empenho', 'Empenho', 'A'), coluna('item', 'Item', 'B'), coluna('nota', 'Número da Nota', 'C'),
    coluna('quantidade', 'Quantidade', 'D', 'quantidade'), coluna('unitario', 'Valor Unitário', 'E', 'valor'),
    coluna('total', 'Valor Total', 'F', 'valor'), coluna('observacao', 'Observação', 'G'),
    coluna('novoValor', 'Novo Valor', 'H', 'valor'), coluna('diferenca', 'Diferença', 'I', 'valor'),
  ],
  certificacoes: [
    coluna('unidade', 'Unidade', 'A'), coluna('descricao', 'Serviço', 'B'), coluna('mes', 'Mês', 'C'), coluna('ano', 'Ano', 'D'),
    coluna('total', 'Valor por Unidade', 'E', 'valor'), coluna('pecas', 'Valor das Peças', 'F', 'valor'),
    coluna('horasMontagem', 'Horas de Montagem', 'G', 'quantidade'), coluna('unitarioMontagem', 'Valor da Hora de Montagem', 'H', 'valor'),
    coluna('totalMontagem', 'Total de Montagem', 'I', 'valor'), coluna('horasReparos', 'Horas de Reparos', 'J', 'quantidade'),
    coluna('unitarioReparos', 'Valor da Hora de Reparos', 'K', 'valor'), coluna('totalReparos', 'Total de Reparos', 'L', 'valor'),
  ],
};

export const OBRIGATORIO: Record<Aba, string[]> = {
  itens: ['item'], empenhos: ['numero', 'item'], notas: ['empenho', 'item', 'nota'], certificacoes: ['unidade'],
};

export const COLUNAS_RESUMO: Record<Aba, string[]> = {
  itens: ['periodo', 'item', 'descricao', 'quantidade', 'unitario', 'total', 'aEmpenhar'],
  empenhos: ['dotacao', 'numero', 'item', 'total', 'anulado', 'utilizado', 'saldo'],
  notas: ['empenho', 'item', 'nota', 'quantidade', 'total', 'observacao'],
  certificacoes: ['unidade', 'descricao', 'mes', 'ano', 'total'],
};

export function normalizarDecimal(valor: string, excel = false): string | undefined {
  let texto = valor.trim();
  if (!texto) return undefined;
  if (excel && /[eE]/.test(texto)) {
    const numero = Number(texto);
    if (!Number.isFinite(numero)) return undefined;
    texto = numero.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 6 });
  }
  if (texto.includes(',')) {
    const partes = texto.split(',');
    const grupos = partes[0].split('.');
    if (partes.length !== 2 || !/^\d{1,6}$/.test(partes[1])) return undefined;
    if (grupos.length > 1 && (!/^-?\d{1,3}$/.test(grupos[0]) || grupos.slice(1).some(g => !/^\d{3}$/.test(g)))) return undefined;
    texto = grupos.join('') + '.' + partes[1];
  }
  const partes = texto.split('.');
  if (!/^-?\d{1,12}$/.test(partes[0]) || partes.length > 2 || (partes.length === 2 && !/^\d{1,6}$/.test(partes[1]))) return undefined;
  return texto;
}

const ESCALA = 1_000_000n;
function decimal6(valor: string | undefined) {
  if (!valor) return null;
  const [inteiro, fracao = ''] = valor.replace('-', '').split('.');
  const absoluto = BigInt(inteiro) * ESCALA + BigInt(fracao.padEnd(6, '0'));
  return valor.startsWith('-') ? -absoluto : absoluto;
}

function arredondar(valor: bigint, divisor: bigint): bigint {
  return valor < 0n ? -arredondar(-valor, divisor) : (valor + divisor / 2n) / divisor;
}

export function centavos(valor: string | undefined) {
  const numero = decimal6(valor);
  return numero === null ? null : arredondar(numero, ESCALA / 100n);
}

function produto(qtd: string | undefined, unitario: string | undefined) {
  const a = decimal6(qtd);
  const b = decimal6(unitario);
  return a === null || b === null ? null : arredondar(a * b, ESCALA * ESCALA / 100n);
}

export function reais(valor: bigint | null) {
  if (valor === null) return '—';
  const absoluto = valor < 0n ? -valor : valor;
  const fracao = (absoluto % 100n).toString().padStart(2, '0');
  return `${valor < 0n ? '−' : ''}R$ ${(absoluto / 100n).toLocaleString('pt-BR')},${fracao}`;
}

function chaveVinculo(...partes: Array<string | undefined>) {
  return JSON.stringify(partes.map(parte => parte?.trim().toLocaleUpperCase('pt-BR') ?? ''));
}

function acumular<T extends string>(mapa: Map<string, Record<T, bigint>>, chave: string, valores: Record<T, bigint>) {
  const atual = mapa.get(chave);
  if (!atual) {
    mapa.set(chave, valores);
    return;
  }
  for (const campo of Object.keys(valores) as T[]) atual[campo] += valores[campo];
}

export function calcularMonitoramento(dados: Dados) {
  const chavesItens = new Map<string, number>();
  for (const { campos } of dados.itens) {
    const chave = chaveVinculo(campos.periodo, campos.item);
    chavesItens.set(chave, (chavesItens.get(chave) ?? 0) + 1);
  }
  const chavesEmpenho = new Map<string, number>();
  for (const { campos } of dados.empenhos) {
    const chave = chaveVinculo(campos.numero, campos.item);
    chavesEmpenho.set(chave, (chavesEmpenho.get(chave) ?? 0) + 1);
  }
  const notasPorEmpenho = new Map<string, { utilizado: bigint; anulado: bigint }>();
  const notas = dados.notas.map(({ campos: c }) => {
    const total = produto(c.quantidade, c.unitario) ?? centavos(c.total);
    const efetivo = centavos(c.novoValor) ?? total ?? 0n;
    const anulacao = /^anula[cç][aã]o$/i.test(c.nota);
    acumular(notasPorEmpenho, chaveVinculo(c.empenho, c.item), {
      utilizado: anulacao ? 0n : efetivo,
      anulado: anulacao ? efetivo : 0n,
    });
    return { total };
  });

  const empenhosPorItem = new Map<string, { empenhado: bigint; anulado: bigint }>();
  const empenhos = dados.empenhos.map(({ campos: c }) => {
    const total = produto(c.quantidade, c.unitario) ?? centavos(c.total);
    const chave = chaveVinculo(c.numero, c.item);
    const vinculo = chavesEmpenho.get(chave) === 1 ? notasPorEmpenho.get(chave) : undefined;
    const anulado = produto(c.qtdAnulada, c.unitario) ?? centavos(c.anulado) ?? vinculo?.anulado ?? null;
    const utilizado = vinculo?.utilizado ?? centavos(c.utilizado) ?? produto(c.qtdUtilizada, c.unitario);
    const saldo = total === null ? centavos(c.saldo) : total - (anulado ?? 0n) - (utilizado ?? 0n);
    acumular(empenhosPorItem, chaveVinculo(c.periodo, c.item), { empenhado: total ?? 0n, anulado: anulado ?? 0n });
    return { total, anulado, utilizado, saldo };
  });

  const itens = dados.itens.map(({ campos: c }) => {
    const total = produto(c.quantidade, c.unitario) ?? centavos(c.total);
    const chave = chaveVinculo(c.periodo, c.item);
    const vinculo = chavesItens.get(chave) === 1 ? empenhosPorItem.get(chave) : undefined;
    const empenhado = vinculo?.empenhado ?? centavos(c.empenhado);
    const anulado = vinculo?.anulado ?? centavos(c.anulado);
    const aEmpenhar = total === null ? centavos(c.aEmpenhar) : total + (anulado ?? 0n) - (empenhado ?? 0n);
    return { total, empenhado, anulado, aEmpenhar };
  });

  const certificacoes = dados.certificacoes.map(({ campos: c }) => {
    const montagem = produto(c.horasMontagem, c.unitarioMontagem) ?? centavos(c.totalMontagem);
    const reparos = produto(c.horasReparos, c.unitarioReparos) ?? centavos(c.totalReparos);
    const pecas = centavos(c.pecas);
    const total = [montagem, reparos, pecas].some(valor => valor !== null)
      ? (montagem ?? 0n) + (reparos ?? 0n) + (pecas ?? 0n) : centavos(c.total);
    return { total, totalMontagem: montagem, totalReparos: reparos };
  });
  const vinculosParaConferir = [...notasPorEmpenho.keys()].filter(chave => chavesEmpenho.get(chave) !== 1).length;
  const itensParaConferir = [...empenhosPorItem.keys()].filter(chave => chavesItens.get(chave) !== 1).length;
  return { itens, empenhos, notas, certificacoes, vinculosParaConferir, itensParaConferir };
}
