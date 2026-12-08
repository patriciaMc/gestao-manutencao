import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import {
  aplicarReferenciaPatrimonial, conferirNomeFamilia, conferirNomeTipo,
  consultarReferenciaPatrimonial, exigirEdicaoComplementar, exigirGestaoCatalogo, travarCatalogo,
  verificarEdicaoComplementar, verificarGestaoCatalogo,
} from './catalogo-patrimonial';
import { assinaturaImagem, uploadImagemTipo, removerImagemTipo } from '../../lib/uploads';

// Taxonomia de grupos/subgrupos espelhando o e-Pública
// (feedback da reunião de 12/05/2026).
export const categoriasRouter = Router();

categoriasRouter.use(autenticar);

categoriasRouter.get('/', async (_req, res) => {
  const categorias = await prisma.categoria.findMany({
    include: { tipos: { orderBy: { nome: 'asc' } } },
    orderBy: { nome: 'asc' },
  });
  res.json(categorias);
});

// Tipos com contagem de equipamentos (tela de Configurações)
categoriasRouter.get('/tipos', async (_req, res) => {
  const tipos = await prisma.tipoEquipamento.findMany({
    include: {
      categoria: { select: { nome: true } },
      _count: { select: { equipamentos: true } },
    },
    orderBy: { nome: 'asc' },
  });
  res.json(
    tipos.map(({ _count, ...tipo }) => ({ ...tipo, quantidadeEquipamentos: _count.equipamentos })),
  );
});

categoriasRouter.get('/padrao-patrimonial', exigirGestaoCatalogo, async (_req, res) => {
  res.json(await consultarReferenciaPatrimonial());
});

categoriasRouter.post(
  '/padrao-patrimonial',
  exigirGestaoCatalogo,
  validarBody(z.object({ confirmar: z.literal(true) })),
  async (req, res) => {
    res.json(await aplicarReferenciaPatrimonial(req.usuario!.sub));
  },
);

const nomeTecnico = z.string().trim().min(2).max(250).transform((nome) => nome.replace(/\s+/g, ' '))
  .refine((nome) => /\p{L}/u.test(nome), 'Informe um nome técnico com letras.');

const categoriaSchema = z.object({
  perguntasChamado: z.array(z.string().trim().min(3).max(200)).max(20).transform((perguntas) => [...new Set(perguntas)]).optional(),
  nome: nomeTecnico,
  descricao: z.string().nullable().optional(),
  cor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'informe a cor no formato #rrggbb')
    .nullable()
    .optional(),
});

categoriasRouter.post(
  '/',
  exigirGestaoCatalogo,
  validarBody(categoriaSchema),
  async (req, res) => {
    const categoria = await prisma.$transaction(async (tx) => {
      await travarCatalogo(tx);
      await conferirNomeFamilia(tx, req.body.nome);
      const criada = await tx.categoria.create({ data: req.body });
      await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CADASTRAR_CATEGORIA', entidade: 'categoria', entidadeId: criada.id, dadosDepois: req.body }, tx);
      return criada;
    });
    res.status(201).json(categoria);
  },
);

categoriasRouter.patch(
  '/:id',
  validarBody(categoriaSchema.partial()),
  async (req, res) => {
    const categoria = await prisma.$transaction(async (tx) => {
      await travarCatalogo(tx);
      const antes = await tx.categoria.findUnique({ where: { id: req.params.id } });
      if (!antes) throw new AppError('Categoria não encontrada.', 404);
      if (req.body.nome && req.body.nome !== antes.nome) {
        await verificarGestaoCatalogo(req, tx);
        await conferirNomeFamilia(tx, req.body.nome, antes.id);
      } else {
        await verificarEdicaoComplementar(req, tx);
      }
      const alterada = await tx.categoria.update({ where: { id: req.params.id }, data: req.body });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_CATEGORIA', entidade: 'categoria',
        entidadeId: alterada.id, dadosAntes: antes, dadosDepois: req.body,
      }, tx);
      return alterada;
    });
    res.json(categoria);
  },
);

categoriasRouter.delete(
  '/:id',
  exigirGestaoCatalogo,
  async (req, res) => {
    const categoria = await prisma.categoria.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { tipos: true } } },
    });
    if (!categoria) throw new AppError('Categoria não encontrada.', 404);
    if (categoria._count.tipos > 0) {
      throw new AppError(
        `A categoria possui ${categoria._count.tipos} tipo(s) de equipamento vinculado(s) e não pode ser excluída.`,
        422,
      );
    }
    await prisma.categoria.delete({ where: { id: req.params.id } });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'EXCLUIR_CATEGORIA',
      entidade: 'categoria',
      entidadeId: categoria.id,
      dadosAntes: { nome: categoria.nome },
    });
    res.status(204).end();
  },
);

const tipoSchema = z.object({
  grupoChamado: z.enum(['EQUIPAMENTO', 'PERIFERICO']).optional(),
  codigo: z.string().trim().min(1),
  nomesAlternativos: z.array(nomeTecnico).max(30).optional(),
  nome: nomeTecnico,
  descricao: z.string().nullable().optional(),
  preco: z.number().positive().nullable().optional(),
  permitePreventiva: z.boolean().default(true),
  permiteCorretiva: z.boolean().default(true),
  requerHidraulica: z.boolean().optional(),
  requerEletrica: z.boolean().optional(),
  requerRede: z.boolean().optional(),
  requerDrenoNovo: z.boolean().optional(),
  categoriaId: z.string().uuid(),
});


