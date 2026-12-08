import { Router } from 'express';
import { unlink } from 'node:fs/promises';
import { z } from 'zod';
import { AmbienteUsoPatrimonial, FinalidadePatrimonial, ImpactoPatrimonial, OrigemRecurso, Perfil, TipoSolicitacao } from '@prisma/client';
import { autenticar } from '../../middlewares/auth';
import { permitir, permitirCom, restringirOperador } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { assinaturaAnexo, uploadAnexoSolicitacao } from '../../lib/uploads';
import { conferirLayout, listarLayouts } from './solicitacoes.layout';
import { prisma } from '../../lib/prisma';
import { exigirSetorDoChamado } from '../../lib/escopo-triagem';
import * as service from './solicitacoes.service';

export const solicitacoesRouter = Router();

solicitacoesRouter.use(autenticar, (req, _res, next) => {
  exigirSetorDoChamado(req.usuario!, 'PATRIMONIO');
  next();
});

solicitacoesRouter.get('/', restringirOperador('SOLICITACOES_GERENCIAR'), async (req, res) => {
  const solicitacoes = await service.listar(req.usuario!, {
    tipo: req.query.tipo as string | undefined,
    status: req.query.status as string | undefined,
    busca: req.query.busca as string | undefined,
  });
  res.json(solicitacoes);
});

solicitacoesRouter.get('/triagem', permitirCom('SOLICITACOES_GERENCIAR'), async (_req, res) => {
  res.json(await service.listarTriagem());
});

solicitacoesRouter.get('/layouts-elegiveis', permitirCom('SOLICITACOES_GERENCIAR', Perfil.UNIDADE), async (req, res) => {
  const usuario = req.usuario!;
  const unidadeId = usuario.perfil === Perfil.OPERADOR && req.query.unidadeId
    ? z.string().uuid().parse(req.query.unidadeId)
    : usuario.unidadeId;
  res.json(unidadeId ? await listarLayouts(unidadeId) : []);
});

solicitacoesRouter.get('/:id/conferencia-layout', permitirCom('SOLICITACOES_GERENCIAR'), async (req, res) => {
  const solicitacao = await service.buscarPorId(req.usuario!, req.params.id);
  res.json(await conferirLayout(prisma, solicitacao));
});

solicitacoesRouter.get('/:id', restringirOperador('SOLICITACOES_GERENCIAR'), async (req, res) => {
  res.json(await service.buscarPorId(req.usuario!, req.params.id));
});

solicitacoesRouter.get('/:id/historico', restringirOperador('SOLICITACOES_GERENCIAR'), async (req, res) => {
  res.json(await service.historico(req.usuario!, req.params.id));
});

const criarSchema = z.object({
  unidadeOrigemId: z.string().uuid().optional(),
  tipo: z.nativeEnum(TipoSolicitacao),
  processoSei: z.string().trim().min(1).max(60).optional(),
  layout: z.object({ id: z.string().uuid(), origem: z.enum(['PROJETOS', 'CRONOGRAMAS']) }).optional(),
  ambienteUso: z.nativeEnum(AmbienteUsoPatrimonial).optional(),
  impactoAtendimento: z.nativeEnum(ImpactoPatrimonial).optional(),
  finalidadePatrimonial: z.nativeEnum(FinalidadePatrimonial).optional(),
  exigenciaLegal: z.boolean().optional(),
  // Nome obrigatório para reconhecer o pedido nas listas; vale para todas as solicitações criadas juntas.
  titulo: z
    .string({ error: 'Informe o título.' })
    .trim()
    .min(1, 'Informe o título.')
    .max(80, 'O título pode ter no máximo 80 caracteres.'),
  // Obrigatória pra todos os tipos, exceto Substituição (que valida a
  // justificativa por item, no service) — feedback do cliente 25/08.
  justificativa: z.string().min(5, 'informe a justificativa').optional(),
  unidadeDestinoId: z.string().uuid().optional(),
  tipoEquipamentoId: z.string().uuid().optional(),
  quantidade: z.number().int().positive().optional(),
  // Ampliação/Substituição/Recolha/Empréstimo/Cessão de Uso: seleção de
  // múltiplos itens numa única solicitação — o sistema cria uma Solicitacao
  // por item internamente (feedback 17/08, 25/08 e 26/08). Substituição usa
  // também `equipamentoId` e `justificativa` por item; Recolha e Empréstimo
  // usam só `equipamentoId` (a unidade escolhe equipamentos existentes, sem
  // tipo/quantidade); Ampliação usa `tipoEquipamentoId`/`quantidade`;
  // Cessão de Uso usa `tipoEquipamentoId` (reserva 1 unidade do estoque de
  // galpão por item — sempre quantidade 1) mais `numerosPatrimonio` com um
  // único nº de patrimônio.
  itens: z
    .array(
      z.object({
        equipamentoId: z.string().uuid().optional(),
        tipoEquipamentoId: z.string().uuid().optional(),
        quantidade: z.number().int().positive().optional(),
        justificativa: z.string().min(5, 'informe a justificativa').optional(),
        numerosPatrimonio: z.array(z.string().min(1)).optional(),
      }),
    )
    .optional(),
  origemRecurso: z.nativeEnum(OrigemRecurso).optional(),
  entidadeExternaNome: z.string().min(2).optional(),
  // Empréstimo: data final prevista, obrigatória (validada no service).
  dataRetornoPrevista: z.coerce.date().optional(),
});

