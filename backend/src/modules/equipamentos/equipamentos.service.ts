import { registrarExecucaoGovernanca } from '../../lib/governanca';
import { EstadoConservacao, MotivoBaixa, Prisma, StatusEquipamento } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { AuthPayload } from '../../middlewares/auth';

export interface FiltrosInventario {
  unidadeId?: string;
  tipoEquipamentoId?: string;
  categoriaId?: string;
  estadoConservacao?: EstadoConservacao;
  status?: StatusEquipamento;
  busca?: string;
}

export function camposBuscaInventario(busca: string): Prisma.EquipamentoWhereInput[] {
  return [
    { nomenclaturaEpublica: { contains: busca, mode: 'insensitive' } },
    { tombamento: { contains: busca, mode: 'insensitive' } },
    { descricao: { contains: busca, mode: 'insensitive' } },
    { tipoEquipamento: { nome: { contains: busca, mode: 'insensitive' } } },
    { unidade: { nome: { contains: busca, mode: 'insensitive' } } },
  ];
}

// RF08 (unidade vê o próprio inventário) / RF09 (gestor vê tudo com filtros)
function montarFiltroVisibilidade(usuario: AuthPayload): Prisma.EquipamentoWhereInput {
  if (usuario.perfil === 'UNIDADE' || usuario.perfil === 'GALPAO') {
    if (!usuario.unidadeId) {
      throw new AppError('Usuário não está vinculado a uma unidade.', 403);
    }
    // Inclui itens emprestados temporariamente (RN06) — enquanto a origem
    // não confirma o retorno, o equipamento conta no inventário de quem
    // pegou emprestado.
    return {
      OR: [{ unidadeId: usuario.unidadeId }, { unidadeTemporariaId: usuario.unidadeId }],
    };
  }
  return {};
}

export function montarFiltroInventario(usuario: AuthPayload, filtros: FiltrosInventario): Prisma.EquipamentoWhereInput {
  const visibilidade = montarFiltroVisibilidade(usuario);
  const criterios: Prisma.EquipamentoWhereInput = {
    ...(filtros.unidadeId ? { unidadeId: filtros.unidadeId } : {}),
    ...(filtros.tipoEquipamentoId ? { tipoEquipamentoId: filtros.tipoEquipamentoId } : {}),
    ...(filtros.categoriaId ? { tipoEquipamento: { categoriaId: filtros.categoriaId } } : {}),
    ...(filtros.estadoConservacao ? { estadoConservacao: filtros.estadoConservacao } : {}),
    ...(filtros.status ? { status: filtros.status } : {}),
    ...(filtros.busca ? { OR: camposBuscaInventario(filtros.busca) } : {}),
  };
  // Busca e visibilidade têm OR próprios: nunca deixar a busca substituir o isolamento.
  if (!Object.keys(criterios).length) return visibilidade;
  return Object.keys(visibilidade).length ? { AND: [visibilidade, criterios] } : criterios;
}

export async function listar(usuario: AuthPayload, filtros: FiltrosInventario) {
  const where = montarFiltroInventario(usuario, filtros);
  return prisma.equipamento.findMany({
    where,
    include: {
      tipoEquipamento: { include: { categoria: { select: { nome: true } } } },
      unidade: { select: { id: true, nome: true } },
      unidadeTemporaria: { select: { id: true, nome: true } },
      setor: { select: { id: true, nome: true } },
    },
    orderBy: { tombamento: 'asc' },
  });
}

export async function registrosGerenciaisDaUnidade(usuario: AuthPayload, filtros: { unidadeId: string; busca?: string }) {
  const limite = 5000;
  const bens = await prisma.equipamento.findMany({
    where: montarFiltroInventario(usuario, filtros),
    orderBy: [{ tombamento: 'asc' }, { id: 'asc' }],
    take: limite + 1,
    select: {
      id: true, tombamento: true, descricao: true, status: true, estadoConservacao: true,
      dataAquisicao: true, valorAquisicao: true, emendaParlamentar: true,
      setor: { select: { nome: true } },
      tipoEquipamento: { select: { nome: true, categoria: { select: { nome: true } } } },
    },
  });
  const itens = bens.slice(0, limite).map((bem) => ({
    ...bem,
    valorAquisicao: bem.valorAquisicao === null ? null : Number(bem.valorAquisicao),
  }));
  return { itens, truncado: bens.length > limite };
}

