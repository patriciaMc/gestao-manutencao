import { registrarExecucaoGovernanca } from '../../lib/governanca';
import { TipoDocumentoOS } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import * as avisos from '../../services/avisos.eventos';
import { AuthPayload } from '../../middlewares/auth';
import { buscarPorId, includePadrao } from './manutencoes.service';

// A OS registra a equipe e a execução nas duas modalidades. No Civil, a documentação válida
// libera a confirmação da unidade. Em Equipamentos, a devolução segue o fluxo do patrimônio.

const vigente = (docs: Array<{ tipo: TipoDocumentoOS; recusadoEm: Date | null }>, tipo: TipoDocumentoOS) =>
  docs.some((d) => d.tipo === tipo && !d.recusadoEm);

const STATUS_OS_EQUIPAMENTO_EXECUTADA = ['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'];

export async function gerarOS(usuario: AuthPayload, id: string, dados: { equipe: string; dataPrevista: Date; escopo: string; anotacaoEquipe?: string }) {
  const manutencao = await buscarPorId(usuario, id);
  return prisma.$transaction(async (tx) => {
    // Trava o chamado: duas OS ao mesmo tempo não passam (e a OS é única por chamado, também no banco)
    await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.manutencao.findUniqueOrThrow({ where: { id }, select: {
      status: true, confirmadoUnidade: true, confirmadoGestor: true, conferidoMedicaoEm: true,
      aguardandoRetornoEm: true, dataConclusao: true, ordemServico: { select: { id: true } },
    } });
    // Chamados que já estavam em execução antes da OS existir também podem gerá-la, uma vez
    const aguardando = atual.status === 'AGUARDANDO_EXECUCAO';
    const jaExecutado = manutencao.tipo === 'EQUIPAMENTO' && !atual.conferidoMedicaoEm &&
      STATUS_OS_EQUIPAMENTO_EXECUTADA.includes(atual.status) &&
      (atual.status !== 'CONCLUIDA' || atual.confirmadoUnidade && atual.confirmadoGestor);
    if (atual.ordemServico || (!aguardando && atual.status !== 'EM_EXECUCAO' && !jaExecutado)) {
      throw new AppError(
        atual.ordemServico ? 'Este chamado já tem ordem de serviço.' : 'Só é possível gerar a ordem de serviço de um chamado aguardando execução.',
        422,
      );
    }
    await registrarExecucaoGovernanca(tx, 'OS', id, manutencao.tipo, usuario.sub, 'Ordem de serviço gerada.', !jaExecutado, true, jaExecutado);
    if (aguardando) {
      const mudou = await tx.manutencao.updateMany({ where: { id, status: 'AGUARDANDO_EXECUCAO' }, data: { status: 'EM_EXECUCAO' } });
      if (mudou.count === 0) throw new AppError('O chamado mudou de situação. Atualize a página.', 409);
    }
    const executadaEm = jaExecutado ? atual.aguardandoRetornoEm ?? atual.dataConclusao : null;
    const os = await tx.ordemServico.create({ data: { manutencaoId: id, geradaPorId: usuario.sub, ...dados, executadaEm } });
    await registrarAuditoria(
      {
        usuarioId: usuario.sub,
        acao: 'GERAR_OS',
        entidade: 'manutencao',
        entidadeId: id,
        dadosAntes: { status: atual.status },
        dadosDepois: { status: aguardando ? 'EM_EXECUCAO' : atual.status, osNumero: os.numero, dataPrevista: dados.dataPrevista },
      },
      tx,
    );
    return tx.manutencao.findUniqueOrThrow({ where: { id }, include: includePadrao });
  });
}

