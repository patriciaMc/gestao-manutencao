import { Router } from 'express';
import multer from 'multer';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { detectarFormato } from '../../lib/uploads';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { pbaSetoresRouter } from './pba-setores.routes';
import { consolidarPba } from './quantitativos-pba';

export const projetosRouter = Router();
projetosRouter.use(autenticar);
projetosRouter.use(pbaSetoresRouter);

const editar = permitirCom('PROJETOS_GERENCIAR');
const consultarPadrao = permitirCom(['PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR']);
const editarPadrao = permitirCom('PADRONIZACAO_GERENCIAR');
const consultarPlacas = permitirCom(['PROJETOS_GERENCIAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR'], 'UNIDADE');
const metadadosPba = { id: true, titulo: true, referencia: true, data: true } as const;
const tipoCatalogo = { id: true, codigo: true, nome: true, categoria: { select: { nome: true } } } as const;
const itensPadrao = { select: { tipoEquipamento: { select: tipoCatalogo }, minimo: true, aprovado: true } } as const;
const itensPatrimoniais = { select: { tipoEquipamento: { select: tipoCatalogo }, minimo: true, maximo: true } } as const;
const padraoSelect = { documento: { select: metadadosPba }, versao: true, itens: itensPadrao } as const;

projetosRouter.get('/catalogo', permitirCom(['PROJETOS_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'PBA_CONFERIR_ITENS']), async (_req, res) => {
  res.json(await prisma.tipoEquipamento.findMany({ select: { ...tipoCatalogo, nomesAlternativos: true }, orderBy: [{ nome: 'asc' }, { codigo: 'asc' }] }));
});

projetosRouter.get('/unidades/:id', consultarPadrao, async (req, res) => {
  const id = req.params.id;
  const projetos = req.usuario!.permissoes.includes('PROJETOS_GERENCIAR');
  const unidade = await prisma.unidade.findUnique({
    where: { id }, select: {
      id: true, nome: true, endereco: true, padraoPba: { select: padraoSelect },
      documentosGestao: { where: { tipo: 'PBA' }, select: metadadosPba,
        orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }] },
      padronizacaoPatrimonial: { select: { versao: true, itens: itensPatrimoniais } },
      setores: { where: { ativo: true }, select: {
        pbaOficialId: true, foraPbaDocumentoId: true, itensPba: { select: { tipoEquipamentoId: true, quantidade: true } },
      } },
      ...(projetos && {
        registrosLayout: { orderBy: { criadoEm: 'desc' }, include: { pba: { select: metadadosPba } } },
        programacoesManutencao: {
          where: { tipo: 'ALTERACAO_LAYOUT' }, orderBy: { dataPrevista: 'desc' },
          select: { id: true, titulo: true, processoSei: true, modalidade: true, dataPrevista: true, concluidaEm: true, canceladaEm: true },
        },
      }),
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  const contagem = await prisma.equipamento.groupBy({
    by: ['tipoEquipamentoId'], _count: { _all: true },
    where: { OR: [
      { unidadeId: id, status: { in: ['ATIVO', 'EM_MANUTENCAO'] } },
      { unidadeTemporariaId: id, status: 'EMPRESTADO' },
    ] },
  });
  const { setores, ...dadosUnidade } = unidade;
  const documento = unidade.documentosGestao.find(doc => doc.referencia?.trim()) ?? unidade.padraoPba?.documento ?? null;
  const legado = unidade.padraoPba && {
    documentoId: unidade.padraoPba.documento.id,
    itens: unidade.padraoPba.itens.map(item => ({ tipoEquipamentoId: item.tipoEquipamento.id, aprovado: item.aprovado })),
  };
  const { itens: planta, ...progressoPba } = consolidarPba(documento?.id, setores, legado);
  const porTipo = new Map(contagem.map(c => [c.tipoEquipamentoId, c._count._all]));
  const padrao = unidade.padraoPba && {
    ...unidade.padraoPba,
    itens: unidade.padraoPba.itens
      .map(item => ({ ...item, inventario: porTipo.get(item.tipoEquipamento.id) ?? 0 }))
      .sort((a, b) => a.tipoEquipamento.nome.localeCompare(b.tipoEquipamento.nome, 'pt-BR')),
  };
  const padronizacao = new Map(unidade.padronizacaoPatrimonial?.itens.map(item => [item.tipoEquipamento.id, item]));
  const tipos = await prisma.tipoEquipamento.findMany({
    where: { id: { in: [...new Set([...porTipo.keys(), ...planta.keys(), ...padronizacao.keys()])] } },
    select: tipoCatalogo, orderBy: [{ nome: 'asc' }, { codigo: 'asc' }],
  });
  const comparacao = tipos.map(tipoEquipamento => ({
    tipoEquipamento,
    minimo: padronizacao.get(tipoEquipamento.id)?.minimo ?? null,
    maximo: padronizacao.get(tipoEquipamento.id)?.maximo ?? null,
    planta: planta.get(tipoEquipamento.id) ?? null,
    inventario: porTipo.get(tipoEquipamento.id) ?? 0,
  }));
  res.set('Cache-Control', 'private, no-store');
  res.json({ ...dadosUnidade, padraoPba: padrao, pba: { documento, ...progressoPba }, comparacao,
    tiposSemPadrao: comparacao.filter(item => item.inventario && item.minimo === null).length });
});

const quantidade = z.number().int().min(0).max(1000000);
const entradaPadrao = z.object({
  versao: z.number().int().nonnegative(),
  itens: z.array(z.object({ tipoEquipamentoId: z.uuid(), minimo: quantidade, maximo: quantidade.nullable() }).strict())
    .min(1, 'Cadastre ao menos um item.')
    .max(1000)
    .refine(itens => new Set(itens.map(i => i.tipoEquipamentoId)).size === itens.length, 'Cada tipo de item pode ser cadastrado apenas uma vez.')
    .refine(itens => itens.every(i => i.maximo === null || i.minimo <= i.maximo), 'O máximo deve ser maior ou igual ao mínimo.'),
}).strict();

async function exigirPba(tx: Prisma.TransactionClient, unidadeId: string, documentoId: string) {
  const documento = await tx.documentoGestaoUnidade.findFirst({
    where: { id: documentoId, unidadeId, tipo: 'PBA' }, select: { referencia: true },
  });
  if (!documento?.referencia) throw new AppError('Selecione um PBA desta unidade com referência de aprovação.', 422);
}

projetosRouter.put('/unidades/:id/padronizacao', editarPadrao, validarBody(entradaPadrao), async (req, res) => {
  const unidadeId = z.uuid().parse(req.params.id);
  const { versao, itens } = req.body as z.infer<typeof entradaPadrao>;
  await prisma.$transaction(async tx => {
    const unidades = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM unidade WHERE id = ${unidadeId} FOR UPDATE`;
    if (!unidades.length) throw new AppError('Unidade não encontrada.', 404);
    const atual = await tx.padronizacaoPatrimonial.findUnique({
      where: { unidadeId }, include: { itens: { select: { tipoEquipamentoId: true, minimo: true, maximo: true } } },
    });
    if ((atual?.versao ?? 0) !== versao) {
      throw new AppError('A padronização foi atualizada. Recarregue a unidade antes de salvar.', 409);
    }
    const catalogo = await tx.tipoEquipamento.count({ where: { id: { in: itens.map(i => i.tipoEquipamentoId) } } });
    if (catalogo !== itens.length) throw new AppError('Confira os tipos de item selecionados.', 422);
    const novaVersao = versao + 1;
    await tx.padronizacaoPatrimonial.upsert({
      where: { unidadeId },
      create: { unidadeId, versao: novaVersao, itens: { createMany: { data: itens } } },
      update: { versao: novaVersao, itens: { deleteMany: {} } },
    });
    if (atual) await tx.itemPadronizacaoPatrimonial.createMany({ data: itens.map(item => ({ unidadeId, ...item })) });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'SALVAR_PADRONIZACAO_PATRIMONIAL', entidade: 'unidade', entidadeId: unidadeId,
      dadosAntes: atual, dadosDepois: { versao: novaVersao, itens },
    }, tx);
  });
  res.status(204).end();
});

const registroLayout = z.object({
  titulo: z.string().trim().min(3).max(160),
  descricao: z.string().trim().min(3).max(4000),
  processoSei: z.string().trim().max(100).nullable(),
  pbaId: z.string().uuid().nullable(),
  situacao: z.enum(['EM_ESTUDO', 'EM_REVISAO', 'CONCLUIDO']),
});

projetosRouter.post('/unidades/:id/layout', editar, validarBody(registroLayout), async (req, res) => {
  const unidadeId = req.params.id;
  const dados = req.body as z.infer<typeof registroLayout>;
  const salvo = await prisma.$transaction(async tx => {
    if (!await tx.unidade.findUnique({ where: { id: unidadeId }, select: { id: true } })) {
      throw new AppError('Unidade não encontrada.', 404);
    }
    if (dados.pbaId) await exigirPba(tx, unidadeId, dados.pbaId);
    const registro = await tx.registroLayoutProjeto.create({ data: { unidadeId, ...dados } });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'REGISTRAR_LAYOUT_PROJETO', entidade: 'registro_layout_projeto', entidadeId: registro.id,
      dadosDepois: { unidadeId, ...dados },
    }, tx);
    return registro;
  });
  res.status(201).json(salvo);
});

projetosRouter.patch('/unidades/:id/layout/:registroId', editar, validarBody(registroLayout), async (req, res) => {
  const unidadeId = req.params.id;
  const id = req.params.registroId;
  const dados = req.body as z.infer<typeof registroLayout>;
  const salvo = await prisma.$transaction(async tx => {
    const registros = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM registro_layout_projeto
      WHERE id = ${id} AND unidade_id = ${unidadeId} FOR UPDATE`;
    if (!registros.length) throw new AppError('Registro de layout não encontrado.', 404);
    if (dados.pbaId) await exigirPba(tx, unidadeId, dados.pbaId);
    const atual = await tx.registroLayoutProjeto.findUniqueOrThrow({ where: { id } });
    const alterado = await tx.registroLayoutProjeto.update({ where: { id }, data: dados });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_LAYOUT_PROJETO', entidade: 'registro_layout_projeto', entidadeId: id,
      dadosAntes: atual, dadosDepois: alterado,
    }, tx);
    return alterado;
  });
  res.json(salvo);
});

