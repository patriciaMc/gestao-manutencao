import { camposPeriodoMedicao } from '../contratos/periodos-medicao.routes';
import { tabelasParaChamado, valoresDoItemCivil } from '../sinapi/precos';
import { parse } from 'csv-parse/sync';
import multer from 'multer';
import { Perfil, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { detectarFormato } from '../../lib/uploads';
import { exigirModalidadePrestador, modalidadePrestador } from '../../lib/escopo-prestador';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import { permitir } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { registrarAuditoria } from '../../services/auditoria.service';

export const medicaoPrestadorRouter = Router();
medicaoPrestadorRouter.use(autenticar, permitir(Perfil.TERCEIRIZADA));

const ficha = { nome: true, cnpj: true, responsavelMedicao: true, creaMedicao: true, logoMedicao: true } as const;
const camposChamado = {
  id: true, tipo: true, numero: true, titulo: true, medicaoPrestador: { select: { manutencaoId: true } }, localAfetado: true, conferidoMedicaoEm: true, dataConclusao: true, aguardandoRetornoEm: true,
  unidade: { select: { nome: true } }, contrato: { select: { id: true, numero: true, regimeMedicao: true, regraSinapi: true, orientacaoSinapi: true, periodosMedicao: { select: camposPeriodoMedicao } } },
  ordemServico: { select: { numero: true, executadaEm: true, saidaEm: true, relatorioExecucao: true, observacaoExecucao: true, documentos: { where: { tipo: 'OS_ASSINADA', recusadoEm: null }, select: { id: true }, take: 1 } } },
  linhasRelatorio: { orderBy: { criadoEm: 'asc' as const }, select: {
    id: true, codigoSinapi: true, descricao: true, quantidade: true, unidadeMedida: true, valorUnitario: true,
    precoSinapi: true, descontoPercentual: true, origemPreco: true,
    itemSinapi: { select: { quantidadeContratada: true, tabelaPreco: { select: { referenciaSei: true, dataBase: true } } } },
  } },
} as const;

function elegiveis(prestadorId: string, tipo?: 'CIVIL' | 'EQUIPAMENTO'): Prisma.ManutencaoWhereInput {
  return {
    tipo, contrato: { prestadorId },
    ordemServico: { executadaEm: { not: null }, documentos: { some: { tipo: 'OS_ASSINADA', recusadoEm: null } } },
    status: { in: ['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'] },
    medicaoPrestador: null, conferidoMedicaoEm: null,
  };
}

const vinculosDaMedicao = {
  select: { manutencaoId: true, manutencao: { select: { tipo: true } } },
} satisfies Prisma.MedicaoPrestador$chamadosArgs;

function medicaoDaModalidade(usuario: AuthPayload, medicao: {
  documento: Prisma.JsonValue;
  chamados: { manutencao: { tipo: string } }[];
}) {
  const modalidade = modalidadePrestador(usuario);
  if (!modalidade) return true;
  const historico = medicao.documento as { chamados?: Array<{ tipo?: string }> } | null;
  const tipo = historico?.chamados?.[0]?.tipo ?? medicao.chamados[0]?.manutencao.tipo;
  return tipo === modalidade && medicao.chamados.every(c => c.manutencao.tipo === modalidade);
}

const calendarioLocal = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});
type ChamadoParaMedicao = Prisma.ManutencaoGetPayload<{ select: typeof camposChamado }>;
type Periodo = Prisma.PeriodoMedicaoGetPayload<{ select: typeof camposPeriodoMedicao }>;

function periodoDoChamado(item: ChamadoParaMedicao, periodos: Periodo[]) {
  const execucao = item.ordemServico?.saidaEm ?? item.ordemServico?.executadaEm ?? item.aguardandoRetornoEm ?? item.dataConclusao;
  if (!execucao) return null;
  const dia = calendarioLocal.format(execucao);
  return periodos.find((p) => p.inicio.toISOString().slice(0, 10) <= dia && dia <= p.fechamento.toISOString().slice(0, 10)) ?? null;
}