export async function buscarParaManutencao(numero: string, unidadeId: string) {
  return prisma.equipamento.findFirst({
    where: { tombamento: numero, unidadeId, status: 'ATIVO' },
    include: {
      tipoEquipamento: { include: { categoria: { select: { nome: true } } } },
      unidade: { select: { id: true, nome: true } },
      setor: { select: { id: true, nome: true } },
    },
  });
}

export async function buscarPorId(usuario: AuthPayload, id: string) {
  const verFluxo = usuario.perfil === 'OPERADOR' || usuario.perfil === 'UNIDADE' || usuario.perfil === 'GALPAO';
  const visibilidade = montarFiltroVisibilidade(usuario);
  const acessoSolicitacao = usuario.perfil === 'OPERADOR' ? {} : {
    OR: [{ unidadeOrigemId: usuario.unidadeId ?? '' }, { unidadeDestinoId: usuario.unidadeId ?? '' }],
  };
  const bemRelacionado = {
    id: true, tombamento: true, descricao: true, unidadeId: true, unidadeTemporariaId: true,
  } as const;
  const equipamento = await prisma.equipamento.findUnique({
    where: { id },
    include: {
      tipoEquipamento: { include: { categoria: true } },
      unidade: { select: { id: true, nome: true } },
      unidadeTemporaria: { select: { id: true, nome: true } },
      setor: { select: { id: true, nome: true } },
      criadoPorSolicitacao: { select: { id: true, numero: true, tipo: true, status: true, unidadeOrigemId: true, unidadeDestinoId: true, equipamento: { select: bemRelacionado } } },
      solicitacoes: {
        where: { tipo: 'SUBSTITUICAO', ...acessoSolicitacao },
        select: { id: true, numero: true, status: true, manutencaoOrigemId: true,
          itensGerados: { where: visibilidade, select: bemRelacionado } },
      },
      instalacoesLayout: {
        where: usuario.perfil === 'OPERADOR' ? {} : { unidadeId: usuario.unidadeId ?? '' },
        select: { id: true, titulo: true, concluidaEm: true, modalidade: true },
      },
      movimentacoes: {
        orderBy: { criadoEm: 'desc' },
        include: {
          unidadeOrigem: { select: { nome: true } },
          unidadeDestino: { select: { nome: true } },
          usuario: { select: { nome: true } },
        },
      },
      manutencoes: {
        orderBy: { criadoEm: 'desc' },
        select: {
          id: true,
          numero: true,
          titulo: true,
          unidadeId: true,
          laudoBaixa: true,
          status: true,
          descricaoProblema: true,
          custoFinal: true,
          orcamentoValor: true,
          criadoEm: true,
          dataConclusao: true,
        },
      },
    },
  });
  if (!equipamento) throw new AppError('Equipamento não encontrado.', 404);
  if (
    (usuario.perfil === 'UNIDADE' || usuario.perfil === 'GALPAO') &&
    equipamento.unidadeId !== usuario.unidadeId &&
    equipamento.unidadeTemporariaId !== usuario.unidadeId
  ) {
    throw new AppError('Este equipamento não pertence à sua unidade.', 403);
  }
  const { criadoPorSolicitacao, solicitacoes, instalacoesLayout, ...dados } = equipamento;
  const origem = criadoPorSolicitacao?.tipo === 'SUBSTITUICAO' && (usuario.perfil === 'OPERADOR' ||
    criadoPorSolicitacao.unidadeOrigemId === usuario.unidadeId ||
    criadoPorSolicitacao.unidadeDestinoId === usuario.unidadeId) ? criadoPorSolicitacao : null;
  const pertence = (bem: { unidadeId: string; unidadeTemporariaId: string | null }) =>
    usuario.perfil === 'OPERADOR' || bem.unidadeId === usuario.unidadeId || bem.unidadeTemporariaId === usuario.unidadeId;
  return {
    ...dados,
    manutencoes: (dados.manutencoes ?? []).filter((m) => usuario.perfil === 'OPERADOR' || m.unidadeId === usuario.unidadeId)
      .map(({ unidadeId: _unidade, ...m }) => m),
    fluxoPatrimonial: verFluxo ? {
      origem: origem ? { id: origem.id, numero: origem.numero, status: origem.status,
        anterior: origem.equipamento && pertence(origem.equipamento)
          ? { id: origem.equipamento.id, tombamento: origem.equipamento.tombamento, descricao: origem.equipamento.descricao }
          : null } : null,
      substituicoes: (solicitacoes ?? []).map(({ itensGerados, ...solicitacao }) => ({
        ...solicitacao,
        itensGerados: itensGerados.map(({ id, tombamento, descricao }) => ({ id, tombamento, descricao })),
      })),
      instalacoesLayout: usuario.perfil === 'OPERADOR' && usuario.permissoes.includes('MANUTENCAO_TRIAR') ? instalacoesLayout : [],
    } : null,
  };
}