const camposModelo = { id: true, titulo: true, aplicacao: true, revisao: true, criadoEm: true } as const;
const entradaModelo = z.object({
  titulo: z.string().trim().min(3).max(160),
  revisao: z.string().trim().min(1).max(40),
  aplicacao: z.enum(['GERAL', 'VILA_SAUDE', 'PADRAO']),
});
const pdfPlaca = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 } });

projetosRouter.get('/placas', consultarPlacas, async (req, res) => {
  const somenteVigentes = req.query.vigentes === '1' || !req.usuario!.permissoes.includes('PROJETOS_GERENCIAR');
  res.json(await prisma.modeloPlacaProjeto.findMany({
    select: camposModelo, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
    distinct: somenteVigentes ? ['titulo', 'aplicacao'] : undefined,
  }));
});

projetosRouter.post('/placas', editar, pdfPlaca.single('arquivo'), validarBody(entradaModelo), async (req, res) => {
  const arquivo = req.file?.buffer;
  if (!arquivo || detectarFormato(arquivo) !== 'pdf') throw new AppError('Envie um arquivo PDF de até 5 MB.', 422);
  const dados = req.body as z.infer<typeof entradaModelo>;
  try {
    const modelo = await prisma.$transaction(async tx => {
      const salvo = await tx.modeloPlacaProjeto.create({ data: { ...dados, arquivo }, select: camposModelo });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'CADASTRAR_MANUAL_PLACA', entidade: 'modelo_placa_projeto', entidadeId: salvo.id,
        dadosDepois: salvo,
      }, tx);
      return salvo;
    });
    res.status(201).json(modelo);
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe esta revisão para o modelo e a aplicação selecionados.', 409);
    }
    throw erro;
  }
});

projetosRouter.get('/placas/:id/pdf', consultarPlacas, async (req, res) => {
  const modelo = await prisma.modeloPlacaProjeto.findUnique({ where: { id: req.params.id }, select: { arquivo: true } });
  if (!modelo) throw new AppError('Manual de placa não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', 'inline; filename="manual-de-placas.pdf"');
  res.type('application/pdf').send(modelo.arquivo);
});
