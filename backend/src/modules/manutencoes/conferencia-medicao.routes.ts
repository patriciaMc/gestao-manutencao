import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { notificar } from '../../services/notificacao.service';
import { csvMedicao, pdfMedicaoEmail, type MedicaoEmail } from './medicao-email';
import { prisma } from '../../lib/prisma';
import { permitirCom } from '../../middlewares/rbac';
import { AppError } from '../../errors/AppError';
import { buscarPorId } from './manutencoes.service';
import { registrarAuditoria } from '../../services/auditoria.service';

/** Montado após autenticar no router de manutenções. Somente conferência interna. */
export const conferenciaMedicaoRouter = Router();
conferenciaMedicaoRouter.use('/:id/conferencia-medicao',
  permitirCom('MANUTENCAO_CONSULTAR'),
  permitirCom(['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']));

conferenciaMedicaoRouter.get('/:id/conferencia-medicao', async (req, res) => {
  await buscarPorId(req.usuario!, req.params.id);
  const vinculada = await prisma.medicaoPrestadorChamado.findUnique({
    where: { manutencaoId: req.params.id }, select: { medicao: { select: { documento: true, pdfAssinado: true } } },
  });
  res.set('Cache-Control', 'private, no-store');
  res.json({ documento: vinculada?.medicao.documento ?? null, temPdfAssinado: Boolean(vinculada?.medicao.pdfAssinado) });
});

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
    const chamados = await prisma.manutencao.findMany({
      where: { tipo, conferidoMedicaoEm: { not: null } },
      orderBy: [{ conferidoMedicaoEm: 'desc' }, { numero: 'asc' }],
      select: {
        id: true, numero: true, titulo: true, conferidoMedicaoEm: true, custoFinal: true,
        unidade: { select: { id: true, nome: true } },
        contrato: { select: { id: true, numero: true, processoSei: true, prestadorId: true, prestador: { select: { nome: true } } } },
        medicaoPrestador: { select: { medicao: { select: { id: true, numero: true, documento: true, periodo: { select: { id: true, competencia: true } } } } } },
      },
    });
    res.set('Cache-Control', 'private, no-store');
    res.json(chamados.flatMap(({ medicaoPrestador, custoFinal, ...chamado }) => {
      const medicao = medicaoPrestador?.medicao;
      const documento = medicao?.documento as { chamados?: { id: string; linhas?: { total: number }[] }[] } | undefined;
      const linhas = documento?.chamados?.find(item => item.id === chamado.id)?.linhas;
      const centavos = linhas ? linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0)
        : custoFinal === null ? null : Math.round(Number(custoFinal) * 100);
      return centavos === null ? [] : [{ ...chamado, centavos, medicao: medicao ? { id: medicao.id, numero: medicao.numero, ...(medicao.periodo && { periodo: medicao.periodo }) } : null }];
    }));
  },
);

conferenciaMedicaoRouter.post('/:id/conferencia-medicao/confirmar-equipamento',
  permitirCom(['MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR']),
  async (req, res) => {
    const id = req.params.id;
    const chamado = await buscarPorId(req.usuario!, id);
    if (chamado.tipo !== 'EQUIPAMENTO') throw new AppError('Use a conferência civil para este chamado.', 422);
    const conferidoMedicaoEm = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
      const atual = await tx.manutencao.findUniqueOrThrow({
        where: { id }, select: { status: true, conferidoMedicaoEm: true, medicaoPrestador: { select: { medicaoId: true } } },
      });
      if (atual.conferidoMedicaoEm) return atual.conferidoMedicaoEm;
      if (!['AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(atual.status) || !atual.medicaoPrestador) {
        throw new AppError('Aguarde a conclusão do atendimento e a emissão da medição.', 409);
      }
      const data = new Date();
      await tx.manutencao.update({ where: { id }, data: {
        conferidoMedicaoEm: data, conferidoMedicaoPorId: req.usuario!.sub,
      } });
      await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CONFERIR_MEDICAO_EQUIPAMENTO', entidade: 'manutencao',
        entidadeId: id, dadosDepois: { medicaoId: atual.medicaoPrestador.medicaoId } }, tx);
      return data;
    });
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
