import { parse } from 'csv-parse/sync';
import type { TipoLinhaRelatorio } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';

export const itemPrecoSchema = z.object({
  codigo: z.string().trim().min(1).max(20),
  descricao: z.string().trim().min(1).max(1500),
  unidade: z.string().trim().min(1).max(20),
  categoria: z.string().trim().min(1).max(160).optional(),
  tipo: z.enum(['SERVICO', 'MATERIAL', 'COMPOSICAO']),
  preco: z.number().min(0).max(999_999_999.99),
});
export type ItemPreco = z.infer<typeof itemPrecoSchema>;

function chave(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

export function numeroPreco(valor: string) {
  const texto = valor.replace(/^\s*R\$\s*/, '').trim();
  if (texto.length > 32 || (!/^\d+(?:[.,]\d+)?$/.test(texto) && !/^\d{1,3}(?:\.\d{3})+,\d+$/.test(texto))) return NaN;
  return Number(texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto);
}

export function lerItensPreco(csv: Buffer | string, tipoPadrao?: TipoLinhaRelatorio): ItemPreco[] {
  const texto = typeof csv === 'string' ? csv : csv.toString('utf8');
  const primeira = texto.split(/\r?\n/, 1)[0];
  const delimitador = primeira.includes('\t') ? '\t' : primeira.includes(';') ? ';' : ',';
  let linhas: string[][];
  try {
    linhas = parse(texto, { delimiter: delimitador, bom: true, trim: true, skip_empty_lines: true, relax_column_count: true, relax_quotes: delimitador === '\t' });
  } catch {
    throw new AppError('Arquivo inválido. Use CSV ou texto tabulado com o cabeçalho da planilha.', 422);
  }
  const inicio = linhas.findIndex((linha) => ['codigo', 'codigo da composicao'].includes(chave(linha[0] ?? '')));
  if (inicio < 0) throw new AppError('O arquivo precisa conter o cabeçalho dos itens.', 422);
  const cabecalho = linhas[inicio].map(chave);
  const layoutPci = cabecalho[0] === 'codigo da composicao';
  const descricao = cabecalho.indexOf(layoutPci ? 'descricao da composicao' : 'descricao');
  const unidade = cabecalho.indexOf('unidade');
  const preco = cabecalho.indexOf(layoutPci ? 'custo total' : 'valor');
  const tipo = cabecalho.indexOf('tipo');
  const categoria = cabecalho.indexOf('categoria');
  if ([descricao, unidade, preco].includes(-1)) throw new AppError('Informe código, descrição, unidade e valor no arquivo.', 422);
  if (tipo < 0 && !tipoPadrao) throw new AppError('O arquivo não informa o tipo. Use um CSV com a coluna tipo ou selecione o tipo padrão.', 422);
  const itens: ItemPreco[] = [];
  const codigos = new Set<string>();
  for (const [indice, linha] of linhas.slice(inicio + 1).entries()) {
    if (layoutPci && /^orcamentos\b/.test(chave(linha[0] ?? ''))) break;
    if (!linha.some(Boolean)) continue;
    const tipoItem = (tipo >= 0 ? chave(linha[tipo] ?? '').toUpperCase() : '') || tipoPadrao;
    const item = itemPrecoSchema.safeParse({ codigo: linha[0], descricao: linha[descricao], unidade: linha[unidade],
      preco: numeroPreco(linha[preco] ?? ''), tipo: tipoItem,
      ...(categoria >= 0 && linha[categoria]?.trim() ? { categoria: linha[categoria] } : {}) });
    if (!item.success) throw new AppError(`Registro ${inicio + indice + 2} incompleto. Confira código, descrição, unidade, tipo e custo base.`, 422);
    const codigo = item.data.codigo.toUpperCase();
    if (codigos.has(codigo)) throw new AppError(`Código duplicado no arquivo: ${codigo}.`, 422);
    codigos.add(codigo);
    itens.push({ ...item.data, codigo });
    if (itens.length > 20000) throw new AppError('Importe até 20.000 itens por tabela.', 422);
  }
  if (!itens.length) throw new AppError('Nenhum item encontrado no arquivo.', 422);
  return itens;
}

export function calcularVigencia(origem: 'SINAPI' | 'ORCAMENTO', valor: string) {
  const formato = origem === 'SINAPI' ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/;
  if (!formato.test(valor)) throw new AppError('Informe a competência mensal ou a data de emissão.', 422);
  const iso = origem === 'SINAPI' ? `${valor}-01` : valor;
  const dataBase = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(dataBase.getTime()) || dataBase.toISOString().slice(0, 10) !== iso) {
    throw new AppError('Data de referência inválida.', 422);
  }
  const validaAte = new Date(dataBase);
  if (origem === 'SINAPI') validaAte.setUTCMonth(validaAte.getUTCMonth() + 13, 0);
  else validaAte.setUTCDate(validaAte.getUTCDate() + 90);
  return { dataBase, validaAte };
}


export function validarValidadeSinapi(valor: string, dataBase: Date) {
  const validade = new Date(`${valor}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(validade.getTime()) ||
      validade.toISOString().slice(0, 10) !== valor || validade < dataBase) {
    throw new AppError('Informe uma validade igual ou posterior ao início da competência SINAPI.', 422);
  }
  return validade;
}
