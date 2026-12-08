import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth, fotoTestePng } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Integração operacional no PostgreSQL', () => {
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

  async function pessoa(tipoConta?: string, permissoes: string[] = [], unidadeId?: string) {
    const chave = randomUUID();
    const perfil = unidadeId ? 'UNIDADE' : 'OPERADOR';
    const usuario = await prisma.usuario.create({ data: {
      nome: 'Pessoa fictícia', matricula: chave, email: `${chave}@example.invalid`, perfil, tipoConta, permissoes, unidadeId,
    } });
    return { id: usuario.id, sessao: auth(perfil, { sub: usuario.id, tipoConta, permissoes, unidadeId }) };
  }

  it('preserva o tombamento, avisa os setores e protege as conversas e o planejador', async () => {
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade Integração', tipo: 'UBSF' } });
    const patrimonio = await pessoa('TRIAGEM_PATRIMONIO', ['SOLICITACOES_GERENCIAR', 'INVENTARIO_GERENCIAR']);
    const civil = await pessoa('TRIAGEM_CIVIL', ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR']);
    const equipamentos = await pessoa('TRIAGEM_EQUIPAMENTOS', ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR']);
    const unidadeConta = await pessoa(undefined, [], unidade.id);
    const categoriaCivil = await prisma.categoriaCivil.create({ data: { nome: 'Eletricidade fictícia', ativo: true } });
    const tipo = await prisma.tipoEquipamento.create({ data: { nome: 'Simulador de teste', codigo: randomUUID(),
      categoria: { create: { nome: 'Teste operacional' } } } });
    const bem = await prisma.equipamento.create({ data: {
      tombamento: 'DEMO-BEM-OPERACAO', descricao: 'Simulador de teste', valorAquisicao: 500,
      unidadeId: unidade.id, estadoConservacao: 'BOM', tipoEquipamentoId: tipo.id,
    } });
    const manutencao = await prisma.manutencao.create({ data: {
      descricaoProblema: 'Revisão fictícia', tipo: 'EQUIPAMENTO', equipamentoId: bem.id, unidadeId: unidade.id,
      solicitanteId: equipamentos.id, orcamentoValor: 260,
    } });
    const pedido = await prisma.solicitacao.create({ data: {
      tipo: 'RECOLHA', justificativa: 'Solicitação fictícia', equipamentoId: bem.id, unidadeOrigemId: unidade.id,
    } });
    expect(manutencao.tombamentoReferencia).toBe(bem.tombamento);
    expect(pedido.tombamentoReferencia).toBe(bem.tombamento);

    const rota = '/bens-integrados/' + bem.id;
    const infra = await api.post(rota + '/infraestrutura').set(patrimonio.sessao)
      .field('unidadeId', unidade.id).field('categoriaCivilId', categoriaCivil.id)
      .field('localAfetado', 'Consultório').field('descricao', 'Preparar ponto de energia')
      .attach('fotos', fotoTestePng, { filename: 'sala.png', contentType: 'image/png' });
    expect(infra.status).toBe(201);
    const recado = await api.post(rota + '/recados').set(equipamentos.sessao)
      .send({ destino: 'PATRIMONIO', assunto: 'AVALIAR_BAIXA', texto: 'Avaliar orçamento de R$ 260,00.' });
    expect(recado.status).toBe(201);
    for (const sessao of [patrimonio.sessao, civil.sessao, equipamentos.sessao]) {
      const ficha = await api.get(rota).set(sessao);
      expect(ficha.status).toBe(200);
      expect(ficha.body.manutencoes.map((m: { id: string }) => m.id)).toEqual(expect.arrayContaining([infra.body.id, manutencao.id]));
      expect(ficha.body.solicitacoes[0].id).toBe(pedido.id);
      expect(ficha.body.recados).toHaveLength(2);
    }
    expect((await api.get(rota).set(unidadeConta.sessao)).status).toBe(403);
    expect((await api.get(rota).set(auth('TERCEIRIZADA'))).status).toBe(403);
    const avisos = await api.get('/avisos').set(civil.sessao);
    expect(avisos.body.itens).toMatchObject([{ tipo: 'COMUNICACAO_INTERSETORIAL', href: '/historico-do-bem/' + bem.id }]);
    expect((await api.get('/avisos').set(patrimonio.sessao)).body.itens).toMatchObject([{ titulo: 'Solicitação de avaliação de baixa' }]);
    expect((await api.get('/avisos').set(unidadeConta.sessao)).body.itens).toEqual([]);

    const tarefa = await api.post('/planejador').set(unidadeConta.sessao).send({ titulo: 'Conferir agenda', prazo: '2026-12-09' });
    expect(tarefa.status).toBe(201);
    expect((await api.patch('/planejador/' + tarefa.body.id).set(civil.sessao).send({ estado: 'CONCLUIDA' })).status).toBe(404);
    expect((await api.get('/planejador').set(civil.sessao)).body).toEqual([]);

    const sla = '/monitoramento-sla/' + manutencao.id + '/prazo';
    expect((await api.patch(sla).set(civil.sessao).send({ prazo: '2099-12-08T12:00:00Z' })).status).toBe(403);
    expect((await api.patch(sla).set(equipamentos.sessao).send({ prazo: '2099-12-08T12:00:00Z' })).status).toBe(204);
    expect((await api.get('/monitoramento-sla?tipo=EQUIPAMENTO').set(equipamentos.sessao)).body.itens[0].slaEquipamentoVenceEm)
      .toEqual('2099-12-08T12:00:00.000Z');

    expect((await api.patch('/gestao-bens/' + bem.id + '/emenda').set(patrimonio.sessao).send({
      emendaParlamentar: true, numeroEmenda: 'FICT-1', autorEmenda: 'Autor fictício', processoSeiEmenda: 'FICT-SEI',
    })).status).toBe(200);
    expect((await api.patch('/gestao-bens/' + bem.id + '/depreciacao').set(patrimonio.sessao).send({
      inicioDepreciacao: '2026-12-08', vidaUtilMeses: 48, valorResidual: 100,
    })).status).toBe(200);
    expect((await api.get('/gestao-bens?modulo=emendas').set(patrimonio.sessao)).body.itens[0].controle)
      .toMatchObject({ numeroEmenda: 'FICT-1', vidaUtilMeses: 48 });
  });
});
