import multer from 'multer';
import { detectarFormato } from '../../lib/uploads';
import { Perfil } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitir, permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';

export const programacoesRouter = Router();
programacoesRouter.use(autenticar);

programacoesRouter.get('/preventiva-ativa', permitir(Perfil.UNIDADE), async (req, res) => {
  const unidadeId = req.usuario!.unidadeId;
  if (!unidadeId) return res.json(null);
  res.json(await prisma.programacaoManutencao.findFirst({
    where: { unidadeId, tipo: 'PREVENTIVA', modalidade: 'CIVIL', iniciadaEm: { not: null }, concluidaEm: null },
    select: { titulo: true, chamadoPreventiva: { select: { id: true, numero: true } } },
  }));
});

programacoesRouter.use(permitirCom('MANUTENCAO_TRIAR'));

const tipoSchema = z.enum(['PREVENTIVA', 'ALTERACAO_LAYOUT']);
const modalidadeSchema = z.enum(['CIVIL', 'EQUIPAMENTO']);
const select = {
  id: true, tipo: true, modalidade: true, titulo: true, etapa: true, iniciadaEm: true, chamadoPreventiva: { select: { id: true, numero: true, status: true } }, observacoes: true, dataPrevista: true, concluidaEm: true,
  equipamentoInstalacao: { select: { id: true, tombamento: true, descricao: true } },
  setoresLayout: true, servicosLayout: true, processoSei: true, pbaFormato: true,
  unidade: { select: { id: true, nome: true } },
} as const;
const entrada = z.object({
  tipo: tipoSchema,
  modalidade: modalidadeSchema,
  unidadeId: z.string().uuid(),
  titulo: z.string().trim().min(3).max(120),
  etapa: z.number().int().min(1).max(4).optional(),
  dataPrevista: z.iso.date(),
  observacoes: z.string().trim().max(2000).optional(),
  processoSei: z.string().trim().max(80).optional(),
  equipamentoInstalacaoId: z.string().uuid().optional(),
  setoresIds: z.array(z.string().uuid()).max(100).optional().transform((ids) => [...new Set(ids)]),
  servicosIds: z.array(z.string().uuid()).max(100).optional().transform((ids) => [...new Set(ids)]),
});
const consulta = z.object({
  tipo: tipoSchema,
  modalidade: modalidadeSchema.optional(),
  unidadeId: z.string().uuid().optional(),
  programacaoId: z.string().uuid().optional(),
  situacao: z.enum(['abertas', 'concluidas', 'todas']).default('abertas'),
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});
const POR_PAGINA = 25;

programacoesRouter.get('/', async (req, res) => {
  const validacao = consulta.safeParse(req.query);
  if (!validacao.success) throw new AppError('Filtros do cronograma inválidos.', 422);
  const { tipo, modalidade, unidadeId, programacaoId, situacao, pagina } = validacao.data;
  const where = { id: programacaoId, tipo, modalidade, unidadeId, concluidaEm: situacao === 'todas' ? undefined : situacao === 'abertas' ? null : { not: null } };
  const [total, itens] = await prisma.$transaction([
    prisma.programacaoManutencao.count({ where }),
    prisma.programacaoManutencao.findMany({ where, select, orderBy: [{ dataPrevista: 'asc' }, { id: 'asc' }], skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
  ]);
  res.json({ itens, total, porPagina: POR_PAGINA });
});

programacoesRouter.get('/equipamentos-instalacao', async (req, res) => {
  const unidade = z.string().uuid().safeParse(req.query.unidadeId);
  if (!unidade.success) throw new AppError('Selecione uma unidade válida.', 422);
  res.json(await prisma.equipamento.findMany({
    where: { unidadeId: unidade.data, unidadeTemporariaId: null, status: 'ATIVO' },
    select: { id: true, tombamento: true, descricao: true },
    orderBy: { tombamento: 'asc' },
  }));
});

programacoesRouter.get('/equipamentos-preventiva', async (req, res) => {
  const unidade = z.string().uuid().safeParse(req.query.unidadeId);
  if (!unidade.success) throw new AppError('Selecione uma unidade válida.', 422);
  res.json(await prisma.equipamento.findMany({
    where: {
      status: { not: 'BAIXADO' },
      OR: [{ unidadeTemporariaId: unidade.data }, { unidadeId: unidade.data, unidadeTemporariaId: null }],
    },
    select: {
      id: true, tombamento: true, descricao: true, setor: { select: { nome: true } },
      tipoEquipamento: { select: { categoria: { select: { nome: true } } } },
    },
    orderBy: [{ descricao: 'asc' }, { tombamento: 'asc' }],
  }));
});

const pbaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, fields: 1, files: 1 } });