export interface DadosCadastro {
  tombamento: string;
  descricao?: string;
  tipoEquipamentoId: string;
  unidadeId: string;
  estadoConservacao: EstadoConservacao;
  emendaParlamentar: boolean;
  dataAquisicao?: Date | null;
  valorAquisicao?: number | null;
  observacoes?: string | null;
  setorId?: string | null;
  nomenclaturaEpublica?: string | null;
}

async function conferirSetor(tx: Prisma.TransactionClient, setorId: string | null | undefined, unidadeId: string) {
  if (!setorId) return;
  const setor = await tx.setor.findFirst({ where: { id: setorId, unidadeId, ativo: true }, select: { id: true } });
  if (!setor) throw new AppError('Selecione um setor ativo da unidade do equipamento.', 422);
}

// UC02/RF06 — cadastro manual pelo Galpão; RN01 — tombamento único
export async function cadastrar(usuarioId: string, dados: DadosCadastro) {
  const existe = await prisma.equipamento.findUnique({
    where: { tombamento: dados.tombamento },
  });
  if (existe) {
    throw new AppError(`Já existe equipamento com o tombamento ${dados.tombamento}.`, 409);
  }
  const equipamento = await prisma.$transaction(async (tx) => {
    await conferirSetor(tx, dados.setorId, dados.unidadeId);
    const tipo = await tx.tipoEquipamento.findUnique({ where: { id: dados.tipoEquipamentoId }, select: { nome: true } });
    if (!tipo) throw new AppError('Selecione um tipo do Catálogo Patrimonial.', 422);
    const criado = await tx.equipamento.create({
      data: { ...dados, descricao: tipo.nome },
      include: { unidade: { select: { nome: true } } },
    });
    await tx.movimentacao.create({
      data: {
        equipamentoId: criado.id,
        tipo: 'CADASTRO',
        descricao: `Cadastro inicial na unidade ${criado.unidade.nome}`,
        unidadeDestinoId: criado.unidadeId,
        usuarioId,
      },
    });
    await registrarAuditoria(
      {
        usuarioId,
        acao: 'CADASTRAR_EQUIPAMENTO',
        entidade: 'equipamento',
        entidadeId: criado.id,
        dadosDepois: { tombamento: criado.tombamento, unidadeId: criado.unidadeId, valorAquisicao: dados.valorAquisicao },
      },
      tx,
    );
    return criado;
  });
  return equipamento;
}

export interface DadosAtualizacao {
  valorAquisicao?: number | null;
  descricao?: string;
  estadoConservacao?: EstadoConservacao;
  observacoes?: string | null;
  setorId?: string | null;
  nomenclaturaEpublica?: string | null;
  emendaParlamentar?: boolean;
}

