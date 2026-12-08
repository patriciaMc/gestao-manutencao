import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { medicaoContratoRouter } from './medicao-contrato.routes';
import { z } from 'zod';
import { Perfil, Prisma, StatusContrato } from '@prisma/client';
import { contratoDoPerfilPrestador, modalidadePrestador } from '../../lib/escopo-prestador';
import { setorDosChamados } from '../../lib/escopo-triagem';
import { contratosDoSetor } from '../../lib/escopo-administrativo';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { tabelasContratoRouter } from '../sinapi/tabelas-contrato.routes';
import { periodosMedicaoRouter } from './periodos-medicao.routes';
import { comprometidoPorItem, saldoDoItem, totalComprometido } from './saldo';

// Contratos de manutenção, garantia e serviços (Configurações do Sistema)
export const contratosRouter = Router();

contratosRouter.use(autenticar, (req, _res, next) => {
  const setor = setorDosChamados(req.usuario!);
  if (setor && (setor === 'PATRIMONIO' || req.method !== 'GET' || /\/(precos|configuracao-medicao)(?:\/|$)/.test(req.path))) {
    return next(new AppError('O cadastro contratual é administrado na área geral.', 403));
  }
  next();
});
// A terceirizada só consulta (GET) os contratos do próprio prestador; criar, editar e excluir é do Administrador
contratosRouter.use((req, res, next) =>
  req.method === 'GET'
    ? permitirCom(['CONTRATOS_GERENCIAR', 'CONTRATOS_CONSULTAR',
      ...(req.path === '/' && req.query.uso === 'avaliacao' ? ['MANUTENCAO_AVALIAR'] as const : []),
    ], Perfil.TERCEIRIZADA)(req, res, next)
    : permitirCom('CONTRATOS_GERENCIAR')(req, res, next),
);

contratosRouter.use('/:id/precos', permitirCom('CONTRATOS_GERENCIAR'), tabelasContratoRouter);
contratosRouter.use('/:id/configuracao-medicao', permitirCom('CONTRATOS_GERENCIAR'), medicaoContratoRouter);
contratosRouter.use('/:id/periodos-medicao', periodosMedicaoRouter);

const selecaoItens = {
  orderBy: { criadoEm: 'asc' },
  select: {
    id: true,
    servicoId: true,
    modalidade: true,
    somenteCobertura: true,
    categoriaManual: true,
    tipoEquipamentoManual: true,
    tipoEquipamentoId: true,
    tipoEquipamento: { select: { id: true, nome: true } },
    preventiva: true,
    corretiva: true,
    forneceMateriais: true,
    categoriaCivilId: true,
    categoriaEquipamentoId: true,
    categoriaCivil: { select: { id: true, nome: true } },
    categoriaEquipamento: { select: { id: true, nome: true } },
    valor: true,
    descontoPercentual: true,
    servico: { select: { id: true, nome: true, escopo: true, exigeAvaliacaoTecnica: true, exigeOrcamentoPrevio: true } },
  },
} satisfies Prisma.Contrato$itensArgs;