// O prestador envia a OS assinada. Com ela válida, o chamado segue para a Unidade confirmar.
export async function enviarDocumento(usuario: AuthPayload, id: string, dados: { tipo: TipoDocumentoOS; arquivo: string }) {
  const manutencao = await buscarPorId(usuario, id);
  const civil = manutencao.tipo === 'CIVIL';
  const { atualizada, completos } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.manutencao.findUniqueOrThrow({ where: { id }, select: { status: true, conferidoMedicaoEm: true, ordemServico: { include: { documentos: true } } } });
    const relatorio = dados.tipo === 'RELATORIO';
    const aposExecucao = ['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'].includes(atual.status);
    const podeCompletarOS = dados.tipo === 'OS_ASSINADA' && aposExecucao && Boolean(atual.ordemServico?.executadaEm);
    const equipamentoExecutado = dados.tipo === 'OS_ASSINADA' && STATUS_OS_EQUIPAMENTO_EXECUTADA.includes(atual.status);
    const podeEnviar = civil ? atual.status === 'EXECUTADO' || relatorio && aposExecucao || podeCompletarOS : equipamentoExecutado;
    if (!podeEnviar || !atual.ordemServico || atual.conferidoMedicaoEm) {
      throw new AppError('Os documentos são enviados depois de marcar o serviço como executado.', 422);
    }
    const documentos = atual.ordemServico.documentos;
    if (relatorio && !vigente(documentos, 'OS_ASSINADA')) {
      throw new AppError('Anexe a OS assinada antes de enviar a medição.', 422);
    }
    const limpeza = civil && await tx.programacaoManutencao.findFirst({
      where: { chamadoPreventivaId: id, titulo: 'Limpeza de Reservatórios de Água' },
      select: { id: true },
    });
    const exigidos: TipoDocumentoOS[] = limpeza
      ? ['OS_ASSINADA', 'LAUDO_LIMPEZA', 'MEDICAO_LIMPEZA'] : ['OS_ASSINADA'];
    if (!relatorio && !exigidos.includes(dados.tipo)) throw new AppError('Este documento não se aplica a este chamado.', 422);
    // Já enviado não se edita nem se duplica; só um novo documento no lugar de um recusado
    if (vigente(documentos, dados.tipo)) {
      throw new AppError('Este documento já foi enviado e não pode ser alterado. Só é possível enviar outro se o fiscal o recusar.', 422);
    }
    await tx.documentoOS.create({ data: { ordemServicoId: atual.ordemServico.id, tipo: dados.tipo, arquivo: dados.arquivo, enviadoPorId: usuario.sub } });
    const completos = civil && !relatorio && atual.status === 'EXECUTADO' && exigidos.every((tipo) => tipo === dados.tipo || vigente(documentos, tipo));
    if (completos) await tx.manutencao.update({ where: { id }, data: { status: 'AGUARDANDO_RETORNO', aguardandoRetornoEm: new Date() } });
    await registrarAuditoria(
      {
        usuarioId: usuario.sub,
        acao: 'ENVIAR_DOCUMENTO_OS',
        entidade: 'manutencao',
        entidadeId: id,
        dadosDepois: { tipo: dados.tipo },
      },
      tx,
    );
    return { atualizada: await tx.manutencao.findUniqueOrThrow({ where: { id }, include: includePadrao }), completos };
  });
  if (completos) await avisos.avisoReparoConcluido(atualizada);
  return atualizada;
}

// O fiscal recusa um documento enviado: o prestador precisa enviar outro. O chamado volta a "executado" (documentação pendente).
export async function recusarDocumento(usuario: AuthPayload, id: string, documentoId: string, motivo: string) {
  const manutencao = await buscarPorId(usuario, id);
  const civil = manutencao.tipo === 'CIVIL';
  const atualizada = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.manutencao.findUniqueOrThrow({ where: { id }, select: { status: true, conferidoMedicaoEm: true, ordemServico: { select: { id: true } } } });
    const aceitos = civil ? ['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'] : STATUS_OS_EQUIPAMENTO_EXECUTADA;
    if (!aceitos.includes(atual.status) || !atual.ordemServico || atual.conferidoMedicaoEm) {
      throw new AppError('Os documentos só podem ser recusados antes da aprovação final.', 422);
    }
    const recusou = await tx.documentoOS.updateMany({
      where: { id: documentoId, ordemServicoId: atual.ordemServico.id, recusadoEm: null, ...(civil ? {} : { tipo: 'OS_ASSINADA' }) },
      data: { recusadoEm: new Date(), motivoRecusa: motivo },
    });
    if (recusou.count === 0) throw new AppError('Documento não encontrado ou já recusado.', 404);
    if (civil && atual.status !== 'EXECUTADO') {
      // A Unidade confirmou com base em documentos que mudaram: confirma de novo quando o prestador reenviar
      await tx.manutencao.update({ where: { id }, data: { status: 'EXECUTADO', aguardandoRetornoEm: null, confirmadoUnidade: false } });
    }
    await registrarAuditoria(
      {
        usuarioId: usuario.sub,
        acao: 'RECUSAR_DOCUMENTO_OS',
        entidade: 'manutencao',
        entidadeId: id,
        dadosAntes: { status: atual.status },
        dadosDepois: { status: civil ? 'EXECUTADO' : atual.status, documentoId, motivo },
      },
      tx,
    );
    return tx.manutencao.findUniqueOrThrow({ where: { id }, include: includePadrao });
  });
  await avisos.avisoDocumentoRecusado(atualizada, motivo);
  return atualizada;
}