function planilha(item: ChamadoParaMedicao) {
  const periodos = item.contrato?.periodosMedicao ?? [];
  const periodo = periodoDoChamado(item, periodos);
  return {
    id: item.id, tipo: item.tipo, numero: item.numero, titulo: item.titulo, aprovada: Boolean(item.conferidoMedicaoEm), medido: Boolean(item.medicaoPrestador), osExecutada: Boolean(item.ordemServico?.executadaEm), osAssinada: Boolean(item.ordemServico?.documentos.length), contrato: item.contrato?.numero ?? '', contratoId: item.contrato?.id,
    cronogramaConfigurado: periodos.length > 0, periodo,
    regimeMedicao: item.contrato?.regimeMedicao ?? 'ATUAL', regraSinapi: item.contrato?.regraSinapi, orientacaoSinapi: item.contrato?.orientacaoSinapi, unidade: item.unidade.nome, local: item.localAfetado, os: item.ordemServico?.numero ?? null,
    relatorioExecucao: item.ordemServico?.relatorioExecucao ?? item.ordemServico?.observacaoExecucao ?? null,
    encerradoEm: (item.conferidoMedicaoEm ?? item.dataConclusao)?.toISOString() ?? null,
    linhas: item.linhasRelatorio.map((linha) => ({
      id: linha.id as string | null, codigo: linha.codigoSinapi, descricao: linha.descricao, quantidade: Number(linha.quantidade), unidade: linha.unidadeMedida,
      origem: linha.origemPreco ?? (linha.codigoSinapi ? 'SINAPI' : null), precoBase: linha.precoSinapi === null ? null : Number(linha.precoSinapi),
      desconto: linha.descontoPercentual === null ? null : Number(linha.descontoPercentual),
      unitario: Number(linha.valorUnitario), total: Math.round(Number(linha.quantidade) * Number(linha.valorUnitario) * 100) / 100,
      quantidadeContratada: linha.itemSinapi?.quantidadeContratada?.toNumber() ?? null,
      referenciaPreco: linha.itemSinapi?.tabelaPreco?.referenciaSei ?? null,
      vigenciaPreco: linha.itemSinapi?.tabelaPreco?.dataBase.toISOString().slice(0, 10) ?? null,
    })),
  };
}

const perfilEntrada = z.object({
  responsavelMedicao: z.string().trim().min(3).max(160),
  creaMedicao: z.string().trim().min(3).max(40),
  logoMedicao: z.string().max(280000).nullable().optional(),
});

medicaoPrestadorRouter.get('/', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const modalidade = modalidadePrestador(req.usuario!);
  const tipo = req.query.modalidade === undefined ? modalidade ?? 'CIVIL' : req.query.modalidade === 'EQUIPAMENTO' ? 'EQUIPAMENTO' : 'CIVIL';
  exigirModalidadePrestador(req.usuario!, tipo);
  const tipoVinculado = Prisma.sql`(SELECT mm.tipo::text FROM medicao_prestador_chamado mc
    JOIN manutencao mm ON mm.id = mc.manutencao_id WHERE mc.medicao_id = m.id LIMIT 1)`;
  const tipoDoDocumento = Prisma.sql`COALESCE(m.documento->'chamados'->0->>'tipo', ${tipoVinculado})`;
  const filtroMedicoes = modalidade ? Prisma.sql`AND ${tipoDoDocumento} = ${modalidade}
    AND NOT EXISTS (SELECT 1 FROM medicao_prestador_chamado mc JOIN manutencao mm ON mm.id = mc.manutencao_id
      WHERE mc.medicao_id = m.id AND mm.tipo::text <> ${modalidade})` : Prisma.empty;
  const [empresa, chamados, medicoes] = await Promise.all([
    prisma.prestadorServico.findUniqueOrThrow({ where: { id: prestadorId }, select: ficha }),
    prisma.manutencao.findMany({ where: { ...elegiveis(prestadorId, tipo), medicaoPrestador: undefined, conferidoMedicaoEm: undefined, ordemServico: undefined }, select: camposChamado, orderBy: { numero: 'desc' } }),
    prisma.$queryRaw<Array<{ id: string; numero: string; emitidaEm: Date; temPdfAssinado: boolean; tipo: string; chamadosAtivos: string[]; emissao: number | null; periodo: { competencia: string } | null;
      chamados: Array<{ id: string; numero: number; titulo: string | null; unidade: string }> }>>`
      SELECT m.id, m.numero, COALESCE(${tipoDoDocumento}, 'CIVIL') AS tipo, m.emitida_em AS "emitidaEm", m.pdf_assinado IS NOT NULL AS "temPdfAssinado", m.emissao, m.documento->'periodo' AS periodo,
        ARRAY(SELECT manutencao_id FROM medicao_prestador_chamado WHERE medicao_id = m.id) AS "chamadosAtivos",
        COALESCE((
          SELECT jsonb_agg(jsonb_build_object('id', c->'id', 'numero', c->'numero', 'titulo', c->'titulo', 'unidade', c->'unidade')
            ORDER BY posicao)
          FROM jsonb_array_elements(m.documento->'chamados') WITH ORDINALITY AS itens(c, posicao)
        ), '[]'::jsonb) AS chamados
      FROM medicao_prestador m WHERE m.prestador_id = ${prestadorId} ${filtroMedicoes} ORDER BY m.emitida_em DESC`,
  ]);
  res.json({ empresa, chamados: chamados.map(planilha), numerosUsados: medicoes.filter(m => !m.periodo).map(m => m.numero), medicoes: medicoes.filter(m => m.tipo === tipo) });
});

