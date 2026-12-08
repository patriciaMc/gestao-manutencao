import { registrarSolicitante } from '../manutencoes/manutencoes.service';
import multer from 'multer';
import { detectarFormato } from '../../lib/uploads';
import { Perfil, type Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { exigirSetorDoChamado, setorDosChamados } from '../../lib/escopo-triagem';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitir, permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';
import { regrasDoCronograma, tipoCronogramaSchema } from '../unidades/gestao-unidade.schema';
import { calendarioCronogramas, prefixoFeriados } from './feriados';
import {
  camposCiclosReservatorios, filtroCiclosReservatorios, lerCicloReservatorios, ordemCiclosReservatorios,
  periodoReservatorios, periodosReservatorios, registroAnteriorReservatorios, tituloReservatorios,
} from './reservatorios';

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

programacoesRouter.get('/feriados', permitirCom(['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR', 'CONFIGURACOES_GERENCIAR']), async (_req, res) => {
  res.json(calendarioCronogramas(await prisma.configuracaoSistema.findMany({ where: { chave: { startsWith: prefixoFeriados } } })));
});

const entradaFeriados = z.object({ ano: z.number().int().min(2000).max(2100), datas: z.array(z.iso.date()).min(1).max(100) })
  .refine(({ ano, datas }) => datas.every((data) => data.startsWith(`${ano}-`)), 'Todas as datas devem pertencer ao ano selecionado.');

programacoesRouter.patch('/feriados', permitirCom('CONFIGURACOES_GERENCIAR'), validarBody(entradaFeriados), async (req, res) => {
  const { ano, datas } = req.body as z.infer<typeof entradaFeriados>;
  const chave = `${prefixoFeriados}${ano}`;
  const ordenadas = [...new Set(datas)].sort();
  const valor = JSON.stringify(ordenadas);
  await prisma.$transaction(async (tx) => {
    await tx.configuracaoSistema.upsert({ where: { chave }, create: { chave, valor }, update: { valor } });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ATUALIZAR_FERIADOS_CRONOGRAMA', entidade: 'configuracao_sistema', entidadeId: chave, dadosDepois: { ano, datas: ordenadas } }, tx);
  });
  res.json(ordenadas);
});

programacoesRouter.get('/reservatorios/proximas', permitirCom('PLANEJAMENTO_EDITAR'), permitirCom('MANUTENCAO_AVALIAR'),
  permitirCom(['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR']), async (req, res) => {
    exigirSetorDoChamado(req.usuario!, 'CIVIL');
    const [itens, feriados] = await Promise.all([
      prisma.programacaoManutencao.findMany({
        where: { ...filtroCiclosReservatorios, unidade: { ativo: true } },
        orderBy: [{ dataPrevista: 'desc' }, { id: 'desc' }], distinct: ['unidadeId'],
        select: { unidade: { select: { id: true, nome: true, dadosGestao: true } }, dataPrevista: true },
      }),
      prisma.configuracaoSistema.findMany({ where: { chave: { startsWith: prefixoFeriados } } }),
    ]);
    res.json({ calendario: calendarioCronogramas(feriados), itens: itens.map(({ unidade, dataPrevista }) => {
      const regra = regrasDoCronograma(unidade.dadosGestao, 'RESERVATORIOS');
      return { id: unidade.id, nome: unidade.nome, dataPrevista, regras: regra.success ? regra.data : null };
    }) });
  });

const lerPlanejamento = permitirCom(['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR']);
const editarPlanejamento = permitirCom('PLANEJAMENTO_EDITAR');
programacoesRouter.use((req, res, next) =>
  (req.method === 'GET' || req.method === 'HEAD' ? lerPlanejamento : editarPlanejamento)(req, res, next));

programacoesRouter.use((req, _res, next) => {
  const setor = setorDosChamados(req.usuario!);
  if (setor === 'PATRIMONIO' || (setor === 'EQUIPAMENTO' && /^\/(reservatorios|rocada|calhas|dedetizacao)(?:\/|$)/.test(req.path))) {
    throw new AppError('O cronograma pertence a outro setor.', 403);
  }
  next();
});

programacoesRouter.get('/reservatorios/ciclos', async (_req, res) => {
  const registros = await prisma.programacaoManutencao.findMany({
    where: { ...filtroCiclosReservatorios, unidade: { ativo: true } },
    orderBy: [...ordemCiclosReservatorios], select: camposCiclosReservatorios,
  });
  type Resumo = { data: string; periodo: ReturnType<typeof lerCicloReservatorios>['periodo']; chamado: typeof registros[number]['chamadoPreventiva'] };
  const ciclos = new Map<string, { unidadeId: string; atual: Resumo; anterior: Resumo | NonNullable<ReturnType<typeof lerCicloReservatorios>['anterior']> | null }>();
  for (const registro of registros) {
    const ciclo = lerCicloReservatorios(registro);
    const resumo: Resumo = { data: registro.dataPrevista.toISOString().slice(0, 10), periodo: ciclo.periodo, chamado: registro.chamadoPreventiva };
    const unidade = ciclos.get(registro.unidadeId);
    if (!unidade) {
      ciclos.set(registro.unidadeId, { unidadeId: registro.unidadeId, atual: resumo, anterior: ciclo.anterior ?? null });
    } else if (resumo.data < unidade.atual.data && (!unidade.anterior || resumo.data > unidade.anterior.data)) {
      unidade.anterior = resumo;
    }
  }
  res.json([...ciclos.values()]);
});

const tipoSchema = z.enum(['PREVENTIVA', 'ALTERACAO_LAYOUT']);
const modalidadeSchema = z.enum(['CIVIL', 'EQUIPAMENTO']);
const chamadoPreventiva = { select: { id: true, numero: true, status: true } } as const;
const select = {
  prestadoresPrevistos: true,
  etapasGeradas: { select: { etapa: true, chamadoPreventiva }, orderBy: { etapa: 'asc' } },
  id: true, tipo: true, modalidade: true, titulo: true, etapa: true, iniciadaEm: true, chamadoPreventiva, observacoes: true, dataPrevista: true, concluidaEm: true, canceladaEm: true, motivoCancelamento: true,
  equipamentoInstalacao: { select: { id: true, tombamento: true, descricao: true } },
  setoresLayout: true, servicosLayout: true, processoSei: true, pbaFormato: true,
  unidade: { select: { id: true, nome: true } },
} as const;
const tituloHidrantes = 'Inspeção de Hidrantes e Teste Hidrostático';
const dadosHidrantes = z.object({
  ultimoTeste: z.iso.date().optional(),
  mangueiras: z.array(z.object({
    quantidade: z.number().int().min(1).max(10000),
    metragem: z.number().min(0.01).max(1000),
  })).min(1).max(50),
});
const tituloIluminacao = 'Iluminação de emergência';
const periodosSubstituicao = { MANHA: 'Manhã', TARDE: 'Tarde', INTEGRAL: 'Dia inteiro' } as const;
const dadosIluminacao = z.object({
  luminarias: z.number().int().min(0).max(10000),
  placas: z.number().int().min(0).max(10000),
  substituicao: z.object({ data: z.iso.date(), periodo: z.enum(['MANHA', 'TARDE', 'INTEGRAL']) }).nullable(),
});
const tituloFontanario = 'Splash ou fontanário';
const atividadesFontanario = { MANUTENCAO: 'Manutenção', CONTROLE_PH: 'Controle de pH', ROTINA_MENSAL: 'Rotina mensal' } as const;
const dadosFontanario = z.object({
  atividade: z.enum(['MANUTENCAO', 'CONTROLE_PH', 'ROTINA_MENSAL']),
  periodo: z.enum(['MANHA', 'TARDE', 'INTEGRAL']),
});
const entrada = z.object({
  tipo: tipoSchema,
  modalidade: modalidadeSchema,
  unidadeId: z.string().uuid(),
  titulo: z.string().trim().min(3).max(120),
  etapa: z.number().int().min(1).max(4).optional(),
  dataPrevista: z.iso.date(),
  categoriaCronograma: tipoCronogramaSchema.optional(),
  hidrantes: dadosHidrantes.optional(),
  iluminacao: dadosIluminacao.optional(),
  fontanario: dadosFontanario.optional(),
  observacoes: z.string().trim().max(2000).optional(),
  processoSei: z.string().trim().max(80).optional(),
  equipamentoInstalacaoId: z.string().uuid().optional(),
  prestadoresIds: z.array(z.string().uuid()).max(100).optional().transform((ids) => [...new Set(ids)]),
  setoresIds: z.array(z.string().uuid()).max(100).optional().transform((ids) => [...new Set(ids)]),
  servicosIds: z.array(z.string().uuid()).max(100).optional().transform((ids) => [...new Set(ids)]),
});
const consulta = z.object({
  tipo: tipoSchema,
  modalidade: modalidadeSchema.optional(),
  unidadeId: z.string().uuid().optional(),
  programacaoId: z.string().uuid().optional(),
  titulo: z.string().trim().min(1).max(120).optional(),
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  ordem: z.enum(['asc', 'desc']).default('asc'),
  situacao: z.enum(['abertas', 'concluidas', 'canceladas', 'validas', 'todas']).default('abertas'),
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
});
const POR_PAGINA = 25;

programacoesRouter.get('/', async (req, res) => {
  const validacao = consulta.safeParse(req.query);
  if (!validacao.success) throw new AppError('Filtros do cronograma inválidos.', 422);
  const { tipo, modalidade, unidadeId, programacaoId, titulo, ordem, situacao, pagina, mes } = validacao.data;
  const setor = setorDosChamados(req.usuario!);
  if (modalidade) exigirSetorDoChamado(req.usuario!, modalidade);
  const modoConsulta = setor === 'CIVIL' || setor === 'EQUIPAMENTO' ? setor : modalidade;
  const inicioMes = mes ? new Date(`${mes}-01T00:00:00Z`) : undefined;
  const fimMes = inicioMes ? new Date(inicioMes.getTime()) : undefined;
  if (fimMes) fimMes.setUTCMonth(fimMes.getUTCMonth() + 1);
  const where = { programacaoOrigemId: null, id: programacaoId, tipo, modalidade: modoConsulta, unidadeId,
    titulo: titulo === tituloHidrantes ? { in: [tituloHidrantes, 'Inspeção de hidrantes', 'Teste hidrostático'] } : titulo,
    dataPrevista: inicioMes ? { gte: inicioMes, lt: fimMes } : undefined, concluidaEm: situacao === 'abertas' ? null : situacao === 'concluidas' ? { not: null } : undefined,
    canceladaEm: situacao === 'todas' ? undefined : situacao === 'canceladas' ? { not: null } : null };
  const [total, itens] = await prisma.$transaction([
    prisma.programacaoManutencao.count({ where }),
    prisma.programacaoManutencao.findMany({ where, select, orderBy: [{ dataPrevista: ordem }, { id: 'asc' }], skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
  ]);
  res.json({ itens, total, porPagina: POR_PAGINA });
});

programacoesRouter.get('/prestadores-preventiva', async (_req, res) => {
  res.json(await prisma.prestadorServico.findMany({ select: { id: true, nome: true }, orderBy: { nome: 'asc' } }));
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
      tipoEquipamento: { select: { nome: true, categoria: { select: { nome: true } } } },
    },
    orderBy: [{ descricao: 'asc' }, { tombamento: 'asc' }],
  }));
});

