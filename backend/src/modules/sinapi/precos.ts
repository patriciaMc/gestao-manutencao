import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import type { Prisma } from '@prisma/client';

export const hojeCivil = () => new Date(`${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())}T00:00:00Z`);

export const diaPreco = (data: Date) => new Date(`${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(data)}T00:00:00Z`);

export async function tabelasParaChamado(contratoId: string | null | undefined, execucao?: Date, db: Prisma.TransactionClient = prisma) {
  if (!contratoId) return null;
  const contrato = await db.contrato.findUnique({ where: { id: contratoId }, select: { regimeMedicao: true } });
  const regime = contrato?.regimeMedicao;
  const tabelas = await db.tabelaPrecoContrato.findMany({
    where: { contratoId, NOT: { nome: 'Catálogo de peças de equipamentos', dataBase: new Date('2000-01-01T00:00:00Z') } }, orderBy: [{ dataBase: 'desc' }, { criadoEm: 'desc' }],
    select: { id: true, nome: true, origem: true, dataBase: true, validaAte: true, ativo: true, localidade: true },
  });
  const licitado = regime === 'ITENS_LICITADOS';
  const anual = regime === 'SINAPI_SC_ANUAL';
  const somenteOrcamentos = regime === 'ORCAMENTOS';
  const aplicaveis = tabelas.filter(tabela => licitado ? tabela.origem === 'LICITACAO' : tabela.origem !== 'LICITACAO');
  if (!aplicaveis.length) return licitado || anual || somenteOrcamentos ? [] : null;
  const data = (licitado || anual) && execucao ? diaPreco(execucao) : hojeCivil();
  const diaDaExecucao = execucao ? diaPreco(execucao) : data;
  const vigentes = aplicaveis.filter(tabela => {
    const dia = tabela.origem === 'ORCAMENTO' ? diaDaExecucao : data;
    return tabela.ativo !== false && tabela.dataBase <= dia && tabela.validaAte >= dia;
  });
  if (licitado) {
    const porCodigo = new Map<string, string>();
    for (const tabela of vigentes) if (!porCodigo.has(tabela.nome)) porCodigo.set(tabela.nome, tabela.id);
    return [...porCodigo.values()];
  }
  if (somenteOrcamentos) return vigentes.filter(tabela => tabela.origem === 'ORCAMENTO').map(tabela => tabela.id);
  if (anual) {
    const sc = (local: string | null) => /(?:\bSC\b|Santa Catarina|Florian[oó]polis)/i.test(local ?? '');
    const referencia = vigentes.find(tabela => tabela.origem === 'SINAPI' && sc(tabela.localidade));
    return vigentes.filter(tabela => tabela.origem === 'ORCAMENTO' ||
      (sc(tabela.localidade) && tabela.dataBase.getTime() === referencia?.dataBase.getTime())).map(tabela => tabela.id);
  }
  const competencia = vigentes.find((tabela) => tabela.origem === 'SINAPI')?.dataBase.getTime();
  return vigentes.filter((tabela) => tabela.origem === 'ORCAMENTO' || tabela.dataBase.getTime() === competencia)
    .map((tabela) => tabela.id);
}

export async function valoresDoItemCivil(itemId: string, contratoId: string | null | undefined, descontoLegado: number, categoriaCivilId?: string | null,
  execucao?: Date, db: Prisma.TransactionClient = prisma) {
  const item = await db.itemSinapi.findUnique({ where: { id: itemId }, include: { tabelaPreco: true } });
  if (!item || !item.ativo) throw new AppError('Item da tabela de preços não encontrado.', 404);
  const tabelas = await tabelasParaChamado(contratoId, execucao, db);
  if (tabelas ? !item.tabelaPrecoId || !tabelas.includes(item.tabelaPrecoId) : Boolean(item.tabelaPrecoId)) {
    throw new AppError('O item não pertence a uma tabela vigente deste contrato.', 422);
  }
  if (item.categoriaCivilId && item.categoriaCivilId !== categoriaCivilId) {
    throw new AppError('O item de preço não pertence à categoria civil deste chamado.', 422);
  }
  const contrato = contratoId ? await db.contrato.findUnique({ where: { id: contratoId }, select: { regraSinapi: true } }) : null;
  if (!item.tabelaPreco || item.tabelaPreco.origem === 'SINAPI') {
    if (contrato?.regraSinapi === 'COMPOSICOES' && item.tipo !== 'COMPOSICAO') throw new AppError('Este contrato permite somente composições SINAPI.', 422);
    if (contrato?.regraSinapi === 'ITENS_SEPARADOS' && item.tipo === 'COMPOSICAO') throw new AppError('Este contrato permite somente itens separados, sem composições SINAPI.', 422);
  }
  const tabela = item.tabelaPreco;
  const precoBase = Number(item.preco);
  const desconto = tabela ? Number(tabela.descontoPercentual) : descontoLegado;
  const bdi = tabela ? Number(tabela.bdiPercentual) : 0;
  // Aplica desconto, arredonda em centavos e só então aplica o BDI, como na planilha.
  const descontado = Math.round(precoBase * (1 - desconto / 100) * 100) / 100;
  const valorUnitario = Math.round(descontado * (1 + bdi / 100) * 100) / 100;
  return { item, precoBase, desconto, valorUnitario };
}
