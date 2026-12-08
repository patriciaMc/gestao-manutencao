import multer from 'multer';
import { importarSCI, MODELOS } from './sci-importacao.service';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { env } from '../../config/env';
import { atualizacaoFichaCivilSchema, dadosSimplesSchema, dadosVisiveisUnidade, edificacoesSchema, objetoGestao, regrasCronogramaSchema, tipoCronogramaSchema } from './gestao-unidade.schema';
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

const unidadePrincipalResumo = { select: { id: true, nome: true, distrito: true, predio: true } } as const;

const localizacaoSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
}).strict();

unidadesRouter.use(autenticar);

unidadesRouter.get('/predios', permitirCom('CONFIGURACOES_GERENCIAR'), async (_req, res) => {
  res.json(await prisma.predioCompartilhado.findMany({ orderBy: [{ nome: 'asc' }, { id: 'asc' }] }));
});

// Todas as unidades — usado nos selects de destino de cessão/empréstimo.
// ?incluirInativos=true retorna também as inativas (usado na tela de config).
unidadesRouter.get('/', async (req, res) => {
  const incluirInativos = req.query.incluirInativos === 'true';
  const unidades = await prisma.unidade.findMany({
    where: incluirInativos ? undefined : { ativo: true },
    include: { responsavel: { select: { id: true, nome: true } }, unidadePrincipal: unidadePrincipalResumo, predioCompartilhado: true },
    orderBy: { nome: 'asc' },
  });
  const usuario = req.usuario!;
  const veRegras = usuario.perfil === 'OPERADOR' && (usuario.permissoes.includes('CONFIGURACOES_GERENCIAR') || usuario.permissoes.includes('MANUTENCAO_TRIAR'));
  res.json(unidades.map(({ dadosGestao, ...unidade }) => {
    const dados = objetoGestao(dadosGestao);
    const localizacao = localizacaoSchema.safeParse(dados.localizacao);
    return { ...unidade,
      distrito: unidade.predioCompartilhado ? unidade.predioCompartilhado.distrito
        : unidade.unidadePrincipal ? unidade.unidadePrincipal.distrito : unidade.distrito,
      predio: unidade.predioCompartilhado?.nome ?? (unidade.unidadePrincipal ? unidade.unidadePrincipal.predio : unidade.predio),
      endereco: unidade.endereco ?? unidade.predioCompartilhado?.endereco ?? null,
      ...(veRegras && { temDadosGestao: Object.keys(dados).length > 0, regrasCronograma: dados.regrasCronograma, regrasPorCronograma: dados.regrasPorCronograma }),
      ...(usuario.perfil === 'OPERADOR' && usuario.permissoes.includes('RELATORIOS_VISUALIZAR') && localizacao.success
        && { localizacao: localizacao.data }),
    };
  }));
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

const permissoesGestao = ['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'] as const;
const acessoGestao = permitirCom([...permissoesGestao, 'PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'PBA_CONFERIR_ITENS'], 'UNIDADE');
const editarPba = permitirCom('PROJETOS_GERENCIAR');
const editarGestao = permitirCom([...permissoesGestao]);
const capacidadeReservatorio = z.number().positive().max(10_000_000);
const reservatorio = z.object({
  tipo: z.enum(['CAIXA_DAGUA', 'CISTERNA']),
  quantidade: z.number().int().min(1).max(1000),
  capacidadeLitros: capacidadeReservatorio,
});
const cadastroGestao = z.object({
  hidrantes: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  bombasIncendio: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  localizacao: localizacaoSchema.nullable(),
  modeloBombas: z.string().trim().max(240),
  sprinklers: z.enum(['SIM', 'NAO', 'DESCONHECIDO']),
  reservatorios: z.array(z.union([reservatorio, capacidadeReservatorio])).max(30),
}).extend(dadosSimplesSchema.shape).extend({
  fichaCivil: atualizacaoFichaCivilSchema,
  edificacoes: edificacoesSchema.optional(), regrasCronograma: regrasCronogramaSchema,
  regraCronograma: z.object({ tipo: tipoCronogramaSchema, regras: regrasCronogramaSchema }).strict(),
}).partial().strict();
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
      predioCompartilhado: { select: { endereco: true } },
      setores: { where: { ativo: true }, select: { id: true, nome: true, pbaOficialId: true, nomePbaPendente: true }, orderBy: { nome: 'asc' } },
      documentosGestao: { select: metadadosDocumento, orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }] },
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  const { predioCompartilhado, ...dados } = unidade;
  dados.endereco ??= predioCompartilhado?.endereco ?? null;
  const usuario = req.usuario!;
  const consultaApenasPadronizacao = usuario.perfil === 'OPERADOR' &&
    !([...permissoesGestao, 'PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR'] as const).some(permissao => usuario.permissoes.includes(permissao));
  if (consultaApenasPadronizacao) dados.documentosGestao = dados.documentosGestao.filter(doc => doc.tipo === 'PBA');
  res.json(usuario.perfil === 'UNIDADE' || consultaApenasPadronizacao
    ? { ...dados, dadosGestao: dadosVisiveisUnidade(dados.dadosGestao) } : dados);
});

