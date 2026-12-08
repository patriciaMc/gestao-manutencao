import type { GovernancaCaso, Prisma } from '@prisma/client';
import { contextoPedido } from '../middlewares/auth';
import { AppError } from '../errors/AppError';

export const SETORES_GOVERNANCA = ['CIVIL', 'EQUIPAMENTO', 'PATRIMONIO'] as const;
export const TIPOS_GOVERNANCA = ['OS', 'COMPRA', 'BAIXA', 'MOVIMENTACAO'] as const;
export type SetorGovernanca = typeof SETORES_GOVERNANCA[number];
export type TipoGovernanca = typeof TIPOS_GOVERNANCA[number];
type Tx = Prisma.TransactionClient;

const tiposCompra = ['AMPLIACAO', 'SUBSTITUICAO'];
const tiposMovimento = ['EMPRESTIMO', 'RECOLHA', 'CESSAO_USO'];
const codigo = (prefixo: string, numero: number) => prefixo + '-' + String(numero).padStart(4, '0');

export async function travarAlvo(tx: Tx, tipo: TipoGovernanca, id: string) {
  if (tipo === 'OS') await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
  else if (tipo === 'BAIXA') await tx.$queryRaw`SELECT id FROM equipamento WHERE id = ${id} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM solicitacao WHERE id = ${id} FOR UPDATE`;
}

// Referência estável para vincular a decisão aos dados que os revisores analisaram.
export async function consultarAlvo(tx: Tx, tipo: TipoGovernanca, id: string) {
  if (tipo === 'OS') {
    const m = await tx.manutencao.findUnique({ where: { id }, select: {
      numero: true, tipo: true, titulo: true, descricaoProblema: true, unidadeId: true, unidade: { select: { nome: true } },
      prioridadeCivil: true, ordemServico: { select: { id: true } }, status: true, localAfetado: true,
      contratoId: true, contratoItemId: true, orcamentoValor: true, equipamentoId: true, infraestruturaBemId: true,
      rodadaOrcamento: true, cotacaoAprovadaId: true, dispensaOrcamentoMotivo: true, categoriaCivilId: true,
      cotacoes: { select: { id: true, rodada: true, valor: true }, orderBy: { id: 'asc' } },
    } });
    if (!m) return null;
    const { unidadeId, contratoId, contratoItemId, equipamentoId, infraestruturaBemId, localAfetado, prioridadeCivil,
      orcamentoValor, titulo, descricaoProblema, rodadaOrcamento, cotacaoAprovadaId, dispensaOrcamentoMotivo, categoriaCivilId, cotacoes } = m;
    return { setor: m.tipo, referencia: codigo('MAN', m.numero), unidadeNome: m.unidade.nome,
      titulo: titulo || descricaoProblema, encerrado: Boolean(m.ordemServico) || ['NEGADA', 'ENCERRADA', 'BAIXADO', 'CONCLUIDA'].includes(m.status),
      critico: m.tipo === 'EQUIPAMENTO' || prioridadeCivil === 'CRITICA',
      base: JSON.stringify({ unidadeId, contratoId, contratoItemId, equipamentoId, infraestruturaBemId, localAfetado,
        prioridadeCivil, orcamentoValor, titulo, descricaoProblema, rodadaOrcamento, cotacaoAprovadaId, dispensaOrcamentoMotivo, categoriaCivilId,
        cotacoes: cotacoes.filter(c => c.rodada === rodadaOrcamento) }) };
  }
  if (tipo === 'BAIXA') {
    const bem = await tx.equipamento.findUnique({ where: { id }, select: {
      tombamento: true, descricao: true, status: true, unidadeId: true, unidadeTemporariaId: true,
      unidade: { select: { nome: true } }, valorAquisicao: true, estadoConservacao: true, tipoEquipamentoId: true,
    } });
    if (!bem) return null;
    const { unidade, ...base } = bem;
    return { setor: 'PATRIMONIO' as const, referencia: bem.tombamento, unidadeNome: unidade.nome,
      titulo: bem.descricao, encerrado: bem.status === 'BAIXADO', critico: true, base: JSON.stringify(base) };
  }
  const s = await tx.solicitacao.findUnique({ where: { id }, select: {
    tipo: true, numero: true, titulo: true, justificativa: true, status: true, numeroPedidoBranet: true,
    unidadeOrigemId: true, unidadeOrigem: { select: { nome: true } }, unidadeDestinoId: true, entidadeExternaNome: true,
    equipamentoId: true, tipoEquipamentoId: true, quantidade: true, ataId: true, valorVinculado: true, processoSei: true,
  } });
  if (!s || !(tipo === 'COMPRA' ? tiposCompra : tiposMovimento).includes(s.tipo)) return null;
  const { numero, status, unidadeOrigem, numeroPedidoBranet, ...base } = s;
  return { setor: 'PATRIMONIO' as const, referencia: codigo('SOL', numero), unidadeNome: unidadeOrigem.nome,
    titulo: s.titulo || s.justificativa, critico: true, encerrado: Boolean(numeroPedidoBranet)
      || ['CONCLUIDA', 'NEGADA', 'CANCELADA', 'EXPIRADA', 'AGUARDANDO_RETORNO'].includes(status),
    base: JSON.stringify(base) };
}

