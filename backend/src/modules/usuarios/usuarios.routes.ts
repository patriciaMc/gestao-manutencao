import { isIP } from 'node:net';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { Perfil, Prisma, TipoManutencao, TipoUnidade } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { autenticar } from '../../middlewares/auth';
import { permitirCom } from '../../middlewares/rbac';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { Permissao, TODAS_PERMISSOES } from '../../lib/permissoes';
import { gerarHashSenha, schemaNovaSenha } from '../auth/senha';
import { confirmarAdministradorNoBanco } from './administrador';

// RF02 — o administrador (Administrador) cadastra usuários
// e atribui perfis. Inclui matrícula funcional (feedback 12/05/2026).
export const usuariosRouter = Router();

usuariosRouter.use(autenticar, permitirCom('USUARIOS_ADMINISTRAR'), confirmarAdministradorNoBanco);

const usuarioSelect = {
  id: true,
  nome: true,
  email: true,
  matricula: true,
  numeroUsuarioPrefeitura: true,
  setorId: true,
  funcao: true,
  usuarioSei: true,
  perfil: true,
  tipoConta: true,
  ipFixo: true,
  ativo: true,
  usuarioTeste: true,
  permissoes: true,
  unidadeId: true,
  unidade: { select: { nome: true } },
  prestadorId: true,
  prestador: { select: { nome: true } },
  criadoEm: true,
};

usuariosRouter.get('/', async (_req, res) => {
  const usuarios = await prisma.usuario.findMany({
    select: usuarioSelect,
    orderBy: { nome: 'asc' },
  });
  res.json(usuarios);
});

const prestadorVinculoSelect = {
  id: true, nome: true, cnpj: true, email: true, telefone: true,
  manutencaoPredial: true, categoriasCivisIds: true, categoriasEquipamentosIds: true,
  contratos: { select: { itens: { select: { modalidade: true } } } },
} satisfies Prisma.PrestadorServicoSelect;

function modalidadesPrestador(prestador: Prisma.PrestadorServicoGetPayload<{ select: typeof prestadorVinculoSelect }>) {
  const modalidades = new Set<TipoManutencao>();
  if (prestador.manutencaoPredial || prestador.categoriasCivisIds.length) modalidades.add(TipoManutencao.CIVIL);
  if (prestador.categoriasEquipamentosIds.length) modalidades.add(TipoManutencao.EQUIPAMENTO);
  for (const contrato of prestador.contratos) {
    for (const { modalidade } of contrato.itens) {
      if (modalidade) modalidades.add(modalidade);
    }
  }
  return [...modalidades];
}

usuariosRouter.get('/prestadores-vinculo', async (_req, res) => {
  const empresas = await prisma.prestadorServico.findMany({ select: prestadorVinculoSelect, orderBy: { nome: 'asc' } });
  res.json(empresas.map(empresa => ({
    id: empresa.id, nome: empresa.nome, cnpj: empresa.cnpj, email: empresa.email, telefone: empresa.telefone,
    modalidades: modalidadesPrestador(empresa),
  })));
});

const permissoesSchema = z.array(z.enum(TODAS_PERMISSOES)).transform((l) => [...new Set(l)]);
const modeloPermissoesSchema = z.object({
  nome: z.string().trim().min(3).max(80).transform(nome => nome.replace(/\s+/g, ' ')),
  permissoes: z.array(z.enum(TODAS_PERMISSOES)).min(1).max(TODAS_PERMISSOES.length),
});
const modeloPermissoesSelect = { id: true, nome: true, permissoes: true, atualizadoEm: true } as const;

usuariosRouter.get('/modelos-permissoes', async (_req, res) => {
  res.json(await prisma.modeloPermissoes.findMany({ select: modeloPermissoesSelect, orderBy: { nome: 'asc' } }));
});