contratosRouter.get('/', async (req, res) => {
  if (req.usuario!.perfil === Perfil.TERCEIRIZADA && !req.usuario!.prestadorId) {
    res.json([]);
    return;
  }
  const busca = typeof req.query.busca === 'string' ? req.query.busca : undefined;
  const buscaGestor: Prisma.ContratoWhereInput | undefined = busca
    ? {
        OR: [
          { processoSei: { contains: busca, mode: 'insensitive' } },
          { objeto: { contains: busca, mode: 'insensitive' } },
          { numero: { contains: busca, mode: 'insensitive' } },
          { prestador: { nome: { contains: busca, mode: 'insensitive' } } },
          { itens: { some: { servico: { nome: { contains: busca, mode: 'insensitive' } } } } },
        ],
      }
    : undefined;
  // Terceirizada: só os contratos do próprio prestador (vem do token), buscando apenas pelo número
  const tipo = modalidadePrestador(req.usuario!);
  const where: Prisma.ContratoWhereInput | undefined =
    req.usuario!.perfil === Perfil.TERCEIRIZADA
      ? {
          ...contratoDoPerfilPrestador(req.usuario!),
          ...(busca ? { numero: { contains: busca, mode: 'insensitive' } } : {}),
        }
      : setorDosChamados(req.usuario!) ? { ...contratosDoSetor(req.usuario!, setorDosChamados(req.usuario!)), ...buscaGestor } : buscaGestor;
  const contratos = await prisma.contrato.findMany({
    where,
    orderBy: { numero: 'asc' },
    include: { prestador: { select: { id: true, nome: true } }, itens: selecaoItens,
      ...(tipo && { _count: { select: { manutencoes: { where: { tipo: { not: tipo } } } } } }),
    },
  });
  const comprometido = await comprometidoPorItem(
    prisma,
    contratos.flatMap((c) => c.itens.map((i) => i.id)),
  );
  res.json(
    contratos.map(({ _count, ...c }) => {
      const misto = tipo && (Boolean(_count?.manutencoes) || c.itens.some(item => item.modalidade !== tipo));
      return {
        ...c,
        valorTotal: misto ? null : c.valorTotal,
        saldoDisponivelGlobal: c.saldoGlobal && !misto
          ? saldoDoItem(c.valorTotal ?? 0, totalComprometido(c.itens.map(i => i.id), comprometido))
          : null,
        itens: c.itens.filter(item => !tipo || item.modalidade === tipo)
          .map(i => ({ ...i, saldo: c.saldoGlobal ? null : saldoDoItem(i.valor, comprometido.get(i.id) ?? 0) })),
      };
    }),
  );
});

const itemSchema = z.object({
  id: z.string().uuid().optional(),
  servicoId: z.string().uuid().optional(),
  somenteCobertura: z.boolean().optional(),
  nomeServicoManual: z.string().trim().min(2).max(160).optional(),
  categoriaManual: z.string().trim().min(2).max(160).nullable().optional(),
  tipoEquipamentoManual: z.string().trim().min(2).max(160).nullable().optional(),
  valor: z.number().nonnegative().max(999_999_999_999.99),
  descontoPercentual: z.number().min(0).max(100).default(0),
  modalidade: z.enum(['CIVIL', 'EQUIPAMENTO']).nullable().optional(),
  categoriaId: z.string().uuid().nullable().optional(),
  tipoEquipamentoId: z.string().uuid().nullable().optional(),
  preventiva: z.boolean().optional(),
  corretiva: z.boolean().optional(),
  forneceMateriais: z.boolean().optional(),
}).refine((item) => Number(Boolean(item.servicoId)) + Number(Boolean(item.nomeServicoManual)) + Number(Boolean(item.somenteCobertura && !item.id)) === 1, 'Informe um tipo de serviço.')
  .refine((item) => !item.id || !item.nomeServicoManual, 'O serviço de um item existente deve ser preservado.')
  .refine((item) => Boolean(item.modalidade) === Boolean(item.categoriaId || item.categoriaManual)
    && !(item.categoriaId && item.categoriaManual), 'Informe a modalidade e uma categoria do item.')
  .refine((item) => !item.tipoEquipamentoManual || Boolean(item.categoriaManual && item.modalidade === 'EQUIPAMENTO'),
    'O tipo manual de equipamento exige uma categoria manual de Equipamentos.')
  .refine((item) => !item.tipoEquipamentoId || item.modalidade === 'EQUIPAMENTO', 'O tipo de equipamento exige a modalidade Equipamentos.')
  .refine((item) => item.preventiva === undefined && item.corretiva === undefined && item.forneceMateriais === undefined ||
    Boolean(item.modalidade && (item.preventiva || item.corretiva || item.forneceMateriais)), 'Marque ao menos uma opção para a cobertura classificada.')
  .refine((item) => !item.somenteCobertura || Boolean(item.modalidade && item.categoriaId), 'Selecione uma categoria cadastrada para a cobertura.');

const listaItens = z.array(itemSchema).max(200);
const semRepetidos = (itens: ItemEntrada[]) =>
  new Set(itens.map((i) => JSON.stringify([(i.somenteCobertura ? 'COBERTURA' : i.servicoId) ?? i.nomeServicoManual?.toLocaleLowerCase('pt-BR'), i.modalidade ?? null, i.categoriaId ?? i.categoriaManual ?? null, i.tipoEquipamentoId ?? i.tipoEquipamentoManual ?? null]))).size === itens.length &&
  new Set(itens.flatMap((i) => i.id ? [i.id] : [])).size === itens.filter((i) => i.id).length;