medicaoPrestadorRouter.get('/perfil', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  res.json(await prisma.prestadorServico.findUniqueOrThrow({ where: { id: prestadorId }, select: ficha }));
});

medicaoPrestadorRouter.patch('/perfil', validarBody(perfilEntrada), async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const dados = req.body as z.infer<typeof perfilEntrada>;
  if (dados.logoMedicao) {
    const partes = /^data:image\/(png|jpeg);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(dados.logoMedicao);
    if (!partes || detectarFormato(Buffer.from(partes[2], 'base64')) !== (partes[1] === 'jpeg' ? 'jpg' : 'png')) {
      throw new AppError('Envie uma imagem PNG ou JPEG válida.', 422);
    }
  }
  const empresa = await prisma.$transaction(async (tx) => {
    const empresa = await tx.prestadorServico.update({ where: { id: prestadorId }, data: dados, select: ficha });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CONFIGURAR_EMISSAO_MEDICAO', entidade: 'prestador_servico',
      entidadeId: prestadorId, dadosDepois: { responsavel: empresa.responsavelMedicao, crea: empresa.creaMedicao, temLogo: Boolean(empresa.logoMedicao) } }, tx);
    return empresa;
  });
  res.json(empresa);
});

medicaoPrestadorRouter.patch('/chamado/:id/relatorio', validarBody(z.object({
  texto: z.string().trim().min(3).max(4000),
})), async (req, res) => {
  const usuario = req.usuario!;
  const prestadorId = usuario.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const id = req.params.id;
  const texto: string = req.body.texto;
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT m.id FROM manutencao m JOIN contrato c ON c.id = m.contrato_id
      WHERE m.id = ${id} AND c.prestador_id = ${prestadorId} FOR UPDATE OF m`;
    const chamado = await tx.manutencao.findFirst({
      where: { id, tipo: modalidadePrestador(usuario), contrato: { prestadorId } },
      select: { conferidoMedicaoEm: true, status: true,
        ordemServico: { select: { id: true, executadaEm: true, relatorioExecucao: true } } },
    });
    if (!chamado) throw new AppError('Chamado não encontrado.', 404);
    if (chamado.conferidoMedicaoEm || !chamado.ordemServico?.executadaEm ||
      !['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(chamado.status)) {
      throw new AppError('O relatório pode ser salvo após a execução e antes da conferência final.', 409);
    }
    await tx.ordemServico.update({ where: { id: chamado.ordemServico.id }, data: { relatorioExecucao: texto } });
    await registrarAuditoria({ usuarioId: usuario.sub, acao: 'SALVAR_RELATORIO_EXECUCAO', entidade: 'manutencao', entidadeId: id,
      dadosAntes: { relatorio: chamado.ordemServico.relatorioExecucao }, dadosDepois: { relatorio: texto } }, tx);
  });
  return res.json({ relatorioExecucao: texto });
});

const itemMedicao = z.object({
  itemSinapiId: z.string().uuid(),
  quantidade: z.number().positive().max(1_000_000).multipleOf(0.001),
});

const contextoPreco = {
  tipo: true, contratoId: true, categoriaCivilId: true, contratoItem: { select: { descontoPercentual: true } },
  contrato: { select: { regimeMedicao: true } }, ordemServico: { select: { saidaEm: true, executadaEm: true } },
  aguardandoRetornoEm: true, dataConclusao: true,
} as const;
type ContextoPreco = Prisma.ManutencaoGetPayload<{ select: typeof contextoPreco }>;

const dataExecutada = (chamado: ContextoPreco) =>
  chamado.ordemServico?.saidaEm ?? chamado.ordemServico?.executadaEm ?? chamado.aguardandoRetornoEm ?? chamado.dataConclusao ?? undefined;

async function precificarItem(chamado: ContextoPreco, entrada: z.infer<typeof itemMedicao>, db: Prisma.TransactionClient = prisma) {
  if (chamado.tipo === 'EQUIPAMENTO' && chamado.contrato?.regimeMedicao !== 'ITENS_LICITADOS') {
    if (!chamado.contratoId) throw new AppError('Chamado sem contrato vinculado.', 422);
    const item = await db.itemSinapi.findFirst({
      where: { id: entrada.itemSinapiId, ativo: true, tabelaPreco: filtroCatalogo(chamado.contratoId) },
    });
    if (!item) throw new AppError('Escolha uma peça do catálogo deste contrato.', 422);
    const unitario = Number(item.preco);
    return { itemSinapiId: item.id, codigo: item.codigo, descricao: item.descricao, quantidade: entrada.quantidade,
      unidade: item.unidade, origem: 'ORCAMENTO' as const, precoBase: unitario, desconto: 0, unitario,
      total: Math.round(unitario * entrada.quantidade * 100) / 100, quantidadeContratada: null, referenciaPreco: null, vigenciaPreco: null };
  }
  const execucao = dataExecutada(chamado);
  if (chamado.contrato?.regimeMedicao === 'ITENS_LICITADOS' && !execucao) {
    throw new AppError('Registre a data de execução para localizar o preço licitado aplicável.', 422);
  }
  const { item, precoBase, desconto, valorUnitario } = await valoresDoItemCivil(
    entrada.itemSinapiId, chamado.contratoId, Number(chamado.contratoItem?.descontoPercentual ?? 0), chamado.categoriaCivilId, execucao, db,
  );
  return { itemSinapiId: entrada.itemSinapiId, codigo: item.codigo, descricao: item.descricao, quantidade: entrada.quantidade, unidade: item.unidade,
    origem: item.tabelaPreco?.origem ?? 'SINAPI', precoBase: Number(precoBase), desconto: Number(desconto),
    unitario: Number(valorUnitario), total: Math.round(entrada.quantidade * Number(valorUnitario) * 100) / 100,
    quantidadeContratada: item.quantidadeContratada?.toNumber() ?? null, referenciaPreco: item.tabelaPreco?.referenciaSei ?? null,
    vigenciaPreco: item.tabelaPreco?.dataBase.toISOString().slice(0, 10) ?? null };
}

medicaoPrestadorRouter.get('/chamado/:id/itens-licitados', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const { busca } = z.object({ busca: z.string().trim().max(160).default('') }).parse(req.query);
  const chamado = await prisma.manutencao.findFirst({
    where: { ...elegiveis(prestadorId, modalidadePrestador(req.usuario!)), id: req.params.id, medicaoPrestador: undefined, conferidoMedicaoEm: null,
      contrato: { prestadorId, regimeMedicao: 'ITENS_LICITADOS' } }, select: contextoPreco,
  });
  if (!chamado) throw new AppError('Chamado indisponível para consultar os itens licitados.', 404);
  const execucao = dataExecutada(chamado);
  if (!execucao) throw new AppError('Registre a data de execução para consultar os itens licitados.', 422);
  const tabelas = await tabelasParaChamado(chamado.contratoId, execucao);
  const itens = await prisma.itemSinapi.findMany({
    where: { ativo: true, tabelaPrecoId: { in: tabelas ?? [] }, ...(busca && { OR: [
      { codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } },
    ] }) }, include: { tabelaPreco: { select: { origem: true, nome: true } } }, orderBy: { codigo: 'asc' }, take: 50,
  });
  res.set('Cache-Control', 'private, no-store').json(itens);
});

medicaoPrestadorRouter.post('/chamado/:id/precificar', validarBody(itemMedicao), async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const chamado = await prisma.manutencao.findFirst({
    where: { ...elegiveis(prestadorId, modalidadePrestador(req.usuario!)), id: req.params.id, medicaoPrestador: undefined, ordemServico: { executadaEm: { not: null } } },
    select: contextoPreco,
  });
  if (!chamado) throw new AppError('Chamado indisponível para medição.', 404);
  res.json(await precificarItem(chamado, req.body));
});

const nomeCatalogo = 'Catálogo de peças de equipamentos';
const dataCatalogo = new Date('2000-01-01T00:00:00Z');
function filtroCatalogo(contratoId: string) {
  return { contratoId, origem: 'ORCAMENTO' as const, nome: nomeCatalogo, dataBase: dataCatalogo, ativo: true };
}

const peca = z.object({
  codigo: z.string().trim().min(1).max(20).transform(codigo => codigo.toUpperCase()),
  descricao: z.string().trim().min(1).max(500),
  unidade: z.string().trim().min(1).max(20),
  preco: z.number().positive().max(9_999_999_999.99).refine(valor => Number(valor.toFixed(2)) === valor),
});
const contratosEquipamento = (prestadorId: string): Prisma.ContratoWhereInput => ({
  prestadorId,
  OR: [{ itens: { some: { modalidade: 'EQUIPAMENTO' } } }, { manutencoes: { some: { tipo: 'EQUIPAMENTO' } } }],
});

medicaoPrestadorRouter.get('/catalogo/equipamentos', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const contratos = await prisma.contrato.findMany({
    where: contratosEquipamento(prestadorId), select: { id: true, numero: true }, orderBy: { numero: 'asc' },
  });
  const chamado = typeof req.query.chamado === 'string'
    ? await prisma.manutencao.findFirst({ where: { id: req.query.chamado, tipo: 'EQUIPAMENTO', contrato: { prestadorId } }, select: { contratoId: true } })
    : null;
  const contrato = contratos.find(c => c.id === (req.query.chamado ? chamado?.contratoId : req.query.contratoId));
  const busca = typeof req.query.busca === 'string' ? req.query.busca.trim().slice(0, 160) : '';
  const itens = contrato ? await prisma.itemSinapi.findMany({
    where: { ativo: true, tabelaPreco: filtroCatalogo(contrato.id), ...(busca && { OR: [
      { codigo: { contains: busca, mode: 'insensitive' } }, { descricao: { contains: busca, mode: 'insensitive' } },
    ] }) },
    select: { id: true, codigo: true, descricao: true, unidade: true, preco: true, tipo: true, referencia: true },
    orderBy: { codigo: 'asc' }, ...(req.query.chamado && { take: 30 }),
  }) : [];
  res.json({ contratos, itens });
});

medicaoPrestadorRouter.post('/catalogo/equipamentos', validarBody(z.object({
  contratoId: z.string().uuid(), item: peca.optional(), csv: z.string().max(600000).optional(),
}).refine(dados => Boolean(dados.item) !== Boolean(dados.csv))), async (req, res) => {
  const { sub, prestadorId } = req.usuario!;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const { contratoId, item, csv } = req.body;
  const contrato = await prisma.contrato.findFirst({ where: { ...contratosEquipamento(prestadorId), id: contratoId }, select: { id: true } });
  if (!contrato) throw new AppError('Contrato de equipamentos indisponível.', 404);
  let itens: z.infer<typeof peca>[] = item ? [item] : [];
  if (csv) {
    try {
      const primeiraLinha = csv.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
      const linhas: string[][] = parse(csv, { bom: true, trim: true, skip_empty_lines: true, delimiter: primeiraLinha.includes(';') ? ';' : ',' });
      const colunas = linhas.shift()?.map(coluna => coluna.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
      if (colunas?.join(',') !== 'codigo,descricao,unidade,valor' || !linhas.length || linhas.length > 1000) throw new Error();
      itens = linhas.map(([codigo, descricao, unidade, valor]) => {
        const moeda = valor.replace(/^R\$\s*/, '');
        return peca.parse({ codigo, descricao, unidade, preco: Number(moeda.includes(',') ? moeda.replace(/\./g, '').replace(',', '.') : moeda) });
      });
      if (new Set(itens.map(i => i.codigo)).size !== itens.length) throw new Error();
    } catch {
      throw new AppError('Confira o cabeçalho Código, Descrição, Unidade e Valor, os preços e os códigos repetidos. Importe até 1.000 peças por arquivo.', 422);
    }
  }
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM prestador_servico WHERE id = ${prestadorId} FOR UPDATE`;
    const vinculo = await tx.contrato.findFirst({ where: { ...contratosEquipamento(prestadorId), id: contratoId }, select: { id: true } });
    if (!vinculo) throw new AppError('Contrato de equipamentos indisponível.', 404);
    const filtro = filtroCatalogo(contratoId);
    const tabela = await tx.tabelaPrecoContrato.upsert({
      where: { contratoId_origem_nome_dataBase: { contratoId, origem: filtro.origem, nome: filtro.nome, dataBase: dataCatalogo } },
      create: { ...filtro, validaAte: new Date('9999-12-31T00:00:00Z') }, update: { ativo: true },
    });
    for (const entrada of itens) {
      await tx.itemSinapi.upsert({
        where: { tabelaPrecoId_codigo: { tabelaPrecoId: tabela.id, codigo: entrada.codigo } },
        create: { ...entrada, tabelaPrecoId: tabela.id, tipo: 'MATERIAL', referencia: '2000-01' },
        update: { ...entrada, ativo: true },
      });
    }
    await registrarAuditoria({ usuarioId: sub, acao: 'SALVAR_CATALOGO_EQUIPAMENTOS', entidade: 'contrato',
      entidadeId: contratoId, dadosDepois: { codigos: itens.map(i => i.codigo) } }, tx);
  }, { timeout: 30000 });
  res.json({ quantidade: itens.length });
});