programacoesRouter.post('/', pbaUpload.single('pba'), (req, _res, next) => {
  if (req.is('multipart/form-data')) {
    try { req.body = JSON.parse(req.body.dados); }
    catch { return next(new AppError('Dados da programação inválidos.', 422)); }
  }
  next();
}, validarBody(entrada), async (req, res) => {
  const { setoresIds, servicosIds, ...dados } = req.body as z.infer<typeof entrada>;
  const layout = dados.tipo === 'ALTERACAO_LAYOUT';
  if (!layout && (req.file || dados.processoSei || dados.equipamentoInstalacaoId ||
    (dados.modalidade !== 'CIVIL' && (setoresIds.length || servicosIds.length)))) {
    throw new AppError('Os dados de PBA, serviços, setores e SEI são da alteração de layout.', 422);
  }
  if (layout && !dados.processoSei) throw new AppError('Informe o número do processo SEI.', 422);
  if (layout && !servicosIds.length) throw new AppError('Selecione ao menos uma categoria de serviço.', 422);
  const formato = req.file ? detectarFormato(req.file.buffer) : null;
  if (req.file && !formato) throw new AppError('Envie o PBA em PDF, JPEG, PNG ou WebP.', 422);
  const item = await prisma.$transaction(async (tx) => {
    const unidade = await tx.unidade.findFirst({ where: { id: dados.unidadeId, ativo: true }, select: { id: true } });
    if (!unidade) throw new AppError('Selecione uma unidade ativa.', 422);
    if (dados.equipamentoInstalacaoId && !await tx.equipamento.findFirst({
      where: { id: dados.equipamentoInstalacaoId, unidadeId: dados.unidadeId, unidadeTemporariaId: null, status: 'ATIVO' },
      select: { id: true },
    })) throw new AppError('Selecione um equipamento ativo já entregue à unidade escolhida.', 422);
    const setores = setoresIds.length ? await tx.setor.findMany({
      where: { id: { in: setoresIds }, unidadeId: dados.unidadeId, ativo: true },
      select: { nome: true }, orderBy: { nome: 'asc' },
    }) : [];
    const servicos = servicosIds.length ? await tx.categoriaCivil.findMany({
      where: { id: { in: servicosIds }, ativo: true }, select: { nome: true }, orderBy: { nome: 'asc' },
    }) : [];
    if (setores.length !== setoresIds.length) throw new AppError('Selecione setores ativos da unidade escolhida.', 422);
    if (servicos.length !== servicosIds.length) throw new AppError('Selecione categorias civis ativas.', 422);
    const detalhes = { setoresLayout: setores.map(({ nome }) => nome), servicosLayout: servicos.map(({ nome }) => nome), pbaFormato: formato };
    const novo = await tx.programacaoManutencao.create({
      data: { ...dados, ...detalhes, processoSei: dados.processoSei || null, pbaArquivo: req.file?.buffer, dataPrevista: new Date(`${dados.dataPrevista}T00:00:00Z`), criadoPorId: req.usuario!.sub },
      select,
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'CRIAR_PROGRAMACAO_MANUTENCAO', entidade: 'programacao_manutencao', entidadeId: novo.id,
      dadosDepois: { ...dados, ...detalhes },
    }, tx);
    return novo;
  });
  res.status(201).json(item);
});

programacoesRouter.get('/:id/pba', async (req, res) => {
  const item = await prisma.programacaoManutencao.findUnique({
    where: { id: req.params.id }, select: { pbaArquivo: true, pbaFormato: true },
  });
  if (!item?.pbaArquivo || !item.pbaFormato) throw new AppError('PBA não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', `attachment; filename="pba.${item.pbaFormato}"`);
  res.type(item.pbaFormato).send(item.pbaArquivo);
});

