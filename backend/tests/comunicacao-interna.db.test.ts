import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
(banco ? describe : describe.skip)('Central de Comunicação Interna', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco de testes descartável.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
  });
  afterAll(async () => { await prisma?.$disconnect(); });

  async function conta(nome: string, tipoConta: string, permissoes: string[]) {
    const chave = randomUUID();
    const usuario = await prisma.usuario.create({ data: {
      nome, perfil: 'OPERADOR', tipoConta, permissoes, matricula: chave, email: chave + '@example.invalid',
    } });
    return { id: usuario.id, sessao: auth('OPERADOR', { sub: usuario.id, tipoConta, permissoes }) };
  }

  it('compartilha o tópico setorial e restringe conversas privadas, inclusive dentro do mesmo setor', async () => {
    const civil = await conta('Pessoa do Civil', 'TRIAGEM_CIVIL', ['MANUTENCAO_CONSULTAR']);
    const equipamentos = await conta('Pessoa de Equipamentos', 'TRIAGEM_EQUIPAMENTOS', ['MANUTENCAO_CONSULTAR']);
    const patrimonio = await conta('Coordenador Patrimonial', 'TRIAGEM_PATRIMONIO', ['SOLICITACOES_GERENCIAR']);
    const colega = await conta('Outra Pessoa do Patrimônio', 'TRIAGEM_PATRIMONIO', ['SOLICITACOES_GERENCIAR']);
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade para Comunicação', tipo: 'UBSF' } });
    const chamado = await prisma.manutencao.create({ data: { tipo: 'CIVIL', unidadeId: unidade.id, solicitanteId: civil.id,
      descricaoProblema: 'Verificar vazamento', titulo: 'Infiltração', status: 'PENDENTE_APROVACAO' } });

    const grupo = await api.post('/comunicacao').set(civil.sessao).send({
      canal: 'setores', destino: 'PATRIMONIO', assunto: 'Auxílio para atendimento',
      texto: 'Podem confirmar a disponibilidade do item?', referencia: { tipo: 'MAN', codigo: String(chamado.numero) },
    });
    expect(grupo.status).toBe(201);
    const urlGrupo = '/comunicacao/' + grupo.body.id;
    expect((await api.get(urlGrupo).set(equipamentos.sessao)).body.referencia).toMatchObject({
      id: chamado.id, unidade: unidade.nome, status: 'PENDENTE_APROVACAO',
    });
    const alertas = await prisma.avisoUsuario.findMany({ where: { href: { endsWith: grupo.body.id } }, select: { usuarioId: true } });
    expect(alertas.map(a => a.usuarioId).sort()).toEqual([patrimonio.id, colega.id].sort());
    expect((await api.get(urlGrupo).set(auth('UNIDADE'))).status).toBe(403);

    const privada = await api.post('/comunicacao').set(civil.sessao).send({
      canal: 'privadas', pessoas: [patrimonio.id, equipamentos.id], assunto: 'Conversa reservada',
      texto: 'Mensagem somente para os dois responsáveis.',
    });
    expect(privada.status).toBe(201);
    const url = '/comunicacao/' + privada.body.id;
    expect((await api.get(url).set(patrimonio.sessao)).body.pessoas.map((p: { id: string }) => p.id).sort())
      .toEqual([civil.id, patrimonio.id, equipamentos.id].sort());
    expect((await api.get(url).set(colega.sessao)).status).toBe(404);
    expect((await api.get(url + '/mensagens').set(colega.sessao)).status).toBe(404);
    expect((await api.post(url + '/mensagens').set(colega.sessao).send({ texto: 'Mensagem indevida.' })).status).toBe(404);
    expect((await api.get('/comunicacao?canal=privadas').set(colega.sessao)).body.total).toBe(0);
    expect((await api.get('/comunicacao?canal=privadas').set(patrimonio.sessao)).body.total).toBe(1);

    const alertasPrivados = await prisma.avisoUsuario.findMany({ where: { href: { endsWith: privada.body.id } } });
    expect(alertasPrivados.map(a => a.usuarioId).sort()).toEqual([patrimonio.id, equipamentos.id].sort());
    expect(alertasPrivados.every(a => a.titulo === 'Nova mensagem privada')).toBe(true);
    const mensagens = await api.get(url + '/mensagens').set(patrimonio.sessao);
    expect(mensagens.body[0].texto).toBe('Mensagem somente para os dois responsáveis.');
    expect((await api.post(url + '/mensagens/lida').set(patrimonio.sessao).send({ ate: mensagens.body[0].criadoEm })).status).toBe(204);
    const avisoLido = await prisma.avisoUsuario.findFirst({ where: { usuarioId: patrimonio.id, href: { endsWith: privada.body.id } } });
    expect(avisoLido?.lidaEm).not.toBeNull();
    expect((await api.post(url + '/mensagens').set(equipamentos.sessao).send({ texto: 'Recebido.' })).status).toBe(201);
  });
});