const MSG_REPETIDO = { message: 'o mesmo serviço não pode aparecer duas vezes para a mesma cobertura' };

// O valor total não é informado: o servidor o calcula somando os itens.
const contratoSchema = z.object({
  regraSinapi: z.enum(['CONFORME_CONTRATO', 'COMPOSICOES', 'ITENS_SEPARADOS']).optional(),
  orientacaoSinapi: z.string().trim().max(2000).nullable().optional(),
  numero: z.string().min(1),
  prestadorId: z.string().uuid(),
  objeto: z.string().min(2),
  escopoServicos: z.array(z.enum(['PREVENTIVA', 'CORRETIVA', 'INSUMOS', 'PECAS', 'MAO_DE_OBRA'])).max(5)
    .transform((opcoes) => [...new Set(opcoes)]).optional(),
  processoSei: z.string().trim().min(1).max(80).nullable().optional(),
  status: z.nativeEnum(StatusContrato).default('ATIVO'),
  vigenciaInicio: z.coerce.date(),
  vigenciaFim: z.coerce.date(),
  valorGlobal: z.number().nonnegative().max(999_999_999_999.99).nullable().optional(),
  itens: listaItens.min(1, 'informe ao menos um item').refine(semRepetidos, MSG_REPETIDO),
});

type ItemEntrada = z.infer<typeof itemSchema>;

// Soma em centavos para não acumular erro de ponto flutuante.
function somarItens(itens: ItemEntrada[]) {
  return itens.reduce((total, i) => total + Math.round(i.valor * 100), 0) / 100;
}

async function dadosItens(tx: Prisma.TransactionClient, itens: ItemEntrada[], saldoGlobal: boolean) {
  return Promise.all(itens.map(async (i) => ({
    servicoId: i.servicoId ?? (await tx.servicoContrato.create({
      data: { nome: i.somenteCobertura ? 'Cobertura contratual' : i.nomeServicoManual!, escopo: randomUUID() },
      select: { id: true },
    })).id,
    somenteCobertura: i.somenteCobertura,
    preventiva: i.modalidade === null ? null : i.preventiva,
    corretiva: i.modalidade === null ? null : i.corretiva,
    forneceMateriais: i.modalidade === null ? null : i.forneceMateriais,
    valor: saldoGlobal ? 0 : Math.round(i.valor * 100) / 100,
    descontoPercentual: Math.round(i.descontoPercentual * 100) / 100,
    ...(i.modalidade !== undefined && {
      modalidade: i.modalidade,
      categoriaManual: i.categoriaManual ?? null,
      tipoEquipamentoManual: i.tipoEquipamentoManual ?? null,
      tipoEquipamentoId: i.tipoEquipamentoId ?? null,
      categoriaCivilId: i.modalidade === 'CIVIL' ? i.categoriaId : null,
      categoriaEquipamentoId: i.modalidade === 'EQUIPAMENTO' ? i.categoriaId : null,
    }),
  })));
}

// Prestador e serviços precisam existir.
async function validarReferencias(tx: Prisma.TransactionClient, prestadorId: string | undefined, itens: ItemEntrada[], existentes = new Map<string, string>()) {
  if (prestadorId && !(await tx.prestadorServico.findUnique({ where: { id: prestadorId }, select: { id: true } }))) {
    throw new AppError('Prestador de serviço não encontrado.', 422);
  }
  if (itens.length === 0) return;
  for (const item of itens) {
    if (item.id && existentes.get(item.id) !== item.servicoId) {
      throw new AppError('Item informado não pertence ao contrato ou tem outro serviço.', 422);
    }
  }
  const ids = [...new Set(itens.flatMap((i) => !i.id && i.servicoId ? [i.servicoId] : []))];
  const encontrados = ids.length ? await tx.servicoContrato.count({ where: { id: { in: ids }, escopo: 'CATALOGO' } }) : 0;
  if (encontrados !== ids.length) throw new AppError('Um ou mais serviços informados não existem.', 422);
  const civis = [...new Set(itens.filter((i) => i.modalidade === 'CIVIL' && i.categoriaId).map((i) => i.categoriaId!))];
  const equipamentos = [...new Set(itens.filter((i) => i.modalidade === 'EQUIPAMENTO' && i.categoriaId).map((i) => i.categoriaId!))];
  if ((civis.length && await tx.categoriaCivil.count({ where: { id: { in: civis } } }) !== civis.length) ||
      (equipamentos.length && await tx.categoria.count({ where: { id: { in: equipamentos } } }) !== equipamentos.length)) {
    throw new AppError('Uma categoria do contrato não existe no cadastro.', 422);
  }
  for (const item of itens) {
    if (item.tipoEquipamentoId && !await tx.tipoEquipamento.findFirst({
      where: { id: item.tipoEquipamentoId, categoriaId: item.categoriaId! }, select: { id: true },
    })) throw new AppError('O tipo de equipamento não pertence à categoria escolhida.', 422);
  }
}