categoriasRouter.post(
  '/tipos',
  exigirGestaoCatalogo,
  validarBody(tipoSchema),
  async (req, res) => {
    const tipo = await prisma.$transaction(async (tx) => {
      await travarCatalogo(tx);
      const nomesAlternativos = req.body.nomesAlternativos ?? [];
      await conferirNomeTipo(tx, { nome: req.body.nome, nomesAlternativos });
      const existe = await tx.tipoEquipamento.findFirst({
        where: { codigo: { equals: req.body.codigo, mode: 'insensitive' } }, select: { id: true },
      });
      if (existe) throw new AppError('Já existe tipo de equipamento com este código.', 409);
      const criado = await tx.tipoEquipamento.create({ data: req.body });
      await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CADASTRAR_TIPO_EQUIPAMENTO', entidade: 'tipo_equipamento', entidadeId: criado.id, dadosDepois: req.body }, tx);
      return criado;
    });
    res.status(201).json(tipo);
  },
);

categoriasRouter.patch(
  '/tipos/:id',
  // `default(true)` não vale na edição: campo ausente mantém o valor atual
  validarBody(tipoSchema.partial().extend({ permitePreventiva: z.boolean().optional(), permiteCorretiva: z.boolean().optional() })),
  async (req, res) => {
    const tipo = await prisma.$transaction(async (tx) => {
      await travarCatalogo(tx);
      const antes = await tx.tipoEquipamento.findUnique({ where: { id: req.params.id } });
      if (!antes) throw new AppError('Tipo de equipamento não encontrado.', 404);
      const camposProtegidos = ['nome', 'codigo', 'categoriaId', 'grupoChamado'] as const;
      const alterouNomenclatura = req.body.nomesAlternativos !== undefined
        || camposProtegidos.some((campo) => req.body[campo] !== undefined && req.body[campo] !== antes[campo]);
      if (alterouNomenclatura) await verificarGestaoCatalogo(req, tx);
      else await verificarEdicaoComplementar(req, tx);
      if ((req.body.nome && req.body.nome !== antes.nome) || req.body.nomesAlternativos) {
        await conferirNomeTipo(tx, {
          nome: req.body.nome ?? antes.nome,
          nomesAlternativos: req.body.nomesAlternativos ?? antes.nomesAlternativos,
        }, antes.id);
      }
      if (req.body.codigo && req.body.codigo !== antes.codigo) {
        const duplicado = await tx.tipoEquipamento.findFirst({
          where: { id: { not: antes.id }, codigo: { equals: req.body.codigo, mode: 'insensitive' } },
        });
        if (duplicado) throw new AppError('Já existe tipo de equipamento com este código.', 409);
      }
      const alterado = await tx.tipoEquipamento.update({ where: { id: antes.id }, data: req.body });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_TIPO_EQUIPAMENTO', entidade: 'tipo_equipamento',
        entidadeId: alterado.id, dadosAntes: antes, dadosDepois: req.body,
      }, tx);
      return alterado;
    });
    res.json(tipo);
  },
);

categoriasRouter.post(
  '/tipos/:id/imagem',
  exigirEdicaoComplementar,
  uploadImagemTipo.single('imagem'),
  assinaturaImagem,
  async (req, res) => {
    if (!req.file) {
      throw new AppError('Envie a imagem no campo "imagem".', 422);
    }
    const antes = await prisma.tipoEquipamento.findUnique({ where: { id: req.params.id } });
    if (!antes) throw new AppError('Tipo de equipamento não encontrado.', 404);

    removerImagemTipo(antes.imagemUrl);
    const imagemUrl = `/uploads/tipos/${req.file.filename}`;
    const tipo = await prisma.tipoEquipamento.update({
      where: { id: req.params.id },
      data: { imagemUrl },
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'ATUALIZAR_IMAGEM_TIPO_EQUIPAMENTO',
      entidade: 'tipo_equipamento',
      entidadeId: tipo.id,
      dadosAntes: { imagemUrl: antes.imagemUrl },
      dadosDepois: { imagemUrl },
    });
    res.json(tipo);
  },
);

categoriasRouter.delete(
  '/tipos/:id/imagem',
  exigirEdicaoComplementar,
  async (req, res) => {
    const antes = await prisma.tipoEquipamento.findUnique({ where: { id: req.params.id } });
    if (!antes) throw new AppError('Tipo de equipamento não encontrado.', 404);

    removerImagemTipo(antes.imagemUrl);
    const tipo = await prisma.tipoEquipamento.update({
      where: { id: req.params.id },
      data: { imagemUrl: null },
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'ATUALIZAR_IMAGEM_TIPO_EQUIPAMENTO',
      entidade: 'tipo_equipamento',
      entidadeId: tipo.id,
      dadosAntes: { imagemUrl: antes.imagemUrl },
      dadosDepois: { imagemUrl: null },
    });
    res.json(tipo);
  },
);

categoriasRouter.delete(
  '/tipos/:id',
  exigirGestaoCatalogo,
  async (req, res) => {
    const tipo = await prisma.tipoEquipamento.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { equipamentos: true, solicitacoes: true } } },
    });
    if (!tipo) throw new AppError('Tipo de equipamento não encontrado.', 404);
    if (tipo._count.equipamentos > 0 || tipo._count.solicitacoes > 0) {
      throw new AppError(
        'O tipo possui equipamentos ou solicitações vinculados e não pode ser excluído.',
        422,
      );
    }
    await prisma.estoqueGalpao.deleteMany({ where: { tipoEquipamentoId: req.params.id } });
    await prisma.tipoEquipamento.delete({ where: { id: req.params.id } });
    removerImagemTipo(tipo.imagemUrl);
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'EXCLUIR_TIPO_EQUIPAMENTO',
      entidade: 'tipo_equipamento',
      entidadeId: tipo.id,
      dadosAntes: { codigo: tipo.codigo, nome: tipo.nome },
    });
    res.status(204).end();
  },
);
