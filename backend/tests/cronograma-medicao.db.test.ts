import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Cronograma de medição no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let prestadorId: string;
  let contratoId: string;
  let usuarioId: string;
  let gestorId: string;
  let unidadeId: string;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    api = request((await import('../src/app')).criarApp());
    const chave = randomUUID();
    ({ id: prestadorId } = await prisma.prestadorServico.create({
      data: { nome: chave, responsavelMedicao: 'Responsável de teste', creaMedicao: 'SC 100' },
    }));
    ({ id: contratoId } = await prisma.contrato.create({
      data: { numero: chave, objeto: 'Contrato fictício', prestadorId,
        vigenciaInicio: new Date('2026-01-01'), vigenciaFim: new Date('2027-12-31') },
    }));
    ({ id: unidadeId } = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF' } }));
    ({ id: usuarioId } = await prisma.usuario.create({
      data: { nome: 'Prestador de teste', matricula: chave, email: `${chave}@example.invalid`, perfil: 'TERCEIRIZADA', prestadorId },
    }));
    ({ id: gestorId } = await prisma.usuario.create({
      data: { nome: 'Gestor de teste', matricula: `g-${chave}`, email: `g-${chave}@example.invalid`, perfil: 'OPERADOR' },
    }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  async function atendimento(executadoEm: string) {
    const chave = randomUUID();
    const execucao = new Date(executadoEm);
    const equipamento = await prisma.equipamento.create({ data: {
      tombamento: chave, descricao: 'Equipamento fictício', estadoConservacao: 'BOM',
      unidade: { connect: { id: unidadeId } },
      tipoEquipamento: { create: { nome: 'Equipamento de teste', codigo: chave, categoria: { create: { nome: chave } } } },
    } });
    return prisma.manutencao.create({ data: {
      titulo: 'Reparo fictício', descricaoProblema: 'Reparo fictício', unidadeId, contratoId,
      solicitanteId: gestorId, equipamentoId: equipamento.id, tipo: 'EQUIPAMENTO', status: 'AGUARDANDO_RETORNO',
      aguardandoRetornoEm: execucao,
      linhasRelatorio: { create: { tipo: 'SERVICO', descricao: 'Troca de peça', quantidade: 1, valorUnitario: 30 } },
      ordemServico: { create: {
        geradaPorId: gestorId, equipe: 'Equipe de teste', escopo: 'Executar reparo', dataPrevista: execucao,
        executadaEm: execucao, saidaEm: execucao, relatorioExecucao: 'Reparo concluído.',
        documentos: { create: { tipo: 'OS_ASSINADA', enviadoPorId: gestorId, arquivo: '/uploads/laudos/teste.pdf' } },
      } },
    } });
  }

  it('permite ajustar o fechamento, aplica o número do período e preserva cada emissão', async () => {
    const rota = `/contratos/${contratoId}/periodos-medicao`;
    const gestor = auth('OPERADOR', { sub: gestorId, permissoes: ['CONTRATOS_GERENCIAR'] });
    const prestador = auth('TERCEIRIZADA', { sub: usuarioId, prestadorId });
    const periodo4 = { competencia: '2026-12', numero: 4, inicio: '2026-11-16', fechamento: '2026-12-16' };
    const periodo5 = { competencia: '2027-01', numero: 5, inicio: '2026-12-17', fechamento: '2027-01-19' };

    expect((await api.put(rota).set(prestador).send(periodo4)).status).toBe(403);
    expect((await api.put(rota).set(gestor).send(periodo4)).status).toBe(200);
    expect((await api.put(rota).set(gestor).send({ ...periodo4, fechamento: '2026-12-17' })).status).toBe(200);
    expect((await api.put(rota).set(gestor).send(periodo5)).status).toBe(409);
    const quarto = await api.put(rota).set(gestor).send(periodo4);
    expect(quarto.status).toBe(200);
    const quinto = await api.put(rota).set(gestor).send(periodo5);
    expect(quinto.status).toBe(200);
    expect((await api.get(rota).set(prestador)).body).toHaveLength(2);
    expect((await api.get(rota).set(auth('TERCEIRIZADA', { prestadorId: randomUUID() }))).status).toBe(404);

    const primeiro = await atendimento('2026-12-15T15:00:00Z');
    const segundo = await atendimento('2026-12-17T02:59:00Z'); // 16/12, 23:59 em São Paulo
    const terceiro = await atendimento('2026-12-17T03:00:00Z'); // 17/12, 00:00 em São Paulo
    const semPeriodo = await atendimento('2027-01-20T15:00:00Z');
    const dados = await api.get('/medicao-prestador?modalidade=EQUIPAMENTO').set(prestador);
    expect(dados.body.chamados.find((c: { id: string }) => c.id === segundo.id).periodo.id).toBe(quarto.body.id);
    expect(dados.body.chamados.find((c: { id: string }) => c.id === terceiro.id).periodo.id).toBe(quinto.body.id);
    expect((await api.post('/medicao-prestador').set(prestador).send({ chamadosIds: [segundo.id, terceiro.id] })).status).toBe(422);
    expect((await api.post('/medicao-prestador').set(prestador).send({ numero: '77', chamadosIds: [semPeriodo.id] })).status).toBe(422);

    const emitir = (id: string) => api.post('/medicao-prestador').set(prestador)
      .send({ periodoId: quarto.body.id, numero: '99', chamadosIds: [id] });
    const respostas = await Promise.all([emitir(primeiro.id), emitir(segundo.id)]);
    for (const resposta of respostas) {
      expect(resposta.status).toBe(200);
      expect(resposta.body.numero).toBe('4');
    }
    expect(respostas.map(r => r.body.emissao).sort()).toEqual([1, 2]);
    expect((await emitir(primeiro.id)).body).toEqual(respostas[0].body);

    const original = await prisma.medicaoPrestadorChamado.findUniqueOrThrow({ where: { manutencaoId: primeiro.id } });
    const refazer = () => api.post('/medicao-prestador').set(prestador)
      .send({ periodoId: quarto.body.id, chamadosIds: [primeiro.id], medicaoAnteriorId: original.medicaoId });
    const nova = await refazer();
    expect(nova.status).toBe(200);
    expect(nova.body).toMatchObject({ numero: '4', emissao: 3, periodo: { competencia: periodo4.competencia, inicio: periodo4.inicio, fechamento: periodo4.fechamento } });
    expect((await refazer()).body).toEqual(nova.body);
    expect(await prisma.medicaoPrestador.count({ where: { periodoId: quarto.body.id } })).toBe(3);
    expect((await api.put(rota).set(gestor).send({ ...periodo4, numero: 9 })).status).toBe(409);
  });
});
