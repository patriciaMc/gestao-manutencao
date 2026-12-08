import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Monitoramento de Contratos e Atas no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let autorId: string;
  let contratoId: string;
  let ataId: string;
  let prestadorId: string;
  const dados = { itens: [{ linha: 4, campos: { item: '001', quantidade: '0.25', unitario: '10.01' } }],
    empenhos: [], notas: [], certificacoes: [], observacoes: '' };
  const corpo = { dados, arquivo: 'modelo-ficticio.xlsx', versaoBase: 0, importacao: true };

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco descartável.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    autorId = randomUUID();
    await prisma.usuario.create({ data: {
      id: autorId, nome: 'Administrativo de Teste', perfil: 'OPERADOR', tipoConta: 'ADMINISTRATIVO',
      email: `${autorId}@example.invalid`, matricula: autorId,
    } });
    ({ id: prestadorId } = await prisma.prestadorServico.create({ data: { nome: 'Fornecedor Monitoramento Fictício' } }));
    ({ id: contratoId } = await prisma.contrato.create({ data: { numero: 'CTR-TESTE', objeto: 'Reparo fictício', prestadorId,
      valorTotal: '1500', vigenciaInicio: new Date('2026-01-01T00:00:00Z'), vigenciaFim: new Date('2027-01-01T00:00:00Z') } }));
    ({ id: ataId } = await prisma.ata.create({ data: { numero: 'ATA-TESTE', fornecedor: 'Fornecedor Monitoramento Fictício', prestadorId,
      descricao: 'Materiais fictícios', valorTotal: '900', saldo: '400', vencimento: new Date('2027-01-01T00:00:00Z') } }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  const administrativo = () => auth('OPERADOR', { sub: autorId, permissoes: ['MONITORAMENTO_CONTRATUAL_EDITAR'] });

  it('separa o acesso de consulta da edição do monitoramento', async () => {
    const leitor = auth('OPERADOR', { sub: autorId, permissoes: ['MONITORAMENTO_CONTRATUAL_CONSULTAR'] });
    expect((await api.get('/monitoramento/atas').set(leitor)).status).toBe(200);
    expect((await api.put('/monitoramento/atas/' + ataId).set(leitor).send(corpo)).status).toBe(403);
    expect((await api.get('/monitoramento/contratos').set(leitor)).status).toBe(200);
    expect((await api.put('/monitoramento/contratos/' + contratoId).set(leitor).send(corpo)).status).toBe(403);
    expect((await api.get('/monitoramento/contratos/' + contratoId).set(auth('TERCEIRIZADA', { prestadorId }))).status).toBe(403);
    expect((await api.get('/monitoramento/atas?busca=ATA-TESTE').set(administrativo())).body.registros).toEqual([
      expect.objectContaining({ id: ataId, numero: 'ATA-TESTE', saldoOficial: '400' }),
    ]);
  });

  it('separa contratos e atas por modalidade e mantém a consulta geral', async () => {
    const servico = await prisma.servicoContrato.create({ data: { nome: 'Serviço para teste do filtro' } });
    await prisma.contratoItem.create({ data: { contratoId, servicoId: servico.id, valor: '1500', modalidade: 'CIVIL' } });
    const { id: contratoEquip } = await prisma.contrato.create({ data: {
      numero: 'CTR-TESTE-EQUIP', objeto: 'Equipamentos fictícios', prestadorId, valorTotal: '1000',
      vigenciaInicio: new Date('2026-01-01T00:00:00Z'), vigenciaFim: new Date('2027-01-01T00:00:00Z'),
      itens: { create: { servicoId: servico.id, valor: '1000', modalidade: 'EQUIPAMENTO' } },
    } });
    const { id: ataEquip } = await prisma.ata.create({ data: {
      numero: 'ATA-TESTE-EQUIP', fornecedor: 'Fornecedor Monitoramento Fictício', prestadorId,
      descricao: 'Peças fictícias', valorTotal: '300', saldo: '300',
      vencimento: new Date('2027-01-01T00:00:00Z'), modalidade: 'EQUIPAMENTO',
    } });
    const listar = (tipo: string, filtro?: string) => api.get('/monitoramento/' + tipo)
      .query(filtro ? { modalidade: filtro } : {}).set(administrativo());
    expect((await listar('contratos', 'CIVIL')).body.registros).toEqual([expect.objectContaining({ id: contratoId })]);
    expect((await listar('contratos', 'EQUIPAMENTO')).body.registros).toEqual([expect.objectContaining({ id: contratoEquip })]);
    expect((await listar('atas', 'CIVIL')).body.registros).toEqual([]);
    expect((await listar('atas', 'EQUIPAMENTO')).body.registros).toEqual([expect.objectContaining({ id: ataEquip })]);
    expect((await listar('atas')).body.registros).toEqual([
      expect.objectContaining({ id: ataId }), expect.objectContaining({ id: ataEquip }),
    ]);
    expect((await listar('contratos', 'ERRADA')).status).toBe(422);
  });

  it('grava versões concorrentes sem duplicar importação idêntica nem alterar os saldos do instrumento', async () => {
    const caminho = '/monitoramento/contratos/' + contratoId;
    const enviar = (entrada: typeof corpo) => api.put(caminho).set(administrativo()).send(entrada);
    expect((await enviar({ ...corpo, arquivo: null as never })).status).toBe(422);
    const concorrentes = await Promise.all([
      enviar(corpo), enviar({ ...corpo, dados: { ...dados, observacoes: 'Outra versão.' } }),
    ]);
    expect(concorrentes.map(r => r.status).sort()).toEqual([200, 409]);
    const registro = concorrentes.find(r => r.status === 200)!.body;
    expect((await enviar({ ...corpo, dados: registro.dados })).body.versao).toBe(1);
    expect((await enviar({ ...corpo, importacao: false, versaoBase: 1, dados: { ...dados, observacoes: 'Revisado.' } })).body.versao).toBe(2);
    const primeira = await api.get(caminho + '?versao=1').set(administrativo());
    expect(primeira.body.registro.dados).toEqual(registro.dados);
    expect(primeira.body.registro.autorNome).toBe('Administrativo de Teste');
    expect(primeira.body.historico.map((v: { versao: number }) => v.versao)).toEqual([2, 1]);
    expect(await prisma.contratoMovimento.count({ where: { contratoId } })).toBe(0);
    expect((await prisma.contrato.findUniqueOrThrow({ where: { id: contratoId } })).valorTotal?.toString()).toBe('1500');
    const ata = await api.put('/monitoramento/atas/' + ataId).set(administrativo()).send(corpo);
    expect(ata.body.versao).toBe(1);
    expect((await prisma.ata.findUniqueOrThrow({ where: { id: ataId } })).saldo.toString()).toBe('400');
    expect(await prisma.logAuditoria.count({ where: { usuarioId: autorId, acao: 'SALVAR_MONITORAMENTO' } })).toBe(3);
  });

  it('restringe os perfis administrativos a instrumentos, relatórios e medições do setor', async () => {
    const conta = (setor: string) => auth('OPERADOR', {
      sub: autorId, tipoConta: 'ADMINISTRATIVO_' + setor,
      permissoes: ['ATAS_GERENCIAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR',
        'MONITORAMENTO_CONTRATUAL_EDITAR', 'CONTRATOS_CONSULTAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'RELATORIOS_VISUALIZAR'],
    });
    const civil = conta('CIVIL'), equipamentos = conta('EQUIPAMENTOS'), patrimonio = conta('PATRIMONIO');
    const equip = await prisma.contrato.findUniqueOrThrow({ where: { numero: 'CTR-TESTE-EQUIP' } });
    const ataCivil = await api.post('/atas').set(civil).send({
      numero: 'ATA-TIPO-CIVIL', fornecedor: 'Fornecedor de Teste', descricao: 'Materiais civis',
      valorTotal: 25, vencimento: '2027-01-01',
    });
    expect(ataCivil.status).toBe(201);
    expect(ataCivil.body.modalidade).toBe('CIVIL');
    const listar = (rota: string, credencial: typeof civil) => api.get(rota).set(credencial);
    expect((await listar('/atas', patrimonio)).body).toMatchObject([{ id: ataId, modalidade: null }]);
    expect((await listar('/atas', equipamentos)).body).toMatchObject([{ modalidade: 'EQUIPAMENTO' }]);
    expect((await listar('/monitoramento/atas', civil)).body.registros).toMatchObject([{ id: ataCivil.body.id }]);
    expect((await listar('/monitoramento/atas?modalidade=EQUIPAMENTO', civil)).status).toBe(403);
    expect((await listar('/monitoramento/atas?modalidade=PATRIMONIO', civil)).status).toBe(403);
    const geral = auth('OPERADOR', { sub: autorId, permissoes: ['ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR'] });
    expect((await listar('/monitoramento/atas?modalidade=PATRIMONIO', geral)).body.registros).toMatchObject([{ id: ataId }]);
    expect((await listar('/monitoramento/contratos?modalidade=PATRIMONIO', geral)).status).toBe(422);
    expect((await api.patch('/atas/' + ataCivil.body.id).set(civil).send({ modalidade: 'EQUIPAMENTO' })).status).toBe(403);
    expect((await api.patch('/atas/' + ataId).set(civil).send({ descricao: 'Outro setor' })).status).toBe(404);
    expect((await api.put('/monitoramento/atas/' + ataId).set(civil).send(corpo)).status).toBe(404);
    expect((await api.put('/monitoramento/atas/' + ataCivil.body.id).set(civil).send(corpo)).status).toBe(200);
    expect((await listar('/contratos', civil)).body).toMatchObject([{ id: contratoId }]);
    expect((await listar('/contratos', equipamentos)).body).toMatchObject([{ id: equip.id }]);
    expect((await listar('/contratos', patrimonio)).status).toBe(403);
    expect((await listar('/contratos/' + equip.id + '/financeiro', civil)).status).toBe(404);
    expect((await listar('/monitoramento/contratos/' + contratoId, equipamentos)).status).toBe(404);
    expect((await listar('/manutencoes/gestao-medicoes?tipo=CIVIL', civil)).status).toBe(200);
    expect((await listar('/manutencoes/gestao-medicoes?tipo=CIVIL', equipamentos)).status).toBe(403);
    expect((await listar('/relatorios/manutencoes?tipoManutencao=EQUIPAMENTO', civil)).status).toBe(403);
    expect((await listar('/relatorios/visao-geral', civil)).status).toBe(403);
    const visao = await listar('/relatorios/visao-geral', patrimonio);
    expect(visao.status).toBe(200);
    expect(visao.body).not.toContainEqual(expect.objectContaining({ tipo: 'MANUTENCAO' }));

    await prisma.contratoItem.create({ data: {
      contrato: { connect: { id: contratoId } }, servico: { create: { nome: 'Serviço de equipamentos do contrato misto' } },
      valor: '1000', modalidade: 'EQUIPAMENTO',
    } });
    expect((await listar('/monitoramento/contratos', civil)).body.registros).toEqual([]);
    expect((await listar('/monitoramento/contratos/' + contratoId, administrativo())).status).toBe(200);
  });
});
