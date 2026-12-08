import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;
const rota = '/programacoes-manutencao/reservatorios';

rodar('Ciclos de limpeza de reservatórios no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco descartável.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    api = request((await import('../src/app')).criarApp());
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('recupera o histórico legado, registra o turno, avança o ciclo e preserva um chamado por data', async () => {
    const chave = randomUUID();
    const { id } = await prisma.usuario.create({ data: { nome: 'Triagem de teste', perfil: 'OPERADOR',
      email: chave + '@example.invalid', matricula: chave } });
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade fictícia ' + chave, tipo: 'UBSF',
      dadosGestao: { regrasPorCronograma: { RESERVATORIOS: { dias: [], periodo: 'LIVRE', abastecimento: false } } } } });
    const triagem = auth('OPERADOR', { sub: id, permissoes: ['PLANEJAMENTO_EDITAR'] });
    const outraConta = auth('UNIDADE', { unidadeId: unidade.id });
    const hoje = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()) + 'T00:00:00Z');
    const dia = (distancia: number) => new Date(hoje.getTime() + distancia * 86400000).toISOString().slice(0, 10);
    for (const ano of new Set([dia(2).slice(0, 4), dia(10).slice(0, 4)])) {
      const dias = JSON.stringify([ano + (dia(2).endsWith('07-08') || dia(10).endsWith('07-08') ? '-11-11' : '-07-08')]);
      const chaveFeriados = 'cronogramas.feriados.' + ano;
      await prisma.configuracaoSistema.upsert({ where: { chave: chaveFeriados }, update: { valor: dias }, create: { chave: chaveFeriados, valor: dias } });
    }
    const antigo = await prisma.manutencao.create({ data: {
      unidadeId: unidade.id, solicitanteId: id, tipo: 'CIVIL', titulo: 'Limpeza de teste', descricaoProblema: 'Histórico fictício',
    } });
    await prisma.programacaoManutencao.create({ data: {
      unidadeId: unidade.id, criadoPorId: id, tipo: 'PREVENTIVA', modalidade: 'CIVIL',
      titulo: 'Limpeza de Reservatórios de Água', dataPrevista: new Date(dia(-180)), chamadoPreventivaId: antigo.id,
      observacoes: 'Agendamento: ' + dia(-180).split('-').reverse().join('/') + ' (tarde)',
    } });
    expect((await api.get(rota + '/ciclos').set(outraConta)).status).toBe(403);
    const antes = await api.get(rota + '/ciclos').set(triagem);
    expect(antes.body).toEqual([{ unidadeId: unidade.id,
      atual: { data: dia(-180), periodo: 'TARDE', chamado: expect.objectContaining({ id: antigo.id }) }, anterior: null }]);
    const enviar = (data: string, periodo: string) => api.post(rota + '/lote').set(triagem)
      .send({ itens: [{ unidadeId: unidade.id, data, periodo, glpi: '', anotacao: '' }] });
    const repeticoes = await Promise.all([enviar(dia(2), 'TARDE'), enviar(dia(2), 'TARDE')]);
    expect(repeticoes.map(r => r.status)).toEqual([200, 200]);
    expect(repeticoes[1].body).toEqual(repeticoes[0].body);
    const atual = repeticoes[0].body[0].id;
    expect(await prisma.mensagemChat.count({ where: { manutencaoId: atual } })).toBe(1);
    expect((await enviar(dia(2), 'MANHA')).status).toBe(409);
    expect((await enviar(dia(1), 'TARDE')).status).toBe(409);
    const segundo = await enviar(dia(10), 'MANHA');
    expect(segundo.status).toBe(200);
    const depois = await api.get(rota + '/ciclos').set(triagem);
    expect(depois.body).toEqual([{ unidadeId: unidade.id,
      anterior: { data: dia(2), periodo: 'TARDE', chamado: expect.objectContaining({ id: atual }) },
      atual: { data: dia(10), periodo: 'MANHA', chamado: expect.objectContaining({ id: segundo.body[0].id }) },
    }]);
    expect(await prisma.programacaoManutencao.count({ where: { unidadeId: unidade.id } })).toBe(3);
  });

  it('preserva a data e o período antigos ao iniciar o controle a partir de uma planilha', async () => {
    const chave = randomUUID();
    const autor = await prisma.usuario.create({ data: {
      matricula: chave, perfil: 'OPERADOR', nome: 'Autor de teste', email: `${chave}@example.invalid`,
    } });
    const unidade = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF',
      dadosGestao: { regrasCronograma: { dias: [], periodo: 'MANHA', abastecimento: false } } } });
    const data = new Date(Date.now() + 36 * 86400000).toISOString().slice(0, 10);
    const chaveFeriados = 'cronogramas.feriados.' + data.slice(0, 4);
    const feriados = JSON.stringify([data.slice(0, 4) + (data.endsWith('02-01') ? '-02-02' : '-02-01')]);
    await prisma.configuracaoSistema.upsert({ where: { chave: chaveFeriados }, update: { valor: feriados },
      create: { chave: chaveFeriados, valor: feriados } });
    expect((await api.post(rota + '/lote').set(auth('OPERADOR', { sub: autor.id })).send({
      itens: [{ unidadeId: unidade.id, data, periodo: 'MANHA', glpi: 'DEMO-01', anotacao: '',
        anterior: { data: '2020-01-10', periodo: 'TARDE' } }],
    })).status).toBe(200);
    const resposta = await api.get(rota + '/ciclos').set(auth('OPERADOR', { sub: autor.id }));
    expect(resposta.body).toContainEqual(expect.objectContaining({
      unidadeId: unidade.id, anterior: { data: '2020-01-10', periodo: 'TARDE' },
    }));
  });
});
