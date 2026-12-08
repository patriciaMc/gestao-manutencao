import { Router } from 'express';
import { setorAdministrativo } from '../../lib/escopo-administrativo';
import { modalidadePrestador } from '../../lib/escopo-prestador';
import { autenticar, type AuthPayload } from '../../middlewares/auth';
import * as service from '../../services/avisos.service';

export const avisosRouter = Router();

avisosRouter.use(autenticar);

function escopo(usuario: AuthPayload) {
  const setor = setorAdministrativo(usuario);
  if (setor) return setor === 'PATRIMONIO' ? { manutencaoId: null } : {
    solicitacaoId: null, OR: [{ manutencaoId: null }, { manutencao: { tipo: setor } }],
  };
  const tipo = modalidadePrestador(usuario);
  return tipo ? { solicitacaoId: null, OR: [
    { manutencaoId: null }, { manutencao: { tipo, contrato: { prestadorId: usuario.prestadorId ?? '' } } },
  ] } : undefined;
}

avisosRouter.get('/', async (req, res) => {
  const raw = String(req.query.apenasNaoLidas ?? '');
  const apenasNaoLidas = raw === '1' || raw === 'true';
  const limiteBruto = req.query.limite ? Number(req.query.limite) : 10;
  const limite = Number.isFinite(limiteBruto) ? limiteBruto : 10;
  res.json(await service.listarAvisos(req.usuario!.sub, apenasNaoLidas, limite, escopo(req.usuario!)));
});

avisosRouter.post('/ler-todas', async (req, res) => {
  res.json(await service.marcarTodosAvisosLidos(req.usuario!.sub, escopo(req.usuario!)));
});

avisosRouter.post('/:id/ler', async (req, res) => {
  res.json(await service.marcarAvisoLido(req.usuario!.sub, req.params.id, escopo(req.usuario!)));
});
