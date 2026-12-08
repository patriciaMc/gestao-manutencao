import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';

export const pbaSetoresRouter = Router();

export const permissoesConsultaPba = [
  'PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR', 'CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR',
] as const;

const tipoItem = { id: true, nome: true, codigo: true } as const;
const pba = { id: true, titulo: true, referencia: true, data: true } as const;
const fotosDoChamado = (arquivos: string[]) => arquivos.filter(arquivo => !arquivo.split('/').at(-1)?.startsWith('arte-'));
type PedidoPlaca = { nomeSolicitado?: string; conferidaEm?: string };
const setorSelect = {
  id: true, nome: true, nomeLevantamento: true, ambienteReferencia: true, versaoPba: true,
  processoSeiPba: true, chamadoPlacaPbaId: true, pbaOficial: { select: pba },
  itensPba: { select: { quantidade: true, itemReferencia: true, tipoEquipamento: { select: tipoItem } } },
} as const;

pbaSetoresRouter.get('/conferencia-unidades', permitirCom('PROJETOS_GERENCIAR'), async (_req, res) => {
  const [unidades, conferidos, pbas] = await Promise.all([
    prisma.unidade.findMany({
      where: { ativo: true }, select: { id: true, nome: true, distrito: true, tipo: true,
        _count: { select: { setores: { where: { ativo: true } } } } }, orderBy: { nome: 'asc' },
    }),
    prisma.setor.groupBy({ by: ['unidadeId'], where: { ativo: true, pbaOficialId: { not: null } }, _count: { _all: true } }),
    prisma.documentoGestaoUnidade.groupBy({ by: ['unidadeId'], where: { tipo: 'PBA', referencia: { not: null } } }),
  ]);
  const contagem = new Map(conferidos.map(grupo => [grupo.unidadeId, grupo._count._all]));
  const comPba = new Set(pbas.map(grupo => grupo.unidadeId));
  res.json(unidades.map(({ _count, ...unidade }) => ({ ...unidade, setores: _count.setores,
    conferidos: contagem.get(unidade.id) ?? 0, temPba: comPba.has(unidade.id) })));
});

pbaSetoresRouter.get('/unidades/:id/conferencia-setores', permitirCom([...permissoesConsultaPba]), async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const unidade = await prisma.unidade.findUnique({
    where: { id }, select: {
      id: true, nome: true, tipo: true,
      setores: { where: { ativo: true }, select: setorSelect, orderBy: { nome: 'asc' } },
      documentosGestao: { where: { tipo: 'PBA', referencia: { not: null } }, select: pba, orderBy: { data: 'desc' } },
    },
  });
  if (!unidade) throw new AppError('Unidade não encontrada.', 404);
  const [bens, chamados] = await Promise.all([
    prisma.equipamento.groupBy({
      by: ['setorId', 'tipoEquipamentoId'], _count: { _all: true },
      where: { OR: [
        { unidadeId: id, status: { in: ['ATIVO', 'EM_MANUTENCAO'] } },
        { unidadeTemporariaId: id, status: 'EMPRESTADO' },
      ] },
    }),
    req.usuario!.permissoes.includes('PROJETOS_GERENCIAR') ? prisma.manutencao.findMany({
      where: { unidadeId: id, tipo: 'CIVIL', adequacaoPlaca: { path: ['conferidaEm'], equals: Prisma.AnyNull },
        status: { notIn: ['NEGADA', 'ENCERRADA'] } },
      orderBy: { numero: 'desc' }, take: 100,
      select: { id: true, numero: true, adequacaoPlaca: true, fotos: true, setores: { select: { setorId: true } } },
    }) : [],
  ]);
  const idsSetores = new Set(unidade.setores.map(setor => setor.id));
  const tipos = await prisma.tipoEquipamento.findMany({
    where: { id: { in: [...new Set(bens.map(bem => bem.tipoEquipamentoId))] } }, select: tipoItem,
  });
  const porTipo = new Map(tipos.map(tipo => [tipo.id, tipo]));
  const inventario = new Map<string, { setorId: string | null; tipoEquipamento: typeof tipos[number]; quantidade: number }>();
  for (const bem of bens) {
    const tipoEquipamento = porTipo.get(bem.tipoEquipamentoId);
    if (!tipoEquipamento) continue;
    const setorId = bem.setorId && idsSetores.has(bem.setorId) ? bem.setorId : null;
    const chave = `${setorId ?? ''}:${tipoEquipamento.id}`;
    inventario.set(chave, { setorId, tipoEquipamento, quantidade: (inventario.get(chave)?.quantidade ?? 0) + bem._count._all });
  }
  res.set('Cache-Control', 'private, no-store');
  res.json({ ...unidade, inventario: [...inventario.values()], chamados: chamados
    .filter(chamado => (chamado.adequacaoPlaca as PedidoPlaca | null)?.nomeSolicitado)
    .map(chamado => ({ ...chamado, fotos: fotosDoChamado(chamado.fotos) })) });
});

