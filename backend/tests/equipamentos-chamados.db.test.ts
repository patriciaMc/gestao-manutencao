import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { auth, fotoTestePng } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Localização de equipamentos para abertura de chamado', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('combina setor, categoria e busca dentro da unidade e registra o local do equipamento', async () => {
    const chave = randomUUID();
    const unidade = await prisma.unidade.create({ data: { nome: `UBS ${chave}`, tipo: 'UBSF' } });
    const vizinha = await prisma.unidade.create({ data: { nome: `Outra UBS ${chave}`, tipo: 'UBSF' } });
    const setor = await prisma.setor.create({ data: { nome: 'Expurgo', unidadeId: unidade.id } });
    const tipo = await prisma.tipoEquipamento.create({ data: {
      codigo: chave, nome: 'Autoclave', categoria: { create: { nome: `Esterilização ${chave}`, perguntasChamado: ['O equipamento liga?'] } },
    } });
    const cadastrar = (unidadeId: string, setorId?: string) => prisma.equipamento.create({ data: {
      descricao: 'Autoclave vertical', tombamento: randomUUID(), estadoConservacao: 'BOM', tipoEquipamentoId: tipo.id, unidadeId, setorId,
    } });
    const ativo = await cadastrar(unidade.id, setor.id);
    const semSetor = await cadastrar(unidade.id);
    const externo = await cadastrar(vizinha.id);
    const pessoa = await prisma.usuario.create({ data: {
      nome: 'Pessoa da unidade', email: `${chave}@example.invalid`, perfil: 'UNIDADE', unidadeId: unidade.id, matricula: chave,
    } });
    const conta = auth('UNIDADE', { sub: pessoa.id, unidadeId: unidade.id });
    const buscar = (query: object) => api.get('/equipamentos/para-chamado').query(query).set(conta);

    const lista = await buscar({ unidadeId: vizinha.id, setorId: setor.id, categoriaId: tipo.categoriaId, busca: 'vertical Expurgo' });
    expect(lista.status).toBe(200);
    expect(lista.body).toMatchObject({
      total: 1, semSetor: true, setores: [{ id: setor.id, nome: 'Expurgo' }],
      itens: [{ id: ativo.id, unidade: { id: unidade.id }, setor: { id: setor.id } }],
    });
    expect((await buscar({ setorId: 'sem-setor' })).body.itens).toMatchObject([{ id: semSetor.id }]);
    expect((await api.get(`/equipamentos/para-chamado/${externo.id}`).set(conta)).status).toBe(404);
    const ficha = await api.get(`/equipamentos/para-chamado/${ativo.id}`).set(conta);
    expect(ficha.body.tipoEquipamento.categoria.perguntasChamado).toEqual(['O equipamento liga?']);

    const enviar = (setorEsperadoId: string | null) => api.post('/manutencoes').set(conta)
      .field('equipamentoId', ativo.id).field('unidadeEsperadaId', unidade.id).field('setorEsperadoId', setorEsperadoId ?? '')
      .field('titulo', 'Autoclave com defeito').field('descricaoProblema', 'Não inicia o ciclo de esterilização.')
      .attach('fotos', fotoTestePng, { filename: 'equipamento.png', contentType: 'image/png' });
    expect((await enviar(null)).status).toBe(409);
    const chamado = await enviar(setor.id);
    expect(chamado.status).toBe(201);
    expect(chamado.body.setores).toMatchObject([{ setor: { id: setor.id, nome: 'Expurgo' } }]);
  });

  it('separa abertura, consulta e decisões dos três setores, inclusive em sessão anterior à atualização', async () => {
    const chave = randomUUID();
    const unidade = await prisma.unidade.create({ data: { nome: `Unidade ${chave}`, tipo: 'UBSF' } });
    const tipo = await prisma.tipoEquipamento.create({ data: {
      codigo: chave, nome: 'Bebedouro', categoria: { create: { nome: `Equipamentos ${chave}` } },
    } });
    const equipamento = await prisma.equipamento.create({ data: {
      descricao: 'Bebedouro de teste', tombamento: chave, estadoConservacao: 'BOM', tipoEquipamentoId: tipo.id, unidadeId: unidade.id,
    } });
    const contas = await Promise.all(['TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS', 'TRIAGEM_PATRIMONIO'].map(tipoConta =>
      prisma.usuario.create({ data: {
        nome: tipoConta, perfil: 'OPERADOR', tipoConta, email: `${tipoConta}.${chave}@example.invalid`,
        matricula: `${tipoConta}-${chave}`,
      } })));
    const permissoes = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR', 'MANUTENCAO_ESCREVER', 'SOLICITACOES_GERENCIAR'];
    const [civil, equipamentos, patrimonio] = contas.map(u => auth('OPERADOR', { sub: u.id, tipoConta: u.tipoConta, permissoes }));
    const civilAntigo = { Authorization: 'Bearer ' + jwt.sign({ nome: 'Triagem anterior', perfil: 'OPERADOR', permissoes },
      'segredo-de-teste', { subject: contas[0].id, expiresIn: '30m' }) };
    const predial = await prisma.manutencao.create({ data: {
      tipo: 'CIVIL', unidadeId: unidade.id, solicitanteId: contas[0].id, descricaoProblema: 'Porta emperrada',
    } });
    const aberto = await api.post('/manutencoes').set(equipamentos)
      .field('equipamentoId', equipamento.id).field('unidadeEsperadaId', unidade.id)
      .field('titulo', 'Bebedouro com defeito').field('descricaoProblema', 'Bebedouro não está refrigerando.')
      .attach('fotos', fotoTestePng, { filename: 'equipamento.png', contentType: 'image/png' });
    expect(aberto.status).toBe(201);
    const criado = aberto.body.id as string;
    const consultar = (conta: typeof civil) => api.get('/manutencoes').set(conta).query({ unidadeId: unidade.id });

    expect((await consultar(civil)).body.map((m: { id: string }) => m.id)).toEqual([predial.id]);
    expect((await consultar(civilAntigo)).body.map((m: { id: string }) => m.id)).toEqual([predial.id]);
    expect((await consultar(equipamentos)).body.map((m: { id: string }) => m.id)).toEqual([criado]);
    expect((await api.get('/manutencoes?tipo=EQUIPAMENTO').set(civil)).status).toBe(403);
    expect((await api.get('/manutencoes/' + predial.id).set(equipamentos)).status).toBe(403);
    expect((await api.get('/manutencoes/' + criado + '/mensagens').set(civil)).status).toBe(403);
    expect((await api.get(aberto.body.fotos[0]).set(civil)).status).toBe(403);
    expect((await api.get(aberto.body.fotos[0]).set(equipamentos)).status).toBe(200);
    expect((await api.post('/manutencoes/' + criado + '/negar').set(civil).send({ motivo: 'Fora do setor' })).status).toBe(403);
    expect((await api.post('/manutencoes').set(civil).send({ equipamentoId: equipamento.id })).status).toBe(403);
    expect((await api.post('/manutencoes/civil').set(equipamentos).send({ unidadeId: unidade.id })).status).toBe(403);
    expect((await api.get('/solicitacoes/triagem').set(civil)).status).toBe(403);
    expect((await api.get('/solicitacoes/triagem').set(patrimonio)).status).toBe(200);
    expect((await consultar(patrimonio)).status).toBe(403);
    expect((await consultar(auth('OPERADOR'))).body).toHaveLength(2);
  });

});
