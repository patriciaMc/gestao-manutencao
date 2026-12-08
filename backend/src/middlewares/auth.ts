import { AsyncLocalStorage } from 'node:async_hooks';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Perfil } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { exigirModalidadePrestador, modalidadePrestador } from '../lib/escopo-prestador';
import { prisma } from '../lib/prisma';
import { Permissao, permissoesValidas } from '../lib/permissoes';

export interface ImpersonadoPor {
  id: string;
  nome: string;
  perfil: Perfil;
}

export interface AuthPayload {
  sub: string;
  nome: string;
  perfil: Perfil;
  tipoConta?: string | null;
  unidadeId: string | null;
  // Só no perfil TERCEIRIZADA: o prestador de serviço do usuário (sempre vem do token, nunca do corpo/query)
  prestadorId: string | null;
  // Só no perfil OPERADOR: o que ele pode fazer. Vem do token (vale até a sessão expirar); vazio nos demais perfis.
  permissoes: Permissao[];
  // Preenchido quando o Administrador está "entrando como" este usuário; a auditoria grava os dois.
  impersonadoPor: ImpersonadoPor | null;
}

export const contextoPedido = new AsyncLocalStorage<AuthPayload>();

function impersonadoPorDoToken(payload: jwt.JwtPayload): ImpersonadoPor | null {
  const bruto = payload.impersonadoPor;
  if (!bruto || typeof bruto !== 'object') return null;
  const { id, nome, perfil } = bruto as Record<string, unknown>;
  if (typeof id !== 'string' || typeof nome !== 'string' || typeof perfil !== 'string') return null;
  return { id, nome, perfil: perfil as Perfil };
}

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: AuthPayload;
  }
}

// Perfil externo (empresa prestadora): lista de permissão, negado por padrão. Vale em toda rota que usa
// `autenticar`, inclusive as que não restringem perfil, para um endpoint novo nunca ficar aberto por esquecimento.
const ID = '[0-9a-fA-F-]{36}';
const ROTAS_TERCEIRIZADA: Array<[string, RegExp]> = [
  ['GET', /^\/orcamentos$/],
  ['POST', /^\/orcamentos$/],
  ['GET', new RegExp(`^/orcamentos/${ID}/arquivo/[0-2]$`)],
  ['GET', /^\/planejador$/],
  ['POST', /^\/planejador$/],
  ['PATCH', new RegExp(`^/planejador/${ID}$`)],
  ['DELETE', new RegExp(`^/planejador/${ID}$`)],
  ['GET', /^\/auth\/me$/],
  // "Entrar como" vale para qualquer perfil, inclusive para voltar à conta original
  ['GET', /^\/auth\/impersonaveis$/],
  ['POST', new RegExp(`^/auth/impersonar/${ID}$`)],
  ['GET', /^\/manutencoes$/],
  ['GET', new RegExp(`^/manutencoes/${ID}$`)],
  ['GET', new RegExp(`^/manutencoes/${ID}/(historico|trajetoria)$`)],
  ['POST', new RegExp(`^/manutencoes/${ID}/(orcamento|registrar-retorno|relatorio|gerar-os|preparar-os|documentos|cotacoes|solicitar-reencaminhamento)$`)],
  ['DELETE', new RegExp(`^/manutencoes/${ID}/relatorio/${ID}$`)],
  // Fotos do chamado civil e documentos da OS (a rota confere se o chamado é de um contrato do prestador)
  ['GET', /^\/uploads\/laudos\/[0-9a-f-]{36}\.pdf$/],
  ['GET', /^\/uploads\/solicitacoes\/[0-9a-f-]{36}\.(jpg|png|webp)$/],
  ['GET', new RegExp(`^/manutencoes/${ID}/mensagens(?:-prestador)?(?:/eventos)?$`)],
  ['POST', new RegExp(`^/manutencoes/${ID}/mensagens(?:-prestador)?(?:/lida)?$`)],
  ['GET', /^\/conversas(\/nao-lidas)?$/],
  ['GET', /^\/conversas\/buscar-chamado$/],
  ['GET', /^\/contratos$/],
  ['GET', new RegExp(`^/contratos/${ID}/(financeiro|periodos-medicao)$`)],
  // Tabela SINAPI: o prestador escolhe nela os serviços e materiais do orçamento
  ['GET', new RegExp(`^/medicao-prestador(?:/${ID})?$`)],
  ['POST', /^\/medicao-prestador$/],
  ['GET', new RegExp(`^/medicao-prestador/${ID}/pdf-assinado$`)],
  ['POST', new RegExp(`^/medicao-prestador/${ID}/pdf-assinado$`)],
  ['GET', /^\/medicao-prestador\/perfil$/],
  ['PATCH', /^\/medicao-prestador\/perfil$/],
  ['GET', /^\/medicao-prestador\/catalogo\/equipamentos$/],
  ['POST', /^\/medicao-prestador\/catalogo\/equipamentos$/],
  ['PATCH', new RegExp(`^/medicao-prestador/chamado/${ID}/relatorio$`)],
  ['POST', new RegExp(`^/medicao-prestador/chamado/${ID}/precificar$`)],
  ['GET', new RegExp(`^/medicao-prestador/chamado/${ID}/itens-licitados$`)],
  ['GET', /^\/sinapi$/],
  ['GET', /^\/sinapi\/favoritos$/],
  ['PUT', /^\/sinapi\/favoritos$/],
  ['DELETE', /^\/sinapi\/favoritos$/],
  // Home: pendências/riscos e atualizações in-app
  ['GET', /^\/dashboard\/alertas$/],
  ['GET', /^\/avisos$/],
  ['POST', /^\/avisos\/ler-todas$/],
  ['POST', new RegExp(`^/avisos/${ID}/ler$`)],
  // Relatar problema (só o envio; a leitura é do Administrador)
  ['POST', /^\/relatos$/],
  ['GET', /^\/pedidos-acesso$/],
  ['POST', /^\/pedidos-acesso$/],
];

