import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Códigos SINAPI favoritos por contrato', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco descartável de teste.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    api = request((await import('../src/app')).criarApp());
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('salva sem duplicar, isola empresas e contratos e resolve o código vigente no chamado', async () => {
    const chave = randomUUID();
    const prestador = await prisma.prestadorServico.create({ data: { nome: 'Prestador A ' + chave } });
    const externo = await prisma.prestadorServico.create({ data: { nome: 'Prestador B ' + chave } });
    const inicio = new Date(Date.now() - 86_400_000 * 10);
    const fim = new Date(Date.now() + 86_400_000 * 10);
    const criarContrato = (prestadorId: string, prefixo: string) => prisma.contrato.create({
      data: { prestadorId, numero: prefixo + chave, objeto: 'Manutenção civil', vigenciaInicio: inicio, vigenciaFim: fim },
    });
    const [contrato, outro, estrangeiro] = await Promise.all([
      criarContrato(prestador.id, 'A'), criarContrato(prestador.id, 'B'), criarContrato(externo.id, 'C'),
    ]);
    const tabela = (contratoId: string, origem: 'SINAPI' | 'ORCAMENTO', dataBase = inicio) =>
      prisma.tabelaPrecoContrato.create({ data: { contratoId, nome: origem, origem, dataBase, validaAte: fim } });
    const inserirItem = (tabelaPrecoId: string, descricao: string) => prisma.itemSinapi.create({
      data: { tabelaPrecoId, codigo: '778901', descricao, unidade: 'UN', tipo: 'MATERIAL', preco: '32.40', referencia: '2026-12' },
    });
    const referencia = await tabela(contrato.id, 'SINAPI');
    const item = await inserirItem(referencia.id, 'Adaptador hidráulico');
    const cotado = await inserirItem((await tabela(contrato.id, 'ORCAMENTO')).id, 'Item de orçamento');
    const a = auth('TERCEIRIZADA', { prestadorId: prestador.id });
    const b = auth('TERCEIRIZADA', { prestadorId: externo.id });
    const rota = '/sinapi/favoritos';
    const consulta = await api.get('/sinapi').query({ contratoId: contrato.id, busca: item.codigo, origem: 'SINAPI' }).set(a);
    expect(consulta.status).toBe(200);
    expect(consulta.body).toMatchObject([{ id: item.id }]);
    expect(consulta.body[0]).not.toHaveProperty('preco');
    expect((await api.get('/sinapi').query({ contratoId: contrato.id, busca: item.codigo }).set(b)).status).toBe(404);
    const salvar = (itemId: string, contratoId = contrato.id) => api.put(rota).set(a).send({ itemId, contratoId });
    expect((await salvar(cotado.id)).status).toBe(422);
    expect((await salvar(item.id, outro.id)).status).toBe(422);
    expect((await salvar(item.id, estrangeiro.id)).status).toBe(404);
    const respostas = await Promise.all([salvar(item.id), salvar(item.id)]);
    expect(respostas.map(r => r.status)).toEqual([200, 200]);
    const lista = (conta: ReturnType<typeof auth>, contratoId: string) => api.get(rota).query({ contratoId }).set(conta);
    expect((await lista(a, contrato.id)).body).toEqual([{ codigo: item.codigo, descricao: item.descricao }]);
    expect((await lista(a, outro.id)).body).toEqual([]);
    expect((await lista(b, contrato.id)).status).toBe(404);

    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade ' + chave, tipo: 'UBSF' } });
    const usuario = await prisma.usuario.create({
      data: { nome: 'Operador teste', matricula: chave, email: chave + '@example.invalid', perfil: 'OPERADOR' },
    });
    const chamado = await prisma.manutencao.create({ data: { tipo: 'CIVIL', unidadeId: unidade.id,
      contratoId: contrato.id, solicitanteId: usuario.id, titulo: 'Reparo', descricaoProblema: 'Reparo hidráulico' } });
    await prisma.tabelaPrecoContrato.update({ where: { id: referencia.id }, data: { ativo: false } });
    const nova = await inserirItem((await tabela(contrato.id, 'SINAPI', new Date(Date.now() - 86_400_000))).id, 'Adaptador na tabela atual');
    const noChamado = await api.get('/sinapi').query({ manutencaoId: chamado.id, codigo: item.codigo, origem: 'SINAPI' }).set(a);
    expect(noChamado.status).toBe(200);
    expect(noChamado.body).toMatchObject([{ id: nova.id, descricao: nova.descricao }]);
    expect((await api.delete(rota).query({ contratoId: contrato.id, codigo: item.codigo }).set(b)).status).toBe(404);
    expect((await api.delete(rota).query({ contratoId: contrato.id, codigo: item.codigo }).set(a)).status).toBe(204);
    expect((await lista(a, contrato.id)).body).toEqual([]);
    expect(await prisma.itemSinapi.findUnique({ where: { id: nova.id } })).not.toBeNull();
    expect((await salvar(nova.id)).status).toBe(200);
    await prisma.contrato.update({ where: { id: contrato.id }, data: { prestadorId: externo.id } });
    expect((await lista(a, contrato.id)).status).toBe(404);
    expect((await lista(b, contrato.id)).body).toEqual([]);
  });
});
