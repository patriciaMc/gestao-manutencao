import { Router } from 'express';
import { z } from 'zod';
import { EstadoConservacao, MotivoBaixa, Perfil, StatusEquipamento } from '@prisma/client';
import { autenticar } from '../../middlewares/auth';
import { permitirCom, restringirOperador } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import * as service from './equipamentos.service';
import { carregarEquipamentoChamado, consultarEquipamentosChamado } from './equipamentos-chamados';
import { consultarPainel } from './inventario-painel.service';
import { AppError } from '../../errors/AppError';
import { exigirSetorDoChamado } from '../../lib/escopo-triagem';

export const equipamentosRouter = Router();

equipamentosRouter.use(autenticar);

equipamentosRouter.get('/', restringirOperador('INVENTARIO_GERENCIAR', 'RELATORIOS_VISUALIZAR'), async (req, res) => {
  const equipamentos = await service.listar(req.usuario!, {
    unidadeId: req.query.unidadeId as string | undefined,
    tipoEquipamentoId: req.query.tipoEquipamentoId as string | undefined,
    categoriaId: req.query.categoriaId as string | undefined,
    estadoConservacao: req.query.estadoConservacao as EstadoConservacao | undefined,
    status: req.query.status as StatusEquipamento | undefined,
    busca: req.query.busca as string | undefined,
  });
  res.json(equipamentos);
});

const painelSchema = z.object({
  unidadeId: z.string().uuid().optional(),
  categoriaId: z.string().uuid().optional(),
  tipoEquipamentoId: z.string().uuid().optional(),
  status: z.nativeEnum(StatusEquipamento).optional(),
  estadoConservacao: z.nativeEnum(EstadoConservacao).optional(),
  busca: z.string().trim().max(200).optional(),
});

// Antes de /:id: painel usa o mesmo escopo e critérios da listagem, sem paginação de indicadores.
equipamentosRouter.get('/painel', permitirCom(['INVENTARIO_GERENCIAR', 'RELATORIOS_VISUALIZAR'], Perfil.UNIDADE, Perfil.GALPAO), async (req, res) => {
  const entrada = painelSchema.safeParse(req.query);
  if (!entrada.success) throw new AppError('Filtros do inventário inválidos.', 422);
  res.json(await consultarPainel(req.usuario!, entrada.data));
});

equipamentosRouter.get('/relatorio-unidade', permitirCom('RELATORIOS_VISUALIZAR'), async (req, res) => {
  exigirSetorDoChamado(req.usuario!, 'PATRIMONIO');
  const filtros = painelSchema.pick({ busca: true }).extend({ unidadeId: z.string().uuid() }).parse(req.query);
  res.json(await service.registrosGerenciaisDaUnidade(req.usuario!, filtros));
});

equipamentosRouter.get('/por-patrimonio', permitirCom('MANUTENCAO_ESCREVER', Perfil.UNIDADE), async (req, res) => {
  const { numero, unidadeId } = z.object({
    numero: z.string().trim().min(1).max(200),
    unidadeId: z.string().uuid().optional(),
  }).parse(req.query);
  const unidade = req.usuario!.perfil === Perfil.UNIDADE ? req.usuario!.unidadeId : unidadeId;
  if (!unidade) throw new AppError('Selecione a unidade do equipamento.', 422);
  res.json(await service.buscarParaManutencao(numero, unidade));
});

const filtrosChamado = z.object({
  unidadeId: z.string().uuid().optional(),
  setorId: z.union([z.literal('sem-setor'), z.string().uuid()]).optional(),
  categoriaId: z.string().uuid().optional(),
  busca: z.string().trim().max(120).optional(),
  pagina: z.coerce.number().int().min(1).max(100000).default(1),
}).strict();
const podeAbrirChamado = permitirCom('MANUTENCAO_ESCREVER', Perfil.UNIDADE);

