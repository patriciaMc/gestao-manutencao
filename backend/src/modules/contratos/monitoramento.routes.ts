import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { AppError } from '../../errors/AppError';
import { atasDoSetor, contratosDoSetor, setorAdministrativo } from '../../lib/escopo-administrativo';
import type { AuthPayload } from '../../middlewares/auth';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { registrarAuditoria } from '../../services/auditoria.service';

const monitorar = 'MONITORAMENTO_CONTRATUAL_EDITAR';
const lerContratos = [monitorar, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR'] as const;
const escreverContratos = [monitorar, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR'] as const;
const gerenciarAtas = [monitorar, 'ATAS_GERENCIAR'] as const;
const titulo = z.string().trim().min(1).max(220);
const texto = z.string().trim().max(4000).optional();
const decimal = z.string().trim().max(30).refine(valor => {
  const partes = valor.split('.');
  return /^-?\d{1,12}$/.test(partes[0]) && (partes.length === 1 || (partes.length === 2 && /^\d{1,6}$/.test(partes[1])));
}).optional();

const linha = <T extends z.ZodRawShape>(campos: T) => z.strictObject({
  linha: z.number().int().min(1).max(1_048_576).optional(),
  campos: z.strictObject(campos),
});

const dadosSchema = z.strictObject({
  itens: z.array(linha({
    periodo: texto, vigencia: texto, lote: texto, item: titulo, descricao: texto, unidade: texto,
    quantidade: decimal, unitario: decimal, total: decimal, resumo: texto, qtdAnulada: decimal, anulado: decimal,
    qtdEmpenhada: decimal, empenhado: decimal, qtdAEmpenhar: decimal, aEmpenhar: decimal,
  })).max(500),
  empenhos: z.array(linha({
    periodo: texto, dotacao: texto, numero: titulo, item: titulo, descricao: texto, unitario: decimal, quantidade: decimal,
    total: decimal, qtdAnulada: decimal, anulado: decimal, qtdUtilizada: decimal, utilizado: decimal, qtdSaldo: decimal, saldo: decimal,
  })).max(500),
  notas: z.array(linha({
    empenho: titulo, item: titulo, nota: titulo, quantidade: decimal, unitario: decimal, total: decimal, observacao: texto,
    novoValor: decimal, diferenca: decimal,
  })).max(500),
  certificacoes: z.array(linha({
    unidade: titulo, descricao: texto, mes: texto, ano: texto, total: decimal, pecas: decimal, horasMontagem: decimal,
    unitarioMontagem: decimal, totalMontagem: decimal, horasReparos: decimal, unitarioReparos: decimal, totalReparos: decimal,
  })).max(500),
  observacoes: z.string().trim().max(25_000),
});

const unificar = z.strictObject({
  versaoBase: z.number().int().nonnegative(),
  arquivo: titulo.nullable(),
  dados: dadosSchema,
  importacao: z.boolean(),
});
const paginacao = z.object({
  busca: z.string().trim().max(100).default(''),
  modalidade: z.enum(['CIVIL', 'EQUIPAMENTO', 'PATRIMONIO']).optional(),
  pagina: z.coerce.number().int().min(1).max(10000).default(1),
});
const versaoSolicitada = z.object({ versao: z.coerce.number().int().positive().optional() });
const metadados = { versao: true, arquivo: true, criadoEm: true, autorId: true } as const;
const porPagina = 20;
const dias = { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Sao_Paulo' } as const;

export const monitoramentoRouter = Router();
monitoramentoRouter.use(autenticar);

function buscarInstrumento(tx: Prisma.TransactionClient, id: string, ata: boolean, usuario: AuthPayload) {
  if (ata) return tx.ata.findUnique({
    where: { id, ...(setorAdministrativo(usuario) && { AND: [atasDoSetor(usuario)] }) },
    select: { id: true, numero: true, fornecedor: true, processoSei: true, valorTotal: true, saldo: true, vencimento: true, ativo: true },
  });
  return tx.contrato.findUnique({
    where: { id, ...(setorAdministrativo(usuario) && { AND: [contratosDoSetor(usuario)] }) },
    select: { id: true, numero: true, prestador: { select: { nome: true } }, processoSei: true, objeto: true, valorTotal: true,
      vigenciaInicio: true, vigenciaFim: true, status: true, ativo: true },
  });
}

function resumoInstrumento(instrumento: NonNullable<Awaited<ReturnType<typeof buscarInstrumento>>>) {
  const ata = 'vencimento' in instrumento;
  const fim = (ata ? instrumento.vencimento : instrumento.vigenciaFim).toISOString().slice(0, 10);
  const hoje = new Intl.DateTimeFormat('sv-SE', dias).format(new Date());
  return {
    id: instrumento.id, numero: instrumento.numero, processoSei: instrumento.processoSei,
    fornecedor: ata ? instrumento.fornecedor : instrumento.prestador.nome,
    inicio: ata ? null : instrumento.vigenciaInicio.toISOString().slice(0, 10), fim,
    valorOficial: instrumento.valorTotal?.toString() ?? null,
    saldoOficial: ata ? instrumento.saldo.toString() : null,
    situacao: !instrumento.ativo ? 'INATIVO' : (fim < hoje || (!ata && instrumento.status === 'EXPIRADO')) ? 'VENCIDO' : 'ATIVO',
  };
}

for (const tipo of ['contratos', 'atas'] as const) {
  const ata = tipo === 'atas';
  const ler = permitirCom(ata ? [...gerenciarAtas] : [...lerContratos]);
  const editar = permitirCom(ata ? [...gerenciarAtas] : [...escreverContratos]);

  monitoramentoRouter.get('/' + tipo, ler, async (req, res) => {
    const entrada = paginacao.safeParse(req.query);
    if (!entrada.success) throw new AppError('Confira a modalidade, a busca e a página do monitoramento.', 422);
    const { busca, pagina, modalidade } = entrada.data;
    const setor = setorAdministrativo(req.usuario!);
    if (setor && modalidade && modalidade !== setor) throw new AppError('Selecione a modalidade do seu setor.', 403);
    if (!ata && modalidade === 'PATRIMONIO') throw new AppError('Selecione uma modalidade de manutenção para os contratos.', 422);
    const modalidadeManutencao = modalidade === 'PATRIMONIO' ? null : modalidade;
    const textoBusca = { contains: busca, mode: 'insensitive' } as const;
    const filtros = { orderBy: [{ numero: 'asc' as const }, { id: 'asc' as const }], take: porPagina + 1, skip: (pagina - 1) * porPagina };
    const selecao = { id: true, numero: true, processoSei: true, valorTotal: true, ativo: true,
      monitoramentos: { orderBy: { versao: 'desc' as const }, take: 1, select: { versao: true } } };
    const registros = ata
      ? await prisma.ata.findMany({
        ...filtros,
        where: { modalidade: modalidadeManutencao, ...atasDoSetor(req.usuario!), OR: busca ? [
          { numero: textoBusca }, { processoSei: textoBusca }, { fornecedor: textoBusca }, { descricao: textoBusca },
        ] : undefined },
        select: { ...selecao, fornecedor: true, saldo: true, vencimento: true },
      })
      : await prisma.contrato.findMany({
        ...filtros,
        where: { itens: !setor && modalidadeManutencao ? { some: { modalidade: modalidadeManutencao } } : undefined, ...contratosDoSetor(req.usuario!), OR: busca ? [
          { numero: textoBusca }, { processoSei: textoBusca }, { prestador: { nome: textoBusca } }, { objeto: textoBusca },
        ] : undefined },
        select: { ...selecao, prestador: { select: { nome: true } }, objeto: true, vigenciaInicio: true, vigenciaFim: true, status: true },
      });
    res.json({ mais: registros.length > porPagina, registros: registros.slice(0, porPagina).map(({ monitoramentos, ...registro }) =>
      ({ ...resumoInstrumento(registro), versao: monitoramentos[0]?.versao ?? null })) });
  });

  monitoramentoRouter.get('/' + tipo + '/:id', ler, async (req, res) => {
    const { id } = req.params;
    const { versao } = versaoSolicitada.parse(req.query);
    const chave = ata ? { ataId: id } : { contratoId: id };
    const [instrumento, registro, historico] = await Promise.all([
      buscarInstrumento(prisma, id, ata, req.usuario!),
      prisma.monitoramentoInstrumento.findFirst({
        where: { ...chave, versao }, orderBy: { versao: 'desc' }, select: { ...metadados, dados: true },
      }),
      prisma.monitoramentoInstrumento.findMany({ where: chave, orderBy: { versao: 'desc' }, take: 30, select: metadados }),
    ]);
    if (!instrumento || (versao && !registro)) throw new AppError('Registro de monitoramento não encontrado.', 404);
    const autoresIds = [...new Set([...historico, ...(registro ? [registro] : [])].map(item => item.autorId))];
    const autores = autoresIds.length ? await prisma.usuario.findMany({
      where: { id: { in: autoresIds } }, select: { id: true, nome: true },
    }) : [];
    const nomes = new Map(autores.map(autor => [autor.id, autor.nome]));
    function comAutor<T extends { autorId: string }>(item: T) {
      const { autorId, ...campos } = item;
      return { ...campos, autorNome: nomes.get(autorId) ?? null };
    }
    res.json({ instrumento: resumoInstrumento(instrumento), registro: registro ? comAutor(registro) : null, historico: historico.map(comAutor) });
  });

  monitoramentoRouter.put('/' + tipo + '/:id', editar, async (req, res) => {
    const entrada = unificar.safeParse(req.body);
    if (!entrada.success) throw new AppError('Confira os campos e os limites do acompanhamento antes de salvar.', 422);
    const { versaoBase, arquivo, dados, importacao } = entrada.data;
    if (importacao && !arquivo) throw new AppError('Informe a planilha de origem.', 422);
    const { id } = req.params;
    const chave = ata ? { ataId: id } : { contratoId: id };
    const resultado = await prisma.$transaction(async tx => {
      const travados = ata
        ? await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM ata WHERE id = ${id} FOR UPDATE`
        : await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM contrato WHERE id = ${id} FOR UPDATE`;
      if (!travados.length || (setorAdministrativo(req.usuario!) && !await buscarInstrumento(tx, id, ata, req.usuario!))) throw new AppError('Selecione um contrato ou uma ata cadastrada.', 404);
      const anterior = await tx.monitoramentoInstrumento.findFirst({ where: chave, orderBy: { versao: 'desc' } });
      if (anterior && anterior.arquivo === arquivo && isDeepStrictEqual(anterior.dados, dados)) {
        return { versao: anterior.versao, arquivo: anterior.arquivo, criadoEm: anterior.criadoEm,
          dados: anterior.dados, autorNome: (await tx.usuario.findUnique({ where: { id: anterior.autorId }, select: { nome: true } }))?.nome ?? null };
      }
      if (versaoBase !== (anterior?.versao ?? 0)) {
        throw new AppError('Outra pessoa salvou uma versão mais recente. Consulte a versão atual antes de salvar.', 409);
      }
      const registro = await tx.monitoramentoInstrumento.create({
        data: { ...chave, versao: versaoBase + 1, dados, arquivo, autorId: req.usuario!.sub },
        select: { versao: true, arquivo: true, criadoEm: true, dados: true },
      });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, acao: 'SALVAR_MONITORAMENTO', entidade: ata ? 'ata' : 'contrato', entidadeId: id,
        dadosDepois: { versao: registro.versao, importacao, itens: dados.itens.length, empenhos: dados.empenhos.length,
          notas: dados.notas.length, certificacoes: dados.certificacoes.length },
      }, tx);
      return { ...registro, autorNome: req.usuario!.nome };
    });
    res.json(resultado);
  });
}
