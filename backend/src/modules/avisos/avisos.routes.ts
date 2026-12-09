import { Router } from 'express';
import { setorAdministrativo } from '../../lib/escopo-administrativo';
import type { Prisma } from '@prisma/client';
import { podeComunicacaoInterna, TIPO_AVISO_INTERSETORIAL } from '../../lib/comunicacao-interna';
import { modalidadePrestador } from '../../lib/escopo-prestador';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import * as service from '../../services/avisos.service';

export const avisosRouter = Router();

avisosRouter.use(autenticar);

function escopo(usuario: AuthPayload): Prisma.AvisoUsuarioWhereInput | undefined {
  const privacidade: Prisma.AvisoUsuarioWhereInput = !podeComunicacaoInterna(usuario) ? { tipo: { not: TIPO_AVISO_INTERSETORIAL } }
    : usuario.impersonadoPor ? { NOT: { tipo: TIPO_AVISO_INTERSETORIAL, href: { startsWith: '/conversas?canal=privadas&' } } } : {};
  const setor = setorAdministrativo(usuario);
  if (setor) return setor === 'PATRIMONIO' ? { ...privacidade, manutencaoId: null } : {
    ...privacidade,
    solicitacaoId: null, OR: [{ manutencaoId: null }, { manutencao: { tipo: setor } }],
  };
  const tipo = modalidadePrestador(usuario);
  return tipo ? { ...privacidade, solicitacaoId: null, OR: [
    { manutencaoId: null }, { manutencao: { tipo, contrato: { prestadorId: usuario.prestadorId ?? '' } } },
  ] } : privacidade;
}

avisosRouter.get('/', async (req, res) => {
  const raw = String(req.query.apenasNaoLidas ?? '');
  const apenasNaoLidas = raw === '1' || raw === 'true';
  const limiteBruto = req.query.limite ? Number(req.query.limite) : 10;
  const limite = Number.isFinite(limiteBruto) ? limiteBruto : 10;
  const filtro = escopo(req.usuario!);
  const canal = req.query.canal;
  const filtroCanal = canal === 'recados' ? { tipo: TIPO_AVISO_INTERSETORIAL }
    : canal === 'atualizacoes' ? { tipo: { notIn: [TIPO_AVISO_INTERSETORIAL, 'MENSAGEM_CHAMADO'] } } : undefined;
  res.json(await service.listarAvisos(req.usuario!.sub, apenasNaoLidas, limite,
    filtroCanal ? { AND: [filtro ?? {}, filtroCanal] } : filtro));
});

avisosRouter.post('/ler-todas', async (req, res) => {
  res.json(await service.marcarTodosAvisosLidos(req.usuario!.sub, escopo(req.usuario!)));
});

avisosRouter.post('/:id/ler', async (req, res) => {
  res.json(await service.marcarAvisoLido(req.usuario!.sub, req.params.id, escopo(req.usuario!)));
});