medicaoPrestadorRouter.get('/:id', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const medicoes = await prisma.medicaoPrestador.findFirst({ where: { id: req.params.id, prestadorId }, select: { documento: true, chamados: vinculosDaMedicao } });
  if (!medicoes || !medicaoDaModalidade(req.usuario!, medicoes)) throw new AppError('Medição não encontrada.', 404);
  res.json(medicoes.documento);
});

const arquivoAssinado = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
medicaoPrestadorRouter.post('/:id/pdf-assinado', arquivoAssinado.single('arquivo'), async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const arquivo = req.file?.buffer;
  if (!arquivo || detectarFormato(arquivo) !== 'pdf') throw new AppError('Selecione um arquivo PDF.', 422);
  await prisma.$transaction(async (tx) => {
    const onde = { id: req.params.id, prestadorId };
    const registro = await tx.medicaoPrestador.findFirst({ where: onde, select: { documento: true, chamados: vinculosDaMedicao } });
    if (!registro || !medicaoDaModalidade(req.usuario!, registro)) throw new AppError('Medição não encontrada.', 404);
    const atualizou = await tx.medicaoPrestador.updateMany({ where: { ...onde, pdfAssinado: null }, data: { pdfAssinado: arquivo } });
    if (!atualizou.count) throw new AppError('Já foi anexado um PDF para esta medição.', 409);
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'ANEXAR_PDF_MEDICAO_PRESTADOR', entidade: 'medicao_prestador',
      entidadeId: req.params.id }, tx);
  });
  res.status(201).json({ temPdfAssinado: true });
});

