import { pedidosAcessoRouter } from './modules/acesso/pedidos-acesso.routes';
import express from 'express';
import 'express-async-errors';
import { comunicacaoRouter } from './modules/operacao/comunicacao.routes';
import { bensIntegradosRouter } from './modules/operacao/bens-integrados.routes';
import { gestaoBensRouter } from './modules/operacao/gestao-bens.routes';
import { planejadorRouter } from './modules/operacao/planejador.routes';
import { monitoramentoSlaRouter } from './modules/operacao/monitoramento-sla.routes';
import { painelExecutivoRouter } from './modules/operacao/painel-executivo.routes';
import { governancaRouter } from './modules/operacao/governanca.routes';
import { orcamentosRouter } from './modules/orcamentos/orcamentos.routes';
import cors from 'cors';
import helmet from 'helmet';
import client from 'prom-client';
import { authRouter } from './modules/auth/auth.routes';
import { usuariosRouter } from './modules/usuarios/usuarios.routes';
import { unidadesRouter } from './modules/unidades/unidades.routes';
import { projetosRouter } from './modules/projetos/projetos.routes';
import { categoriasRouter } from './modules/categorias/categorias.routes';
import { equipamentosRouter } from './modules/equipamentos/equipamentos.routes';
import { manutencoesRouter } from './modules/manutencoes/manutencoes.routes';
import { medicaoPrestadorRouter } from './modules/manutencoes/medicao-prestador.routes';
import { solicitacoesRouter } from './modules/solicitacoes/solicitacoes.routes';
import { atasRouter } from './modules/atas/atas.routes';
import { sinapiRouter } from './modules/sinapi/sinapi.routes';
import { financeiroContratoRouter } from './modules/contratos/financeiro.routes';
import { monitoramentoRouter } from './modules/contratos/monitoramento.routes';
import { contratosRouter } from './modules/contratos/contratos.routes';
import { prestadoresRouter } from './modules/prestadores/prestadores.routes';
import { setoresRouter } from './modules/setores/setores.routes';
import { categoriasCivisRouter } from './modules/categorias-civis/categorias-civis.routes';
import { servicosContratoRouter } from './modules/servicos-contrato/servicos-contrato.routes';
import { estoqueRouter } from './modules/estoque/estoque.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { avisosRouter } from './modules/avisos/avisos.routes';
import { relatoriosRouter } from './modules/relatorios/relatorios.routes';
import { importacaoRouter } from './modules/importacao/importacao.routes';
import { conversasRouter, criarMensagensRouter } from './modules/mensagens/mensagens.routes';
import { relatosRouter } from './modules/relatos/relatos.routes';
import { configuracoesRouter } from './modules/configuracoes/configuracoes.routes';
import { avaliacaoTecnicaRouter } from './modules/avaliacao-tecnica/avaliacao-tecnica.routes';
import { programacoesRouter } from './modules/programacoes/programacoes.routes';
import { tratarErros } from './middlewares/error';
import { prisma } from './lib/prisma';
import { env } from './config/env';
import { TIPOS_DIR } from './lib/uploads';
import { arquivosRouter } from './modules/arquivos/arquivos.routes';

export function criarApp() {
  const app = express();

  // Atrás do Nginx (1 salto): o IP real vem de X-Forwarded-For e alimenta o limite de frequência
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      // Sem origens configuradas: aceita qualquer uma só em desenvolvimento
      origin: env.corsOrigins.length > 0 ? env.corsOrigins : env.nodeEnv !== 'production',
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  // Só as imagens do catálogo de tipos são públicas; anexos e laudos passam por autenticação e autorização
  app.use('/uploads/tipos', express.static(TIPOS_DIR));
  app.use('/uploads', arquivosRouter);

  // Observabilidade (RFC 5.5.4)
  const register = new client.Registry();
  client.collectDefaultMetrics({ register });
  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duração das requisições HTTP',
    labelNames: ['method', 'route', 'status'],
    registers: [register],
  });
  app.use((req, res, next) => {
    const fim = httpDuration.startTimer();
    res.on('finish', () => {
      fim({ method: req.method, route: req.baseUrl + (req.route?.path ?? req.path), status: res.statusCode });
    });
    next();
  });

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'unreachable' });
    }
  });

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.use('/auth', authRouter);
  app.use('/usuarios', usuariosRouter);
  app.use('/unidades', unidadesRouter);
  app.use('/projetos', projetosRouter);
  app.use('/categorias', categoriasRouter);
  app.use('/equipamentos', equipamentosRouter);
  app.use('/comunicacao', comunicacaoRouter);
  app.use('/bens-integrados', bensIntegradosRouter);
  app.use('/gestao-bens', gestaoBensRouter);
  app.use('/planejador', planejadorRouter);
  app.use('/monitoramento-sla', monitoramentoSlaRouter);
  app.use('/governanca', governancaRouter);
  app.use('/painel-executivo', painelExecutivoRouter);
  app.use('/manutencoes', manutencoesRouter);
  app.use('/medicao-prestador', medicaoPrestadorRouter);
  app.use('/orcamentos', orcamentosRouter);
  app.use('/avaliacao-tecnica', avaliacaoTecnicaRouter);
  app.use('/programacoes-manutencao', programacoesRouter);
  app.use('/configuracoes', configuracoesRouter);
  app.use('/relatos', relatosRouter);
  app.use('/conversas', conversasRouter);
  app.use('/pedidos-acesso', pedidosAcessoRouter);
  app.use('/solicitacoes/:id/mensagens', criarMensagensRouter('solicitacao'));
  app.use('/manutencoes/:id/mensagens-prestador', criarMensagensRouter('manutencao', true));
  app.use('/manutencoes/:id/mensagens', criarMensagensRouter('manutencao'));
  app.use('/solicitacoes', solicitacoesRouter);
  app.use('/atas', atasRouter);
  app.use('/contratos', financeiroContratoRouter);
  app.use('/contratos', contratosRouter);
  app.use('/monitoramento', monitoramentoRouter);
  app.use('/sinapi', sinapiRouter);
  app.use('/prestadores', prestadoresRouter);
  app.use('/servicos-contrato', servicosContratoRouter);
  app.use('/setores', setoresRouter);
  app.use('/categorias-civis', categoriasCivisRouter);
  app.use('/estoque', estoqueRouter);
  app.use('/dashboard', dashboardRouter);
  app.use('/avisos', avisosRouter);
  app.use('/relatorios', relatoriosRouter);
  app.use('/importacao', importacaoRouter);

  app.use(tratarErros);

  return app;
}