async function nomesDosPrestadores(tx: Prisma.TransactionClient, ids: string[]) {
  if (!ids.length) return [];
  const prestadores = await tx.prestadorServico.findMany({
    where: { id: { in: ids } }, select: { nome: true }, orderBy: { nome: 'asc' },
  });
  if (prestadores.length !== ids.length) throw new AppError('Confira os prestadores selecionados.', 422);
  return prestadores.map(({ nome }) => nome);
}

const pbaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, fields: 1, files: 1 } });

programacoesRouter.post('/', pbaUpload.single('pba'), (req, _res, next) => {
  if (req.is('multipart/form-data')) {
    try { req.body = JSON.parse(req.body.dados); }
    catch { return next(new AppError('Dados da programação inválidos.', 422)); }
  }
  next();
}, validarBody(entrada), async (req, res) => {
  const { setoresIds, servicosIds, prestadoresIds, categoriaCronograma, hidrantes, iluminacao, fontanario, ...dados } = req.body as z.infer<typeof entrada>;
  exigirSetorDoChamado(req.usuario!, dados.modalidade);
  const layout = dados.tipo === 'ALTERACAO_LAYOUT';
  const testeHidrantes = !layout && dados.modalidade === 'CIVIL' && categoriaCronograma === 'HIDRANTES' && dados.titulo === tituloHidrantes;
  const vistoriaIluminacao = !layout && dados.modalidade === 'CIVIL' && categoriaCronograma === 'LUZES_EMERGENCIA' && dados.titulo === tituloIluminacao;
  const vistoriaFontanario = !layout && dados.modalidade === 'CIVIL' && categoriaCronograma === 'SPLASH_FONTANARIO' && dados.titulo === tituloFontanario;
  if (Boolean(fontanario) !== vistoriaFontanario) throw new AppError('Informe o período e a atividade do splash ou fontanário.', 422);
  if (Boolean(iluminacao) !== vistoriaIluminacao) throw new AppError('Confira os dados da vistoria de iluminação de emergência.', 422);
  if (iluminacao?.substituicao && iluminacao.substituicao.data < dados.dataPrevista) {
    throw new AppError('A substituição deve ser na data da vistoria ou depois.', 422);
  }
  if (hidrantes && !testeHidrantes) throw new AppError('Os dados de mangueiras pertencem à inspeção de hidrantes.', 422);
  if (testeHidrantes && !hidrantes) throw new AppError('Informe as quantidades e os comprimentos das mangueiras.', 422);
  if (hidrantes?.ultimoTeste && hidrantes.ultimoTeste >= dados.dataPrevista) {
    throw new AppError('A data do próximo teste deve ser posterior à do último.', 422);
  }
  if (!layout && ((req.file && !testeHidrantes) || dados.processoSei || dados.equipamentoInstalacaoId ||
    (dados.modalidade !== 'CIVIL' && (setoresIds.length || servicosIds.length)))) {
    throw new AppError('Os dados de PBA, serviços, setores e SEI são da alteração de layout.', 422);
  }
  if (layout && !dados.processoSei) throw new AppError('Informe o número do processo SEI.', 422);
  if (layout && !servicosIds.length) throw new AppError('Selecione ao menos uma categoria de serviço.', 422);
  const formato = req.file ? detectarFormato(req.file.buffer) : null;
  if (req.file && testeHidrantes && formato !== 'pdf') throw new AppError('Envie o laudo em PDF.', 422);
  if (req.file && !formato) throw new AppError('Envie o PBA em PDF, JPEG, PNG ou WebP.', 422);
  const item = await prisma.$transaction(async (tx) => {
    const unidade = await tx.unidade.findFirst({ where: { id: dados.unidadeId, ativo: true }, select: { id: true, dadosGestao: true } });
    if (!unidade) throw new AppError('Selecione uma unidade ativa.', 422);
    const tipoRegra = layout ? 'ALTERACAO_LAYOUT' : dados.modalidade === 'EQUIPAMENTO' ? 'PREVENTIVA_EQUIPAMENTOS' : categoriaCronograma ?? 'PREVENTIVA_CIVIL';
    const regras = regrasDoCronograma(unidade.dadosGestao, tipoRegra);
    const dataPrevista = new Date(`${dados.dataPrevista}T00:00:00Z`);
    if (regras.success && regras.data.dias.length && !regras.data.dias.includes(dataPrevista.getUTCDay())) {
      throw new AppError('Escolha uma data que corresponda aos dias permitidos pela unidade.', 422);
    }
    if (fontanario && regras.success && regras.data.periodo !== 'LIVRE' && regras.data.periodo !== fontanario.periodo) {
      throw new AppError('Escolha o período permitido para esta unidade.', 422);
    }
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
    const prestadoresPrevistos = await nomesDosPrestadores(tx, prestadoresIds);
    const detalhes = { prestadoresPrevistos, setoresLayout: setores.map(({ nome }) => nome), servicosLayout: servicos.map(({ nome }) => nome), pbaFormato: formato };
    const observacoes = hidrantes ? [
      hidrantes.ultimoTeste && `Último teste: ${hidrantes.ultimoTeste.split('-').reverse().join('/')}`,
      `Total de mangueiras: ${hidrantes.mangueiras.reduce((total, grupo) => total + grupo.quantidade, 0)}`,
      ...hidrantes.mangueiras.map(({ quantidade, metragem }) => `${quantidade} × ${metragem.toLocaleString('pt-BR')} m por mangueira`),
      dados.observacoes,
    ].filter(Boolean).join('\n') : iluminacao ? [
      `Luminárias de emergência: ${iluminacao.luminarias}`,
      `Placas refletivas de saída: ${iluminacao.placas}`,
      `Substituição necessária: ${iluminacao.substituicao ? 'Sim' : 'Não'}`,
      ...(iluminacao.substituicao ? [
        `Data da substituição: ${iluminacao.substituicao.data.split('-').reverse().join('/')}`,
        `Período da substituição: ${periodosSubstituicao[iluminacao.substituicao.periodo]}`,
      ] : []),
      dados.observacoes,
    ].filter(Boolean).join('\n') : fontanario ? [
      `Atividade: ${atividadesFontanario[fontanario.atividade]}`,
      `Período: ${periodosSubstituicao[fontanario.periodo]}`,
      dados.observacoes,
    ].filter(Boolean).join('\n') : dados.observacoes;
    const novo = await tx.programacaoManutencao.create({
      data: { ...dados, ...detalhes, observacoes, processoSei: dados.processoSei || null, pbaArquivo: req.file?.buffer, dataPrevista, criadoPorId: req.usuario!.sub },
      select,
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'CRIAR_PROGRAMACAO_MANUTENCAO', entidade: 'programacao_manutencao', entidadeId: novo.id,
      dadosDepois: { ...dados, ...detalhes, observacoes, ...(hidrantes && { hidrantes }), ...(iluminacao && { iluminacao }), ...(fontanario && { fontanario }) },
    }, tx);
    return novo;
  });
  res.status(201).json(item);
});

