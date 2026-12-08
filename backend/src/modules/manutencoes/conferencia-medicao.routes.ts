import { exigirSetorAdministrativo } from '../../lib/escopo-administrativo';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { notificar } from '../../services/notificacao.service';
import { csvMedicao, pdfMedicaoEmail, type MedicaoEmail } from './medicao-email';
import { prisma } from '../../lib/prisma';
import { permitirCom } from '../../middlewares/rbac';
import { AppError } from '../../errors/AppError';
import { autorizarMedicao, buscarPorId, revisaoDocumentosMedicao, totalMedicaoChamado } from './manutencoes.service';
import { registrarAuditoria } from '../../services/auditoria.service';
import { validarBody } from '../../middlewares/validate';

export const decisaoMedicaoSchema = z.object({
  medicaoId: z.string().uuid().optional(),
  revisaoDocumentos: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  justificativa: z.string().trim().max(1000).optional(),
});

/** Montado após autenticar no router de manutenções. Somente conferência interna. */
export const conferenciaMedicaoRouter = Router();
conferenciaMedicaoRouter.use('/:id/conferencia-medicao',
  permitirCom('MANUTENCAO_CONSULTAR'),
  permitirCom(['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']));

conferenciaMedicaoRouter.get('/:id/conferencia-medicao', async (req, res) => {
  const chamado = await buscarPorId(req.usuario!, req.params.id);
  const vinculada = await prisma.medicaoPrestadorChamado.findUnique({
    where: { manutencaoId: req.params.id }, select: { medicao: { select: { id: true, documento: true, pdfAssinado: true } },
      manutencao: { select: { certificacaoMedicao: { select: { dados: true } } } } },
  });
  const anteriores = chamado.contrato?.prestadorId ? await prisma.medicaoPrestador.findMany({
    where: { prestadorId: chamado.contrato.prestadorId, ...(vinculada && { id: { not: vinculada.medicao.id } }),
      documento: { path: ['chamados'], array_contains: [{ id: chamado.id }] } },
    select: { id: true, numero: true, emissao: true, emitidaEm: true, documento: true },
    orderBy: [{ emitidaEm: 'desc' }, { id: 'desc' }], take: 50,
  }) : [];
  const historico = anteriores.flatMap(({ documento, ...emissao }) => {
    const dados = (documento as MedicaoEmail).chamados?.find(item => item.id === chamado.id);
    return dados ? [{ ...emissao, linhas: dados.linhas }] : [];
  });
  res.set('Cache-Control', 'private, no-store');
  const relatorioExecucao = chamado.ordemServico?.relatorioExecucao;
  const osAssinada = chamado.ordemServico?.documentos.find(doc => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm);
  const revisaoDocumentos = osAssinada && relatorioExecucao?.trim()
    ? revisaoDocumentosMedicao(osAssinada.id, relatorioExecucao) : undefined;
  res.json({ documento: vinculada?.medicao.documento ?? null, medicaoId: vinculada?.medicao.id,
    temPdfAssinado: Boolean(vinculada?.medicao.pdfAssinado), historico, revisaoDocumentos, relatorioExecucao, osAssinada, certificacao: vinculada?.manutencao.certificacaoMedicao?.dados ?? null });
});

const campoFiscal = z.string().trim().min(1).max(160);
const certificacaoSchema = z.object({
  medicaoId: z.string().uuid(),
  tipoDocumentoFiscal: campoFiscal,
  documentoFiscal: campoFiscal,
  dataEmissao: z.iso.date(),
  referenciaSei: campoFiscal,
  empenhos: z.array(z.object({
    notaEmpenho: campoFiscal, dotacao: campoFiscal, fonte: campoFiscal,
    centavos: z.number().int().positive().max(100_000_000_000),
  }).strict()).min(1).max(50),
}).strict();

