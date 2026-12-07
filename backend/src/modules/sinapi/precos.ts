import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';

export const hojeCivil = () => new Date(`${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())}T00:00:00Z`);

export async function tabelasParaChamado(contratoId: string | null | undefined) {
  if (!contratoId) return null;
  const tabelas = await prisma.tabelaPrecoContrato.findMany({
    where: { contratoId, NOT: { nome: 'Catálogo de peças de equipamentos', dataBase: new Date('2000-01-01T00:00:00Z') } }, orderBy: [{ dataBase: 'desc' }, { criadoEm: 'desc' }],
    select: { id: true, origem: true, dataBase: true, validaAte: true, ativo: true },
  });
  if (!tabelas.length) return null;
  const hoje = hojeCivil();
  const vigentes = tabelas.filter((tabela) => tabela.ativo !== false && tabela.dataBase <= hoje && tabela.validaAte >= hoje);
  const competencia = vigentes.find((tabela) => tabela.origem === 'SINAPI')?.dataBase.getTime();
  return vigentes.filter((tabela) => tabela.origem === 'ORCAMENTO' || tabela.dataBase.getTime() === competencia)
    .map((tabela) => tabela.id);
}

export async function valoresDoItemCivil(itemId: string, contratoId: string | null | undefined, descontoLegado: number, categoriaCivilId?: string | null) {
  const item = await prisma.itemSinapi.findUnique({ where: { id: itemId }, include: { tabelaPreco: true } });
  if (!item || !item.ativo) throw new AppError('Item da tabela de preços não encontrado.', 404);
  const tabelas = await tabelasParaChamado(contratoId);
  if (tabelas ? !item.tabelaPrecoId || !tabelas.includes(item.tabelaPrecoId) : Boolean(item.tabelaPrecoId)) {
    throw new AppError('O item não pertence a uma tabela vigente deste contrato.', 422);
  }
  if (item.categoriaCivilId && item.categoriaCivilId !== categoriaCivilId) {
    throw new AppError('O item de preço não pertence à categoria civil deste chamado.', 422);
  }
  const contrato = contratoId ? await prisma.contrato.findUnique({ where: { id: contratoId }, select: { regraSinapi: true } }) : null;
  if (item.tabelaPreco?.origem !== 'ORCAMENTO') {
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
