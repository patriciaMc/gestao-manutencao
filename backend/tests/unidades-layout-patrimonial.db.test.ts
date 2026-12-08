import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Unidades e aprovação patrimonial de alteração de layout', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let operador: ReturnType<typeof auth>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    const gestor = await prisma.usuario.create({ data: {
      nome: 'Operador de teste', email: `${randomUUID()}@example.invalid`, perfil: 'OPERADOR', matricula: randomUUID(),
    } });
    operador = auth('OPERADOR', { sub: gestor.id });
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('salva medidas opcionais por local, preserva a ficha e recusa ambientes de outra unidade', async () => {
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade Civil ' + randomUUID(), tipo: 'UBSF', dadosGestao: { telefone: '4000' } } });
    const outra = await prisma.unidade.create({ data: { nome: 'Outra Unidade ' + randomUUID(), tipo: 'UBSF' } });
    const sala = await prisma.setor.create({ data: { unidadeId: unidade.id, nome: 'Recepção' } });
    const externa = await prisma.setor.create({ data: { unidadeId: outra.id, nome: 'Consultório' } });
    const rota = '/unidades/' + unidade.id + '/gestao';
    const salvar = (fichaCivil: unknown) => api.patch(rota).set(operador).send({ fichaCivil });
    expect((await salvar({ tipo: 'UNIDADE', dados: { areaConstruidaM2: 486.5 } })).status).toBe(200);
    expect((await salvar({ tipo: 'AMBIENTE', id: sala.id, dados: { peDireitoM: 2.8 } })).status).toBe(200);
    expect((await salvar({ tipo: 'AMBIENTE', id: externa.id, dados: { peDireitoM: 3 } })).status).toBe(422);
    expect((await salvar({ tipo: 'UNIDADE', dados: { areaConstruidaM2: -1 } })).status).toBe(422);
    expect((await api.get(rota).set(operador)).body.dadosGestao).toMatchObject({
      telefone: '4000', fichaCivil: { unidade: { areaConstruidaM2: 486.5 }, ambientes: { [sala.id]: { peDireitoM: 2.8 } } },
    });
    expect((await api.get(rota).set(auth('UNIDADE', { unidadeId: unidade.id }))).body.dadosGestao).toEqual({ telefone: '4000' });
    expect((await salvar({ tipo: 'AMBIENTE', id: sala.id, dados: {} })).body.fichaCivil.ambientes[sala.id]).toEqual({});
  });

  it('cadastra subunidade no prédio principal, herda correções e impede ciclos e exclusão da raiz', async () => {
    const chave = randomUUID();
    const principal = await api.post('/unidades').set(operador).send({
      nome: `Unidade ${chave}`, tipo: 'UBSF', distrito: 'Distrito Norte', predio: 'Prédio principal',
    });
    expect(principal.status).toBe(201);
    const subunidade = await api.post('/unidades').set(operador).send({
      nome: `Ambulatório ${chave}`, tipo: 'UBSF', unidadePrincipalId: principal.body.id,
    });
    expect(subunidade.status).toBe(201);
    expect((await api.patch(`/unidades/${principal.body.id}`).set(operador).send({
      unidadePrincipalId: subunidade.body.id,
    })).status).toBe(422);
    expect((await api.delete(`/unidades/${principal.body.id}`).set(operador)).status).toBe(422);
    expect((await api.patch(`/unidades/${principal.body.id}`).set(operador).send({
      distrito: 'Distrito Sul', predio: 'Prédio atualizado',
    })).status).toBe(200);
    const lista = await api.get('/unidades').set(operador);
    expect(lista.body.find((item: { id: string }) => item.id === subunidade.body.id)).toMatchObject({
      distrito: 'Distrito Sul', predio: 'Prédio atualizado', unidadePrincipal: { id: principal.body.id },
    });
  });

  it('compartilha o prédio e mantém a coordenação e o acesso separados por unidade', async () => {
    const chave = randomUUID();
    const predio = { nome: 'CAC', distrito: 'Distrito Norte', endereco: 'Rua de teste, 20' };
    const cadastro = await api.post('/unidades').set(operador).send({
      nome: `Ambulatório ${chave}`, tipo: 'SERVICO_ESPECIAL', novoPredio: predio,
    });
    expect(cadastro.status).toBe(201);
    const predioId = cadastro.body.predioCompartilhadoId;
    const segunda = await api.post('/unidades').set(operador).send({
      nome: `Farmácia ${chave}`, tipo: 'FARMACIA', predioCompartilhadoId: predioId,
    });
    expect(segunda.status).toBe(201);
    expect(segunda.body.unidadePrincipalId).toBeNull();
    expect(segunda.body.predioCompartilhado).toMatchObject({ ...predio, id: predioId });
    const criarConta = (unidadeId: string) => prisma.usuario.create({ data: {
      nome: 'Coordenação de teste', email: `${randomUUID()}@example.invalid`, perfil: 'UNIDADE', tipoConta: 'COORDENACAO',
      unidadeId, matricula: randomUUID(),
    } });
    const primeiraConta = await criarConta(cadastro.body.id);
    const segundaConta = await criarConta(segunda.body.id);
    const definirResponsavel = (unidadeId: string, responsavelId: string) =>
      api.patch(`/unidades/${unidadeId}`).set(operador).send({ responsavelId });

    expect((await definirResponsavel(segunda.body.id, primeiraConta.id)).status).toBe(422);
    expect((await definirResponsavel(cadastro.body.id, primeiraConta.id)).status).toBe(200);
    expect((await definirResponsavel(segunda.body.id, segundaConta.id)).status).toBe(200);
    const autenticacao = auth('UNIDADE', { sub: primeiraConta.id, unidadeId: cadastro.body.id });
    expect((await api.get(`/unidades/${segunda.body.id}/gestao`).set(autenticacao)).status).toBe(403);

    const unidades = await api.get('/unidades').set(operador);
    expect(unidades.body.filter((item: { predioCompartilhadoId?: string }) => item.predioCompartilhadoId === predioId)).toEqual(
      expect.arrayContaining([primeiraConta, segundaConta].map((conta) => expect.objectContaining({
        id: conta.unidadeId, predio: predio.nome, distrito: predio.distrito, endereco: predio.endereco,
        responsavelId: conta.id,
      }))),
    );
  });

  it('exige SEI, valida a unidade e autoriza excedente em transação com o histórico', async () => {
    const chave = randomUUID();
    const unidade = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF' } });
    const outra = await prisma.unidade.create({ data: { nome: `Outra ${chave}`, tipo: 'UBSF' } });
    const pessoa = await prisma.usuario.create({ data: {
      nome: 'Pessoa de teste', email: `${chave}@example.invalid`, perfil: 'UNIDADE', unidadeId: unidade.id, matricula: chave,
    } });
    const item = await prisma.tipoEquipamento.create({ data: {
      nome: 'Item fictício', codigo: chave, categoria: { create: { nome: chave } },
    } });
    const documento = await prisma.documentoGestaoUnidade.create({ data: {
      titulo: 'PBA fictícia', unidadeId: unidade.id, tipo: 'PBA', data: new Date(), formato: 'application/pdf', arquivo: Buffer.from('%PDF-1.4'),
    } });
    await prisma.padraoPbaUnidade.create({ data: {
      unidadeId: unidade.id, documentoId: documento.id,
      itens: { create: { tipoEquipamentoId: item.id, minimo: 1, aprovado: 1 } },
    } });
    const processoSei = '26.0.000123-4';
    const criarLayout = (unidadeId: string) => prisma.registroLayoutProjeto.create({ data: {
      titulo: 'Layout fictício', unidadeId, descricao: 'Para validar o vínculo', processoSei, situacao: 'EM_ESTUDO',
    } });
    const layout = await criarLayout(unidade.id);
    const layoutExterno = await criarLayout(outra.id);
    const solicitante = auth('UNIDADE', { sub: pessoa.id, unidadeId: unidade.id });
    const dados = {
      tipo: 'AMPLIACAO', titulo: 'Item para o novo ambiente', justificativa: 'Alteração de layout',
      ambienteUso: 'ADMINISTRATIVO', impactoAtendimento: 'SEM_IMPACTO',
      itens: [{ tipoEquipamentoId: item.id, quantidade: 1 }],
      layout: { origem: 'PROJETOS', id: layout.id },
    };
    const enviar = (corpo: object) => api.post('/solicitacoes').set(solicitante).send(corpo);
    expect((await enviar(dados)).status).toBe(422);
    expect((await enviar({ ...dados, processoSei: '26.0.000321-4' })).status).toBe(422);
    expect((await enviar({ ...dados, processoSei, layout: { origem: 'PROJETOS', id: layoutExterno.id } })).status).toBe(422);
    const opcoes = await api.get('/solicitacoes/layouts-elegiveis').set(solicitante);
    expect(opcoes.body.map((opcao: { id: string }) => opcao.id)).toEqual([layout.id]);

    const primeiro = await enviar({ ...dados, processoSei });
    const segundo = await enviar({ ...dados, processoSei });
    expect([primeiro.status, segundo.status]).toEqual([201, 201]);
    const ids: string[] = [primeiro.body.ids[0], segundo.body.ids[0]];
    const aprovacao = (id: string) => `/solicitacoes/${id}/aprovar`;
    expect((await api.post(aprovacao(ids[0])).set(solicitante).send({})).status).toBe(403);

    const resultados = await Promise.all(ids.map((id) => api.post(aprovacao(id)).set(operador).send({})));
    expect(resultados.map((resultado) => resultado.status).sort()).toEqual([200, 422]);
    const pendenteId = ids[resultados.findIndex((resultado) => resultado.status === 422)];
    const conferencia = await api.get(`/solicitacoes/${pendenteId}/conferencia-layout`).set(operador);
    expect(conferencia.body).toMatchObject({ aprovado: 1, comprometido: 1, projetado: 2, exigeExcecao: true });
    const motivoExcecaoLayout = 'Inclusão autorizada para o novo ambiente.';
    const resposta = await api.post(aprovacao(pendenteId)).set(operador).send({ motivoExcecaoLayout });
    expect(resposta.status).toBe(200);
    expect(resposta.body).toMatchObject({ processoSei, motivoExcecaoLayout });
    expect(await prisma.logAuditoria.count({ where: {
      entidadeId: pendenteId, acao: 'AUTORIZAR_EXCECAO_LAYOUT',
    } })).toBe(1);
    expect((await prisma.quantitativoPba.findFirstOrThrow({ where: { unidadeId: unidade.id } })).aprovado).toBe(1);
  });
});