async function salvarModeloPermissoes(req: Request, res: Response) {
  const id = req.params.modeloId ? z.string().uuid().parse(req.params.modeloId) : undefined;
  const { nome, permissoes } = req.body as z.infer<typeof modeloPermissoesSchema>;
  const chave = nome.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const dados = { nome, chave, permissoes: TODAS_PERMISSOES.filter(permissao => permissoes.includes(permissao)) };
  try {
    const modelo = await prisma.$transaction(async tx => {
      if (id) await tx.$queryRaw`SELECT id FROM modelo_permissoes WHERE id = ${id} FOR UPDATE`;
      const anterior = id ? await tx.modeloPermissoes.findUnique({ where: { id }, select: modeloPermissoesSelect }) : null;
      if (id && !anterior) throw new AppError('Modelo de permissões não encontrado.', 404);
      const salvo = id
        ? await tx.modeloPermissoes.update({ where: { id }, data: dados, select: modeloPermissoesSelect })
        : await tx.modeloPermissoes.create({ data: dados, select: modeloPermissoesSelect });
      await registrarAuditoria({
        usuarioId: req.usuario!.sub, entidade: 'modelo_permissoes', entidadeId: salvo.id,
        acao: id ? 'ATUALIZAR_MODELO_PERMISSOES' : 'CRIAR_MODELO_PERMISSOES',
        dadosAntes: anterior, dadosDepois: salvo,
      }, tx);
      return salvo;
    });
    res.status(id ? 200 : 201).json(modelo);
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
      throw new AppError('Já existe um modelo de permissões com esse nome.', 409);
    }
    throw erro;
  }
}

usuariosRouter.post('/modelos-permissoes', validarBody(modeloPermissoesSchema), salvarModeloPermissoes);
usuariosRouter.patch('/modelos-permissoes/:modeloId', validarBody(modeloPermissoesSchema), salvarModeloPermissoes);

const textoFuncional = (max: number) => z.string().trim().min(1).max(max).nullable().optional();
const cadastroFuncional = {
  numeroUsuarioPrefeitura: textoFuncional(80),
  setorId: z.string().uuid().nullable().optional(),
  funcao: textoFuncional(150),
  usuarioSei: textoFuncional(100),
};

function conflitoDeUsuario(erro: unknown): never {
  if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
    throw new AppError('Já existe usuário com este e-mail, matrícula ou número da Prefeitura.', 409);
  }
  throw erro;
}

async function conferirSetorDoUsuario(setorId: string, unidadeId: string | null | undefined) {
  if (!unidadeId || !await prisma.setor.findFirst({ where: { id: setorId, unidadeId, ativo: true }, select: { id: true } })) {
    throw new AppError('Selecione um setor ativo da unidade do usuário.', 422);
  }
}

const tipoContaSchema = z.enum([
  'SAP', 'GESTOR', 'ADMINISTRADOR', 'TECNICO', 'APOIO', 'COORDENACAO',
  'TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS', 'GESTOR_MANUTENCAO',
  'GESTOR_PATRIMONIO', 'TRIAGEM_PATRIMONIO', 'ADMINISTRATIVO', 'DESENVOLVEDOR', 'PROJETOS_PBA',
  'ADMINISTRATIVO_PATRIMONIO', 'ADMINISTRATIVO_CIVIL', 'ADMINISTRATIVO_EQUIPAMENTOS',
  'PRESTADOR_CIVIL', 'PRESTADOR_EQUIPAMENTOS',
]).nullable().optional();

function modalidadeModeloPrestador(tipo: string | null | undefined) {
  if (tipo === 'PRESTADOR_CIVIL') return TipoManutencao.CIVIL;
  if (tipo === 'PRESTADOR_EQUIPAMENTOS') return TipoManutencao.EQUIPAMENTO;
  return null;
}

function conferirTipoConta(perfil: Perfil, tipo: z.infer<typeof tipoContaSchema>) {
  if (!tipo) return;
  let perfilEsperado: Perfil = Perfil.OPERADOR;
  if (tipo === 'APOIO' || tipo === 'COORDENACAO') perfilEsperado = Perfil.UNIDADE;
  if (modalidadeModeloPrestador(tipo)) perfilEsperado = Perfil.TERCEIRIZADA;
  if (perfilEsperado !== perfil) throw new AppError('O tipo de conta não corresponde ao perfil selecionado.', 422);
}

