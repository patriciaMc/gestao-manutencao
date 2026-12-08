import { Prisma, RegimeMedicao } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';

export const medicaoContratoRouter = Router({ mergeParams: true });

const itemLicitado = z.object({
  codigo: z.string().trim().min(1).max(20).transform(codigo => codigo.toUpperCase()),
  descricao: z.string().trim().min(2).max(3000),
  unidade: z.string().trim().min(1).max(20),
  quantidadeContratada: z.number().positive().max(1_000_000).multipleOf(0.001),
  preco: z.number().nonnegative().max(1_000_000_000).multipleOf(0.01),
  dataBase: z.iso.date(),
  referenciaSei: z.string().trim().min(3).max(160),
}).strict();

async function travarContrato(tx: Prisma.TransactionClient, id: string) {
  const contratos = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM contrato WHERE id = ${id} FOR UPDATE`;
  if (!contratos.length) throw new AppError('Contrato não encontrado.', 404);
}

medicaoContratoRouter.get<{ id: string }>('/', async (req, res) => {
  const { id } = req.params;
  const { busca, pagina } = z.object({
    busca: z.string().trim().max(100).default(''),
    pagina: z.coerce.number().int().min(1).max(100000).default(1),
  }).parse(req.query);
  const contrato = await prisma.contrato.findUnique({ where: { id }, select: {
    id: true, numero: true, regimeMedicao: true, prestador: { select: { nome: true } },
    itens: { select: { modalidade: true } },
  } });
  if (!contrato) throw new AppError('Contrato não encontrado.', 404);
  const where: Prisma.ItemSinapiWhereInput = {
    tabelaPreco: { contratoId: id, origem: 'LICITACAO' },
    ...(busca && { OR: [{ codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } }] }),
  };
  const [revisoes, total] = await Promise.all([
    prisma.itemSinapi.findMany({ where, orderBy: [{ codigo: 'asc' }, { tabelaPreco: { dataBase: 'desc' } }, { id: 'asc' }],
      include: { tabelaPreco: { select: { dataBase: true, referenciaSei: true } } }, skip: (pagina - 1) * 30, take: 30 }),
    prisma.itemSinapi.count({ where }),
  ]);
  res.set('Cache-Control', 'private, no-store').json({ ...contrato, revisoes, total, pagina });
});

medicaoContratoRouter.patch<{ id: string }>('/', validarBody(z.object({ regimeMedicao: z.enum(RegimeMedicao) }).strict()), async (req, res) => {
  const { id } = req.params;
  const { regimeMedicao } = req.body as { regimeMedicao: RegimeMedicao };
  await prisma.$transaction(async tx => {
    await travarContrato(tx, id);
    const antes = await tx.contrato.findUniqueOrThrow({ where: { id }, select: {
      regimeMedicao: true, itens: { where: { modalidade: 'CIVIL' }, select: { id: true }, take: 1 },
    } });
    if (regimeMedicao === 'SINAPI_SC_ANUAL' && !antes.itens.length) {
      throw new AppError('Vincule uma cobertura Civil para usar o SINAPI de Santa Catarina.', 422);
    }
    if (antes.regimeMedicao === regimeMedicao) return;
    await tx.contrato.update({ where: { id }, data: { regimeMedicao } });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CONFIGURAR_MEDICAO_CONTRATO', entidade: 'contrato',
      entidadeId: id, dadosAntes: { regimeMedicao: antes.regimeMedicao }, dadosDepois: { regimeMedicao } }, tx);
  });
  res.status(204).end();
});

const loteLicitado = z.array(itemLicitado).min(1).max(200);
const entradaLicitada = z.union([
  z.object({ itens: loteLicitado }).strict(),
  z.object({ csv: z.string().trim().min(1).max(150000) }).strict(),
]);
function lerItensLicitados(csv: string) {
  const decimal = (valor: string | undefined) => {
    const texto = (valor ?? '').trim().replace(/^R\$\s*/, '');
    return texto ? Number(texto.includes(',') ? texto.replaceAll('.', '').replace(',', '.') : texto) : NaN;
  };
  try {
    const linhas = parse(csv, { bom: true, columns: true, skip_empty_lines: true,
      delimiter: csv.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ';',
    }) as Record<string, string>[];
    return loteLicitado.parse(linhas.map(linha => ({
      codigo: linha.codigo, descricao: linha.descricao, unidade: linha.unidade,
      quantidadeContratada: decimal(linha.quantidade_contratada), preco: decimal(linha.valor_unitario),
      dataBase: linha.inicio_vigencia, referenciaSei: linha.referencia_sei,
    })));
  } catch {
    throw new AppError('Confira o modelo da planilha. Envie até 200 itens, com todos os campos preenchidos e a data no formato AAAA-MM-DD.', 422);
  }
}

medicaoContratoRouter.post<{ id: string }>('/itens', async (req, res) => {
  const { id } = req.params;
  const entrada = entradaLicitada.parse(req.body);
  const itens = 'csv' in entrada ? lerItensLicitados(entrada.csv) : entrada.itens;
  try {
    await prisma.$transaction(async tx => {
      await travarContrato(tx, id);
      for (const { dataBase, referenciaSei, ...item } of itens) {
        // Cada vigência registra um documento novo. As linhas e os documentos emitidos mantêm a referência anterior.
        const tabela = await tx.tabelaPrecoContrato.create({ data: {
          nome: `Item licitado ${item.codigo}`, contratoId: id, origem: 'LICITACAO', referenciaSei,
          dataBase: new Date(dataBase), validaAte: new Date('9999-12-31'),
          itens: { create: { ...item, tipo: 'SERVICO', referencia: dataBase.slice(0, 7) } },
        }, select: { id: true } });
        await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'REGISTRAR_PRECO_LICITADO', entidade: 'contrato',
          entidadeId: id, dadosDepois: { tabelaId: tabela.id, ...item, dataBase, referenciaSei } }, tx);
      }
    }, { timeout: 30000 });
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe um registro para o mesmo código e início de vigência. Confira as linhas antes de salvar.', 409);
    }
    throw erro;
  }
  res.status(201).json({ registrados: itens.length });
});
