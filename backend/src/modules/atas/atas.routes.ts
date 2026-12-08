import { Router } from 'express';
import { z } from 'zod';
import { Perfil, TipoManutencao } from '@prisma/client';
import { atasDoSetor } from '../../lib/escopo-administrativo';
import { exigirSetorDoChamado, setorDosChamados } from '../../lib/escopo-triagem';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';

// UC19/UC20/RF33-35 — controle de atas de registro de preços
export const atasRouter = Router();
const vinculoPrestador = { prestador: { select: { id: true, nome: true } } } as const;

function comFornecedor<T extends { fornecedor: string; prestador?: { nome: string } | null }>(ata: T) {
  return { ...ata, fornecedor: ata.prestador?.nome ?? ata.fornecedor };
}

async function nomeDoPrestador(id: string) {
  const prestador = await prisma.prestadorServico.findUnique({ where: { id }, select: { nome: true } });
  if (!prestador) throw new AppError('Selecione um fornecedor do cadastro.', 422);
  return prestador.nome;
}

atasRouter.use(autenticar, permitirCom(['ATAS_GERENCIAR', 'ATAS_CONSULTAR'], Perfil.GALPAO));

atasRouter.get('/', async (req, res) => {
  const setor = setorDosChamados(req.usuario!);
  const atas = await prisma.ata.findMany({
    ...(setor && { where: atasDoSetor(req.usuario!, setorDosChamados(req.usuario!)) }),
    include: {
      ...vinculoPrestador,
      unidadeEspecifica: { select: { id: true, nome: true } },
      solicitacoes: {
        select: { id: true, status: true, valorVinculado: true, criadoEm: true },
      },
    },
    orderBy: { vencimento: 'asc' },
  });
  res.json(atas.map(comFornecedor));
});