async function conferirVinculoGalpao(unidadeId: string) {
  const galpao = await prisma.unidade.findUnique({ where: { id: unidadeId }, select: { tipo: true, ativo: true } });
  if (galpao?.tipo !== TipoUnidade.GALPAO || !galpao.ativo) {
    throw new AppError('Selecione um galpão ativo para vincular o usuário.', 422);
  }
}

const criarSchema = z.object({
  ...cadastroFuncional,
  tipoConta: tipoContaSchema,
  ipFixo: z.string().trim().max(45).refine(ip => isIP(ip) !== 0, 'Informe um endereço IPv4 ou IPv6 válido.').nullable().optional(),
  // Nome e matrícula têm valores provisórios se forem omitidos no cadastro.
  nome: z.string().min(3).optional(),
  senha: schemaNovaSenha.optional(),
  email: z.string().email().transform((e) => e.trim().toLowerCase()),
  matricula: z.string().trim().min(1).max(100).optional(),
  perfil: z.nativeEnum(Perfil),
  // Só vale para o perfil OPERADOR; nos demais é descartado
  permissoes: permissoesSchema.optional(),
  unidadeId: z.string().uuid().nullable().optional(),
  prestadorId: z.string().uuid().nullable().optional(),
  usuarioTeste: z.boolean().optional(),
});

// Terceirizada representa um prestador de serviço; os demais perfis não têm prestador
async function validarPrestador(perfil: Perfil, prestadorId: string | null | undefined, tipoConta?: string | null) {
  if (perfil === Perfil.TERCEIRIZADA) {
    if (!prestadorId) throw new AppError('Usuários terceirizados devem estar vinculados a um prestador de serviço.', 422);
    const modalidade = modalidadeModeloPrestador(tipoConta);
    const empresa = await prisma.prestadorServico.findUnique({ where: { id: prestadorId }, select: prestadorVinculoSelect });
    if (!empresa) throw new AppError('Prestador de serviço não encontrado.', 422);
    if (modalidade && !modalidadesPrestador(empresa).includes(modalidade)) {
      throw new AppError('Selecione uma empresa com atuação cadastrada na modalidade do modelo.', 422);
    }
  } else if (prestadorId) {
    throw new AppError('Somente usuários terceirizados podem ser vinculados a um prestador de serviço.', 422);
  }
}

async function criarUsuario(req: Request, res: Response) {
  const { email, perfil, unidadeId, prestadorId } = req.body;
  const tipoConta = req.body.tipoConta;
  conferirTipoConta(perfil, tipoConta);
  const permissoes: Permissao[] = perfil === Perfil.OPERADOR ? (req.body.permissoes ?? []) : [];
  const nome: string = req.body.nome ?? email.split('@')[0];
  const matricula: string = req.body.matricula ?? email;
  const jaExiste = await prisma.usuario.findFirst({
    where: { OR: [{ email: { equals: email, mode: 'insensitive' } }, { matricula }] },
  });
  if (jaExiste) {
    throw new AppError('Já existe usuário com este e-mail ou matrícula.', 409);
  }
  if ((perfil === Perfil.UNIDADE || perfil === Perfil.GALPAO) && !unidadeId) {
    throw new AppError('Usuários de unidade ou galpão devem estar vinculados a uma unidade.', 422);
  }
  if (perfil === Perfil.GALPAO) await conferirVinculoGalpao(unidadeId);
  await validarPrestador(perfil, prestadorId, tipoConta);
  const { numeroUsuarioPrefeitura, setorId, funcao, usuarioSei } = req.body;
  if (perfil !== Perfil.TERCEIRIZADA && setorId) await conferirSetorDoUsuario(setorId, unidadeId);
  const usuario = await prisma.usuario.create({
    data: {
      nome,
      email,
      matricula,
      perfil,
      tipoConta,
      ipFixo: req.body.ipFixo,
      permissoes,
      unidadeId: perfil === Perfil.TERCEIRIZADA ? null : unidadeId ?? null,
      prestadorId: prestadorId ?? null,
      usuarioTeste: req.body.usuarioTeste ?? false,
      ...(perfil !== Perfil.TERCEIRIZADA && { numeroUsuarioPrefeitura, setorId, funcao, usuarioSei }),
      ...(req.body.senha !== undefined ? { senhaHash: await gerarHashSenha(req.body.senha) } : {}),
    },
    select: usuarioSelect,
  }).catch(conflitoDeUsuario);
  await registrarAuditoria({
    usuarioId: req.usuario!.sub,
    acao: 'CRIAR_USUARIO',
    entidade: 'usuario',
    entidadeId: usuario.id,
    dadosDepois: usuario,
  });
  res.status(201).json(usuario);
}