// Ainda não recebeu perfil: só a tela inicial (alertas e atualizações), que o próprio backend
// devolve vazia para quem não tem perfil. Lista de permissão, negado por padrão.
const ROTAS_SEM_ACESSO: Array<[string, RegExp]> = [
  ['GET', /^\/auth\/me$/],
  ['GET', /^\/dashboard\/alertas$/],
  ['GET', /^\/avisos$/],
  ['POST', /^\/avisos\/ler-todas$/],
  ['POST', new RegExp(`^/avisos/${ID}/ler$`)],
  ['GET', /^\/conversas(\/nao-lidas)?$/],
  ['POST', /^\/relatos$/],
  ['GET', /^\/pedidos-acesso$/],
  ['POST', /^\/pedidos-acesso$/],
];

function rotaPermitida(rotas: Array<[string, RegExp]>, metodo: string, caminho: string) {
  const limpo = caminho.split('?')[0].replace(/\/+$/, '') || '/';
  return rotas.some(([m, re]) => m === metodo && re.test(limpo));
}

export function terceirizadaPodeAcessar(metodo: string, caminho: string) {
  return rotaPermitida(ROTAS_TERCEIRIZADA, metodo, caminho);
}

// RF01/RF04/RNF05 — valida o JWT em toda rota protegida
export function autenticar(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AppError('Token de autenticação não informado.', 401);
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    if (typeof payload.sub !== 'string' || !(payload.perfil in Perfil)) throw new Error('token sem identidade');
    req.usuario = {
      sub: String(payload.sub),
      nome: String(payload.nome),
      perfil: payload.perfil as Perfil,
      tipoConta: typeof payload.tipoConta === 'string' ? payload.tipoConta : payload.tipoConta === null ? null : undefined,
      unidadeId: (payload.unidadeId as string | null) ?? null,
      prestadorId: (payload.prestadorId as string | null) ?? null,
      permissoes: payload.perfil === 'OPERADOR' ? permissoesValidas(payload.permissoes) : [],
      impersonadoPor: impersonadoPorDoToken(payload),
    };
  } catch {
    throw new AppError('Sessão expirada ou token inválido. Faça login novamente.', 401);
  }
  if (req.usuario.perfil === 'TERCEIRIZADA' && !terceirizadaPodeAcessar(req.method, req.originalUrl)) {
    throw new AppError('Seu perfil não possui permissão para esta operação.', 403);
  }
  if (req.usuario.perfil === 'SEM_ACESSO' && !rotaPermitida(ROTAS_SEM_ACESSO, req.method, req.originalUrl)) {
    throw new AppError('Seu acesso ainda não foi liberado. Procure o administrador do sistema.', 403);
  }
  // Sessões emitidas antes da inclusão do tipo de conta consultam o cadastro.
  const usuario = req.usuario;
  const prosseguir = () => {
    if (usuario.perfil === 'TERCEIRIZADA') {
      const caminho = req.originalUrl.split('?')[0].replace(/\/+$/, '');
      if (/^\/(orcamentos|sinapi)(?:\/|$)/.test(caminho)) exigirModalidadePrestador(usuario, 'CIVIL');
      if (caminho === '/medicao-prestador/catalogo/equipamentos') exigirModalidadePrestador(usuario, 'EQUIPAMENTO');
      if (modalidadePrestador(usuario) && /^\/auth\/(impersonaveis|impersonar(?:\/|$))/.test(caminho)) {
        throw new AppError('Seu perfil não pode alternar para outra conta.', 403);
      }
    }
    contextoPedido.run(usuario, () => next());
  };
  if ((usuario.perfil === 'OPERADOR' || usuario.perfil === 'TERCEIRIZADA') && usuario.tipoConta === undefined) {
    void prisma.usuario.findUnique({ where: { id: usuario.sub }, select: { tipoConta: true } }).then(atual => {
      usuario.tipoConta = atual?.tipoConta ?? null;
      prosseguir();
    }).catch(next);
    return;
  }
  prosseguir();
}