solicitacoesRouter.post(
  '/',
  permitirCom('SOLICITACOES_GERENCIAR', Perfil.UNIDADE),
  uploadAnexoSolicitacao.single('documento'),
  assinaturaAnexo,
  async (req, res) => {
    let ids: string[];
    const documento = req.file;
    try {
      let dados: unknown = req.body;
      if (req.is('multipart/form-data')) {
        try {
          dados = JSON.parse(req.body.dados);
        } catch {
          throw new AppError('Dados da solicitação inválidos.', 422);
        }
      }
      const validacao = criarSchema.safeParse(dados);
      if (!validacao.success) {
        throw new AppError(validacao.error.issues[0].message, 422);
      }
      if (documento && (!validacao.data.exigenciaLegal || validacao.data.tipo === 'CESSAO_USO')) {
        throw new AppError('O documento é destinado à comprovação da exigência legal.', 422);
      }
      ids = await service.criar(
        req.usuario!, validacao.data, documento && `/uploads/solicitacoes/${documento.filename}`,
      );
    } catch (erro) {
      // O caminho vem do armazenamento do multer, que gera o nome do arquivo localmente.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      if (documento) await unlink(documento.path).catch(() => undefined);
      throw erro;
    }
    res.status(201).json({ ids });
  },
);

// RN04 — somente o Administrador aprova. Pra Ampliação/Substituição o
// próprio sistema decide reservado ou aguardando disponibilidade. Prioridade
// (1–3, opcional) é definida pelo Administrador, não pelo solicitante (feedback
// 17/08). Pra Recolha, o Administrador escolhe direto em qual das duas etapas ela
// já está (Patrimônio ou Branet) — não escolhe mais um galpão (feedback 27/08).
solicitacoesRouter.post(
  '/:id/aprovar',
  permitirCom('SOLICITACOES_GERENCIAR'),
  validarBody(
    z.object({
      prioridade: z.number().int().min(1).max(3).optional(),
      etapaRecolha: z.enum(['PATRIMONIO', 'BRANET']).optional(),
      motivoExcecaoLayout: z.string().trim().min(5).max(1000).optional(),
    }),
  ),
  async (req, res) => {
    res.json(
      await service.aprovar(
        req.usuario!,
        req.params.id,
        req.body.prioridade,
        req.body.etapaRecolha,
        req.body.motivoExcecaoLayout,
      ),
    );
  },
);

solicitacoesRouter.post(
  '/:id/negar',
  permitirCom('SOLICITACOES_GERENCIAR'),
  validarBody(z.object({ motivo: z.string().min(3, 'informe o motivo') })),
  async (req, res) => {
    res.json(await service.negar(req.usuario!, req.params.id, req.body.motivo));
  },
);

// FA04 — retomada manual do vínculo quando surge ata com saldo
solicitacoesRouter.post(
  '/:id/vincular-ata',
  permitirCom('SOLICITACOES_GERENCIAR'),
  validarBody(
    z.object({
      ataId: z.string().uuid(),
      valorVinculado: z.number().positive(),
    }),
  ),
  async (req, res) => {
    res.json(
      await service.vincularAta(req.usuario!, req.params.id, req.body.ataId, req.body.valorVinculado),
    );
  },
);

// Retry manual de reserva de estoque pra quem está aguardando disponibilidade
solicitacoesRouter.post(
  '/:id/tentar-reservar-estoque',
  permitirCom('SOLICITACOES_GERENCIAR'),
  async (req, res) => {
    res.json(await service.tentarReservarEstoque(req.usuario!, req.params.id));
  },
);

