import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { registrarAuditoria } from '../../services/auditoria.service';

export const entradaPublicacaoPreco = z.object({
  codigo: z.string().trim().min(1).max(20).transform(valor => valor.toUpperCase()),
  descricao: z.string().trim().min(2).max(1000),
  unidade: z.string().trim().min(1).max(20),
  preco: z.number().positive().max(1_000_000_000).multipleOf(0.01),
  dataPublicacao: z.iso.date(),
  referenciaSei: z.string().trim().min(3).max(160),
}).strict();

export async function publicarPrecoOrcamento(id: string, usuarioId: string, dados: z.infer<typeof entradaPublicacaoPreco>) {
  const dataBase = new Date(dados.dataPublicacao);
  const validaAte = new Date(dataBase);
  validaAte.setUTCDate(validaAte.getUTCDate() + 89);
  try {
    return await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM pesquisa_orcamento WHERE id = ${id} FOR UPDATE`;
      const pesquisa = await tx.pesquisaOrcamento.findUnique({ where: { id }, select: {
        manutencaoId: true, prestadorId: true, status: true, tabelaPublicadaId: true,
        manutencao: { select: { contrato: { select: { id: true, prestadorId: true } } } },
      } });
      if (!pesquisa) throw new AppError('Pesquisa de orçamento não encontrada.', 404);
      if (pesquisa.status !== 'APROVADO') throw new AppError('Aprove a pesquisa antes de publicar seu preço.', 422);
      if (pesquisa.tabelaPublicadaId) throw new AppError('Esta pesquisa já tem preço publicado.', 409);
      const contrato = pesquisa.manutencao.contrato;
      if (!contrato || contrato.prestadorId !== pesquisa.prestadorId) {
        throw new AppError('O chamado precisa estar vinculado ao contrato do prestador que enviou o orçamento.', 422);
      }
      await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${contrato.id} FOR UPDATE`;
      const duplicado = await tx.itemSinapi.findFirst({ where: {
        codigo: { equals: dados.codigo, mode: 'insensitive' },
        tabelaPreco: { contratoId: contrato.id, origem: 'ORCAMENTO', dataBase: { lte: validaAte }, validaAte: { gte: dataBase } },
      }, select: { id: true } });
      if (duplicado) throw new AppError('Este código já tem um orçamento com vigência sobreposta no contrato.', 409);
      const tabela = await tx.tabelaPrecoContrato.create({
        data: {
          contratoId: contrato.id, nome: `Orçamento ${dados.codigo}`, origem: 'ORCAMENTO',
          referenciaSei: dados.referenciaSei, dataBase, validaAte,
          itens: { create: {
            codigo: dados.codigo, descricao: dados.descricao, unidade: dados.unidade,
            tipo: 'SERVICO', preco: dados.preco, referencia: dados.dataPublicacao.slice(0, 7),
          } },
        },
        select: { id: true, dataBase: true, validaAte: true, referenciaSei: true },
      });
      await tx.pesquisaOrcamento.update({ where: { id }, data: { tabelaPublicadaId: tabela.id } });
      await registrarAuditoria({
        usuarioId, acao: 'PUBLICAR_PRECO_ORCAMENTO', entidade: 'pesquisa_orcamento', entidadeId: id,
        dadosDepois: { ...dados, tabelaId: tabela.id, contratoId: contrato.id, manutencaoId: pesquisa.manutencaoId, validaAte },
      }, tx);
      return tabela;
    });
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe um registro para esta publicação de preço.', 409);
    }
    throw erro;
  }
}