conferenciaMedicaoRouter.patch('/:id/conferencia-medicao/certificacao',
  permitirCom(['MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR']),
  async (req, res) => {
    const id = req.params.id;
    await buscarPorId(req.usuario!, id);
    const dados = certificacaoSchema.parse(req.body);
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
      const chamado = await tx.manutencao.findUniqueOrThrow({ where: { id }, select: {
        certificacaoMedicao: { select: { dados: true } }, conferidoMedicaoEm: true, valorMedicaoAprovado: true, custoFinal: true,
        medicaoPrestador: { select: {
          medicaoId: true, medicao: { select: { documento: true } },
        } },
      } });
      if (!chamado.conferidoMedicaoEm || chamado.medicaoPrestador?.medicaoId !== dados.medicaoId) {
        throw new AppError('Certifique a medição vigente após concluir a conferência deste chamado.', 409);
      }
      const total = totalMedicaoChamado(chamado.medicaoPrestador.medicao.documento, id);
      const autorizado = chamado.valorMedicaoAprovado ?? chamado.custoFinal;
      if (total === null || autorizado === null || total !== Math.round(Number(autorizado) * 100)) {
        throw new AppError('Concilie o valor aprovado deste chamado antes de registrar a certificação.', 409);
      }
      if (dados.empenhos.reduce((soma, empenho) => soma + empenho.centavos, 0) !== total) {
        throw new AppError('A soma dos empenhos deve corresponder ao valor aprovado neste chamado.', 422);
      }
      await tx.certificacaoMedicao.upsert({ where: { manutencaoId: id }, create: { manutencaoId: id, dados }, update: { dados } });
      await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'REGISTRAR_CERTIFICACAO_MEDICAO', entidade: 'manutencao', entidadeId: id,
        dadosAntes: chamado.certificacaoMedicao?.dados ?? undefined, dadosDepois: dados }, tx);
    });
    res.status(204).end();
  },
);

conferenciaMedicaoRouter.get('/:id/conferencia-medicao/pdf-assinado', async (req, res) => {
  await buscarPorId(req.usuario!, req.params.id);
  const vinculada = await prisma.medicaoPrestadorChamado.findUnique({
    where: { manutencaoId: req.params.id }, select: { medicao: { select: { pdfAssinado: true } } },
  });
  if (!vinculada?.medicao.pdfAssinado) throw new AppError('PDF da medição anexado não encontrado.', 404);
  res.set('Cache-Control', 'private, no-store');
  res.set('Content-Disposition', 'inline; filename="medicao-assinada.pdf"');
  res.type('application/pdf').send(Buffer.from(vinculada.medicao.pdfAssinado));
});

conferenciaMedicaoRouter.get('/gestao-medicoes',
  permitirCom('MANUTENCAO_CONSULTAR'),
  permitirCom(['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']),
  async (req, res) => {
    const tipo = req.query.tipo;
    if (tipo !== 'CIVIL' && tipo !== 'EQUIPAMENTO') throw new AppError('Informe a modalidade da medição.', 422);
    exigirSetorAdministrativo(req.usuario!, tipo);
    const chamados = await prisma.manutencao.findMany({
      where: { tipo, conferidoMedicaoEm: { not: null } },
      orderBy: [{ conferidoMedicaoEm: 'desc' }, { numero: 'asc' }],
      select: {
        id: true, numero: true, titulo: true, descricaoProblema: true, conferidoMedicaoEm: true, custoFinal: true, valorMedicaoAprovado: true, localAfetado: true,
        certificacaoMedicao: { select: { dados: true } },
        setores: { select: { setor: { select: { nome: true } } } },
        categoriaCivil: { select: { nome: true } },
        equipamento: { select: { setor: { select: { nome: true } }, tipoEquipamento: { select: { categoria: { select: { nome: true } } } } } },
        contratoItem: { select: { id: true, servico: { select: { nome: true } } } },
        unidade: { select: { id: true, nome: true } },
        contrato: { select: { id: true, numero: true, processoSei: true, prestadorId: true, valorTotal: true, prestador: { select: { nome: true } } } },
        medicaoPrestador: { select: { medicao: { select: { id: true, numero: true, documento: true, _count: { select: { chamados: { where: { manutencao: { conferidoMedicaoEm: null } } } } }, periodo: { select: { id: true, competencia: true } } } } } },
      },
    });
    res.set('Cache-Control', 'private, no-store');
    const registros = chamados.map(({ medicaoPrestador, custoFinal, valorMedicaoAprovado, categoriaCivil, equipamento, setores, localAfetado, contratoItem, certificacaoMedicao, ...chamado }) => {
      const medicao = medicaoPrestador?.medicao;
      const documento = medicao?.documento as { chamados?: { id: string; linhas?: MedicaoEmail['chamados'][number]['linhas'] }[] } | undefined;
      const linhas = documento?.chamados?.find(item => item.id === chamado.id)?.linhas;
      const valorHistorico = custoFinal === null ? null : Math.round(Number(custoFinal) * 100);
      const totalEmitido = totalMedicaoChamado(medicao?.documento, chamado.id);
      const centavos = valorMedicaoAprovado !== null ? Math.round(Number(valorMedicaoAprovado) * 100)
        : totalEmitido === valorHistorico ? valorHistorico : null;
      return { ...chamado, centavos, linhas, certificacao: certificacaoMedicao?.dados,
        categoria: categoriaCivil?.nome ?? equipamento?.tipoEquipamento.categoria.nome ?? null,
        setor: [...new Set(setores.map(({ setor }) => setor.nome))].sort().join(' / ') || localAfetado || equipamento?.setor?.nome || null,
        itemContrato: contratoItem?.servico.nome ?? null,
        medicao: medicao ? { id: medicao.id, numero: medicao.numero, parcial: medicao._count.chamados > 0, ...(medicao.periodo && { periodo: medicao.periodo }) } : null };
    });
    const lotesAConciliar = new Set(registros.filter(r => r.centavos === null).map(r => r.medicao?.id));
    res.json(registros.map(r => r.medicao && lotesAConciliar.has(r.medicao.id)
      ? { ...r, medicao: { ...r.medicao, parcial: true } } : r));
  },
);