programacoesRouter.patch('/:id/ativar', validarBody(z.object({ fase: z.enum(['ESTUDO', 'AGENDADA']) })), async (req, res) => {
  const resultado = await prisma.$transaction(async (tx) => {
    const programacao = await tx.programacaoManutencao.findUnique({
      where: { id: req.params.id }, select: { id: true, unidadeId: true, tipo: true, modalidade: true, titulo: true, etapa: true, dataPrevista: true,
        observacoes: true, setoresLayout: true, servicosLayout: true },
    });
    if (programacao?.tipo !== 'PREVENTIVA' || programacao.modalidade !== 'CIVIL') {
      throw new AppError('Selecione uma preventiva civil.', 422);
    }
    await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${programacao.unidadeId} FOR UPDATE`;
    const ativa = await tx.programacaoManutencao.findFirst({
      where: { unidadeId: programacao.unidadeId, tipo: 'PREVENTIVA', modalidade: 'CIVIL', iniciadaEm: { not: null }, concluidaEm: null },
      select: { id: true },
    });
    if (ativa) throw new AppError('Já existe uma preventiva civil ativa nesta unidade.', 409);
    const estudo = req.body.fase === 'ESTUDO';
    const categoria = programacao.servicosLayout.length === 1
      ? await tx.categoriaCivil.findFirst({ where: { nome: programacao.servicosLayout[0], ativo: true }, select: { id: true } })
      : null;
    const setores = programacao.setoresLayout.length ? await tx.setor.findMany({
      where: { unidadeId: programacao.unidadeId, ativo: true, nome: { in: programacao.setoresLayout } },
      select: { id: true },
    }) : [];
    const chamado = await tx.manutencao.create({
      data: {
        tipo: 'CIVIL', unidadeId: programacao.unidadeId, solicitanteId: req.usuario!.sub,
        titulo: programacao.titulo.slice(0, 80),
        status: estudo ? 'AGUARDANDO_AVALIACAO_TECNICA' : 'PENDENTE_APROVACAO',
        categoriaCivilId: categoria?.id,
        setores: { create: setores.map(({ id }) => ({ setorId: id })) },
        localAfetado: programacao.setoresLayout.join(', ') || null,
        descricaoProblema: [
          estudo ? 'Estudo de preventiva' : 'Preventiva agendada',
          `Data prevista: ${programacao.dataPrevista.toISOString().slice(0, 10).split('-').reverse().join('/')}`,
          programacao.etapa && `Etapa ${programacao.etapa}`,
          programacao.servicosLayout.length && `Categorias: ${programacao.servicosLayout.join(', ')}`,
          programacao.observacoes,
        ].filter(Boolean).join('\n'),
      },
      select: { id: true },
    });
    const alterada = await tx.programacaoManutencao.updateMany({
      where: { id: programacao.id, iniciadaEm: null, concluidaEm: null },
      data: { iniciadaEm: new Date(), chamadoPreventivaId: chamado.id },
    });
    if (!alterada.count) throw new AppError('A preventiva já foi iniciada ou concluída.', 409);
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'ATIVAR_PREVENTIVA_CIVIL', entidade: 'manutencao', entidadeId: chamado.id,
      dadosDepois: { programacaoId: programacao.id, fase: req.body.fase },
    }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id: programacao.id }, select });
  });
  res.json(resultado);
});

programacoesRouter.patch('/:id/concluir', async (req, res) => {
  const item = await prisma.$transaction(async (tx) => {
    const alterado = await tx.programacaoManutencao.updateMany({
      where: { id: req.params.id, concluidaEm: null }, data: { concluidaEm: new Date() },
    });
    if (!alterado.count) throw new AppError('Programação inexistente ou já concluída.', 409);
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'CONCLUIR_PROGRAMACAO_MANUTENCAO', entidade: 'programacao_manutencao', entidadeId: req.params.id,
    }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id: req.params.id }, select });
  });
  res.json(item);
});
