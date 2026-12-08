import { Prisma, Solicitacao } from '@prisma/client';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { registrarAuditoria } from '../../services/auditoria.service';
import { AuthPayload } from '../../middlewares/auth';
import { consolidarPba } from '../projetos/quantitativos-pba';

const resumoLayout = { id: true, titulo: true, processoSei: true } as const;
const estadosComprometidos = ['APROVADA', 'APROVADA_AGUARDANDO_ATA', 'RESERVADO', 'AGUARDANDO_DISPONIBILIDADE'] as const;

export async function listarLayouts(unidadeId: string) {
  const [projetos, cronogramas] = await Promise.all([
    prisma.registroLayoutProjeto.findMany({
      where: { unidadeId }, select: resumoLayout, orderBy: { criadoEm: 'desc' },
    }),
    prisma.programacaoManutencao.findMany({
      where: { unidadeId, tipo: 'ALTERACAO_LAYOUT', canceladaEm: null },
      select: resumoLayout, orderBy: { dataPrevista: 'desc' },
    }),
  ]);
  return [
    ...projetos.map((item) => ({ ...item, origem: 'PROJETOS' as const })),
    ...cronogramas.map((item) => ({ ...item, origem: 'CRONOGRAMAS' as const })),
  ];
}

type DadosLayout = Pick<Solicitacao, 'id' | 'unidadeOrigemId' | 'tipo' | 'tipoEquipamentoId' |
  'equipamentoId' | 'quantidade' | 'layoutProjetoId' | 'programacaoLayoutId' | 'processoSei'>;

export async function conferirLayout(db: Prisma.TransactionClient, s: DadosLayout) {
  const { unidadeOrigemId: unidadeId, tipoEquipamentoId } = s;
  if ((!s.layoutProjetoId && !s.programacaoLayoutId) || !tipoEquipamentoId || !s.quantidade) return null;
  const layout = s.layoutProjetoId
    ? await db.registroLayoutProjeto.findFirst({ where: { id: s.layoutProjetoId, unidadeId }, select: resumoLayout })
    : await db.programacaoManutencao.findFirst({
      where: { id: s.programacaoLayoutId!, unidadeId, tipo: 'ALTERACAO_LAYOUT', canceladaEm: null },
      select: resumoLayout,
    });
  if (!layout) return { indisponivel: true as const };

  const equipamentosNaUnidade: Prisma.EquipamentoWhereInput = {
    tipoEquipamentoId,
    OR: [
      { unidadeId, status: { in: ['ATIVO', 'EM_MANUTENCAO'] } },
      { unidadeTemporariaId: unidadeId, status: 'EMPRESTADO' },
    ],
  };
  const [unidade, inventario, estoqueComprometido, substituido] = await Promise.all([
    db.unidade.findUnique({
      where: { id: unidadeId },
      select: {
        documentosGestao: { where: { tipo: 'PBA', referencia: { not: null } }, select: { id: true, referencia: true },
          orderBy: [{ data: 'desc' }, { criadoEm: 'desc' }, { id: 'desc' }] },
        padraoPba: { select: { versao: true, documentoId: true,
          itens: { where: { tipoEquipamentoId }, select: { tipoEquipamentoId: true, aprovado: true } } } },
        setores: { where: { ativo: true }, select: { pbaOficialId: true, foraPbaDocumentoId: true,
          itensPba: { where: { tipoEquipamentoId }, select: { tipoEquipamentoId: true, quantidade: true } } } },
      },
    }),
    db.equipamento.count({ where: equipamentosNaUnidade }),
    db.solicitacao.aggregate({
      where: { id: { not: s.id }, unidadeOrigemId: unidadeId, tipoEquipamentoId,
        tipo: { in: ['AMPLIACAO', 'SUBSTITUICAO'] }, status: { in: [...estadosComprometidos] } },
      _sum: { quantidade: true },
    }),
    s.tipo === 'SUBSTITUICAO' && s.equipamentoId
      ? db.equipamento.count({ where: { ...equipamentosNaUnidade, id: s.equipamentoId } }) : 0,
  ]);
  const padrao = unidade?.padraoPba ?? null;
  const documentoPbaId = unidade?.documentosGestao.find(doc => doc.referencia?.trim())?.id ?? padrao?.documentoId;
  const planta = consolidarPba(documentoPbaId, unidade?.setores ?? [], padrao);
  const aprovado = planta.completo ? planta.itens.get(tipoEquipamentoId) ?? null : null;
  const comprometido = estoqueComprometido._sum.quantidade ?? 0;
  const projetado = inventario + comprometido + s.quantidade - substituido;
  return {
    layout, aprovado, inventario, comprometido, projetado, temPba: Boolean(documentoPbaId),
    exigeExcecao: aprovado === null || (projetado > aprovado && s.quantidade > substituido),
    versaoPba: planta.legado ? padrao?.versao ?? null : null, documentoPbaId: documentoPbaId ?? null,
    setoresConferidosPba: planta.setoresConferidos, totalSetoresPba: planta.totalSetores,
  };
}

export async function registrarExcecaoLayout(
  tx: Prisma.TransactionClient, s: DadosLayout, usuario: AuthPayload, justificativa?: string,
) {
  const conferencia = await conferirLayout(tx, s);
  if (conferencia?.indisponivel) throw new AppError('A alteração de layout vinculada está indisponível.', 422);
  if (!conferencia?.exigeExcecao) {
    if (justificativa) throw new AppError('O item cabe no padrão vigente. Confira os dados e aprove sem exceção.', 422);
    return undefined;
  }
  const motivo = justificativa?.trim();
  if (!motivo || motivo.length < 5) {
    throw new AppError('Autorize a inclusão fora do padrão da PBA e informe a justificativa.', 422);
  }
  await registrarAuditoria({
    usuarioId: usuario.sub,
    acao: 'AUTORIZAR_EXCECAO_LAYOUT',
    entidade: 'solicitacao',
    entidadeId: s.id,
    dadosDepois: { unidadeId: s.unidadeOrigemId, tipoEquipamentoId: s.tipoEquipamentoId,
      quantidade: s.quantidade, processoSei: s.processoSei, motivo, ...conferencia },
  }, tx);
  return motivo;
}