conferenciaMedicaoRouter.post('/:id/conferencia-medicao/confirmar-equipamento',
  permitirCom(['MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR']),
  validarBody(decisaoMedicaoSchema),
  async (req, res) => {
    const { conferidoMedicaoEm } = await autorizarMedicao(req.usuario!, req.params.id, 'EQUIPAMENTO', req.body);
    res.json({ conferidoMedicaoEm });
  },
);

conferenciaMedicaoRouter.post('/:id/conferencia-medicao/enviar-copia',
  permitirCom(['MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR']),
  async (req, res) => {
    const chamado = await buscarPorId(req.usuario!, req.params.id);
    const vinculada = await prisma.medicaoPrestadorChamado.findUnique({
      where: { manutencaoId: chamado.id },
      select: { medicao: { select: { documento: true, pdfAssinado: true, prestador: { select: { email: true } } } } },
    });
    if (!vinculada) throw new AppError('O prestador ainda não emitiu a medição deste chamado.', 409);
    const { medicao } = vinculada;
    const setor = z.string().email().safeParse(env.emailMedicao[chamado.tipo]);
    const prestador = z.string().email().safeParse(medicao.prestador.email?.trim());
    if (!setor.success || !prestador.success) {
      const faltantes = [!setor.success && 'setor de manutenção', !prestador.success && 'prestador'].filter(Boolean);
      throw new AppError(`Confira o e-mail cadastrado para: ${faltantes.join(' e ')}.`, 422);
    }
    if (!env.smtp.enabled) throw new AppError('O envio por e-mail está desabilitado neste ambiente.', 503);
    const documento = medicao.documento as unknown as MedicaoEmail;
    const nome = `medicao-${documento.numero.replace(/[^\p{L}\p{N}_.-]/gu, '-')}`;
    const pdf = medicao.pdfAssinado ?? await pdfMedicaoEmail(documento);
    const anexos = [
      { filename: `${nome}${medicao.pdfAssinado ? '-assinado' : '-conferencia'}.pdf`, content: Buffer.from(pdf), contentType: 'application/pdf' },
      { filename: `${nome}.csv`, content: Buffer.from(csvMedicao(documento)), contentType: 'text/csv' },
    ];
    const assunto = `SGP · Medição ${documento.numero} · ${documento.empresa.nome}`;
    const corpo = `Seguem em anexo o PDF e o CSV da medição ${documento.numero}. ${medicao.pdfAssinado
      ? 'O PDF é o arquivo assinado anexado à medição.' : 'O PDF é uma cópia de conferência gerada pelo sistema.'}`;
    const enderecos = [...new Set([setor.data, prestador.data].map(email => email.toLowerCase()))];
    const enviados = await Promise.all(enderecos.map(email => notificar(email, assunto, corpo, anexos)));
    const status = (email: string) => enviados[enderecos.indexOf(email.toLowerCase())];
    res.json({ setor: status(setor.data), prestador: status(prestador.data) });
  },
);
