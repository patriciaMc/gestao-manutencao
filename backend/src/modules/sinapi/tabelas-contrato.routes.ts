import { Router } from 'express';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { calcularVigencia, itemPrecoSchema, lerItensPreco, numeroPreco } from './importar-precos';

export const tabelasContratoRouter = Router({ mergeParams: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, fields: 12 } });
const limite = limitarFrequencia({ janelaMs: 15 * 60 * 1000, max: 20, chave: (req) => req.usuario?.sub ?? req.ip ?? 'desconhecido' });
const percentual = z.string().transform(numeroPreco).pipe(z.number().min(0).max(100)).default(0);
const schema = z.object({
  nome: z.string().trim().min(2).max(120),
  origem: z.enum(['SINAPI', 'ORCAMENTO']),
  dataBase: z.string(),
  desconto: percentual,
  bdi: percentual,
  tipoPadrao: z.enum(['SERVICO', 'MATERIAL']).optional(),
  itens: z.array(itemPrecoSchema).min(1).max(20000).optional(),
});

tabelasContratoRouter.get<{ id: string }>('/', async (req, res) => {
  res.json(await prisma.tabelaPrecoContrato.findMany({
    where: { contratoId: req.params.id },
    orderBy: [{ dataBase: 'desc' }, { criadoEm: 'desc' }],
    include: { _count: { select: { itens: true } } },
  }));
});

tabelasContratoRouter.get<{ id: string; tabelaId: string }>('/:tabelaId/itens', async (req, res) => {
  const busca = String(req.query.busca ?? '').trim().slice(0, 100);
  res.json(await prisma.itemSinapi.findMany({
    where: {
      tabelaPrecoId: req.params.tabelaId, tabelaPreco: { contratoId: req.params.id },
      ...(busca && { OR: [{ codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } }] }),
    },
    orderBy: { codigo: 'asc' }, take: 50,
  }));
});

tabelasContratoRouter.post<{ id: string }>('/', limite, upload.single('arquivo'), async (req, res) => {
  const entrada = schema.parse(req.body);
  const contratoId = req.params.id;
  const vigencia = calcularVigencia(entrada.origem, entrada.dataBase);
  const linhas = req.file ? lerItensPreco(req.file.buffer, entrada.tipoPadrao) : entrada.itens;
  if (!linhas?.length) throw new AppError('Inclua os itens da tabela de preços.', 422);
  if (entrada.origem === 'SINAPI' && !req.file) throw new AppError('Envie a planilha da referência SINAPI.', 422);
  if (new Set(linhas.map((item) => item.codigo.toUpperCase())).size !== linhas.length) throw new AppError('Há códigos duplicados.', 422);
  try {
    const criada = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${contratoId} FOR UPDATE`;
      const contrato = await tx.contrato.findFirst({
        where: { id: contratoId, itens: { some: { modalidade: 'CIVIL' } } }, select: { id: true },
      });
      if (!contrato) throw new AppError('Cadastre um item de cobertura Civil no contrato antes de importar os preços.', 422);
      const tabela = await tx.tabelaPrecoContrato.create({
        data: { contratoId, nome: entrada.nome, origem: entrada.origem, ...vigencia,
          descontoPercentual: entrada.origem === 'SINAPI' ? entrada.desconto : 0,
          bdiPercentual: entrada.origem === 'SINAPI' ? entrada.bdi : 0 },
      });
      for (let i = 0; i < linhas.length; i += 1000) {
        await tx.itemSinapi.createMany({ data: linhas.slice(i, i + 1000).map((item) => ({
          ...item, codigo: item.codigo.toUpperCase(), tabelaPrecoId: tabela.id, referencia: entrada.dataBase.slice(0, 7),
        })) });
      }
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'CADASTRAR_TABELA_PRECO', entidade: 'contrato', entidadeId: contratoId,
        dadosDepois: { tabelaId: tabela.id, origem: tabela.origem, itens: linhas.length, ...vigencia },
      }, tx);
      return { ...tabela, _count: { itens: linhas.length } };
    }, { timeout: 45000 });
    res.status(201).json(criada);
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe uma tabela com este nome e data no contrato.', 409);
    }
    throw erro;
  }
});