equipamentosRouter.get('/para-chamado', podeAbrirChamado, async (req, res) => {
  const entrada = filtrosChamado.safeParse(req.query);
  if (!entrada.success) throw new AppError('Confira os filtros da busca de equipamentos.', 422);
  const { perfil, unidadeId } = req.usuario!;
  if (perfil === Perfil.UNIDADE && !unidadeId) throw new AppError('Sua conta precisa estar vinculada a uma unidade.', 403);
  const unidade = perfil === Perfil.UNIDADE ? unidadeId : entrada.data.unidadeId;
  if (!unidade) throw new AppError('Selecione uma unidade para consultar os equipamentos.', 422);
  res.json(await consultarEquipamentosChamado(unidade, entrada.data));
});

equipamentosRouter.get('/para-chamado/:id', podeAbrirChamado, async (req, res) => {
  const { perfil, unidadeId } = req.usuario!;
  if (perfil === Perfil.UNIDADE && !unidadeId) throw new AppError('Sua conta precisa estar vinculada a uma unidade.', 403);
  const item = await carregarEquipamentoChamado(req.params.id, perfil === Perfil.UNIDADE ? unidadeId ?? undefined : undefined);
  if (!item) throw new AppError('Equipamento indisponível para abrir chamado. Escolha outro item no inventário.', 404);
  res.json(item);
});

equipamentosRouter.get('/:id', async (req, res) => {
  const equipamento = await service.buscarPorId(req.usuario!, req.params.id);
  res.json(equipamento);
});

const valorAquisicaoSchema = z.number().min(0).max(9_999_999_999.99).multipleOf(0.01).nullish();

const cadastroSchema = z.object({
  tombamento: z.string().min(1, 'informe o número de tombamento'),
  descricao: z.string().min(2).optional(),
  tipoEquipamentoId: z.string().uuid(),
  unidadeId: z.string().uuid(),
  estadoConservacao: z.nativeEnum(EstadoConservacao),
  emendaParlamentar: z.boolean().default(false),
  dataAquisicao: z.coerce.date().nullable().optional(),
  valorAquisicao: valorAquisicaoSchema,
  observacoes: z.string().nullable().optional(),
  setorId: z.string().uuid().nullable().optional(),
  nomenclaturaEpublica: z.string().trim().min(1).max(200).nullable().optional(),
});

// UC02 — cadastro manual pelo Galpão (o Administrador também pode)
equipamentosRouter.post(
  '/',
  permitirCom('INVENTARIO_GERENCIAR', Perfil.GALPAO),
  validarBody(cadastroSchema),
  async (req, res) => {
    const equipamento = await service.cadastrar(req.usuario!.sub, req.body);
    res.status(201).json(equipamento);
  },
);

const atualizacaoSchema = z.object({
  valorAquisicao: valorAquisicaoSchema,
  descricao: z.string().min(2).optional(),
  estadoConservacao: z.nativeEnum(EstadoConservacao).optional(),
  observacoes: z.string().nullable().optional(),
  setorId: z.string().uuid().nullable().optional(),
  nomenclaturaEpublica: z.string().trim().min(1).max(200).nullable().optional(),
  emendaParlamentar: z.boolean().optional(),
});

equipamentosRouter.patch(
  '/:id',
  permitirCom('INVENTARIO_GERENCIAR', Perfil.GALPAO),
  validarBody(atualizacaoSchema),
  async (req, res) => {
    const equipamento = await service.atualizar(req.usuario!, req.params.id, req.body);
    res.json(equipamento);
  },
);

equipamentosRouter.patch(
  '/:id/localizacao',
  permitirCom('INVENTARIO_GERENCIAR'),
  validarBody(z.object({ unidadeId: z.string().uuid(), setorId: z.string().uuid().nullable() })),
  async (req, res) => {
    await service.alterarLocalizacao(req.usuario!.sub, req.params.id, req.body);
    res.json(await service.buscarPorId(req.usuario!, req.params.id));
  },
);

// Baixa manual (leilão, extravio, roubo...)
equipamentosRouter.post(
  '/:id/baixa',
  permitirCom('INVENTARIO_GERENCIAR'),
  validarBody(
    z.object({
      motivo: z.nativeEnum(MotivoBaixa),
      observacao: z.string().min(2).optional(),
    }),
  ),
  async (req, res) => {
    const equipamento = await service.darBaixa(req.usuario!.sub, req.params.id, req.body);
    res.json(equipamento);
  },
);
