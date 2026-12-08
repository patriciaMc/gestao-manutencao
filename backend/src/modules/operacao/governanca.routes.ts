import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { setorDosChamados } from '../../lib/escopo-triagem';
import { consultarAlvo, SETORES_GOVERNANCA, TIPOS_GOVERNANCA, travarAlvo, type SetorGovernanca } from '../../lib/governanca';
import { permissoesValidas, type Permissao } from '../../lib/permissoes';
import { prisma } from '../../lib/prisma';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import { registrarAuditoria } from '../../services/auditoria.service';

const regras = {
  DIAGNOSTICO: ['ATESTAR', 'ATESTAR', 'GOVERNANCA_ATESTAR'],
  ATESTAR: ['ATESTAR', 'VALIDAR', 'GOVERNANCA_ATESTAR'],
  VALIDAR: ['VALIDAR', 'AUTORIZAR', 'GOVERNANCA_VALIDAR'],
  AUTORIZAR: ['AUTORIZAR', 'EXECUTAR', 'GOVERNANCA_AUTORIZAR'],
  REABRIR: ['EXECUTAR', 'ATESTAR', 'GOVERNANCA_GERIR'],
  VERIFICAR: ['VERIFICAR', 'PADRONIZAR', 'GOVERNANCA_GERIR'],
  PADRONIZAR: ['PADRONIZAR', 'CONCLUIDO', 'GOVERNANCA_GERIR'],
} as const;
const avaliacoes = ['ATESTAR', 'VALIDAR', 'AUTORIZAR'];
const acessos: Permissao[] = ['GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR'];
const setorSchema = z.enum(SETORES_GOVERNANCA);
const texto = z.string().trim().min(3).max(3000);
const camposCaso = { id: true, setor: true, tipo: true, alvoId: true, referencia: true, unidadeNome: true,
  titulo: true, plano: true, indicador: true, meta: true, prazo: true, etapa: true, rodada: true, revisao: true, criadoEm: true } as const;
const camposDetalhe = { ...camposCaso, eventos: { orderBy: { ordem: 'asc' as const } } };

function setoresPermitidos(ator: AuthPayload): readonly SetorGovernanca[] {
  if (ator.perfil !== 'OPERADOR' || !ator.permissoes.some(p => acessos.includes(p))) return [];
  if (['GESTOR_MANUTENCAO', 'TECNICO'].includes(ator.tipoConta ?? '')) return ['CIVIL', 'EQUIPAMENTO'];
  if (ator.tipoConta === 'GESTOR_PATRIMONIO') return ['PATRIMONIO'];
  const setor = setorDosChamados(ator);
  return setor ? [setor] : SETORES_GOVERNANCA;
}

function exigir(ator: AuthPayload, setor: SetorGovernanca, permissao?: Permissao) {
  if (!setoresPermitidos(ator).includes(setor)
    || (permissao && !ator.permissoes.includes(permissao))) {
    throw new AppError('Seu perfil não tem permissão para esta ação neste setor.', 403);
  }
}

async function contaAtual(sessao: AuthPayload) {
  const conta = await prisma.usuario.findUnique({ where: { id: sessao.sub },
    select: { nome: true, perfil: true, tipoConta: true, permissoes: true, ativo: true } });
  if (!conta?.ativo || conta.perfil !== sessao.perfil) throw new AppError('Sessão sem acesso à Gestão PDCA.', 403);
  return { ...sessao, nome: conta.nome, tipoConta: conta.tipoConta,
    permissoes: permissoesValidas(conta.permissoes).filter(p => sessao.permissoes.includes(p)) };
}

export const governancaRouter = Router();
governancaRouter.use(autenticar, async (req, _res, next) => {
  if (!setoresPermitidos(req.usuario!).length) throw new AppError('A Gestão PDCA é restrita à equipe autorizada.', 403);
  if (req.method !== 'GET' && req.usuario!.impersonadoPor) {
    throw new AppError('Use sua própria conta para registrar decisões do Ringi.', 403);
  }
  req.usuario = await contaAtual(req.usuario!);
  next();
});