medicaoPrestadorRouter.get('/:id/pdf-assinado', async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const registro = await prisma.medicaoPrestador.findFirst({ where: { id: req.params.id, prestadorId }, select: { pdfAssinado: true, documento: true, chamados: vinculosDaMedicao } });
  if (!registro?.pdfAssinado || !medicaoDaModalidade(req.usuario!, registro)) throw new AppError('PDF anexado não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', 'attachment; filename="medicao-assinada.pdf"');
  res.type('application/pdf').send(registro.pdfAssinado);
});

const emitirEntrada = z.object({
  periodoId: z.string().uuid().optional(),
  confirmacaoContrato: z.boolean().optional(),
  medicaoAnteriorId: z.string().uuid().optional(),
  numero: z.string().trim().min(1).max(40).regex(/^[\p{L}\p{N}][\p{L}\p{N}./_-]*$/u).transform((numero) => numero.toUpperCase()).optional(),
  itens: z.array(z.union([itemMedicao, itemMedicao.omit({ itemSinapiId: true }).extend({
    linhaRelatorioId: z.string().uuid(),
  }), z.object({ linhaAnteriorIndice: z.number().int().min(0).max(199), quantidade: z.number().positive().max(1_000_000).multipleOf(0.001) })])).min(1).max(200).optional(),
  chamadosIds: z.array(z.string().uuid()).min(1).max(50).refine((ids) => new Set(ids).size === ids.length),
});