const loteReservatorios = z.object({
  itens: z.array(z.object({
    unidadeId: z.string().uuid(), data: z.iso.date(), periodo: periodoReservatorios,
    anterior: registroAnteriorReservatorios.optional(),
    prestadorId: z.string().uuid().optional(), glpi: z.string().trim().max(80), anotacao: z.string().trim().max(2000),
  })).min(1).max(100),
});

programacoesRouter.post('/reservatorios/lote', validarBody(loteReservatorios), async (req, res) => {
  const itens = (req.body as z.infer<typeof loteReservatorios>).itens;
  if (new Set(itens.map((item) => item.unidadeId)).size !== itens.length) throw new AppError('Selecione só um agendamento por unidade.', 422);
  const resultado = await prisma.$transaction(async (tx) => {
    const gerados = [];
    const calendario = calendarioCronogramas(await tx.configuracaoSistema.findMany({ where: { chave: { startsWith: prefixoFeriados } } }));
    for (const item of [...itens].sort((a, b) => a.unidadeId.localeCompare(b.unidadeId))) {
      await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${item.unidadeId} FOR UPDATE`;
      const unidade = await tx.unidade.findFirst({ where: { id: item.unidadeId, ativo: true }, select: { id: true, nome: true, dadosGestao: true } });
      if (!unidade) throw new AppError('Há uma unidade indisponível no lote.', 422);
      const dataPrevista = new Date(`${item.data}T00:00:00Z`);
      const existente = await tx.programacaoManutencao.findFirst({
        where: { ...filtroCiclosReservatorios, unidadeId: unidade.id, dataPrevista },
        select: { ...camposCiclosReservatorios, prestadoresPrevistos: true },
      });
      const prestadoresPrevistos = await nomesDosPrestadores(tx, item.prestadorId ? [item.prestadorId] : []);
      if (existente?.chamadoPreventiva) {
        const { periodo } = lerCicloReservatorios(existente);
        if ((periodo && periodo !== item.periodo) || (item.prestadorId && !existente.prestadoresPrevistos.includes(prestadoresPrevistos[0]))) {
          throw new AppError(`Já existe um chamado para ${unidade.nome} nessa data. Confira o período e o prestador cadastrados.`, 409);
        }
        gerados.push({ unidadeId: unidade.id, id: existente.chamadoPreventiva.id, numero: existente.chamadoPreventiva.numero });
        continue;
      }
      const [, mes, dia] = item.data.split('-');
      const ano = calendario[item.data.slice(0, 4)];
      const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
      if (!ano?.length || item.data < hoje || ano.includes(item.data)) throw new AppError(`Confira a data de ${unidade.nome}: feriado, data passada ou ano sem calendário.`, 422);
      const regras = regrasDoCronograma(unidade.dadosGestao, 'RESERVATORIOS');
      if (!regras.success || (regras.data.dias.length && !regras.data.dias.includes(dataPrevista.getUTCDay())) ||
        (regras.data.periodo !== 'LIVRE' && regras.data.periodo !== item.periodo)) throw new AppError(`Confira as regras de ${unidade.nome}.`, 422);
      const atual = await tx.programacaoManutencao.findFirst({
        where: { ...filtroCiclosReservatorios, unidadeId: unidade.id },
        orderBy: [...ordemCiclosReservatorios], select: camposCiclosReservatorios,
      });
      if (atual && atual.dataPrevista >= dataPrevista) {
        throw new AppError(`Escolha uma data posterior ao agendamento atual de ${unidade.nome}.`, 409);
      }
      if (!atual && item.anterior && item.anterior.data >= item.data) {
        throw new AppError(`A data anterior deve preceder o agendamento de ${unidade.nome}.`, 422);
      }
      const anterior = atual ? lerCicloReservatorios(atual).anterior : item.anterior;
      const autorId = req.usuario!.sub;
      const periodo = periodosReservatorios[item.periodo];
      const agendamento = `${dia}/${mes}/${item.data.slice(0, 4)} (${periodo})`;
      const descricao = [`Agendamento: ${agendamento}`, regras.data.abastecimento && 'Requer abastecimento de água.', prestadoresPrevistos.length && `Prestador previsto: ${prestadoresPrevistos[0]}`, item.anotacao].filter(Boolean).join('\n');
      const chamado = await tx.manutencao.create({
        data: { tipo: 'CIVIL', status: 'PENDENTE_APROVACAO', solicitanteId: autorId, solicitanteRegistro: await registrarSolicitante(req.usuario!, tx), unidadeId: unidade.id, titulo: tituloReservatorios, descricaoProblema: descricao },
        select: { id: true, numero: true },
      });
      await tx.programacaoManutencao.create({ data: {
        tipo: 'PREVENTIVA', modalidade: 'CIVIL', unidadeId: unidade.id, titulo: tituloReservatorios, criadoPorId: autorId,
        dataPrevista, prestadoresPrevistos, chamadoPreventivaId: chamado.id,
        cicloReservatorios: { periodo: item.periodo, ...(anterior && { anterior }) }, observacoes: [item.glpi && `GLPI anterior: ${item.glpi}`, descricao].filter(Boolean).join('\n'),
      } });
      await tx.mensagemChat.create({ data: { manutencaoId: chamado.id, autorId,
        texto: `Prezada equipe da unidade ${unidade.nome}, a limpeza de reservatórios está agendada para ${agendamento}. Chamado MAN-${String(chamado.numero).padStart(4, '0')}. Pedimos que a coordenação ou o apoio confirme ciência respondendo nesta conversa.` } });
      await registrarAuditoria({ usuarioId: autorId, acao: 'GERAR_CHAMADO_RESERVATORIOS', entidade: 'manutencao', entidadeId: chamado.id,
        dadosDepois: { data: item.data, periodo: item.periodo, anterior, unidadeId: unidade.id } }, tx);
      gerados.push({ unidadeId: unidade.id, ...chamado });
    }
    return gerados;
  }, { timeout: 30000 });
  res.json(resultado);
});

const loteComMetragem = z.object({
  itens: z.array(z.object({
    unidadeId: z.string().uuid(),
    data: z.iso.date(),
    metragem: z.number().positive().max(1_000_000),
    prestadorId: z.string().uuid().optional(),
    periodo: z.enum(['MANHA', 'TARDE', 'INTEGRAL']),
    situacao: z.enum(['PROGRAMADA', 'CONCLUIDA']).default('PROGRAMADA'),
  })).min(1).max(100),
});

programacoesRouter.post(['/rocada/lote', '/calhas/lote'], validarBody(loteComMetragem), async (req, res) => {
  const { itens } = req.body as z.infer<typeof loteComMetragem>;
  const calhas = req.path === '/calhas/lote';
  const regraCronograma = calhas ? 'CALHAS' : 'ROÇADA';
  const medida = calhas ? 'm' : 'm²';
  const nomeCategoria = calhas ? 'Calhas / Drenagem Pluvial' : 'Jardinagem / Poda de Pequeno Porte';
  if (new Set(itens.map(({ unidadeId, data }) => `${unidadeId}:${data}`)).size !== itens.length) {
    throw new AppError('Informe uma programação por unidade e data neste lote.', 422);
  }
  const titulo = calhas ? 'Calhas e drenagem' : 'Roçada e áreas externas';
  const periodos = { MANHA: 'Manhã', TARDE: 'Tarde', INTEGRAL: 'Dia inteiro' };
  const resultado = await prisma.$transaction(async (tx) => {
    const registros = [];
    const feriados = calendarioCronogramas(await tx.configuracaoSistema.findMany({ where: { chave: { startsWith: prefixoFeriados } } }));
    const categoria = await tx.categoriaCivil.findFirst({
      where: { nome: { equals: nomeCategoria, mode: 'insensitive' }, ativo: true }, select: { nome: true },
    });
    for (const item of [...itens].sort((a, b) => a.unidadeId.localeCompare(b.unidadeId))) {
      await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${item.unidadeId} FOR UPDATE`;
      const unidade = await tx.unidade.findFirst({
        where: { id: item.unidadeId, ativo: true }, select: { id: true, nome: true, dadosGestao: true },
      });
      if (!unidade) throw new AppError('Há uma unidade indisponível no lote.', 422);
      const dataPrevista = new Date(`${item.data}T00:00:00Z`);
      const regras = regrasDoCronograma(unidade.dadosGestao, regraCronograma);
      if (feriados[item.data.slice(0, 4)]?.includes(item.data)) throw new AppError(`A data de ${unidade.nome} é feriado.`, 422);
      if (regras.success && ((regras.data.dias.length && !regras.data.dias.includes(dataPrevista.getUTCDay())) ||
        (regras.data.periodo !== 'LIVRE' && regras.data.periodo !== item.periodo))) {
        throw new AppError(`Confira o dia e o período permitidos para ${unidade.nome}.`, 422);
      }
      const observacoes = `Metragem: ${item.metragem.toLocaleString('pt-BR')} ${medida}\nPeríodo: ${periodos[item.periodo]}`;
      const prestadoresPrevistos = await nomesDosPrestadores(tx, item.prestadorId ? [item.prestadorId] : []);
      const existente = await tx.programacaoManutencao.findFirst({
        where: { tipo: 'PREVENTIVA', modalidade: 'CIVIL', unidadeId: unidade.id, titulo, dataPrevista, canceladaEm: null }, select,
      });
      const concluida = item.situacao === 'CONCLUIDA';
      if (existente) {
        if (existente.observacoes !== observacoes || Boolean(existente.concluidaEm) !== concluida ||
          (item.prestadorId && !existente.prestadoresPrevistos.includes(prestadoresPrevistos[0]))) throw new AppError(`Já existe uma programação de ${titulo.toLocaleLowerCase('pt-BR')} para ${unidade.nome} nessa data.`, 409);
        registros.push(existente);
        continue;
      }
      const novo = await tx.programacaoManutencao.create({
        data: { tipo: 'PREVENTIVA', modalidade: 'CIVIL', unidadeId: unidade.id, titulo, dataPrevista, observacoes,
          prestadoresPrevistos, servicosLayout: categoria ? [categoria.nome] : [], concluidaEm: concluida ? new Date() : null, criadoPorId: req.usuario!.sub },
        select,
      });
      await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CRIAR_PROGRAMACAO_MANUTENCAO',
        entidade: 'programacao_manutencao', entidadeId: novo.id, dadosDepois: { ...item, titulo } }, tx);
      registros.push(novo);
    }
    return registros;
  }, { timeout: 30000 });
  res.status(201).json(resultado);
});