governancaRouter.get('/', async (req, res) => {
  const setores = setoresPermitidos(req.usuario!);
  const setor = setorSchema.parse(req.query.setor ?? setores[0]);
  exigir(req.usuario!, setor);
  const [casos, politica] = await Promise.all([
    prisma.governancaCaso.findMany({ where: { setor }, orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }], take: 501, select: camposCaso }),
    prisma.governancaPolitica.findUnique({ where: { setor } }),
  ]);
  res.set('Cache-Control', 'private, no-store').json({ setor, setores, casos: casos.slice(0, 500),
    truncado: casos.length > 500, obrigatoria: politica?.obrigatoria ?? false });
});

governancaRouter.patch('/politica', async (req, res) => {
  const { setor, obrigatoria } = z.object({ setor: setorSchema, obrigatoria: z.boolean() }).strict().parse(req.body);
  const ator = req.usuario!;
  exigir(ator, setor, 'GOVERNANCA_GERIR');
  const politica = await prisma.$transaction(async tx => {
    const antes = await tx.governancaPolitica.findUnique({ where: { setor } });
    const depois = await tx.governancaPolitica.upsert({ where: { setor }, update: { obrigatoria }, create: { setor, obrigatoria } });
    await registrarAuditoria({ usuarioId: ator.sub, acao: 'ALTERAR_POLITICA_RINGI', entidade: 'GovernancaPolitica',
      entidadeId: setor, dadosAntes: antes, dadosDepois: depois }, tx);
    return depois;
  });
  res.json(politica);
});

governancaRouter.post('/', async (req, res) => {
  const { setor, tipo, referencia, prazo, ...plano } = z.object({
    setor: setorSchema, tipo: z.enum(TIPOS_GOVERNANCA), referencia: z.string().trim().min(1).max(120),
    plano: texto, indicador: z.string().trim().min(3).max(200), meta: z.string().trim().min(1).max(300), prazo: z.iso.date(),
  }).strict().parse(req.body);
  const ator = req.usuario!;
  exigir(ator, setor, 'GOVERNANCA_GERIR');
  const caso = await prisma.$transaction(async tx => {
    const prefixo = tipo === 'OS' ? 'MAN' : 'SOL';
    const numero = Number(referencia.toUpperCase().match(new RegExp('^(?:' + prefixo + '-)?([0-9]{1,9})$'))?.[1]);
    const registro = tipo === 'BAIXA'
      ? await tx.equipamento.findFirst({ where: { tombamento: referencia }, select: { id: true } })
      : Number.isInteger(numero) && numero > 0
        ? tipo === 'OS'
          ? await tx.manutencao.findUnique({ where: { numero }, select: { id: true } })
          : await tx.solicitacao.findUnique({ where: { numero }, select: { id: true } })
        : null;
    if (!registro) throw new AppError('Referência não encontrada.', 404);
    await travarAlvo(tx, tipo, registro.id);
    const alvo = await consultarAlvo(tx, tipo, registro.id);
    if (!alvo || alvo.setor !== setor) throw new AppError('Referência incompatível com o setor ou a decisão informada.', 422);
    if (alvo.encerrado) throw new AppError('Este registro já foi executado ou encerrado.', 409);
    if (await tx.governancaCaso.findUnique({ where: { tipo_alvoId: { tipo, alvoId: registro.id } } })) {
      throw new AppError('Já existe um caso para este registro.', 409);
    }
    return tx.governancaCaso.create({ data: { setor, tipo, alvoId: registro.id, referencia: alvo.referencia,
      unidadeNome: alvo.unidadeNome, titulo: alvo.titulo, ...plano, prazo: new Date(prazo), revisao: 1,
      eventos: { create: { ordem: 1, rodada: 1, acao: 'ABRIR', atorId: ator.sub, atorNome: ator.nome, texto: plano.plano } },
    }, select: camposCaso });
  });
  res.status(201).json(caso);
});