export async function registrarExecucaoGovernanca(tx: Tx, tipo: TipoGovernanca, id: string,
  setor: SetorGovernanca, atorId: string, texto: string, considerarPolitica = true, alvoTravado = false, concluir = true) {
  if (!alvoTravado) await travarAlvo(tx, tipo, id);
  const caso = await tx.governancaCaso.findUnique({ where: { tipo_alvoId: { tipo, alvoId: id } } });
  if (!caso) {
    if (considerarPolitica && (await tx.governancaPolitica.findUnique({ where: { setor } }))?.obrigatoria
      && (await consultarAlvo(tx, tipo, id))?.critico) {
      throw new AppError('Abra este caso em Gestão PDCA e conclua as aprovações do Ringi antes de executar.', 409);
    }
    return;
  }
  if (contextoPedido.getStore()?.impersonadoPor) throw new AppError('Use sua própria conta para executar a decisão do Ringi.', 403);
  if (caso.etapa !== 'EXECUTAR') throw new AppError('O caso Ringi precisa estar autorizado para esta execução.', 409);
  const alvo = await consultarAlvo(tx, tipo, id);
  if (!alvo || alvo.base !== caso.baseValidada) {
    throw new AppError('Os dados do registro mudaram. Reabra a rodada do Ringi para validar novamente.', 409);
  }
  await registrarEventoOperacional(tx, caso, atorId, texto, concluir);
}

// Chamado já travado pelo registro de retorno. A emissão da OS não comprova
// que o serviço foi realizado.
export async function concluirExecucaoOS(tx: Tx, id: string, atorId: string) {
  const caso = await tx.governancaCaso.findUnique({ where: { tipo_alvoId: { tipo: 'OS', alvoId: id } } });
  if (caso?.etapa !== 'EXECUTAR') return;
  if (contextoPedido.getStore()?.impersonadoPor) throw new AppError('Use sua própria conta para registrar a execução do Ringi.', 403);
  await registrarEventoOperacional(tx, caso, atorId, 'Execução registrada na ordem de serviço.', true);
}

async function registrarEventoOperacional(tx: Tx, caso: GovernancaCaso, atorId: string, texto: string, concluir: boolean) {
  const ator = await tx.usuario.findUniqueOrThrow({ where: { id: atorId }, select: { nome: true } });
  const mudou = await tx.governancaCaso.updateMany({ where: { id: caso.id, revisao: caso.revisao }, data: {
    etapa: concluir ? 'VERIFICAR' : 'EXECUTAR', revisao: { increment: 1 },
  } });
  if (!mudou.count) throw new AppError('O caso mudou. Atualize antes de executar.', 409);
  await tx.governancaEvento.create({ data: {
    casoId: caso.id, ordem: caso.revisao + 1, rodada: caso.rodada, acao: concluir ? 'EXECUTAR' : 'EMITIR_OS', atorId, atorNome: ator.nome, texto,
  } });
}