usuariosRouter.post('/', validarBody(criarSchema), criarUsuario);

usuariosRouter.get('/prestador/:prestadorId', async (req, res) => {
  const prestadorId = z.string().uuid().parse(req.params.prestadorId);
  res.json(await prisma.usuario.findMany({
    where: { perfil: Perfil.TERCEIRIZADA, prestadorId },
    select: { id: true, nome: true, email: true, ativo: true, perfil: true, tipoConta: true },
    orderBy: { email: 'asc' },
  }));
});

usuariosRouter.post('/prestador/:prestadorId', validarBody(criarSchema.pick({
  nome: true, email: true, senha: true, tipoConta: true,
})), async (req, res) => {
  const prestadorId = z.string().uuid().parse(req.params.prestadorId);
  req.body = { ...req.body, perfil: Perfil.TERCEIRIZADA, prestadorId };
  await criarUsuario(req, res);
});

const atualizarSchema = z.object({
  ...cadastroFuncional,
  tipoConta: tipoContaSchema,
  ipFixo: z.string().trim().max(45).refine(ip => isIP(ip) !== 0, 'Informe um endereço IPv4 ou IPv6 válido.').nullable().optional(),
  nome: z.string().min(3).optional(),
  senha: schemaNovaSenha.optional(),
  perfil: z.nativeEnum(Perfil).optional(),
  permissoes: permissoesSchema.optional(),
  unidadeId: z.string().uuid().nullable().optional(),
  prestadorId: z.string().uuid().nullable().optional(),
  ativo: z.boolean().optional(),
  usuarioTeste: z.boolean().optional(),
});