medicaoPrestadorRouter.post('/', validarBody(emitirEntrada), async (req, res) => {
  const prestadorId = req.usuario!.prestadorId;
  if (!prestadorId) throw new AppError('Conta sem empresa vinculada.', 403);
  const { numero: solicitado, periodoId, chamadosIds, itens: itensDigitados, medicaoAnteriorId } = req.body as z.infer<typeof emitirEntrada>;
  const resposta = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM prestador_servico WHERE id = ${prestadorId} FOR UPDATE`;
    // Reenvio do mesmo documento já vinculado, inclusive depois de uma refação.
    const existente = periodoId || solicitado ? await tx.medicaoPrestador.findFirst({
      where: {
        prestadorId, periodoId: periodoId ?? null,
        ...(periodoId
          ? { substituiMedicaoId: medicaoAnteriorId ?? null, chamados: { some: { manutencaoId: chamadosIds[0] }, every: { manutencaoId: { in: chamadosIds } } } }
          : { numero: solicitado }),
      },
      select: { documento: true, chamados: vinculosDaMedicao },
    }) : null;
    if (existente && medicaoDaModalidade(req.usuario!, existente) && existente.chamados.length === chamadosIds.length && existente.chamados.every((item) => chamadosIds.includes(item.manutencaoId))) {
      return existente.documento;
    }
    const empresa = await tx.prestadorServico.findUniqueOrThrow({ where: { id: prestadorId }, select: ficha });
    if (!empresa.responsavelMedicao || !empresa.creaMedicao) throw new AppError('Cadastre o responsável técnico e o CREA no perfil da empresa.', 422);
    const autor = await tx.usuario.findFirst({ where: { id: req.usuario!.sub, prestadorId, perfil: Perfil.TERCEIRIZADA, ativo: true }, select: { nome: true } });
    if (!autor) throw new AppError('Conta indisponível para emissão.', 403);
    await tx.$queryRaw`SELECT m.id FROM manutencao m JOIN contrato c ON c.id = m.contrato_id
      WHERE c.prestador_id = ${prestadorId} AND m.id IN (${Prisma.join(chamadosIds)}) ORDER BY m.id FOR UPDATE OF m`;
    if (medicaoAnteriorId && chamadosIds.length !== 1) throw new AppError('Refaça a medição de um chamado por vez.', 422);
    const anterior = medicaoAnteriorId ? await tx.medicaoPrestador.findFirst({
      where: { id: medicaoAnteriorId, prestadorId, chamados: { some: { manutencaoId: chamadosIds[0] } } }, select: { id: true, documento: true, periodoId: true, chamados: vinculosDaMedicao },
    }) : null;
    if (medicaoAnteriorId && (!anterior || !medicaoDaModalidade(req.usuario!, anterior))) throw new AppError('A medição deste chamado foi alterada. Abra o chamado novamente.', 409);
    const chamados = await tx.manutencao.findMany({
      where: { ...elegiveis(prestadorId, modalidadePrestador(req.usuario!)), ...(anterior && { medicaoPrestador: { medicaoId: anterior.id }, OR: [{ status: { in: ['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'] } }, { tipo: 'EQUIPAMENTO', status: 'CONCLUIDA' }] }), id: { in: chamadosIds } }, select: { ...contextoPreco, ...camposChamado }, orderBy: { numero: 'asc' },
    });
    if (chamados.length !== chamadosIds.length || new Set(chamados.map(c => c.tipo)).size !== 1) throw new AppError('Confira se os chamados estão disponíveis para medição e pertencem à mesma modalidade. Confira também a OS assinada.', 409);
    const contratos = new Set(chamados.map((item) => item.contrato?.id));
    if (contratos.size !== 1) throw new AppError('Selecione chamados do mesmo contrato.', 422);
    const contratoId = chamados[0].contratoId ?? chamados[0].contrato?.id;
    const vinculados = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM contrato
      WHERE id = ${contratoId} AND prestador_id = ${prestadorId} FOR UPDATE`;
    if (!vinculados.length) throw new AppError('Contrato indisponível para emissão.', 409);
    const vigente = await tx.contrato.findUniqueOrThrow({ where: { id: contratoId }, select: { regimeMedicao: true } });
    if (chamados.some(chamado => chamado.contrato?.regimeMedicao !== vigente.regimeMedicao)) {
      throw new AppError('A configuração da medição mudou. Reabra o chamado para consultar os preços vigentes.', 409);
    }
    const periodos = await tx.periodoMedicao.findMany({ where: { contratoId }, select: camposPeriodoMedicao });
    let periodo: Periodo | null = null;
    let emissao: number | undefined;
    if (periodos.length) {
      const aplicaveis = chamados.map((chamado) => periodoDoChamado(chamado, periodos));
      periodo = aplicaveis[0];
      if (!periodo || aplicaveis.some((p) => !p)) {
        throw new AppError('A data de execução de um chamado está fora do cronograma de medição do contrato.', 422);
      }
      const idAplicavel = periodo.id;
      if (aplicaveis.some((p) => p?.id !== idAplicavel)) {
        throw new AppError('Selecione chamados da mesma competência de medição.', 422);
      }
      if ((periodoId && periodoId !== periodo.id) || (anterior?.periodoId && anterior.periodoId !== periodo.id)) {
        throw new AppError('A competência da medição mudou. Reabra o chamado para atualizar.', 409);
      }
      const ultima = await tx.medicaoPrestador.aggregate({ where: { periodoId: periodo.id }, _max: { emissao: true } });
      emissao = (ultima._max.emissao ?? 0) + 1;
    } else if (periodoId) {
      throw new AppError('O período selecionado não está mais no cronograma. Reabra o chamado para atualizar.', 409);
    }
    if (existente && !periodo) throw new AppError('Este número de medição já foi usado pela empresa.', 409);
    const numero = periodo ? String(periodo.numero) : solicitado;
    if (!numero) throw new AppError('Informe o número da medição.', 422);
    const itens = chamados.map(planilha);
    if (itensDigitados) {
      if (chamados.length !== 1) throw new AppError('Informe os itens em uma medição de um único chamado.', 422);
      const originais = new Map(itens[0].linhas.map((linha) => [linha.id, linha]));
      itens[0].linhas = await Promise.all(itensDigitados.map(async (entrada) => {
        if ('itemSinapiId' in entrada) return { id: null, ...await precificarItem(chamados[0], entrada, tx) };
        if ('linhaAnteriorIndice' in entrada) {
          const snapshot = anterior?.documento as unknown as { chamados: Array<{ id: string; linhas: ReturnType<typeof planilha>['linhas'] }> } | undefined;
          const linha = snapshot?.chamados.find(c => c.id === chamadosIds[0])?.linhas[entrada.linhaAnteriorIndice];
          if (!linha || linha.id || !Number.isFinite(linha.unitario)) throw new AppError('Item da medição anterior inválido.', 422);
          return { ...linha, quantidade: entrada.quantidade, total: Math.round(entrada.quantidade * linha.unitario * 100) / 100 };
        }
        const linha = originais.get(entrada.linhaRelatorioId);
        if (!linha) throw new AppError('Confira os itens executados selecionados para a medição.', 422);
        originais.delete(entrada.linhaRelatorioId);
        return { ...linha, quantidade: entrada.quantidade, total: Math.round(entrada.quantidade * linha.unitario * 100) / 100 };
      }));
    }
    if (itens.some(chamado => !chamado.linhas.length)) throw new AppError('Adicione itens à medição.', 422);
    if (itens.some(chamado => chamado.regimeMedicao === 'ITENS_LICITADOS' && chamado.linhas.some(linha => linha.origem !== 'LICITACAO'))) {
      throw new AppError('Este contrato exige itens licitados. Confira os itens na medição de cada chamado.', 422);
    }
    const total = Math.round(itens.flatMap((item) => item.linhas).reduce((soma, linha) => soma + linha.total, 0) * 100) / 100;
    const emitidaEm = new Date();
    const documento = {
      numero, empresa, chamados: itens, total, emitidaEm: emitidaEm.toISOString(), emitidoPor: autor.nome,
      ...(periodo && { emissao, periodo: { competencia: periodo.competencia,
        inicio: periodo.inicio.toISOString().slice(0, 10), fechamento: periodo.fechamento.toISOString().slice(0, 10) } }),
    };
    if (anterior) {
      const desvinculado = await tx.medicaoPrestadorChamado.deleteMany({ where: { manutencaoId: chamadosIds[0], medicaoId: anterior.id } });
      if (desvinculado.count !== 1) throw new AppError('A medição deste chamado foi alterada. Abra o chamado novamente.', 409);
    }
    const criada = await tx.medicaoPrestador.create({ data: { prestadorId, numero, emitidaEm, documento, periodoId: periodo?.id, emissao, substituiMedicaoId: anterior?.id,
      chamados: { create: chamadosIds.map((manutencaoId) => ({ manutencaoId })) } }, select: { id: true } });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'EMITIR_MEDICAO_PRESTADOR', entidade: 'medicao_prestador',
      entidadeId: criada.id, dadosDepois: { numero, chamadosIds, total, periodoId: periodo?.id, emissao, ...(anterior && { substituiMedicaoId: anterior.id }) } }, tx);
    return documento;
  });
  res.json(resposta);
});
