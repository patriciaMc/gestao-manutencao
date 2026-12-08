import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { camposBuscaInventario } from './equipamentos.service';

const POR_PAGINA = 15;
const unidadeOuSetor = { select: { id: true, nome: true } } as const;
const cadastro = {
  id: true, tombamento: true, descricao: true, nomenclaturaEpublica: true, estadoConservacao: true,
  unidade: unidadeOuSetor, setor: unidadeOuSetor,
  tipoEquipamento: { select: {
    id: true, codigo: true, nome: true, grupoChamado: true, categoriaId: true,
    categoria: { select: { nome: true, perguntasChamado: true } },
  } },
} satisfies Prisma.EquipamentoSelect;

function elegiveis(unidadeId?: string): Prisma.EquipamentoWhereInput {
  return {
    ...(unidadeId && { unidadeId }),
    status: 'ATIVO',
    unidadeTemporariaId: null,
    tipoEquipamento: { OR: [{ permiteCorretiva: true }, { permitePreventiva: true }] },
  };
}

export async function consultarEquipamentosChamado(unidadeId: string, filtros: {
  setorId?: string; categoriaId?: string; busca?: string; pagina: number;
}) {
  const base = elegiveis(unidadeId);
  const porSetor = { ...base, ...(filtros.setorId && { setorId: filtros.setorId === 'sem-setor' ? null : filtros.setorId }) };
  const termos = (filtros.busca ?? '').split(/\s+/).filter(Boolean);
  const where: Prisma.EquipamentoWhereInput = {
    ...porSetor,
    AND: [
      ...(filtros.categoriaId ? [{ tipoEquipamento: { categoriaId: filtros.categoriaId } }] : []),
      ...termos.map((termo): Prisma.EquipamentoWhereInput => ({
        OR: [
          ...camposBuscaInventario(termo),
          { setor: { nome: { contains: termo, mode: 'insensitive' } } },
          { tipoEquipamento: { categoria: { nome: { contains: termo, mode: 'insensitive' } } } },
          { tipoEquipamento: { codigo: { contains: termo, mode: 'insensitive' } } },
        ],
      })),
    ],
  };
  const [itens, total, setores, categorias, semSetor] = await Promise.all([
    prisma.equipamento.findMany({
      where, select: cadastro, orderBy: { tombamento: 'asc' }, skip: (filtros.pagina - 1) * POR_PAGINA, take: POR_PAGINA,
    }),
    prisma.equipamento.count({ where }),
    prisma.setor.findMany({
      where: { unidadeId, equipamentos: { some: base } }, select: { id: true, nome: true }, orderBy: { nome: 'asc' },
    }),
    prisma.categoria.findMany({
      where: { tipos: { some: { equipamentos: { some: porSetor } } } }, select: { id: true, nome: true }, orderBy: { nome: 'asc' },
    }),
    prisma.equipamento.findFirst({ where: { ...base, setorId: null }, select: { id: true } }),
  ]);
  return { itens, total, setores, categorias, semSetor: Boolean(semSetor), porPagina: POR_PAGINA };
}

export function carregarEquipamentoChamado(id: string, unidadeId?: string) {
  return prisma.equipamento.findFirst({ where: { ...elegiveis(unidadeId), id }, select: cadastro });
}