const tituloDedetizacao = 'Dedetização';
const periodosDedetizacao = { 'Manhã': 'MANHA', Tarde: 'TARDE', 'Dia inteiro': 'INTEGRAL' } as const;
const periodoDedetizacao = z.enum(['Manhã', 'Tarde', 'Dia inteiro']);
const entradaDedetizacao = z.object({
  id: z.string().uuid(), unidadeId: z.string().uuid(), data: z.iso.date(), periodo: periodoDedetizacao,
  acao: z.enum(['Dedetização', 'Desratização', 'Descupinização', 'Controle integrado', 'Outro']),
  feito: z.boolean(),
  prestadorId: z.string().uuid().nullable().optional(),
  reforco: z.object({ data: z.iso.date().optional(), periodo: periodoDedetizacao.optional(), feito: z.boolean() }).optional(),
}).refine(({ data, feito, reforco }) => !reforco ||
  (Boolean(reforco.data) === Boolean(reforco.periodo) && (!reforco.data || reforco.data >= data) &&
    (!reforco.feito || Boolean(feito && reforco.data))), 'Confira a data, o período e a execução do reforço.');

programacoesRouter.post('/dedetizacao', validarBody(entradaDedetizacao), async (req, res) => {
  const { id, unidadeId, data, periodo, acao, feito, reforco, prestadorId } = req.body as z.infer<typeof entradaDedetizacao>;
  const item = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${unidadeId} FOR UPDATE`;
    const unidade = await tx.unidade.findFirst({ where: { id: unidadeId, ativo: true }, select: { dadosGestao: true } });
    if (!unidade) throw new AppError('Selecione uma unidade ativa.', 422);
    const anterior = await tx.programacaoManutencao.findUnique({ where: { id } });
    if (anterior && (anterior.unidadeId !== unidadeId || anterior.titulo !== tituloDedetizacao || anterior.tipo !== 'PREVENTIVA'
      || anterior.modalidade !== 'CIVIL' || anterior.programacaoOrigemId || !/^Executada: (Sim|Não)$/m.test(anterior.observacoes ?? ''))) {
      throw new AppError('Esta programação não pode ser editada pela planilha.', 409);
    }
    const regras = regrasDoCronograma(unidade.dadosGestao, 'DEDETIZAÇÃO');
    const dataPrevista = new Date(`${data}T00:00:00Z`);
    const conferir = (dia: Date, turno: keyof typeof periodosDedetizacao) => {
      if (regras.success && ((regras.data.dias.length && !regras.data.dias.includes(dia.getUTCDay()))
        || (regras.data.periodo !== 'LIVRE' && regras.data.periodo !== periodosDedetizacao[turno]))) {
        throw new AppError('Confira o dia e o período permitidos para dedetização nesta unidade.', 422);
      }
    };
    conferir(dataPrevista, periodo);
    if (reforco?.data && reforco.periodo) conferir(new Date(`${reforco.data}T00:00:00Z`), reforco.periodo);
    const observacoes = [
      `Ação: ${acao}`, `Período: ${periodo}`, `Executada: ${feito ? 'Sim' : 'Não'}`,
      `Reforço necessário: ${reforco ? 'Sim' : 'Não'}`,
      ...(reforco ? [`Data do reforço: ${reforco.data ?? ''}`, `Período do reforço: ${reforco.periodo ?? ''}`,
        `Reforço executado: ${reforco.feito ? 'Sim' : 'Não'}`] : []),
    ].join('\n');
    const concluidaEm = feito && (!reforco || reforco.feito) ? anterior?.concluidaEm ?? new Date() : null;
    const prestadoresPrevistos = prestadorId === undefined ? anterior?.prestadoresPrevistos ?? []
      : await nomesDosPrestadores(tx, prestadorId ? [prestadorId] : []);
    const dados = { dataPrevista, observacoes, concluidaEm, prestadoresPrevistos };
    if (anterior) {
      const atualizado = await tx.programacaoManutencao.updateMany({ where: { id, canceladaEm: null }, data: dados });
      if (!atualizado.count) throw new AppError('A programação foi cancelada.', 409);
    } else {
      await tx.programacaoManutencao.create({ data: {
        id, unidadeId, titulo: tituloDedetizacao, modalidade: 'CIVIL', tipo: 'PREVENTIVA', criadoPorId: req.usuario!.sub, ...dados,
      } });
    }
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: anterior ? 'ATUALIZAR_DEDETIZACAO' : 'CRIAR_PROGRAMACAO_MANUTENCAO',
      entidade: 'programacao_manutencao', entidadeId: id, dadosDepois: { acao, data, periodo, feito, reforco, prestadoresPrevistos } }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id }, select });
  });
  res.json(item);
});

programacoesRouter.get('/:id/pba', async (req, res) => {
  const item = await prisma.programacaoManutencao.findUnique({
    where: { id: req.params.id }, select: { titulo: true, pbaArquivo: true, pbaFormato: true, modalidade: true },
  });
  if (!item?.pbaArquivo || !item.pbaFormato) throw new AppError('PBA não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  if (item.modalidade) exigirSetorDoChamado(req.usuario!, item.modalidade);
  res.set('Content-Disposition', `attachment; filename="${item.titulo === tituloHidrantes ? 'laudo-hidrantes' : 'pba'}.${item.pbaFormato}"`);
  res.type(item.pbaFormato).send(item.pbaArquivo);
});

programacoesRouter.patch('/:id/ativar', validarBody(z.object({ fase: z.enum(['ESTUDO', 'AGENDADA']), etapa: z.number().int().min(1).max(9999).optional() })), async (req, res) => {
  const resultado = await prisma.$transaction(async (tx) => {
    const origem = await tx.programacaoManutencao.findUnique({
      where: { id: req.params.id }, select: { unidadeId: true, modalidade: true },
    });
    if (!origem) throw new AppError('Preventiva não encontrada.', 404);
    if (origem.modalidade) exigirSetorDoChamado(req.usuario!, origem.modalidade);
    await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${origem.unidadeId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM programacao_manutencao WHERE id = ${req.params.id} FOR UPDATE`;
    const programacao = await tx.programacaoManutencao.findUniqueOrThrow({
      where: { id: req.params.id }, include: { etapasGeradas: { select: { etapa: true } } },
    });
    if (programacao.tipo !== 'PREVENTIVA' || programacao.modalidade !== 'CIVIL' || programacao.programacaoOrigemId
      || programacao.concluidaEm || programacao.canceladaEm) {
      throw new AppError('Selecione uma preventiva civil em aberto.', 422);
    }
    const etapa = req.body.etapa ?? programacao.etapa ?? 1;
    if ((programacao.chamadoPreventivaId && etapa === (programacao.etapa ?? 1))
      || programacao.etapasGeradas.some((item) => item.etapa === etapa)) {
      throw new AppError('Já existe um chamado para esta etapa da preventiva.', 409);
    }
    const ativa = await tx.programacaoManutencao.findFirst({
      where: { id: { not: programacao.id }, programacaoOrigemId: null, unidadeId: programacao.unidadeId,
        tipo: 'PREVENTIVA', modalidade: 'CIVIL', iniciadaEm: { not: null }, concluidaEm: null },
      select: { id: true },
    });
    if (ativa) throw new AppError('Já existe outra preventiva civil ativa nesta unidade.', 409);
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
        tipo: 'CIVIL', unidadeId: programacao.unidadeId, solicitanteId: req.usuario!.sub, solicitanteRegistro: await registrarSolicitante(req.usuario!, tx),
        titulo: programacao.titulo.slice(0, 80),
        status: estudo ? 'AGUARDANDO_AVALIACAO_TECNICA' : 'PENDENTE_APROVACAO',
        categoriaCivilId: categoria?.id,
        setores: { create: setores.map(({ id }) => ({ setorId: id })) },
        localAfetado: programacao.setoresLayout.join(', ') || null,
        descricaoProblema: [
          estudo ? 'Estudo de preventiva' : 'Preventiva agendada',
          `Data prevista: ${programacao.dataPrevista.toISOString().slice(0, 10).split('-').reverse().join('/')}`,
          `Etapa ${etapa}`,
          programacao.prestadoresPrevistos.length && `Prestadores previstos: ${programacao.prestadoresPrevistos.join(', ')}`,
          programacao.servicosLayout.length && `Categorias: ${programacao.servicosLayout.join(', ')}`,
          programacao.observacoes,
        ].filter(Boolean).join('\n'),
      },
      select: { id: true },
    });
    const vinculo = { etapa, iniciadaEm: new Date(), chamadoPreventivaId: chamado.id };
    if (programacao.chamadoPreventivaId) {
      const { tipo, modalidade, unidadeId, titulo, dataPrevista, observacoes, setoresLayout, servicosLayout, prestadoresPrevistos } = programacao;
      await tx.programacaoManutencao.create({ data: {
        tipo, modalidade, unidadeId, titulo, dataPrevista, observacoes, setoresLayout, servicosLayout, prestadoresPrevistos,
        ...vinculo, criadoPorId: req.usuario!.sub, programacaoOrigemId: programacao.id,
      } });
    } else {
      await tx.programacaoManutencao.update({ where: { id: programacao.id }, data: vinculo });
    }
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'ATIVAR_PREVENTIVA_CIVIL', entidade: 'manutencao', entidadeId: chamado.id,
      dadosDepois: { programacaoId: programacao.id, etapa, fase: req.body.fase },
    }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id: programacao.id }, select });
  });
  res.json(resultado);
});

