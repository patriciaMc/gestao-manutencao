import { assinaturaImagem, MAX_FOTOS_CIVIL, removerArquivosUpload, uploadFotosCivil } from '../../lib/uploads';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { alertarArea, areasInternas, podeComunicacaoInterna } from '../../lib/comunicacao-interna';
import { setorDosChamados } from '../../lib/escopo-triagem';
import { registrarAuditoria } from '../../services/auditoria.service';

export const bensIntegradosRouter = Router();
bensIntegradosRouter.use(autenticar, (req, _res, next) => {
  if (!podeComunicacaoInterna(req.usuario!)) throw new AppError('A comunicação entre setores é de uso interno.', 403);
  next();
});

const ficha = {
  id: true, tombamento: true, descricao: true, status: true, valorAquisicao: true,
  unidade: { select: { id: true, nome: true } },
  setor: { select: { nome: true } },
  tipoEquipamento: { select: { requerEletrica: true, requerHidraulica: true, requerRede: true } },
} as const;
const autor = { select: { nome: true } } as const;
const texto = z.string().trim().min(3).max(3000);

async function encontrarBem(id: string) {
  const bem = await prisma.equipamento.findUnique({ where: { id }, select: ficha });
  if (!bem) throw new AppError('Bem não encontrado.', 404);
  return bem;
}

bensIntegradosRouter.get('/', async (req, res) => {
  const busca = z.string().trim().max(120).parse(req.query.busca ?? '');
  const termo = { contains: busca, mode: 'insensitive' } as const;
  res.json(await prisma.equipamento.findMany({
    where: busca ? { OR: [{ tombamento: termo }, { descricao: termo }, { unidade: { nome: termo } }] } : {},
    select: ficha, orderBy: { tombamento: 'asc' }, take: 40,
  }));
});
bensIntegradosRouter.get('/categorias-civis', async (_req, res) => {
  res.json(await prisma.categoriaCivil.findMany({
    where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: 'asc' },
  }));
});

bensIntegradosRouter.get('/:id', async (req, res) => {
  const bem = await encontrarBem(req.params.id);
  const [manutencoes, solicitacoes, recados] = await Promise.all([
    prisma.manutencao.findMany({
      where: { OR: [{ equipamentoId: bem.id }, { infraestruturaBemId: bem.id }, { tombamentoReferencia: bem.tombamento }] },
      select: { id: true, numero: true, tipo: true, titulo: true, status: true, criadoEm: true, tombamentoReferencia: true,
        custoFinal: true, valorMedicaoAprovado: true, orcamentoValor: true, unidade: { select: { nome: true } } },
      orderBy: { criadoEm: 'desc' }, take: 100,
    }),
    prisma.solicitacao.findMany({
      where: { OR: [{ equipamentoId: bem.id }, { itensGerados: { some: { id: bem.id } } },
        { numerosPatrimonio: { has: bem.tombamento } }, { tombamentoReferencia: bem.tombamento },
        { manutencaoOrigem: { OR: [{ equipamentoId: bem.id }, { infraestruturaBemId: bem.id }] } }] },
      select: { id: true, numero: true, titulo: true, status: true, criadoEm: true, tombamentoReferencia: true,
        unidadeOrigem: { select: { nome: true } } },
      orderBy: { criadoEm: 'desc' }, take: 100,
    }),
    prisma.recadoBem.findMany({ where: { equipamentoId: bem.id }, include: { autor },
      orderBy: { criadoEm: 'desc' }, take: 100 }),
  ]);
  res.set('Cache-Control', 'private, no-store').json({ bem, manutencoes, solicitacoes, recados,
    setor: setorDosChamados(req.usuario!) });
});

bensIntegradosRouter.post('/:id/recados', validarBody(z.object({
  destino: z.enum(['PATRIMONIO', 'CIVIL', 'EQUIPAMENTO', 'TODOS']),
  assunto: z.enum(['ACOMPANHAMENTO', 'AVALIAR_BAIXA']),
  texto,
})), async (req, res) => {
  const bem = await encontrarBem(req.params.id);
  const { assunto, texto, destino } = req.body;
  if (assunto === 'AVALIAR_BAIXA' && destino !== 'PATRIMONIO') throw new AppError('Encaminhe a avaliação de baixa ao Patrimônio.', 422);
  const criado = await prisma.$transaction(async tx => {
    const registro = await tx.recadoBem.create({
      data: { equipamentoId: bem.id, tombamento: bem.tombamento, autorId: req.usuario!.sub, assunto, destino, texto },
      include: { autor },
    });
    await alertarArea(tx, req.usuario!.sub, destino, bem,
      assunto === 'AVALIAR_BAIXA' ? 'Solicitação de avaliação de baixa' : 'Novo recado entre setores');
    return registro;
  });
  res.status(201).json(criado);
});