usuariosRouter.patch('/:id', validarBody(atualizarSchema), async (req, res) => {
  const antes = await prisma.usuario.findUnique({
    where: { id: req.params.id },
    select: usuarioSelect,
  });
  if (!antes) throw new AppError('Usuário não encontrado.', 404);
  const { senha, ...dados } = req.body;

  // Perfil e prestador precisam continuar coerentes depois da edição
  const perfilFinal = (dados.perfil ?? antes.perfil) as Perfil;
  if (dados.tipoConta === undefined && perfilFinal !== antes.perfil) dados.tipoConta = null;
  conferirTipoConta(perfilFinal, dados.tipoConta);
  const unidadeFinal = dados.unidadeId === undefined ? antes.unidadeId : dados.unidadeId;
  if ((perfilFinal === Perfil.UNIDADE || perfilFinal === Perfil.GALPAO) && !unidadeFinal) {
    throw new AppError('Vincule o usuário à unidade correspondente.', 422);
  }
  if (perfilFinal === Perfil.GALPAO && (perfilFinal !== antes.perfil || unidadeFinal !== antes.unidadeId)) {
    await conferirVinculoGalpao(unidadeFinal);
  }
  if ((perfilFinal === Perfil.TERCEIRIZADA) !== (antes.perfil === Perfil.TERCEIRIZADA)) {
    throw new AppError('Uma conta de terceiros deve ser cadastrada no prestador e mantém seu tipo de acesso.', 422);
  }
  if (perfilFinal === Perfil.TERCEIRIZADA) {
    const prestadorFinal = dados.prestadorId === undefined ? antes.prestadorId : dados.prestadorId;
    const tipoFinal = dados.tipoConta === undefined ? antes.tipoConta : dados.tipoConta;
    const alterandoVinculo = prestadorFinal !== antes.prestadorId || tipoFinal !== antes.tipoConta;
    await validarPrestador(perfilFinal, prestadorFinal, alterandoVinculo ? tipoFinal : null);
    dados.unidadeId = null;
    delete dados.numeroUsuarioPrefeitura;
    delete dados.setorId;
    delete dados.funcao;
    delete dados.usuarioSei;
  } else {
    await validarPrestador(perfilFinal, dados.prestadorId);
    if (antes.prestadorId) dados.prestadorId = null;
  }

  // Responsável por unidade não pode ser desativado nem transferido —
  // primeiro é preciso definir outro responsável para a unidade.
  const desativando = dados.ativo === false && antes.ativo !== false;
  const mudandoUnidade = dados.unidadeId !== undefined && dados.unidadeId !== antes.unidadeId;
  if (mudandoUnidade && dados.setorId === undefined) dados.setorId = null;
  if (dados.setorId && (mudandoUnidade || dados.setorId !== antes.setorId)) {
    await conferirSetorDoUsuario(dados.setorId, dados.unidadeId === undefined ? antes.unidadeId : dados.unidadeId);
  }
  if (desativando || mudandoUnidade) {
    const unidadeResponsavel = await prisma.unidade.findFirst({
      where: { responsavelId: req.params.id },
      select: { nome: true },
    });
    if (unidadeResponsavel) {
      throw new AppError(
        `O usuário é responsável pela unidade ${unidadeResponsavel.nome} e não pode ser ${desativando ? 'desativado' : 'transferido de unidade'}. Defina outro responsável para a unidade antes.`,
        422,
      );
    }
  }
  // Permissões só existem para o Operador: ao mudar de perfil elas são zeradas
  if (perfilFinal !== Perfil.OPERADOR) dados.permissoes = [];
  else if (dados.permissoes === undefined && antes.perfil !== Perfil.OPERADOR) dados.permissoes = [];

  // O sistema nunca fica sem um Operador ativo capaz de administrar usuários e permissões
  const eraAdministrador = antes.ativo && antes.perfil === Perfil.OPERADOR && antes.permissoes.includes('USUARIOS_ADMINISTRAR');
  const continuaAdministrador =
    (dados.ativo ?? antes.ativo) &&
    perfilFinal === Perfil.OPERADOR &&
    (dados.permissoes ?? antes.permissoes).includes('USUARIOS_ADMINISTRAR');

  // Conferência e gravação na mesma transação, com os administradores travados: dois pedidos simultâneos
  // (um tirando a permissão de cada um dos dois últimos) esperam um ao outro e o segundo enxerga o resultado do primeiro.
  const senhaHash = senha === undefined ? undefined : await gerarHashSenha(senha);
  const usuario = await prisma.$transaction(async (tx) => {
    if (eraAdministrador && !continuaAdministrador) {
      await tx.$queryRaw`SELECT id FROM usuario WHERE ativo = true AND perfil = 'OPERADOR' AND 'USUARIOS_ADMINISTRAR' = ANY(permissoes) FOR UPDATE`;
      const outros = await tx.usuario.count({
        where: { id: { not: req.params.id }, ativo: true, perfil: Perfil.OPERADOR, permissoes: { has: 'USUARIOS_ADMINISTRAR' } },
      });
      if (outros === 0) {
        throw new AppError(
          'Este é o último operador com a permissão de administrar usuários. Conceda a permissão a outro operador antes de retirá-la, desativá-lo ou mudar o perfil.',
          422,
        );
      }
    }
    const atualizado = await tx.usuario.update({
      where: { id: req.params.id },
      data: { ...dados, ...(senhaHash === undefined ? {} : { senhaHash }) },
      select: usuarioSelect,
    });
    await registrarAuditoria(
      {
        usuarioId: req.usuario!.sub,
        acao: 'ATUALIZAR_USUARIO',
        entidade: 'usuario',
        entidadeId: atualizado.id,
        dadosAntes: antes,
        dadosDepois: { ...atualizado, ...(senhaHash === undefined ? {} : { senhaRedefinida: true }) },
      },
      tx,
    );
    return atualizado;
  }).catch(conflitoDeUsuario);
  res.json(usuario);
});