programacoesRouter.patch('/:id/concluir', async (req, res) => {
  const item = await prisma.$transaction(async (tx) => {
    const setor = setorDosChamados(req.usuario!);
    const concluidaEm = new Date();
    const alterado = await tx.programacaoManutencao.updateMany({
      where: { id: req.params.id, ...(setor && setor !== 'PATRIMONIO' && { modalidade: setor }), programacaoOrigemId: null, concluidaEm: null, canceladaEm: null }, data: { concluidaEm },
    });
    if (!alterado.count) throw new AppError('Programação inexistente, concluída ou cancelada.', 409);
    await tx.programacaoManutencao.updateMany({ where: { programacaoOrigemId: req.params.id }, data: { concluidaEm } });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'CONCLUIR_PROGRAMACAO_MANUTENCAO', entidade: 'programacao_manutencao', entidadeId: req.params.id,
    }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id: req.params.id }, select });
  });
  res.json(item);
});


programacoesRouter.patch('/:id/cancelar', validarBody(z.object({ motivo: z.string().trim().min(3).max(500) })), async (req, res) => {
  const item = await prisma.$transaction(async (tx) => {
    const setor = setorDosChamados(req.usuario!);
    const { id } = req.params;
    const { motivo } = req.body;
    const alterado = await tx.programacaoManutencao.updateMany({
      where: { id, ...(setor && setor !== 'PATRIMONIO' && { modalidade: setor }), tipo: 'PREVENTIVA', iniciadaEm: null, chamadoPreventivaId: null, concluidaEm: null, canceladaEm: null },
      data: { canceladaEm: new Date(), motivoCancelamento: motivo },
    });
    if (!alterado.count) throw new AppError('Só é possível cancelar uma preventiva programada e ainda não iniciada.', 409);
    await registrarAuditoria({
      usuarioId: req.usuario!.sub, acao: 'CANCELAR_PREVENTIVA', entidade: 'programacao_manutencao', entidadeId: id,
      dadosDepois: { motivo },
    }, tx);
    return tx.programacaoManutencao.findUniqueOrThrow({ where: { id }, select });
  });
  res.json(item);
});