const entradaSetorPba = z.object({
  documentoId: z.uuid(),
  nome: z.string().trim().min(2).max(80),
  versao: z.number().int().nonnegative(),
  ambienteReferencia: z.string().trim().min(1).max(120).nullable(),
  processoSei: z.string().trim().min(5).max(100).nullable(),
  chamadoId: z.uuid().nullable(),
  confirmouAprovacao: z.boolean().default(false),
  itens: z.array(z.object({
    tipoEquipamentoId: z.uuid(), quantidade: z.number().int().min(0).max(1000000),
    itemReferencia: z.string().trim().min(1).max(300).nullable(),
  })).max(500).refine(itens => new Set(itens.map(i => i.tipoEquipamentoId)).size === itens.length, 'Cada tipo só pode aparecer uma vez no setor.'),
}).strict();

pbaSetoresRouter.put('/unidades/:id/setores/:setorId/pba', permitirCom('PROJETOS_GERENCIAR'), validarBody(entradaSetorPba), async (req, res) => {
  const { id, setorId } = z.object({ id: z.uuid(), setorId: z.uuid() }).parse(req.params);
  const dados: z.infer<typeof entradaSetorPba> = req.body;
  await prisma.$transaction(async tx => {
    const atual = await tx.setor.findFirst({ where: { id: setorId, unidadeId: id, ativo: true }, select: {
      ...setorSelect, pbaOficialId: true,
    } });
    if (!atual) throw new AppError('Setor ativo não encontrado nesta unidade.', 404);
    const documento = await tx.documentoGestaoUnidade.findFirst({
      where: { id: dados.documentoId, unidadeId: id, tipo: 'PBA' }, select: { referencia: true },
    });
    if (!documento?.referencia?.trim()) throw new AppError('Selecione a PBA da unidade com referência de aprovação da Vigilância Sanitária.', 422);

    const mudouNomeOficial = Boolean(atual.pbaOficialId && atual.nome !== dados.nome);
    let pedidoPlaca: PedidoPlaca | undefined;
    if (mudouNomeOficial) {
      if (!dados.processoSei || !dados.chamadoId || !dados.confirmouAprovacao) {
        throw new AppError('Informe o chamado de adequação de placa, o processo SEI e confirme a aprovação da Vigilância Sanitária.', 422);
      }
      const chamado = await tx.manutencao.findFirst({
        where: { id: dados.chamadoId, unidadeId: id, tipo: 'CIVIL', status: { notIn: ['NEGADA', 'ENCERRADA'] },
          setores: { some: { setorId } } },
        select: { adequacaoPlaca: true, fotos: true },
      });
      const pedido = chamado?.adequacaoPlaca as PedidoPlaca | null;
      if (pedido?.nomeSolicitado?.trim() !== dados.nome || pedido.conferidaEm || !chamado || !fotosDoChamado(chamado.fotos).length) {
        throw new AppError('Vincule um chamado de adequação com foto, deste setor e com o nome solicitado.', 422);
      }
      pedidoPlaca = pedido;
    }
    const repetido = await tx.setor.findFirst({
      where: { unidadeId: id, id: { not: setorId }, nome: { equals: dados.nome, mode: 'insensitive' } }, select: { id: true },
    });
    if (repetido) throw new AppError('Este nome já pertence a outro setor da unidade. Vincule a planta ao setor existente.', 409);
    const tipos = await tx.tipoEquipamento.count({ where: { id: { in: dados.itens.map(item => item.tipoEquipamentoId) } } });
    if (tipos !== dados.itens.length) throw new AppError('Confira os tipos do catálogo.', 422);
    const atualizados = await tx.setor.updateMany({
      where: { id: setorId, unidadeId: id, ativo: true, nome: atual.nome, versaoPba: dados.versao },
      data: {
        nome: dados.nome, nomeLevantamento: atual.nomeLevantamento ?? atual.nome,
        pbaOficialId: dados.documentoId, ambienteReferencia: dados.ambienteReferencia, versaoPba: { increment: 1 },
        ...(mudouNomeOficial && { processoSeiPba: dados.processoSei, chamadoPlacaPbaId: dados.chamadoId }),
      },
    });
    if (!atualizados.count) throw new AppError('O setor foi atualizado. Recarregue a ficha antes de salvar.', 409);
    if (pedidoPlaca && dados.chamadoId) {
      const marcado = await tx.manutencao.updateMany({
        where: { id: dados.chamadoId, status: { notIn: ['NEGADA', 'ENCERRADA'] },
          adequacaoPlaca: { path: ['conferidaEm'], equals: Prisma.AnyNull } },
        data: { adequacaoPlaca: { ...pedidoPlaca, conferidaEm: new Date().toISOString() } },
      });
      if (!marcado.count) throw new AppError('O chamado foi alterado. Recarregue a ficha antes de salvar.', 409);
    }
    await tx.quantitativoPbaSetor.deleteMany({ where: { setorId } });
    if (dados.itens.length) await tx.quantitativoPbaSetor.createMany({ data: dados.itens.map(item => ({ setorId, ...item })) });
    await registrarAuditoria({ usuarioId: req.usuario!.sub, acao: 'CONFERIR_PBA_SETOR', entidade: 'setor', entidadeId: setorId,
      dadosAntes: atual, dadosDepois: { ...dados, unidadeId: id } }, tx);
  });
  res.status(204).end();
});
