import multer from 'multer';
import { importarSCI, MODELOS } from './sci-importacao.service';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { env } from '../../config/env';
import { dadosSimplesSchema, dadosVisiveisUnidade, edificacoesSchema, objetoGestao } from './gestao-unidade.schema';
import { detectarFormato } from '../../lib/uploads';
import { Router } from 'express';
import { z } from 'zod';
import { ComplexidadeUnidade, TipoUnidade, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';

export const unidadesRouter = Router();

unidadesRouter.use(autenticar);

// Todas as unidades — usado nos selects de destino de cessão/empréstimo.
// ?incluirInativos=true retorna também as inativas (usado na tela de config).
unidadesRouter.get('/', async (req, res) => {
  const incluirInativos = req.query.incluirInativos === 'true';
  const unidades = await prisma.unidade.findMany({
    where: incluirInativos ? undefined : { ativo: true },
    include: { responsavel: { select: { id: true, nome: true } } },
    orderBy: { nome: 'asc' },
  });
  res.json(unidades.map(({ dadosGestao: _dadosGestao, ...unidade }) => unidade));
});


const uploadSCI = multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:3,fields:2}});
const limiteSCI = limitarFrequencia({janelaMs:15*60*1000,max:20,chave:req=>req.usuario?.sub??req.ip??'desconhecido'});
unidadesRouter.post('/gestao/sci/importar', permitirCom('CONFIGURACOES_GERENCIAR'),
  (req,res,next)=>env.rateLimitAtivo?limiteSCI(req,res,next):next(),
  uploadSCI.fields(Object.keys(MODELOS).map(name=>({name,maxCount:1}))), async(req,res)=>{
    const entrada=z.object({confirmar:z.enum(['true','false']),versao:z.string().regex(/^[a-f0-9]{64}$/).optional()}).strict().safeParse(req.body);
    if(!entrada.success) throw new AppError('Modo de importação inválido.',422);
    const arquivos=req.files as Record<string,Express.Multer.File[]>|undefined;
    const buffers=Object.fromEntries(Object.keys(MODELOS).filter(k=>arquivos?.[k]?.[0]).map(k=>[k,arquivos![k][0].buffer]));
    res.json(await importarSCI(req.usuario!.sub,buffers,entrada.data.confirmar==='true',entrada.data.versao));
  });

const acessoGestao = permitirCom(['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'], 'UNIDADE');
const capacidadeReservatorio = z.number().positive().max(10_000_000);
const reservatorio = z.object({
  tipo: z.enum(['CAIXA_DAGUA', 'CISTERNA']),
  quantidade: z.number().int().min(1).max(1000),
  capacidadeLitros: capacidadeReservatorio,
});
const cadastroGestao = z.object({
  hidrantes: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  bombasIncendio: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  modeloBombas: z.string().trim().max(240),
  sprinklers: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  reservatorios: z.array(z.union([reservatorio, capacidadeReservatorio])).max(30),
  residuos: z.array(z.enum(['COMUM', 'RECICLAVEL', 'PERFUROCORTANTE', 'MEDICAMENTOS'])).max(4),
}).extend(dadosSimplesSchema.shape).extend({ edificacoes: edificacoesSchema.optional() }).partial().strict();
const metadadosDocumento = {
  id: true, tipo: true, titulo: true, referencia: true, data: true, formato: true,
} as const;
const anexoGestao = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 4 } });
const entradaDocumento = z.object({
  tipo: z.enum(['PBA', 'LAUDO']),
  titulo: z.string().trim().min(2).max(160),
  referencia: z.string().trim().max(100).optional(),
  data: z.iso.date(),
});

function unidadeDaGestao(usuario: NonNullable<import('express').Request['usuario']>, id: string) {
  if (usuario.perfil === 'UNIDADE') {
    if (!usuario.unidadeId || (id !== 'minha' && id !== usuario.unidadeId)) throw new AppError('Acesso restrito à sua unidade.', 403);
    return usuario.unidadeId;
  }
  return id;
}

unidadesRouter.get('/:id/gestao', acessoGestao, async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const unidade = await prisma.unidade.findUnique({
    where: { id },
    select: { id: true, nome: true, tipo: true, endereco: true, emailBase: true, responsavel: { select: { nome: true } }, dadosGestao: true,
      setores: { where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: 'asc' } },
      documentosGestao: { where: req.usuario!.perfil === 'UNIDADE' ? { tipo: 'PBA' } : undefined, select: metadadosDocumento, orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }] },
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  res.json(req.usuario!.perfil === 'UNIDADE' ? { ...unidade, dadosGestao: dadosVisiveisUnidade(unidade.dadosGestao) } : unidade);
});