/** Declaração da unidade/fiscal: não substitui a etapa formal de confirmação do retorno. */
export async function conferirExecucaoOS(usuario: AuthPayload, id: string, dados: { ordemServicoId: string; concorda: boolean; observacao: string }) {
  if (!['UNIDADE', 'OPERADOR'].includes(usuario.perfil)) throw new AppError('Somente a unidade ou equipe interna pode conferir a execução.', 403);
  const chamado = await buscarPorId(usuario, id);
  if (chamado.tipo !== 'CIVIL') throw new AppError('A declaração de execução da OS se aplica ao chamado civil.', 422);
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
    const ordem = await tx.ordemServico.findUnique({ where: { manutencaoId: id }, select: { id: true, numero: true } });
    if (!ordem || ordem.id !== dados.ordemServicoId) throw new AppError('Esta OS não pertence ao chamado.', 422);
    const codigo = 'OS-' + String(ordem.numero).padStart(4, '0');
    const mensagem = dados.concorda
      ? `Eu, ${usuario.nome}, conectado ao sistema, confirmo que o serviço foi executado, revisei o serviço e a ${codigo} e concordo com a execução.`
      : `Eu, ${usuario.nome}, conectado ao sistema, revisei o serviço e a ${codigo} e NÃO concordo com a execução.`;
    const texto = mensagem + (dados.observacao ? ` Observação: ${dados.observacao}` : '');
    await tx.mensagemChat.create({ data: { manutencaoId: id, autorId: usuario.sub, texto } });
    await registrarAuditoria({ usuarioId: usuario.sub, acao: 'CONFERIR_EXECUCAO_OS', entidade: 'manutencao', entidadeId: id,
      dadosDepois: { ordemServicoId: ordem.id, concorda: dados.concorda, mensagem: texto, perfil: usuario.perfil } }, tx);
    return { mensagem: texto };
  });
}

/** Identifica a equipe antes da execução, preservando o número e o QR da OS. */
export async function prepararOS(usuario: AuthPayload, id: string, dados: { equipe: string; anotacaoEquipe: string }) {
  await buscarPorId(usuario, id);
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM manutencao WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.manutencao.findUniqueOrThrow({ where: { id }, select: { status: true, ordemServico: { include: { documentos: true } } } });
    const ordem = atual.ordemServico;
    if (atual.status !== 'EM_EXECUCAO' || !ordem || ordem.executadaEm || ordem.documentos.length) {
      throw new AppError('A identificação só pode ser ajustada antes da execução e do envio dos documentos.', 422);
    }
    const campos = { equipe: dados.equipe, anotacaoEquipe: dados.anotacaoEquipe || null };
    await tx.ordemServico.update({ where: { id: ordem.id }, data: campos });
    await registrarAuditoria({ usuarioId: usuario.sub, acao: 'PREPARAR_OS', entidade: 'manutencao', entidadeId: id,
      dadosAntes: { equipe: ordem.equipe, anotacaoEquipe: ordem.anotacaoEquipe }, dadosDepois: { ordemServicoId: ordem.id, ...campos } }, tx);
    return tx.manutencao.findUniqueOrThrow({ where: { id }, include: includePadrao });
  });
}
