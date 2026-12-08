import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Gestão PDCA e Ringi', () => {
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

  async function pessoa(tipoConta: string, permissoes: string[]) {
    const chave = randomUUID();
    const usuario = await prisma.usuario.create({ data: {
      nome: tipoConta, matricula: chave, email: chave + '@example.invalid', perfil: 'OPERADOR', tipoConta, permissoes,
    } });
    return { id: usuario.id, sessao: auth('OPERADOR', { sub: usuario.id, tipoConta, permissoes }) };
  }

  it('isola os setores, exige três assinaturas e confere a baixa após revalidar alterações', async () => {
    const gerente = await pessoa('GESTOR_PATRIMONIO', [
      'GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR', 'INVENTARIO_GERENCIAR',
    ]);
    const manutencao = await pessoa('GESTOR_MANUTENCAO', ['GOVERNANCA_GERIR']);
    const tecnico = await pessoa('TRIAGEM_PATRIMONIO', ['GOVERNANCA_ATESTAR']);
    const administrativo = await pessoa('ADMINISTRATIVO_PATRIMONIO', ['GOVERNANCA_VALIDAR']);
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade Fictícia PDCA', tipo: 'UBSF' } });
    const tipoEquipamento = await prisma.tipoEquipamento.create({ data: {
      nome: 'Simulador de Bancada', codigo: randomUUID(), categoria: { create: { nome: 'Equipamentos PDCA' } },
    } });
    const bem = await prisma.equipamento.create({ data: {
      tombamento: 'DEMO-PDCA-01', descricao: 'Simulador de Bancada', valorAquisicao: 400,
      unidadeId: unidade.id, tipoEquipamentoId: tipoEquipamento.id, estadoConservacao: 'RUIM',
    } });
    const baixa = () => api.post('/equipamentos/' + bem.id + '/baixa').set(gerente.sessao).send({ motivo: 'OUTRO', observacao: 'Inservível.' });
    expect((await api.get('/governanca').set(gerente.sessao)).body.setores).toEqual(['PATRIMONIO']);
    expect((await api.get('/governanca?setor=PATRIMONIO').set(manutencao.sessao)).status).toBe(403);
    expect((await api.get('/governanca').set(auth('UNIDADE'))).status).toBe(403);
    expect((await api.patch('/governanca/politica').set(gerente.sessao).send({ setor: 'PATRIMONIO', obrigatoria: true })).status).toBe(200);
    expect((await baixa()).status).toBe(409);

    const iniciado = await api.post('/governanca').set(gerente.sessao).send({
      setor: 'PATRIMONIO', tipo: 'BAIXA', referencia: bem.tombamento,
      plano: 'Avaliar a baixa do simulador.', indicador: 'Bens inservíveis', meta: 'Retirar uma unidade', prazo: '2026-12-22',
    });
    expect(iniciado.status).toBe(201);
    const caso = '/governanca/' + iniciado.body.id;
    expect((await api.get(caso).set(manutencao.sessao)).status).toBe(403);
    const assinar = (pessoa: typeof gerente, acao: string, revisao: number) =>
      api.post(caso + '/eventos').set(pessoa.sessao).send({ acao, revisao, texto: 'Evidência registrada no cenário de teste.' });
    expect((await assinar(tecnico, 'DIAGNOSTICO', 1)).status).toBe(200);
    expect((await assinar(gerente, 'ATESTAR', 2)).status).toBe(200);
    expect((await assinar(gerente, 'VALIDAR', 3)).status).toBe(409);
    expect((await assinar(administrativo, 'VALIDAR', 2)).status).toBe(409);
    expect((await assinar(administrativo, 'VALIDAR', 3)).status).toBe(200);
    expect((await assinar(gerente, 'AUTORIZAR', 4)).status).toBe(409);
    expect((await assinar(gerente, 'DEVOLVER', 4)).status).toBe(200);
    expect((await assinar(tecnico, 'ATESTAR', 5)).status).toBe(200);
    expect((await assinar(administrativo, 'VALIDAR', 6)).status).toBe(200);
    expect((await assinar(gerente, 'AUTORIZAR', 7)).status).toBe(200);
    await prisma.equipamento.update({ where: { id: bem.id }, data: { valorAquisicao: 450 } });
    expect((await baixa()).status).toBe(409);
    expect((await assinar(gerente, 'REABRIR', 8)).status).toBe(200);
    expect((await assinar(tecnico, 'ATESTAR', 9)).status).toBe(200);
    expect((await assinar(administrativo, 'VALIDAR', 10)).status).toBe(200);
    expect((await assinar(gerente, 'AUTORIZAR', 11)).status).toBe(200);
    expect((await baixa()).status).toBe(200);
    expect((await assinar(gerente, 'VERIFICAR', 13)).status).toBe(200);
    expect((await assinar(gerente, 'PADRONIZAR', 14)).body.etapa).toBe('CONCLUIDO');

    const detalhe = await api.get(caso).set(gerente.sessao);
    expect(detalhe.body).toMatchObject({ rodada: 3, etapa: 'CONCLUIDO', revisao: 15 });
    expect(detalhe.body).not.toHaveProperty('baseValidada');
    expect(detalhe.body.eventos).toHaveLength(15);
    expect(detalhe.body.eventos.slice(-6).map((e: { acao: string }) => e.acao)).toEqual([
      'ATESTAR', 'VALIDAR', 'AUTORIZAR', 'EXECUTAR', 'VERIFICAR', 'PADRONIZAR',
    ]);
    expect(await prisma.movimentacao.count({ where: { equipamentoId: bem.id, tipo: 'BAIXA' } })).toBe(1);
  });

  it('exige autorização da OS crítica e avança para verificação após o retorno', async () => {
    const gerente = await pessoa('GESTOR_MANUTENCAO', ['GOVERNANCA_GERIR', 'GOVERNANCA_AUTORIZAR']);
    const tecnico = await pessoa('TECNICO', ['GOVERNANCA_ATESTAR']);
    const administrativo = await pessoa('ADMINISTRATIVO_CIVIL', ['GOVERNANCA_VALIDAR']);
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade Fictícia de Manutenção', tipo: 'UBSF' } });
    const empresa = await prisma.prestadorServico.create({ data: { nome: 'Empresa Predial Fictícia', manutencaoPredial: true } });
    const contrato = await prisma.contrato.create({ data: {
      prestadorId: empresa.id, numero: 'PDCA-DEMO', objeto: 'Serviços Prediais Fictícios',
      vigenciaInicio: new Date('2026-01-01'), vigenciaFim: new Date('2099-01-01'),
    } });
    const prestador = await prisma.usuario.create({ data: {
      nome: 'Prestador Fictício', matricula: randomUUID(), email: 'prestador-pdca@example.invalid',
      perfil: 'TERCEIRIZADA', prestadorId: empresa.id,
    } });
    const sessaoPrestador = auth('TERCEIRIZADA', { sub: prestador.id, prestadorId: empresa.id });
    const chamado = await prisma.manutencao.create({ data: {
      unidadeId: unidade.id, solicitanteId: tecnico.id, tipo: 'CIVIL', prioridadeCivil: 'CRITICA',
      descricaoProblema: 'Reparo de alimentação elétrica', contratoId: contrato.id, status: 'AGUARDANDO_EXECUCAO',
    } });
    const emitir = () => api.post('/manutencoes/' + chamado.id + '/gerar-os').set(sessaoPrestador).send({
      equipe: 'Equipe Fictícia', dataPrevista: '2026-12-22', escopo: 'Reparo no ponto de alimentação.',
    });
    expect((await api.patch('/governanca/politica').set(gerente.sessao).send({ setor: 'CIVIL', obrigatoria: true })).status).toBe(200);
    expect((await emitir()).status).toBe(409);
    const criado = await api.post('/governanca').set(gerente.sessao).send({
      setor: 'CIVIL', tipo: 'OS', referencia: String(chamado.numero), plano: 'Revisar o circuito.',
      prazo: '2026-12-22', indicador: 'Horas de indisponibilidade', meta: 'Zero',
    });
    expect(criado.status).toBe(201);
    const caso = '/governanca/' + criado.body.id;
    const assinar = (conta: typeof gerente, acao: string, revisao: number) =>
      api.post(caso + '/eventos').set(conta.sessao).send({ acao, revisao, texto: 'Evidência do teste operacional.' });
    expect((await assinar(tecnico, 'ATESTAR', 1)).status).toBe(200);
    expect((await assinar(administrativo, 'VALIDAR', 2)).status).toBe(200);
    expect((await assinar(gerente, 'AUTORIZAR', 3)).status).toBe(200);
    expect((await emitir()).status).toBe(201);
    expect((await api.get(caso).set(gerente.sessao)).body.etapa).toBe('EXECUTAR');
    expect((await assinar(gerente, 'REABRIR', 5)).status).toBe(409);
    expect((await api.post('/manutencoes/' + chamado.id + '/registrar-retorno').set(sessaoPrestador).send({
      entradaEm: '2026-01-01T12:00:00Z', saidaEm: '2026-01-01T13:00:00Z', resultado: 'TOTAL',
    })).status).toBe(200);
    const detalhe = await api.get(caso).set(gerente.sessao);
    expect(detalhe.body.etapa).toBe('VERIFICAR');
    expect(detalhe.body.eventos.slice(-2).map((e: { acao: string }) => e.acao)).toEqual(['EMITIR_OS', 'EXECUTAR']);
  });
});