unidadesRouter.patch('/:id/gestao', editarGestao, async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const resultado = cadastroGestao.safeParse(req.body);
  if (!resultado.success) throw new AppError('Campos inválidos ou não autorizados para este perfil.', 422);
  const dados = resultado.data;
  const regra = 'regraCronograma' in dados ? cadastroGestao.shape.regraCronograma.parse(dados.regraCronograma) : undefined;
  if (regra || ('regrasCronograma' in dados && dados.regrasCronograma)) {
    permitirCom('CONFIGURACOES_GERENCIAR')(req, res, () => {});
  }
  const atual = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${id} FOR UPDATE`;
    const unidade = await tx.unidade.findUnique({ where: { id }, select: { dadosGestao: true } });
    if (!unidade) throw new AppError('Unidade não encontrada.', 404);
    const anteriores = objetoGestao(unidade.dadosGestao);
    const { fichaCivil, ...campos } = dados;
    const fichaAnterior = objetoGestao(anteriores.fichaCivil);
    let fichaAtualizada = fichaAnterior;
    if (fichaCivil?.tipo === 'UNIDADE') fichaAtualizada = { ...fichaAnterior, unidade: fichaCivil.dados };
    if (fichaCivil?.tipo === 'EDIFICACAO') {
      const edificacoes = Array.isArray(anteriores.edificacoes) ? anteriores.edificacoes : [];
      if (!edificacoes.some(e => objetoGestao(e).id === fichaCivil.id)) {
        throw new AppError('A edificação precisa estar cadastrada nesta unidade.', 422);
      }
      fichaAtualizada = { ...fichaAnterior, edificacoes: { ...objetoGestao(fichaAnterior.edificacoes), [fichaCivil.id]: fichaCivil.dados } };
    }
    if (fichaCivil?.tipo === 'AMBIENTE') {
      const setor = await tx.setor.findFirst({ where: { id: fichaCivil.id, unidadeId: id, ativo: true }, select: { id: true } });
      if (!setor) throw new AppError('O ambiente precisa estar ativo nesta unidade.', 422);
      fichaAtualizada = { ...fichaAnterior, ambientes: { ...objetoGestao(fichaAnterior.ambientes), [fichaCivil.id]: fichaCivil.dados } };
    }
    if ('regraCronograma' in campos) delete campos.regraCronograma;
    const mesclado = { ...anteriores, ...campos, ...(fichaCivil && { fichaCivil: fichaAtualizada }), ...(regra && {
      regrasPorCronograma: { ...objetoGestao(anteriores.regrasPorCronograma), [regra.tipo]: regra.regras },
    }) } as Prisma.InputJsonObject;
    await tx.unidade.update({ where: { id }, data: { dadosGestao: mesclado } });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_GESTAO_UNIDADE', entidade: 'unidade', entidadeId: id,
      dadosAntes: unidade.dadosGestao as Prisma.InputJsonValue, dadosDepois: mesclado }, tx);
    return mesclado;
  });
  res.json(atual);
});

unidadesRouter.post('/:id/gestao/documentos', permitirCom([...permissoesGestao, 'PROJETOS_GERENCIAR']), anexoGestao.single('arquivo'), validarBody(entradaDocumento), async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const dados = req.body as z.infer<typeof entradaDocumento>;
  (dados.tipo === 'PBA' ? editarPba : editarGestao)(req, res, () => {});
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

unidadesRouter.get('/:id/gestao/documentos/:documentoId', permitirCom([...permissoesGestao, 'PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'PBA_CONFERIR_ITENS'], 'UNIDADE'), async (req, res) => {
  const id = unidadeDaGestao(req.usuario!, req.params.id);
  const documento = await prisma.documentoGestaoUnidade.findFirst({
    where: {
      id: req.params.documentoId, unidadeId: id,
      ...(req.usuario!.perfil === 'OPERADOR' && !permissoesGestao.some(p => req.usuario!.permissoes.includes(p)) && { tipo: 'PBA' }),
    }, select: { arquivo: true, formato: true },
  });
  if (!documento) throw new AppError('Documento não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', `attachment; filename="documento.${documento.formato}"`);
  res.type(documento.formato).send(documento.arquivo);
});

const predioCompartilhadoSchema = z.object({
  nome: z.string().trim().min(2).max(160),
  distrito: z.string().trim().min(1).max(120).nullable(),
  endereco: z.string().trim().min(1).max(300),
}).strict();

const unidadeSchema = z.object({
  nome: z.string().min(2),
  tipo: z.nativeEnum(TipoUnidade),
  distrito: z.string().trim().min(1).max(120).nullish(),
  predio: z.string().trim().min(1).max(160).nullish(),
  unidadePrincipalId: z.string().uuid().nullish(),
  predioCompartilhadoId: z.string().uuid().nullish(),
  novoPredio: predioCompartilhadoSchema.optional(),
  complexidade: z.nativeEnum(ComplexidadeUnidade).nullish(),
  endereco: z.string().nullable().optional(),
  emailBase: z.string().email().nullable().optional(),
  responsavelId: z.string().uuid().optional(),
});

async function resolverPredio(
  tx: Prisma.TransactionClient,
  dados: Pick<z.infer<typeof unidadeSchema>, 'novoPredio' | 'predioCompartilhadoId' | 'unidadePrincipalId'>,
  usuarioId: string,
) {
  if ((dados.novoPredio && dados.predioCompartilhadoId) ||
    (dados.unidadePrincipalId && (dados.novoPredio || dados.predioCompartilhadoId))) {
    throw new AppError('Escolha apenas um vínculo com prédio.', 422);
  }
  if (dados.novoPredio) {
    const predio = await tx.predioCompartilhado.create({ data: dados.novoPredio });
    await registrarAuditoria({ usuarioId, acao: 'CRIAR_PREDIO_COMPARTILHADO', entidade: 'predio_compartilhado',
      entidadeId: predio.id, dadosDepois: predio }, tx);
    return predio.id;
  }
  if (dados.predioCompartilhadoId && !await tx.predioCompartilhado.findUnique({
    where: { id: dados.predioCompartilhadoId }, select: { id: true },
  })) throw new AppError('Prédio compartilhado não encontrado.', 422);
  return dados.predioCompartilhadoId;
}

async function validarUnidadePrincipal(tx: Prisma.TransactionClient, principalId: string, id?: string) {
  const principal = await tx.unidade.findUnique({ where: { id: principalId } });
  if (!principal || principal.id === id || principal.unidadePrincipalId || !principal.ativo || !principal.predio) {
    throw new AppError('Selecione uma unidade principal ativa com nome do prédio cadastrado.', 422);
  }
  if (id && await tx.unidade.count({ where: { unidadePrincipalId: id } })) {
    throw new AppError('Desvincule as subunidades antes de mudar a unidade principal deste prédio.', 422);
  }
  return principal;
}

async function buscarUsuarioAtivo(responsavelId: string, tx: Pick<Prisma.TransactionClient, 'usuario'> = prisma) {
  const responsavel = await tx.usuario.findUnique({ where: { id: responsavelId } });
  if (!responsavel || !responsavel.ativo) {
    throw new AppError('O responsável deve ser um usuário ativo do sistema.', 422);
  }
  return responsavel;
}

// Na edição, o responsável deve já estar vinculado à própria unidade
async function validarResponsavel(tx: Prisma.TransactionClient, responsavelId: string, unidadeId: string, exigeCoordenacao: boolean) {
  const responsavel = await buscarUsuarioAtivo(responsavelId, tx);
  if (responsavel.unidadeId !== unidadeId) {
    throw new AppError('O responsável deve ser um usuário vinculado a esta unidade.', 422);
  }
  if (exigeCoordenacao && (responsavel.perfil !== 'UNIDADE' || responsavel.tipoConta !== 'COORDENACAO')) {
    throw new AppError('Selecione uma conta de Coordenação vinculada a esta unidade.', 422);
  }
}

unidadesRouter.post(
  '/',
  permitirCom('CONFIGURACOES_GERENCIAR'),
  validarBody(unidadeSchema),
  async (req, res) => {
    const { novoPredio, predioCompartilhadoId, ...dados }: z.infer<typeof unidadeSchema> = req.body;
    const existe = await prisma.unidade.findUnique({ where: { nome: dados.nome } });
    if (existe) throw new AppError('Já existe unidade com este nome.', 409);
    if (dados.responsavelId && (novoPredio || predioCompartilhadoId)) {
      throw new AppError('Cadastre a unidade e vincule uma conta de Coordenação a ela antes de indicar o responsável.', 422);
    }
    // O cadastro fora de um prédio compartilhado mantém o vínculo inicial do responsável.
    if (dados.responsavelId) {
      await buscarUsuarioAtivo(dados.responsavelId);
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
      let predioId = await resolverPredio(tx, { novoPredio, predioCompartilhadoId, unidadePrincipalId: dados.unidadePrincipalId }, req.usuario!.sub);
      if (dados.unidadePrincipalId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(70261001)`;
        predioId = (await validarUnidadePrincipal(tx, dados.unidadePrincipalId)).predioCompartilhadoId;
      }
      const criada = await tx.unidade.create({
        data: { ...dados, predioCompartilhadoId: predioId, ...((predioId || dados.unidadePrincipalId) && { distrito: null, predio: null }) },
        include: { responsavel: { select: { id: true, nome: true } }, predioCompartilhado: true },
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
            distrito: criada.distrito,
            predio: criada.predio,
            unidadePrincipalId: criada.unidadePrincipalId,
            predioCompartilhadoId: criada.predioCompartilhadoId,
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
    const unidade = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(70261001)`;
      const antes = await tx.unidade.findUnique({ where: { id: req.params.id } });
      if (!antes) throw new AppError('Unidade não encontrada.', 404);
      const { novoPredio, predioCompartilhadoId, ...dados } = req.body;
      const predioId = await resolverPredio(tx, { novoPredio, predioCompartilhadoId, unidadePrincipalId: dados.unidadePrincipalId }, req.usuario!.sub);
      const mudouPredio = predioId !== undefined && (predioId !== antes.predioCompartilhadoId || Boolean(antes.unidadePrincipalId));
      const principalId = mudouPredio ? null : dados.unidadePrincipalId === undefined ? antes.unidadePrincipalId : dados.unidadePrincipalId;
      let predioAtualizado = predioId;
      if (principalId && principalId !== antes.unidadePrincipalId) {
        predioAtualizado = (await validarUnidadePrincipal(tx, principalId, antes.id)).predioCompartilhadoId;
      }
      const predioVinculado = predioAtualizado === undefined ? antes.predioCompartilhadoId : predioAtualizado;
      if (dados.responsavelId) await validarResponsavel(tx, dados.responsavelId, req.params.id, Boolean(predioVinculado));
      if (!principalId && dados.predio === null && !antes.predioCompartilhadoId &&
        await tx.unidade.count({ where: { unidadePrincipalId: antes.id } })) {
        throw new AppError('Informe o nome do prédio enquanto houver subunidades vinculadas.', 422);
      }
      const atualizada = await tx.unidade.update({
        where: { id: antes.id },
        data: { ...dados, unidadePrincipalId: principalId, predioCompartilhadoId: predioAtualizado,
          ...((principalId || (mudouPredio && predioVinculado)) && { distrito: null, predio: null }) },
        include: { responsavel: { select: { id: true, nome: true } }, unidadePrincipal: unidadePrincipalResumo, predioCompartilhado: true },
      });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_UNIDADE', entidade: 'unidade',
        entidadeId: atualizada.id, dadosAntes: antes, dadosDepois: atualizada,
      }, tx);
      return atualizada;
    });
    res.json(unidade);
  },
);

unidadesRouter.delete('/:id', permitirCom('CONFIGURACOES_GERENCIAR'), async (req, res) => {
  const unidade = await prisma.unidade.findUnique({
    where: { id: req.params.id },
    include: {
      _count: {
        select: { equipamentos: true, solicitacoesOrigem: true, manutencoes: true, documentosGestao: true, subunidades: true },
      },
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  const vinculos = unidade._count;
  if (vinculos.subunidades > 0) throw new AppError('Desvincule as subunidades antes de excluir esta unidade.', 422);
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