// RF35 — alertas: vencimento em até 30 dias ou saldo < 10% do total
atasRouter.get('/alertas', async (req, res) => {
  const atas = await prisma.ata.findMany({ where: { ativo: true, ...atasDoSetor(req.usuario!, setorDosChamados(req.usuario!)) } });
  const agora = new Date();
  const em30dias = new Date(agora.getTime() + 30 * 24 * 60 * 60 * 1000);
  const alertas = atas.flatMap((ata) => {
    const lista: Array<{ ataId: string; numero: string; tipo: string; mensagem: string }> = [];
    if (ata.vencimento <= em30dias && ata.vencimento >= agora) {
      const dias = Math.ceil((ata.vencimento.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000));
      lista.push({
        ataId: ata.id,
        numero: ata.numero,
        tipo: 'VENCIMENTO',
        mensagem: `Ata ${ata.numero} vence em ${dias} dia${dias === 1 ? '' : 's'} — saldo restante: R$ ${Number(ata.saldo).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
      });
    }
    if (ata.vencimento < agora) {
      lista.push({
        ataId: ata.id,
        numero: ata.numero,
        tipo: 'VENCIDA',
        mensagem: `Ata ${ata.numero} está vencida`,
      });
    }
    const percentual = Number(ata.valorTotal) > 0 ? (Number(ata.saldo) / Number(ata.valorTotal)) * 100 : 0;
    if (percentual < 10) {
      lista.push({
        ataId: ata.id,
        numero: ata.numero,
        tipo: 'SALDO_BAIXO',
        mensagem: `Ata ${ata.numero} com saldo baixo — apenas ${percentual.toFixed(1)}% do valor disponível (R$ ${Number(ata.saldo).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`,
      });
    }
    return lista;
  });
  res.json(alertas);
});

const modalidadeAta = z.nativeEnum(TipoManutencao).nullable().optional();

const ataSchema = z.object({
  modalidade: modalidadeAta,
  numero: z.string().min(1),
  fornecedor: z.string().trim().min(2, 'informe o fornecedor').optional(),
  prestadorId: z.string().uuid().optional(),
  processoSei: z.string().trim().min(1).max(80).nullable().optional(),
  descricao: z.string().min(2),
  valorTotal: z.number().positive(),
  saldo: z.number().nonnegative().optional(),
  vencimento: z.coerce.date(),
  unidadeEspecificaId: z.string().uuid().nullable().optional(),
}).refine((dados) => Boolean(dados.prestadorId || dados.fornecedor), 'Informe o fornecedor.');

atasRouter.post(
  '/',
  permitirCom('ATAS_GERENCIAR'),
  validarBody(ataSchema),
  async (req, res) => {
    const setor = setorDosChamados(req.usuario!);
    const modalidade = req.body.modalidade === undefined && setor ? (setor === 'PATRIMONIO' ? null : setor) : req.body.modalidade;
    exigirSetorDoChamado(req.usuario!, modalidade ?? 'PATRIMONIO');
    const existe = await prisma.ata.findUnique({ where: { numero: req.body.numero } });
    if (existe) throw new AppError('Já existe ata com este número.', 409);
    const fornecedor = req.body.prestadorId ? await nomeDoPrestador(req.body.prestadorId) : req.body.fornecedor;
    const ata = await prisma.ata.create({
      data: {
        numero: req.body.numero,
        modalidade,
        fornecedor,
        ...(req.body.prestadorId && { prestadorId: req.body.prestadorId }),
        ...(req.body.processoSei !== undefined && { processoSei: req.body.processoSei }),
        descricao: req.body.descricao,
        valorTotal: req.body.valorTotal,
        saldo: req.body.saldo ?? req.body.valorTotal,
        vencimento: req.body.vencimento,
        unidadeEspecificaId: req.body.unidadeEspecificaId ?? null,
      },
    });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'CADASTRAR_ATA',
      entidade: 'ata',
      entidadeId: ata.id,
      dadosDepois: { modalidade: ata.modalidade, numero: ata.numero, valorTotal: ata.valorTotal, vencimento: ata.vencimento },
    });
    res.status(201).json(ata);
  },
);

atasRouter.patch(
  '/:id',
  permitirCom('ATAS_GERENCIAR'),
  validarBody(
    z.object({
      modalidade: modalidadeAta,
      fornecedor: z.string().trim().min(2).optional(),
      prestadorId: z.string().uuid().optional(),
      processoSei: z.string().trim().min(1).max(80).nullable().optional(),
      descricao: z.string().min(2).optional(),
      valorTotal: z.number().positive().optional(),
      saldo: z.number().nonnegative().optional(),
      vencimento: z.coerce.date().optional(),
      unidadeEspecificaId: z.string().uuid().nullable().optional(),
      ativo: z.boolean().optional(),
    }),
  ),
  async (req, res) => {
    const where = { id: req.params.id, ...(setorDosChamados(req.usuario!) && { AND: [atasDoSetor(req.usuario!, setorDosChamados(req.usuario!))] }) };
    const antes = await prisma.ata.findUnique({ where });
    if (!antes) throw new AppError('Ata não encontrada.', 404);
    const dados = { ...req.body };
    if (dados.modalidade !== undefined) exigirSetorDoChamado(req.usuario!, dados.modalidade ?? 'PATRIMONIO');
    if (dados.prestadorId) dados.fornecedor = await nomeDoPrestador(dados.prestadorId);
    else if (antes.prestadorId) delete dados.fornecedor;
    const ata = await prisma.ata.update({ where, data: dados, include: vinculoPrestador });
    await registrarAuditoria({
      usuarioId: req.usuario!.sub,
      acao: 'ATUALIZAR_ATA',
      entidade: 'ata',
      entidadeId: ata.id,
      dadosAntes: { modalidade: antes.modalidade, saldo: antes.saldo, vencimento: antes.vencimento, ativo: antes.ativo },
      dadosDepois: dados,
    });
    res.json(comFornecedor(ata));
  },
);