const infraestrutura = z.object({
  unidadeId: z.string().uuid(), categoriaCivilId: z.string().uuid(), localAfetado: z.string().trim().min(2).max(200), descricao: texto,
});

bensIntegradosRouter.post('/:id/infraestrutura', (req, _res, next) => {
  if (!areasInternas(req.usuario!).includes('PATRIMONIO')) throw new AppError('O Patrimônio abre a solicitação de infraestrutura.', 403);
  next();
}, uploadFotosCivil.array('fotos', MAX_FOTOS_CIVIL), assinaturaImagem, async (req, res) => {
  const fotos = req.files as Express.Multer.File[] | undefined ?? [];
  try {
    if (!fotos.length) throw new AppError('Anexe uma foto do local de instalação.', 422);
    const bem = await encontrarBem(req.params.id);
    if (bem.status === 'BAIXADO') throw new AppError('O bem está baixado.', 409);
    const { unidadeId, categoriaCivilId, localAfetado, descricao } = infraestrutura.parse(req.body);
    const [unidade, categoria] = await Promise.all([
      prisma.unidade.findFirst({ where: { id: unidadeId, ativo: true }, select: { id: true, nome: true } }),
      prisma.categoriaCivil.findFirst({ where: { id: categoriaCivilId, ativo: true }, select: { id: true, nome: true } }),
    ]);
    if (!unidade || !categoria) throw new AppError('Selecione uma unidade e uma categoria civil ativas.', 422);
    if (categoria.nome.toLowerCase() === 'confecção de placas') throw new AppError('Escolha uma categoria de infraestrutura.', 422);
    const usuario = req.usuario!;
    const chamado = await prisma.$transaction(async tx => {
      const criado = await tx.manutencao.create({
        data: { tipo: 'CIVIL', infraestruturaBemId: bem.id, tombamentoReferencia: bem.tombamento,
          unidadeId, categoriaCivilId, solicitanteId: usuario.sub, localAfetado,
          fotos: fotos.map(foto => `/uploads/solicitacoes/${foto.filename}`),
          titulo: `Infraestrutura para instalação · ${bem.tombamento}`.slice(0, 80), descricaoProblema: descricao,
          solicitanteRegistro: { id: usuario.sub, nome: usuario.nome, perfil: usuario.perfil, origem: 'SETOR_MANUTENCAO',
            unidadeRepresentada: unidade } },
        select: { id: true, numero: true },
      });
      const numero = 'MAN-' + String(criado.numero).padStart(4, '0');
      await tx.recadoBem.create({
        data: { equipamentoId: bem.id, tombamento: bem.tombamento, autorId: usuario.sub, destino: 'CIVIL',
          assunto: 'INFRAESTRUTURA', texto: `${numero} · ${unidade.nome} · ${localAfetado}\n${descricao}`.slice(0, 3000) },
      });
      await alertarArea(tx, usuario.sub, 'CIVIL', bem, `Infraestrutura para instalação · ${numero}`);
      await registrarAuditoria({ usuarioId: usuario.sub, acao: 'ABRIR_INFRAESTRUTURA_DE_BEM', entidade: 'manutencao',
        entidadeId: criado.id, dadosDepois: { equipamentoId: bem.id, tombamento: bem.tombamento, unidadeId } }, tx);
      return criado;
    });
    res.status(201).json(chamado);
  } catch (erro) {
    await removerArquivosUpload(fotos);
    throw erro;
  }
});

bensIntegradosRouter.patch('/:id/vincular-civil', validarBody(z.object({ numero: z.number().int().positive() })), async (req, res) => {
  const usuario = req.usuario!;
  if (!areasInternas(usuario).includes('CIVIL') ||
      !usuario.permissoes.some(p => ['MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR'].includes(p))) {
    throw new AppError('A vinculação é feita pela equipe de Manutenção Civil.', 403);
  }
  const bem = await encontrarBem(req.params.id);
  await prisma.$transaction(async tx => {
    const onde = { numero: req.body.numero, tipo: 'CIVIL' as const, unidadeId: bem.unidade.id };
    const vinculo = await tx.manutencao.updateMany({ where: { ...onde, infraestruturaBemId: null }, data: { infraestruturaBemId: bem.id } });
    const chamado = await tx.manutencao.findFirst({ where: onde, select: { id: true, infraestruturaBemId: true } });
    if (!chamado) throw new AppError('Chamado civil não encontrado na unidade do bem.', 404);
    if (chamado.infraestruturaBemId !== bem.id) throw new AppError('Este chamado já está vinculado a outro patrimônio.', 409);
    if (vinculo.count) await registrarAuditoria({ usuarioId: usuario.sub, acao: 'VINCULAR_CHAMADO_A_BEM', entidade: 'manutencao',
      entidadeId: chamado.id, dadosDepois: { equipamentoId: bem.id, tombamento: bem.tombamento } }, tx);
  });
  res.status(204).end();
});
