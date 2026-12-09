import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
(banco ? describe : describe.skip)('Painel Executivo', () => {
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

  it('isola áreas e agrupa a abertura e a aprovação em meses distintos na hora local', async () => {
    const chave = randomUUID();
    const unidade = await prisma.unidade.create({ data: { nome: `Unidade Executiva ${chave}`, tipo: 'UBSF' } });
    const ator = await prisma.usuario.create({ data: {
      nome: 'Gestor de teste', matricula: chave, email: chave + '@example.invalid', perfil: 'OPERADOR',
    } });
    const tipo = await prisma.tipoEquipamento.create({ data: {
      nome: 'Equipamento executivo', codigo: chave, categoria: { create: { nome: 'Categoria ' + chave } },
    } });
    await prisma.equipamento.createMany({ data: [
      { tombamento: chave + '-1', descricao: 'Inventariado', unidadeId: unidade.id, tipoEquipamentoId: tipo.id, estadoConservacao: 'BOM', valorAquisicao: 110.5 },
      { tombamento: chave + '-2', descricao: 'Sem valor', unidadeId: unidade.id, tipoEquipamentoId: tipo.id, estadoConservacao: 'BOM' },
      { tombamento: chave + '-3', descricao: 'Baixado', unidadeId: unidade.id, tipoEquipamentoId: tipo.id, estadoConservacao: 'RUIM', valorAquisicao: 70, status: 'BAIXADO' },
    ] });
    const equipamento = await prisma.equipamento.findUniqueOrThrow({ where: { tombamento: chave + '-1' } });
    const data = {
      unidadeId: unidade.id, solicitanteId: ator.id, descricaoProblema: 'Teste do painel', status: 'CONCLUIDA' as const,
      criadoEm: new Date('2026-11-01T02:59:59Z'), conferidoMedicaoEm: new Date('2026-11-01T03:00:00Z'),
    };
    await prisma.manutencao.createMany({ data: [
      { ...data, tipo: 'CIVIL', valorMedicaoAprovado: 175.85, custoFinal: 201 },
      { ...data, tipo: 'EQUIPAMENTO', equipamentoId: equipamento.id, valorMedicaoAprovado: 75.15 },
      { ...data, tipo: 'CIVIL', status: 'PENDENTE_APROVACAO', valorMedicaoAprovado: null, custoFinal: 500 },
    ] });
    const manutencao = auth('OPERADOR', { tipoConta: 'GESTOR_MANUTENCAO', permissoes: ['MANUTENCAO_CONSULTAR', 'RELATORIOS_VISUALIZAR'] });
    const patrimonio = auth('OPERADOR', { tipoConta: 'GESTOR_PATRIMONIO', permissoes: ['INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR'] });
    const painel = (area: string) => api.get('/painel-executivo').query({ area, fim: '2026-11', meses: '3' });
    expect((await painel('PATRIMONIO').set(manutencao)).status).toBe(403);
    expect((await painel('CIVIL').set(patrimonio)).status).toBe(403);
    expect((await painel('CIVIL').set(auth('UNIDADE'))).status).toBe(403);
    const res = await painel('CIVIL').set(manutencao);
    expect(res.status).toBe(200);
    expect(res.body.movimentos.filter((linha: { unidadeId: string }) => linha.unidadeId === unidade.id)).toEqual(expect.arrayContaining([
      { unidadeId: unidade.id, mes: '2026-10', aberturas: 2, concluidos: 1, pendentes: 1, medicoes: 0, valor: 0 },
      { unidadeId: unidade.id, mes: '2026-11', aberturas: 0, concluidos: 0, pendentes: 0, medicoes: 1, valor: 175.85 },
    ]));

    const listar = (area: string, criterio: string) => api.get('/painel-executivo/chamados')
      .query({ area, criterio, unidadeId: unidade.id, fim: '2026-11', meses: '1' });
    expect((await listar('CIVIL', 'abertura').set(manutencao)).body.total).toBe(0);
    expect((await listar('CIVIL', 'historico').set(manutencao)).body.total).toBe(2);
    expect((await listar('CIVIL', 'aprovacao').set(patrimonio)).status).toBe(403);
    const aprovados = await listar('CIVIL', 'aprovacao').set(manutencao);
    expect(aprovados.body.total).toBe(1);
    const chamado = aprovados.body.chamados[0];
    expect(chamado).toMatchObject({ custoFinal: '201', valorMedicaoAprovado: '175.85' });
    await prisma.linhaRelatorioManutencao.create({ data: {
      manutencaoId: chamado.id, tipo: 'MATERIAL', descricao: 'Conexão PVC', unidadeMedida: 'un',
      quantidade: 2.5, valorUnitario: 10.25, codigoSinapi: 'DEMO-01',
    } });
    const detalhes = (area: string, unidadeId: string) => api.get('/painel-executivo/chamados/' + chamado.id)
      .query({ area, unidadeId }).set(manutencao);
    expect((await detalhes('EQUIPAMENTO', unidade.id)).status).toBe(404);
    expect((await detalhes('CIVIL', randomUUID())).status).toBe(404);
    expect((await detalhes('CIVIL', unidade.id)).body).toMatchObject({
      fonte: 'Relatório de Execução',
      linhas: [{ descricao: 'Conexão PVC', codigo: 'DEMO-01', unidade: 'un', quantidade: 2.5, unitario: 10.25, total: 25.63 }],
    });

    const resPatrimonio = await painel('PATRIMONIO').set(patrimonio);
    expect(resPatrimonio.status).toBe(200);
    expect(resPatrimonio.body.inventario).toContainEqual({ unidadeId: unidade.id, bens: 2, comValor: 1, valor: 110.5 });
  });
});