unidadesRouter.patch('/:id/gestao', acessoGestao, async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const simples = req.usuario!.perfil === 'UNIDADE';
  const resultado = (simples ? dadosSimplesSchema : cadastroGestao).safeParse(req.body);
  if (!resultado.success) throw new AppError('Campos inválidos ou não autorizados para este perfil.', 422);
  const dados = resultado.data;
  const atual = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${id} FOR UPDATE`;
    const unidade = await tx.unidade.findUnique({ where: { id }, select: { dadosGestao: true } });
    if (!unidade) throw new AppError('Unidade não encontrada.', 404);
    const mesclado = { ...objetoGestao(unidade.dadosGestao), ...dados } as Prisma.InputJsonObject;
    await tx.unidade.update({ where: { id }, data: { dadosGestao: mesclado } });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_GESTAO_UNIDADE', entidade: 'unidade', entidadeId: id,
      dadosAntes: unidade.dadosGestao as Prisma.InputJsonValue, dadosDepois: mesclado }, tx);
    return simples ? dadosVisiveisUnidade(mesclado) : mesclado;
  });
  res.json(atual);
});

unidadesRouter.post('/:id/gestao/documentos', acessoGestao, anexoGestao.single('arquivo'), validarBody(entradaDocumento), async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const dados = req.body as z.infer<typeof entradaDocumento>;
  if (req.usuario!.perfil === 'UNIDADE' && dados.tipo !== 'PBA') throw new AppError('Documento restrito à gestão técnica.', 403);
  if (dados.tipo === 'PBA' && !dados.referencia) {
    throw new AppError('Informe a referência da aprovação do PBA.', 422);
  }
  const formato = req.file && detectarFormato(req.file.buffer);
  if (!formato || !req.file) throw new AppError('Envie PDF, JPEG, PNG ou WebP de até 2 MB.', 422);
  const arquivo = req.file.buffer;
  const salvo = await prisma.$transaction(async (tx) => {
    if (!await tx.unidade.findUnique({ where: { id }, select: { id: true } })) throw new AppError('Unidade não encontrada.', 404);
    const documento = await tx.documentoGestaoUnidade.create({
      data: { ...dados, unidadeId: id, data: new Date(`${dados.data}T00:00:00Z`), formato, arquivo }, select: metadadosDocumento,
    });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ANEXAR_DOCUMENTO_UNIDADE', entidade: 'unidade',
      entidadeId: id, dadosDepois: { documentoId: documento.id, tipo: dados.tipo } }, tx);
    return documento;
  });
  res.status(201).json(salvo);
});

unidadesRouter.get('/:id/gestao/documentos/:documentoId', acessoGestao, async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const documento = await prisma.documentoGestaoUnidade.findFirst({
    where: { id: req.params.documentoId, unidadeId: id, ...(req.usuario!.perfil === 'UNIDADE' ? { tipo: 'PBA' } : {}) }, select: { arquivo: true, formato: true },
  });
  if (!documento) throw new AppError('Documento não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', `attachment; filename="documento.${documento.formato}"`);
  res.type(documento.formato).send(documento.arquivo);
});

const unidadeSchema = z.object({
  nome: z.string().min(2),
  tipo: z.nativeEnum(TipoUnidade),
  complexidade: z.nativeEnum(ComplexidadeUnidade).nullish(),
  endereco: z.string().nullable().optional(),
  emailBase: z.string().email().nullable().optional(),
  responsavelId: z.string().uuid().optional(),
});

async function buscarUsuarioAtivo(responsavelId: string) {
  const responsavel = await prisma.usuario.findUnique({ where: { id: responsavelId } });
  if (!responsavel || !responsavel.ativo) {
    throw new AppError('O responsável deve ser um usuário ativo do sistema.', 422);
  }
  return responsavel;
}

// Na edição, o responsável deve já estar vinculado à própria unidade
async function validarResponsavel(responsavelId: string, unidadeId: string) {
  const responsavel = await buscarUsuarioAtivo(responsavelId);
  if (responsavel.unidadeId !== unidadeId) {
    throw new AppError('O responsável deve ser um usuário vinculado a esta unidade.', 422);
  }
}

unidadesRouter.post(
  '/',
  permitirCom('CONFIGURACOES_GERENCIAR'),
  validarBody(unidadeSchema),
  async (req, res) => {
    const existe = await prisma.unidade.findUnique({ where: { nome: req.body.nome } });
    if (existe) throw new AppError('Já existe unidade com este nome.', 409);
    // Na criação o vínculo nasce junto: o responsável selecionado passa a
    // pertencer à nova unidade (a unidade ainda não existia para havê-lo).
    if (req.body.responsavelId) {
      await buscarUsuarioAtivo(req.body.responsavelId);
      const jaResponsavel = await prisma.unidade.findFirst({
        where: { responsavelId: req.body.responsavelId },
        select: { nome: true },
      });
      if (jaResponsavel) {
        throw new AppError(
          `O usuário já é responsável pela unidade ${jaResponsavel.nome} e não pode ser transferido. Defina outro responsável para ela antes.`,
          422,
        );
      }
    }
    const unidade = await prisma.$transaction(async (tx) => {
      const criada = await tx.unidade.create({
        data: req.body,
        include: { responsavel: { select: { id: true, nome: true } } },
      });
      if (req.body.responsavelId) {
        await tx.usuario.update({
          where: { id: req.body.responsavelId },
          data: { unidadeId: criada.id },
        });
      }
      await registrarAuditoria(
        {
          usuarioId: req.usuario!.sub,
          acao: 'CRIAR_UNIDADE',
          entidade: 'unidade',
          entidadeId: criada.id,
          dadosDepois: {
            nome: criada.nome,
            tipo: criada.tipo,
            complexidade: criada.complexidade,
            responsavelId: criada.responsavelId,
            responsavelVinculadoAutomaticamente: Boolean(req.body.responsavelId),
          },
        },
        tx,
      );
      return criada;
    });
    res.status(201).json(unidade);
  },
);

unidadesRouter.patch(
  '/:id',
  permitirCom('CONFIGURACOES_GERENCIAR'),
  validarBody(
    unidadeSchema.partial().extend({
      responsavelId: z.string().uuid().nullable().optional(),
      ativo: z.boolean().optional(),
    }),
  ),
  async (req, res) => {
    const antes = await prisma.unidade.findUnique({ where: { id: req.params.id } });
    if (!antes) throw new AppError('Unidade não encontrada.', 404);
    if (req.body.responsavelId) {
      await validarResponsavel(req.body.responsavelId, req.params.id);
    }
    const unidade = await prisma.unidade.update({
      where: { id: req.params.id },
      data: req.body,
      include: { responsavel: { select: { id: true, nome: true } } },
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'ATUALIZAR_UNIDADE',
      entidade: 'unidade',
      entidadeId: unidade.id,
      dadosAntes: antes,
      dadosDepois: unidade,
    });
    res.json(unidade);
  },
);

unidadesRouter.delete('/:id', permitirCom('CONFIGURACOES_GERENCIAR'), async (req, res) => {
  const unidade = await prisma.unidade.findUnique({
    where: { id: req.params.id },
    include: {
      _count: {
        select: { equipamentos: true, solicitacoesOrigem: true, manutencoes: true, documentosGestao: true },
      },
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  const vinculos = unidade._count;
  if (vinculos.equipamentos > 0 || vinculos.solicitacoesOrigem > 0 || vinculos.manutencoes > 0 || vinculos.documentosGestao > 0) {
    throw new AppError(
      'A unidade possui equipamentos, movimentações ou documentos vinculados e não pode ser excluída. Desative-a em vez disso.',
      422,
    );
  }
  await prisma.$transaction(async (tx) => {
    // Desvincula usuários e responsável antes de deletar
    await tx.usuario.updateMany({ where: { unidadeId: req.params.id }, data: { unidadeId: null } });
    await tx.unidade.delete({ where: { id: req.params.id } });
    await registrarAuditoria(
      {
        usuarioId: req.usuario!.sub,
        acao: 'EXCLUIR_UNIDADE',
        entidade: 'unidade',
        entidadeId: unidade.id,
        dadosAntes: { nome: unidade.nome, tipo: unidade.tipo },
      },
      tx,
    );
  });
  res.status(204).end();
});