// RN01 — o tombamento é imutável: não está entre os campos editáveis
export async function atualizar(usuario: AuthPayload, id: string, dados: DadosAtualizacao) {
  const equipamento = await prisma.$transaction(async (tx) => {
    if (usuario.perfil === 'GALPAO' || dados.setorId) {
      await tx.$queryRaw`SELECT id FROM equipamento WHERE id = ${id} FOR UPDATE`;
    }
    const antes = await tx.equipamento.findUnique({ where: { id } });
    if (!antes) throw new AppError('Equipamento não encontrado.', 404);
    if (usuario.perfil === 'GALPAO' && (!usuario.unidadeId ||
      (antes.unidadeId !== usuario.unidadeId && antes.unidadeTemporariaId !== usuario.unidadeId))) {
      throw new AppError('Este equipamento não pertence ao seu galpão.', 403);
    }
    if (dados.descricao !== undefined && dados.descricao !== antes.descricao) {
      throw new AppError('A nomenclatura do item é definida no Catálogo Patrimonial.', 422);
    }
    await conferirSetor(tx, dados.setorId, antes.unidadeId);
    const atualizado = await tx.equipamento.update({ where: { id }, data: dados });
    await registrarAuditoria(
      {
        usuarioId: usuario.sub,
        acao: 'ATUALIZAR_EQUIPAMENTO',
        entidade: 'equipamento',
        entidadeId: id,
        dadosAntes: {
          descricao: antes.descricao,
          valorAquisicao: antes.valorAquisicao?.toString() ?? null,
          setorId: antes.setorId,
          nomenclaturaEpublica: antes.nomenclaturaEpublica,
          estadoConservacao: antes.estadoConservacao,
          observacoes: antes.observacoes,
          emendaParlamentar: antes.emendaParlamentar,
        },
        dadosDepois: dados,
      },
      tx,
    );
    return atualizado;
  });
  return equipamento;
}

export async function alterarLocalizacao(usuarioId: string, id: string, destino: { unidadeId: string; setorId: string | null }) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM equipamento WHERE id = ${id} FOR UPDATE`;
    const atual = await tx.equipamento.findUnique({ where: { id } });
    if (!atual) throw new AppError('Equipamento não encontrado.', 404);
    if (atual.status !== 'ATIVO' || atual.unidadeTemporariaId) {
      throw new AppError('A localização só pode ser alterada para equipamentos ativos na unidade proprietária.', 409);
    }
    if (atual.unidadeId === destino.unidadeId && atual.setorId === destino.setorId) return;
    const unidade = await tx.unidade.findFirst({ where: { id: destino.unidadeId, ativo: true }, select: { id: true } });
    if (!unidade) throw new AppError('Selecione uma unidade ativa.', 422);
    await conferirSetor(tx, destino.setorId, destino.unidadeId);
    await tx.equipamento.update({ where: { id }, data: destino });
    await tx.movimentacao.create({
      data: { equipamentoId: id, tipo: 'ATUALIZACAO_CADASTRO', descricao: 'Localização atualizada no inventário',
        unidadeOrigemId: atual.unidadeId, unidadeDestinoId: destino.unidadeId, usuarioId },
    });
    await registrarAuditoria({
      usuarioId, acao: 'ALTERAR_LOCALIZACAO_EQUIPAMENTO', entidade: 'equipamento', entidadeId: id,
      dadosAntes: { unidadeId: atual.unidadeId, setorId: atual.setorId }, dadosDepois: destino,
    }, tx);
  });
}

// Baixa manual (leilão, extravio, roubo...) — distinta da baixa por
// impossibilidade de manutenção (ver manutencoes.service.emitirBaixa)
export async function darBaixa(
  usuarioId: string,
  id: string,
  dados: { motivo: MotivoBaixa; observacao?: string },
) {
  const equipamento = await prisma.equipamento.findUnique({ where: { id } });
  if (!equipamento) throw new AppError('Equipamento não encontrado.', 404);
  if (equipamento.status === 'BAIXADO') {
    throw new AppError('Este equipamento já está baixado.', 422);
  }
  const atualizado = await prisma.$transaction(async (tx) => {
    await registrarExecucaoGovernanca(tx, 'BAIXA', id, 'PATRIMONIO', usuarioId,
      'Baixa manual. Motivo: ' + dados.motivo + (dados.observacao ? '. ' + dados.observacao : ''));
    const baixado = await tx.equipamento.update({
      where: { id },
      data: { status: 'BAIXADO', motivoBaixa: dados.motivo },
    });
    await tx.movimentacao.create({
      data: {
        equipamentoId: id,
        tipo: 'BAIXA',
        descricao: `Baixa manual — motivo: ${dados.motivo}${dados.observacao ? `. ${dados.observacao}` : ''}`,
        unidadeOrigemId: equipamento.unidadeId,
        usuarioId,
      },
    });
    await registrarAuditoria(
      {
        usuarioId,
        acao: 'DAR_BAIXA_EQUIPAMENTO',
        entidade: 'equipamento',
        entidadeId: id,
        dadosAntes: { status: equipamento.status },
        dadosDepois: { status: 'BAIXADO', motivo: dados.motivo },
      },
      tx,
    );
    return baixado;
  });
  return atualizado;
}