contratosRouter.post('/', validarBody(contratoSchema), async (req, res) => {
  const { itens, valorGlobal, ...dados } = req.body as z.infer<typeof contratoSchema>;
  if (dados.vigenciaFim < dados.vigenciaInicio) throw new AppError('O fim da vigência deve ser igual ou posterior ao início.', 422);
  const existe = await prisma.contrato.findUnique({ where: { numero: dados.numero } });
  if (existe) throw new AppError('Já existe contrato com este número.', 409);
  const contrato = await prisma.$transaction(async (tx) => {
    await validarReferencias(tx, dados.prestadorId, itens);
    const saldoGlobal = valorGlobal != null;
    if (!saldoGlobal && itens.some((item) => item.somenteCobertura)) {
      throw new AppError('Use valor global para cadastrar categorias sem valor individual.', 422);
    }
    const criado = await tx.contrato.create({
      data: { ...dados, saldoGlobal, valorTotal: saldoGlobal ? Math.round(valorGlobal * 100) / 100 : somarItens(itens),
        itens: { create: await dadosItens(tx, itens, saldoGlobal) } },
      include: { prestador: { select: { id: true, nome: true } }, itens: selecaoItens },
    });
    await registrarAuditoria(
      {
        usuarioId: req.usuario!.sub,
        acao: 'CADASTRAR_CONTRATO',
        entidade: 'contrato',
        entidadeId: criado.id,
        dadosDepois: { regraSinapi: criado.regraSinapi, orientacaoSinapi: criado.orientacaoSinapi, numero: criado.numero, prestadorId: criado.prestadorId, itens: itens.length, valorTotal: criado.valorTotal },
      },
      tx,
    );
    return criado;
  });
  res.status(201).json(contrato);
});