governancaRouter.get('/:id', async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const caso = await prisma.governancaCaso.findUnique({ where: { id }, select: camposDetalhe });
  if (!caso) throw new AppError('Caso não encontrado.', 404);
  exigir(req.usuario!, setorSchema.parse(caso.setor));
  res.set('Cache-Control', 'private, no-store').json(caso);
});

governancaRouter.post('/:id/eventos', async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const { acao, texto: nota, revisao } = z.object({
    acao: z.enum(['DIAGNOSTICO', 'ATESTAR', 'VALIDAR', 'AUTORIZAR', 'DEVOLVER', 'REABRIR', 'VERIFICAR', 'PADRONIZAR']),
    texto, revisao: z.number().int().positive(),
  }).strict().parse(req.body);
  const ator = req.usuario!;
  const atualizado = await prisma.$transaction(async tx => {
    const caso = await tx.governancaCaso.findUnique({ where: { id }, include: { eventos: {
      where: { acao: { in: avaliacoes } }, select: { acao: true, atorId: true, rodada: true },
    } } });
    if (!caso) throw new AppError('Caso não encontrado.', 404);
    const devolucao = acao === 'DEVOLVER';
    const regra = devolucao
      ? caso.etapa === 'VALIDAR' ? regras.VALIDAR : regras.AUTORIZAR
      : regras[acao];
    const [anterior, destino, permissao] = regra;
    exigir(ator, setorSchema.parse(caso.setor), permissao);
    if (revisao !== caso.revisao || anterior !== caso.etapa) throw new AppError('A etapa mudou. Atualize o caso antes de continuar.', 409);
    const tipo = z.enum(TIPOS_GOVERNANCA).parse(caso.tipo);
    await travarAlvo(tx, tipo, caso.alvoId);
    if (avaliacoes.includes(acao) && caso.eventos.some(e => e.rodada === caso.rodada && e.atorId === ator.sub)) {
      throw new AppError('O ateste, a validação e a autorização exigem três pessoas diferentes na mesma rodada.', 409);
    }
    let baseValidada = caso.baseValidada;
    if (acao === 'ATESTAR' || acao === 'VALIDAR' || acao === 'AUTORIZAR') {
      const alvo = await consultarAlvo(tx, tipo, caso.alvoId);
      if (!alvo || alvo.encerrado || alvo.setor !== caso.setor) throw new AppError('O registro vinculado está indisponível para aprovação.', 409);
      if (acao !== 'ATESTAR' && alvo.base !== baseValidada) {
        throw new AppError('O registro mudou desde a avaliação anterior. Devolva o caso para iniciar outra rodada.', 409);
      }
      baseValidada = alvo.base;
    }
    if (acao === 'REABRIR' && tipo === 'OS' && await tx.ordemServico.findUnique({ where: { manutencaoId: caso.alvoId }, select: { id: true } })) {
      throw new AppError('A OS já foi emitida. Registre a execução e acompanhe o resultado pela ordem vinculada.', 409);
    }
    if (acao === 'VERIFICAR' && tipo === 'OS') {
      const os = await tx.ordemServico.findUnique({ where: { manutencaoId: caso.alvoId }, select: { executadaEm: true } });
      if (!os?.executadaEm) throw new AppError('Registre a execução do serviço na OS antes de verificar o resultado.', 409);
    }
    const reiniciar = devolucao || acao === 'REABRIR';
    const mudou = await tx.governancaCaso.updateMany({ where: { id, revisao }, data: {
      etapa: reiniciar ? 'ATESTAR' : destino, baseValidada: reiniciar ? null : baseValidada,
      rodada: reiniciar ? { increment: 1 } : undefined, revisao: { increment: 1 },
    } });
    if (!mudou.count) throw new AppError('O caso mudou. Atualize antes de registrar a decisão.', 409);
    await tx.governancaEvento.create({ data: { casoId: id, ordem: revisao + 1, rodada: caso.rodada, acao,
      atorId: ator.sub, atorNome: ator.nome, texto: nota } });
    return tx.governancaCaso.findUniqueOrThrow({ where: { id }, select: camposDetalhe });
  });
  res.json(atualizado);
});
