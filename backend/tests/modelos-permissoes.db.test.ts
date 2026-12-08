import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;
const rota = '/usuarios/modelos-permissoes';

rodar('Modelos de permissões no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let administradoraId: string;
  let operadorId: string;
  const chave = randomUUID();
  const nome = `Triagem Técnica ${chave}`;
  const permissoes = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'RELATORIOS_VISUALIZAR'];

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    ({ id: administradoraId } = await prisma.usuario.create({ data: {
      nome: 'Administradora de teste', email: `admin-${chave}@example.invalid`, matricula: `admin-${chave}`,
      perfil: 'OPERADOR', permissoes: ['USUARIOS_ADMINISTRAR'],
    } }));
    ({ id: operadorId } = await prisma.usuario.create({ data: {
      nome: 'Operador de teste', email: `operador-${chave}@example.invalid`, matricula: `operador-${chave}`,
      perfil: 'OPERADOR', permissoes,
    } }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('restringe a gestão e valida o catálogo de permissões', async () => {
    const administradora = auth('OPERADOR', { sub: administradoraId });
    expect((await api.get(rota).set(auth('UNIDADE'))).status).toBe(403);
    expect((await api.get(rota).set(auth('OPERADOR', { sub: operadorId, permissoes }))).status).toBe(403);
    expect((await api.post(rota).set(auth('OPERADOR', { sub: operadorId })).send({ nome, permissoes })).status).toBe(403);
    expect((await api.post(rota).set(administradora).send({ nome, permissoes: [] })).status).toBe(422);
    expect((await api.post(rota).set(administradora).send({ nome, permissoes: ['PERMISSAO_INEXISTENTE'] })).status).toBe(422);
  });

  it('normaliza nomes concorrentes e audita o modelo sem alterar os usuários', async () => {
    const administradora = auth('OPERADOR', { sub: administradoraId });
    const respostas = await Promise.all([
      api.post(rota).set(administradora).send({ nome, permissoes: [...permissoes, permissoes[0]] }),
      api.post(rota).set(administradora).send({ nome: `  triagem   tecnica ${chave}  `, permissoes }),
    ]);
    expect(respostas.map(({ status }) => status).sort()).toEqual([201, 409]);
    const criado = respostas.find(({ status }) => status === 201)!.body;
    expect(criado.permissoes).toEqual(permissoes);

    const permissoesNovas = ['ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR'];
    const atualizado = await api.patch(`${rota}/${criado.id}`).set(administradora)
      .send({ nome: `Relatórios e Atas ${chave}`, permissoes: permissoesNovas });
    expect(atualizado.status).toBe(200);
    const lista = await api.get(rota).set(administradora);
    expect(lista.status).toBe(200);
    expect(lista.body).toContainEqual(atualizado.body);
    expect((await prisma.usuario.findUniqueOrThrow({ where: { id: operadorId } })).permissoes).toEqual(permissoes);

    const historico = await prisma.logAuditoria.findMany({
      where: { entidade: 'modelo_permissoes', entidadeId: criado.id },
    });
    expect(historico).toHaveLength(2);
    expect(historico).toEqual(expect.arrayContaining([
      expect.objectContaining({ acao: 'CRIAR_MODELO_PERMISSOES', usuarioId: administradoraId, dadosDepois: criado }),
      expect.objectContaining({ acao: 'ATUALIZAR_MODELO_PERMISSOES', usuarioId: administradoraId,
        dadosAntes: criado, dadosDepois: atualizado.body }),
    ]));
  });
});