// Administrador marca que o pedido foi lançado no Branet, informando
// o número do pedido: Ampliação/Substituição (RESERVADO → AGUARDANDO_ENTREGA)
// também informam o tombamento de cada item — não é mais uma etapa separada
// do Galpão (feedback 17/08); Cessão de Uso (RESERVADO → CONCLUIDA) não
// gera tombamento novo, então não envia `itens`.
solicitacoesRouter.post(
  '/:id/lancar-branet',
  permitirCom('SOLICITACOES_GERENCIAR'),
  validarBody(
    z.object({
      numeroPedidoBranet: z.string().min(1, 'informe o número do pedido'),
      itens: z
        .array(
          z.object({
            tombamento: z.string().min(1),
            dataAquisicao: z.coerce.date().optional(),
          }),
        )
        .optional(),
    }),
  ),
  async (req, res) => {
    res.json(
      await service.marcarLancadoBranet(
        req.usuario!,
        req.params.id,
        req.body.numeroPedidoBranet,
        req.body.itens ?? [],
      ),
    );
  },
);

// Só a unidade de origem confirma a saída — nem o Administrador pode
// fazer isso por ela (mesmo padrão de confirmar-recolha).
solicitacoesRouter.post(
  '/:id/confirmar-saida',
  permitir(Perfil.UNIDADE),
  async (req, res) => {
    res.json(await service.confirmarSaida(req.usuario!, req.params.id));
  },
);

const confirmarRecebimentoSchema = z.object({
  // Ampliação/Substituição (feedback 17/08): OK/Não OK binário
  ok: z.boolean().optional(),
  observacao: z.string().optional(),
  itens: z
    .array(
      z.object({
        equipamentoId: z.string().uuid(),
        tombamentoConfirmado: z.string().min(1),
      }),
    )
    .optional(),
});

solicitacoesRouter.post(
  '/:id/confirmar-recebimento',
  permitirCom('SOLICITACOES_GERENCIAR', Perfil.UNIDADE),
  validarBody(confirmarRecebimentoSchema),
  async (req, res) => {
    res.json(await service.confirmarRecebimento(req.usuario!, req.params.id, req.body));
  },
);

// Só a unidade de origem confirma o retorno do empréstimo — nem o Administrador de
// Patrimônio pode fazer isso por ela.
solicitacoesRouter.post(
  '/:id/confirmar-retorno',
  permitir(Perfil.UNIDADE),
  async (req, res) => {
    res.json(await service.confirmarRetorno(req.usuario!, req.params.id));
  },
);

// Exceção estreita à RN01 (tombamento imutável): só pros itens gerados por
// esta solicitação, e só enquanto aguarda validação — corrige uma divergência
// apontada na confirmação de recebimento antes de concluir (feedback 17/08)
solicitacoesRouter.patch(
  '/:id/ajustar-tombamento',
  permitirCom('SOLICITACOES_GERENCIAR'),
  validarBody(
    z.object({
      itens: z
        .array(
          z.object({
            equipamentoId: z.string().uuid(),
            tombamento: z.string().min(1),
            descricao: z.string().min(2).optional(),
          }),
        )
        .min(1),
    }),
  ),
  async (req, res) => {
    res.json(await service.ajustarTombamento(req.usuario!, req.params.id, req.body.itens));
  },
);

// Validação final do Administrador, depois que a unidade já confirmou
solicitacoesRouter.post(
  '/:id/concluir',
  permitirCom('SOLICITACOES_GERENCIAR'),
  async (req, res) => {
    res.json(await service.concluirSolicitacao(req.usuario!, req.params.id));
  },
);

// Quem confirma que o equipamento saiu é a unidade de origem, não mais o
// galpão (feedback do cliente 26/08).
solicitacoesRouter.post(
  '/:id/confirmar-recolha',
  permitir(Perfil.UNIDADE),
  async (req, res) => {
    res.json(await service.confirmarRecolha(req.usuario!, req.params.id));
  },
);

// Anexo (opcional, qualquer tipo de solicitação) — PDF ou imagem, comprovante
// de que a ampliação foi autorizada dentro de um projeto interno
solicitacoesRouter.post(
  '/:id/anexo',
  permitirCom('SOLICITACOES_GERENCIAR', Perfil.UNIDADE),
  uploadAnexoSolicitacao.single('anexo'),
  assinaturaAnexo,
  async (req, res) => {
    if (!req.file) {
      throw new AppError('Envie o anexo no campo "anexo".', 422);
    }
    const anexoUrl = `/uploads/solicitacoes/${req.file.filename}`;
    res.json(await service.anexarArquivo(req.usuario!, req.params.id, anexoUrl));
  },
);
