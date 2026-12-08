import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Triagem patrimonial no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let unidadeId: string;
  let usuarioId: string;
  let tipoEquipamentoId: string;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    const chave = randomUUID();
    ({ id: unidadeId } = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF', distrito: 'Distrito Norte' } }));
    ({ id: usuarioId } = await prisma.usuario.create({
      data: { nome: 'Pessoa de teste', email: `${chave}@example.invalid`, perfil: 'UNIDADE', unidadeId, matricula: chave },
    }));
    ({ id: tipoEquipamentoId } = await prisma.tipoEquipamento.create({
      data: { nome: 'Item fictício', codigo: chave, categoria: { create: { nome: chave } } },
    }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('classifica no servidor, exige comprovante válido e restringe a fila interna', async () => {
    const unidade = auth('UNIDADE', { sub: usuarioId, unidadeId });
    const gestor = auth('OPERADOR');
    const dados = {
      tipo: 'AMPLIACAO', processoSei: '26.0.000123-4', titulo: 'Item de teste', justificativa: 'Ampliação para teste',
      itens: [{ tipoEquipamentoId, quantidade: 1 }],
      ambienteUso: 'ADMINISTRATIVO', impactoAtendimento: 'SEM_IMPACTO',
    };
    const semImpacto = await api.post('/solicitacoes').set(unidade).send({ ...dados, impactoAtendimento: undefined });
    expect(semImpacto.status).toBe(422);
    const semDocumento = await api.post('/solicitacoes').set(unidade).send({ ...dados, exigenciaLegal: true });
    expect(semDocumento.status).toBe(422);
    const falso = await api.post('/solicitacoes').set(unidade)
      .field('dados', JSON.stringify({ ...dados, exigenciaLegal: true }))
      .attach('documento', Buffer.from('Não é PDF'), { filename: 'notificacao.pdf', contentType: 'application/pdf' });
    expect(falso.status).toBe(422);
    expect(await prisma.solicitacao.count({ where: { unidadeOrigemId: unidadeId } })).toBe(0);

    const ordinaria = await api.post('/solicitacoes').set(unidade).send(dados);
    const administracaoParalisada = await api.post('/solicitacoes').set(unidade)
      .send({ ...dados, impactoAtendimento: 'PARALISA' });
    const reducaoAdministrativa = await api.post('/solicitacoes').set(unidade)
      .send({ ...dados, impactoAtendimento: 'REDUZ' });
    const reforma = await api.post('/solicitacoes').set(unidade).send({ ...dados, finalidadePatrimonial: 'REFORMA' });
    const essencial = await api.post('/solicitacoes').set(unidade).send({
      ...dados, ambienteUso: 'REDE_FRIO', impactoAtendimento: 'PARALISA', finalidadePatrimonial: 'REFORMA',
    });
    const legal = await api.post('/solicitacoes').set(unidade)
      .field('dados', JSON.stringify({ ...dados, exigenciaLegal: true, prioridadeTriagem: 3 }))
      .attach('documento', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'notificacao.pdf', contentType: 'application/pdf' });
    for (const resposta of [ordinaria, administracaoParalisada, reducaoAdministrativa, reforma, essencial, legal]) expect(resposta.status).toBe(201);

    expect((await api.get('/solicitacoes/triagem').set(unidade)).status).toBe(403);
    expect((await api.get('/solicitacoes/triagem').set(auth('OPERADOR', { permissoes: [] }))).status).toBe(403);
    const fila = await api.get('/solicitacoes/triagem').set(gestor);
    expect(fila.status).toBe(200);
    expect(fila.body.map((s: { prioridadeTriagem: number }) => s.prioridadeTriagem)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(fila.body.find((item: { id: string }) => item.id === ordinaria.body.ids[0])).toMatchObject({
      prioridadeTriagem: 3, unidadeOrigem: { distrito: 'Distrito Norte' },
    });

    const [id] = legal.body.ids;
    const detalhe = await api.get(`/solicitacoes/${id}`).set(unidade);
    expect(detalhe.body.prioridadeTriagem).toBe(1);
    const listaUnidade = await api.get('/solicitacoes').set(unidade);
    expect(listaUnidade.status).toBe(200);
    expect(listaUnidade.body.map((item: { prioridadeTriagem: number }) => item.prioridadeTriagem).sort())
      .toEqual([1, 1, 2, 2, 3, 3]);
    const outraUnidade = auth('UNIDADE', { unidadeId: randomUUID() });
    expect((await api.get(`/solicitacoes?unidadeOrigemId=${unidadeId}`).set(outraUnidade)).body).toEqual([]);
    expect((await api.get(`/solicitacoes/${id}`).set(outraUnidade)).status).toBe(403);
    expect((await api.get(`/solicitacoes/${id}`).set(auth('UNIDADE'))).status).toBe(403);
    const comprovante = detalhe.body.documentoExigenciaUrl;
    expect((await api.get(comprovante).set(unidade)).status).toBe(200);
    expect((await api.get(comprovante).set(auth('UNIDADE', { unidadeId: 'outra' }))).status).toBe(403);
  });

  it('permite à equipe abrir pedido para unidade cadastrada e valida o catálogo', async () => {
    const chave = randomUUID();
    const destino = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF' } });
    const operador = await prisma.usuario.create({
      data: { nome: 'Operador de teste', email: `${chave}@example.invalid`, perfil: 'OPERADOR', matricula: chave },
    });
    const dados = {
      tipo: 'AMPLIACAO', titulo: 'Pedido para outra unidade', justificativa: 'Ampliação para teste',
      processoSei: '26.0.000123-4', ambienteUso: 'ADMINISTRATIVO', impactoAtendimento: 'SEM_IMPACTO',
      itens: [{ tipoEquipamentoId, quantidade: 1 }], unidadeOrigemId: destino.id,
    };
    const sessaoOperador = auth('OPERADOR', { sub: operador.id });
    const sessaoUnidade = auth('UNIDADE', { sub: usuarioId, unidadeId });
    expect((await api.post('/solicitacoes').set(sessaoUnidade).send(dados)).status).toBe(403);
    expect((await api.post('/solicitacoes').set(sessaoOperador).send({
      ...dados, itens: [{ tipoEquipamentoId: randomUUID(), quantidade: 1 }],
    })).status).toBe(422);
    const pedido = await api.post('/solicitacoes').set(sessaoOperador).send(dados);
    expect(pedido.status).toBe(201);
    const registro = await prisma.solicitacao.findUniqueOrThrow({ where: { id: pedido.body.ids[0] } });
    expect(registro).toMatchObject({ unidadeOrigemId: destino.id, criadoPorId: operador.id });
  });

});