contratosRouter.patch(
  '/:id',
  validarBody(
    contratoSchema.partial().extend({
      ativo: z.boolean().optional(),
      // No PATCH a lista pode vir vazia: só é aceita em contrato antigo, que ainda não tinha itens.
      itens: listaItens.refine(semRepetidos, MSG_REPETIDO).optional(),
    }),
  ),
  async (req, res) => {
    const { itens, valorGlobal, ...dados } = req.body as Partial<z.infer<typeof contratoSchema>> & {
      ativo?: boolean;
      itens?: ItemEntrada[];
    };
    const contrato = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${req.params.id} FOR UPDATE`;
      const antes = await tx.contrato.findUnique({
        where: { id: req.params.id },
        include: { itens: { select: { id: true, servicoId: true, descontoPercentual: true, somenteCobertura: true } } },
      });
      if (!antes) throw new AppError('Contrato não encontrado.', 404);
      if ((dados.vigenciaFim ?? antes.vigenciaFim) < (dados.vigenciaInicio ?? antes.vigenciaInicio)) {
        throw new AppError('O fim da vigência deve ser igual ou posterior ao início.', 422);
      }
      if (dados.numero && dados.numero !== antes.numero) {
        const duplicado = await prisma.contrato.findUnique({ where: { numero: dados.numero } });
        if (duplicado) throw new AppError('Já existe contrato com este número.', 409);
      }
      if (itens && itens.length === 0 && antes.itens.length > 0) {
        throw new AppError('O contrato precisa ter ao menos um item.', 422);
      }

      const saldoGlobal = valorGlobal === undefined ? Boolean(antes.saldoGlobal) : valorGlobal !== null;
      const coberturasExistentes = new Set(antes.itens.filter((item) => item.somenteCobertura).map((item) => item.id));
      if (!saldoGlobal && (itens ?? antes.itens).some((item) => (item.somenteCobertura ?? (item.id && coberturasExistentes.has(item.id))))) {
        throw new AppError('Use valor global para cadastrar categorias sem valor individual.', 422);
      }
      const mudouModo = saldoGlobal !== Boolean(antes.saldoGlobal);
      if (mudouModo && antes.itens.length > 0 && !itens?.length) {
        throw new AppError('Informe os itens ao mudar a forma de controle do saldo.', 422);
      }
      const novoTotal = saldoGlobal
        ? (valorGlobal == null ? Number(antes.valorTotal ?? 0) : Math.round(valorGlobal * 100) / 100)
        : (itens?.length ? somarItens(itens) : Number(antes.valorTotal ?? 0));
      const mudaBase = novoTotal !== Number(antes.valorTotal)
        || (dados.vigenciaInicio && dados.vigenciaInicio.getTime() !== antes.vigenciaInicio?.getTime())
        || (dados.vigenciaFim && dados.vigenciaFim.getTime() !== antes.vigenciaFim?.getTime());
      if (mudaBase) {
        if (await tx.contratoMovimento.count({ where: { contratoId: antes.id } })) {
          throw new AppError('O contrato tem lançamentos. Registre um aditivo para alterar a base financeira ou a vigência.', 422);
        }
      }
      if (dados.prestadorId && dados.prestadorId !== antes.prestadorId) {
        const ligadas = await tx.manutencao.count({ where: { contratoId: antes.id } });
        if (ligadas > 0) {
          throw new AppError(
            'Não é possível trocar o prestador: o contrato já tem manutenções vinculadas.',
            422,
          );
        }
      }
      // Lista vazia em contrato legado: mantém o valor total que já existia.
      const substituir = itens !== undefined && itens.length > 0;
      if (substituir && itens.some((item) => item.id && Boolean(item.somenteCobertura) !== coberturasExistentes.has(item.id)
        && item.somenteCobertura !== undefined
        && !(mudouModo && !saldoGlobal && item.somenteCobertura === false))) {
        throw new AppError('O tipo de um item já cadastrado deve ser preservado.', 422);
      }
      await validarReferencias(tx, dados.prestadorId, substituir ? itens : [],
        new Map(antes.itens.map((item) => [item.id, item.servicoId])));
      if (substituir) {
        // Itens mantidos são atualizados no lugar (manutenções podem apontar para eles); só saem os removidos
        const idsInformados = new Set(itens.flatMap((item) => item.id ? [item.id] : []));
        const existentesPorId = new Map(antes.itens.map((item) => [item.id, item]));
        const novos = (await dadosItens(tx, itens, saldoGlobal)).map((item, indice) => {
          const id = itens[indice].id;
          const candidatosLegados = antes.itens.filter((anterior) => anterior.servicoId === item.servicoId && !idsInformados.has(anterior.id));
          const idLegado = !idsInformados.size && itens.filter((novo) => novo.servicoId === item.servicoId).length === 1 &&
            candidatosLegados.length === 1 ? candidatosLegados[0].id : undefined;
          return { item, id: id ?? idLegado };
        });
        const mantidos = new Set(novos.map(({ id }) => id));
        const removidos = antes.itens.filter((i) => !mantidos.has(i.id));
        if (removidos.length > 0) {
          const emUso = await tx.manutencao.count({ where: { contratoItemId: { in: removidos.map((i) => i.id) } } });
          if (emUso > 0) {
            throw new AppError('Um item removido está vinculado a manutenções e não pode ser excluído do contrato.', 422);
          }
          await tx.contratoItem.deleteMany({ where: { id: { in: removidos.map((i) => i.id) } } });
        }
        const idsMantidos = antes.itens.filter((item) => mantidos.has(item.id)).map((item) => item.id);
        const comprometido = await comprometidoPorItem(tx, idsMantidos);
        if (saldoGlobal && novoTotal < totalComprometido(idsMantidos, comprometido)) {
          throw new AppError('O valor global não pode ser menor que o total já comprometido por manutenções.', 422);
        }
        if (!saldoGlobal) for (const { item, id } of novos) {
          const gasto = id ? (comprometido.get(id) ?? 0) : 0;
          if (id && item.valor < gasto) {
            throw new AppError(
              `O valor do item não pode ser menor que o já comprometido por manutenções (${gasto.toFixed(2)}).`,
              422,
            );
          }
        }
        for (const { item, id } of novos) {
          const anterior = id ? existentesPorId.get(id) : undefined;
          // Desconto congela nas linhas SINAPI: não muda enquanto houver chamado aberto no item
          if (
            id &&
            anterior &&
            Number(item.descontoPercentual) !== Number(anterior.descontoPercentual ?? 0)
          ) {
            const emAndamento = await tx.manutencao.count({
              where: { contratoItemId: id, status: { notIn: ['CONCLUIDA', 'NEGADA', 'ENCERRADA'] } },
            });
            if (emAndamento > 0) {
              throw new AppError(
                'Não é possível alterar o desconto SINAPI enquanto houver chamado em andamento neste item.',
                422,
              );
            }
          }
          const { servicoId, ...campos } = item;
          if (id) await tx.contratoItem.update({ where: { id }, data: campos });
          else await tx.contratoItem.create({ data: { ...campos, servicoId, contratoId: antes.id } });
        }
      }
      if (saldoGlobal && !substituir && valorGlobal != null) {
        const ids = antes.itens.map((item) => item.id);
        if (novoTotal < totalComprometido(ids, await comprometidoPorItem(tx, ids))) {
          throw new AppError('O valor global não pode ser menor que o total já comprometido por manutenções.', 422);
        }
      }
      const atualizado = await tx.contrato.update({
        where: { id: antes.id },
        data: { ...dados, ...(substituir || valorGlobal !== undefined ? { saldoGlobal, valorTotal: novoTotal } : {}) },
        include: { prestador: { select: { id: true, nome: true } }, itens: selecaoItens },
      });
      await registrarAuditoria(
        {
          usuarioId: req.usuario!.sub,
          acao: 'ATUALIZAR_CONTRATO',
          entidade: 'contrato',
          entidadeId: atualizado.id,
          dadosAntes: {
            regraSinapi: antes.regraSinapi,
            orientacaoSinapi: antes.orientacaoSinapi,
            numero: antes.numero,
            status: antes.status,
            itens: antes.itens.length,
            valorTotal: antes.valorTotal,
            saldoGlobal: antes.saldoGlobal,
            descontos: antes.itens.map((i) => ({ servicoId: i.servicoId, descontoPercentual: Number(i.descontoPercentual) })),
          },
          dadosDepois: {
            ...dados,
            itens: atualizado.itens.length,
            valorTotal: atualizado.valorTotal,
            saldoGlobal: atualizado.saldoGlobal,
            descontos: atualizado.itens.map((i) => ({ servicoId: i.servicoId, descontoPercentual: Number(i.descontoPercentual) })),
          },
        },
        tx,
      );
      return atualizado;
    });
    res.json(contrato);
  },
);

contratosRouter.delete('/:id', permitirCom('CONTRATOS_GERENCIAR'), async (req, res) => {
  const contrato = await prisma.contrato.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { manutencoes: true } } },
  });
  if (!contrato) throw new AppError('Contrato não encontrado.', 404);
  if (contrato._count.manutencoes > 0) {
    throw new AppError(
      'O contrato possui manutenções vinculadas e não pode ser excluído. Marque-o como expirado.',
      422,
    );
  }
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM contrato WHERE id = ${contrato.id} FOR UPDATE`;
    if (await tx.contratoMovimento.count({ where: { contratoId: contrato.id } })) {
      throw new AppError('O contrato possui lançamentos financeiros. Desative o contrato para preservar o histórico.', 422);
    }
    if (await tx.monitoramentoInstrumento.count({ where: { contratoId: contrato.id } })) {
      throw new AppError('O contrato possui histórico de monitoramento. Desative-o para preservar os registros.', 422);
    }
    if (await tx.tabelaPrecoContrato.count({ where: { contratoId: contrato.id } })) {
      throw new AppError('O contrato possui tabelas de preços. Desative-o para preservar o histórico.', 422);
    }
    if (await tx.periodoMedicao.count({ where: { contratoId: contrato.id } })) {
      throw new AppError('O contrato possui cronograma de medição. Desative-o para preservar o cadastro.', 422);
    }
    await tx.contrato.delete({ where: { id: contrato.id } });
  });
  await registrarAuditoria({
    usuarioId: req.usuario!.sub,
    acao: 'EXCLUIR_CONTRATO',
    entidade: 'contrato',
    entidadeId: contrato.id,
    dadosAntes: { numero: contrato.numero, prestadorId: contrato.prestadorId },
  });
  res.status(204).end();
});
