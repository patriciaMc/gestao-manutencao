import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Medição com preços licitados', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco descartável de teste.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    api = request((await import('../src/app')).criarApp());
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('usa a referência catarinense na data da execução e respeita a opção por orçamento', async () => {
    const chave = randomUUID();
    const empresa = await prisma.prestadorServico.create({ data: { nome: `Empresa fictícia ${chave}` } });
    const contrato = await prisma.contrato.create({ data: {
      prestadorId: empresa.id, numero: chave, objeto: 'Referência anual', regimeMedicao: 'SINAPI_SC_ANUAL',
      vigenciaInicio: new Date('2025-01-01'), vigenciaFim: new Date('2028-12-31'),
    } });
    const criarTabela = (nome: string, origem: 'SINAPI' | 'ORCAMENTO', localidade: string | null, dataBase: string, validaAte: string) =>
      prisma.tabelaPrecoContrato.create({ data: { contratoId: contrato.id, nome, origem, localidade,
        dataBase: new Date(dataBase), validaAte: new Date(validaAte) } });
    const [sc, scSeguinte, , cotacao] = await Promise.all([
      criarTabela('SINAPI SC 2026', 'SINAPI', 'Florianópolis – SC', '2026-01-01', '2026-12-31'),
      criarTabela('SINAPI SC 2027', 'SINAPI', 'Santa Catarina', '2027-01-01', '2027-12-31'),
      criarTabela('SINAPI PR', 'SINAPI', 'Paraná', '2026-06-01', '2027-05-31'),
      criarTabela('Orçamento fictício', 'ORCAMENTO', null, '2025-01-01', '2099-12-31'),
    ]);
    const { tabelasParaChamado } = await import('../src/modules/sinapi/precos');
    expect(await tabelasParaChamado(contrato.id, new Date('2026-11-08T12:00:00Z'))).toEqual([sc.id, cotacao.id]);
    expect(await tabelasParaChamado(contrato.id, new Date('2027-01-05T12:00:00Z'))).toEqual([scSeguinte.id, cotacao.id]);
    await prisma.contrato.update({ where: { id: contrato.id }, data: { regimeMedicao: 'ORCAMENTOS' } });
    expect(await tabelasParaChamado(contrato.id)).toEqual([cotacao.id]);
  });

  it('publica o orçamento aprovado uma vez e aplica a vigência de 90 dias na execução', async () => {
    const chave = randomUUID();
    const empresa = await prisma.prestadorServico.create({ data: { nome: 'Orçamento teste ' + chave } });
    const operador = await prisma.usuario.create({ data: {
      nome: 'Operador de teste', email: chave + '@example.invalid', matricula: chave, perfil: 'OPERADOR',
    } });
    const contrato = await prisma.contrato.create({ data: {
      prestadorId: empresa.id, numero: chave, objeto: 'Manutenção de teste', regimeMedicao: 'ORCAMENTOS',
      vigenciaInicio: new Date('2026-01-01'), vigenciaFim: new Date('2028-01-01'),
    } });
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade fictícia ' + chave, tipo: 'UBSF' } });
    const chamado = await prisma.manutencao.create({ data: {
      titulo: 'Orçamento de teste', descricaoProblema: 'Reparo de teste', tipo: 'CIVIL', solicitanteId: operador.id, unidadeId: unidade.id, contratoId: contrato.id,
    } });
    const pesquisa = await prisma.pesquisaOrcamento.create({ data: {
      manutencaoId: chamado.id, prestadorId: empresa.id, dados: {}, arquivos: [],
      enviadoPor: operador.nome, enviadoPorId: operador.id,
    } });
    const rota = `/orcamentos/${pesquisa.id}/publicar-preco`;
    const corpo = { codigo: 'orc-a', descricao: 'Reparo de teste', unidade: 'UN', preco: 120.91,
      dataPublicacao: '2026-12-08', referenciaSei: 'SEI FICTÍCIO' };
    const admin = auth('OPERADOR', { sub: operador.id });
    expect((await api.post(rota).set(auth('TERCEIRIZADA', { prestadorId: empresa.id })).send(corpo)).status).toBe(403);
    expect((await api.post(rota).set(admin).send(corpo)).status).toBe(422);
    await prisma.pesquisaOrcamento.update({ where: { id: pesquisa.id }, data: { status: 'APROVADO' } });
    const respostas = await Promise.all([api.post(rota).set(admin).send(corpo), api.post(rota).set(admin).send(corpo)]);
    expect(respostas.map(r => r.status).sort()).toEqual([201, 409]);
    const publicada = await prisma.pesquisaOrcamento.findUniqueOrThrow({
      where: { id: pesquisa.id }, include: { tabelaPublicada: { include: { itens: true } } },
    });
    const tabela = publicada.tabelaPublicada!;
    expect(tabela.validaAte.toISOString().slice(0, 10)).toBe('2027-03-07');
    expect(tabela.itens[0].codigo).toBe('ORC-A');
    const { tabelasParaChamado, valoresDoItemCivil } = await import('../src/modules/sinapi/precos');
    const ultimoDia = new Date('2027-03-07T15:00:00Z');
    expect(await tabelasParaChamado(contrato.id, ultimoDia)).toEqual([tabela.id]);
    expect(await tabelasParaChamado(contrato.id, new Date('2027-03-08T15:00:00Z'))).toEqual([]);
    expect((await valoresDoItemCivil(tabela.itens[0].id, contrato.id, 0, null, ultimoDia)).valorUnitario).toBe(120.91);
  });

  it('resolve preço por data de execução, isola o contrato e preserva as emissões e a certificação', async () => {
    const chave = randomUUID();
    const empresa = await prisma.prestadorServico.create({ data: {
      nome: `Empresa fictícia ${chave}`, responsavelMedicao: 'Responsável de teste', creaMedicao: '1234-SC',
    } });
    const operador = await prisma.usuario.create({ data: {
      nome: 'Operador', email: `${chave}@example.invalid`, matricula: chave, perfil: 'OPERADOR',
    } });
    const prestador = await prisma.usuario.create({ data: {
      nome: 'Representante', email: `empresa-${chave}@example.invalid`, matricula: `empresa-${chave}`, perfil: 'TERCEIRIZADA', prestadorId: empresa.id,
    } });
    const a = auth('OPERADOR', { sub: operador.id });
    const b = auth('TERCEIRIZADA', { sub: prestador.id, prestadorId: empresa.id });
    const contrato = await prisma.contrato.create({ data: { prestadorId: empresa.id, numero: chave, objeto: 'Manutenção de equipamentos',
      vigenciaInicio: new Date('2026-01-01'), vigenciaFim: new Date('2099-01-01') } });
    const unidade = await prisma.unidade.create({ data: { nome: `Unidade teste ${chave}`, tipo: 'UBSF' } });
    const servico = await prisma.servicoContrato.create({ data: { nome: `Serviço ${chave}` } });
    const cobertura = await prisma.contratoItem.create({ data: { contratoId: contrato.id, servicoId: servico.id, valor: 1000, modalidade: 'EQUIPAMENTO' } });
    const configuracao = `/contratos/${contrato.id}/configuracao-medicao`;
    expect((await api.patch(configuracao).set(b).send({ regimeMedicao: 'ITENS_LICITADOS' })).status).toBe(403);
    expect((await api.patch(configuracao).set(a).send({ regimeMedicao: 'ITENS_LICITADOS' })).status).toBe(204);
    const tabela = 'codigo;descricao;unidade;quantidade_contratada;valor_unitario;inicio_vigencia;referencia_sei\n'
      + 'ITEM-1;Revisão periódica;UN;12;125,87;2026-01-01;SEI EXEMPLO 1\n'
      + 'ITEM-1;Revisão periódica reajustada;UN;12;150,00;2026-07-01;SEI EXEMPLO 2';
    expect((await api.post(`${configuracao}/itens`).set(a).send({ csv: tabela })).status).toBe(201);
    expect((await api.post(`${configuracao}/itens`).set(a).send({ csv: tabela })).status).toBe(409);
    const cadastro = await api.get(configuracao).set(a);
    expect(cadastro.body.total).toBe(2);

    const execucao = new Date('2026-06-30T15:00:00Z');
    const equipamento = await prisma.equipamento.create({ data: {
      tombamento: chave, descricao: 'Equipamento fictício', estadoConservacao: 'BOM',
      unidade: { connect: { id: unidade.id } },
      tipoEquipamento: { create: { nome: 'Equipamento de teste', codigo: chave,
        categoria: { create: { nome: `Categoria ${chave}` } } } },
    } });
    const chamado = await prisma.manutencao.create({ data: {
      tipo: 'EQUIPAMENTO', unidadeId: unidade.id, contratoId: contrato.id, contratoItemId: cobertura.id, solicitanteId: operador.id,
      equipamentoId: equipamento.id,
      status: 'CONCLUIDA', confirmadoUnidade: true, confirmadoGestor: true, custoFinal: 250, orcamentoValor: 300,
      aguardandoRetornoEm: execucao,
      titulo: 'Revisão com item licitado', descricaoProblema: 'Descrição para análise de recorrência',
      ordemServico: { create: {
        geradaPorId: operador.id, equipe: 'Equipe de teste', escopo: 'Revisão', dataPrevista: execucao, executadaEm: execucao,
        saidaEm: execucao, relatorioExecucao: 'Revisão concluída.', documentos: {
          create: { tipo: 'OS_ASSINADA', enviadoPorId: operador.id, arquivo: '/uploads/laudos/ficticio.pdf' },
        },
      } },
    } });
    const rota = `/medicao-prestador/chamado/${chamado.id}`;
    const consulta = await api.get(`${rota}/itens-licitados`).query({ busca: 'revisão' }).set(b);
    expect(consulta.status).toBe(200);
    expect(consulta.body).toMatchObject([{ codigo: 'ITEM-1', preco: '125.87' }]);
    expect(consulta.body).toHaveLength(1);
    const outro = await prisma.prestadorServico.create({ data: { nome: 'Outro prestador ' + chave } });
    expect((await api.get(`${rota}/itens-licitados`).set(auth('TERCEIRIZADA', { prestadorId: outro.id }))).status).toBe(404);
    const vencimentoPosterior = cadastro.body.revisoes[0].id;
    expect((await api.post(`${rota}/precificar`).set(b).send({ itemSinapiId: vencimentoPosterior, quantidade: 2 })).status).toBe(422);
    const entrada = { itemSinapiId: consulta.body[0].id, quantidade: 2 };
    const preco = await api.post(`${rota}/precificar`).set(b).send(entrada);
    expect(preco.body).toMatchObject({ origem: 'LICITACAO', total: 251.74, quantidadeContratada: 12, referenciaPreco: 'SEI EXEMPLO 1' });

    await prisma.medicaoPrestador.create({ data: {
      prestadorId: empresa.id, numero: '10', documento: { chamados: [{ id: chamado.id, linhas: [preco.body] }] },
    } });
    const emitida = await api.post('/medicao-prestador').set(b).send({ numero: '11', chamadosIds: [chamado.id], itens: [entrada] });
    expect(emitida.status).toBe(200);
    expect(emitida.body.total).toBe(251.74);
    const conferencias = `/manutencoes/${chamado.id}/conferencia-medicao`;
    const consultaMedicao = await api.get(conferencias).set(a);
    expect(consultaMedicao.body.historico).toMatchObject([{ numero: '10', linhas: [{ codigo: 'ITEM-1' }] }]);
    expect((await api.post(`${conferencias}/confirmar-equipamento`).set(a).send({
      medicaoId: consultaMedicao.body.medicaoId, revisaoDocumentos: consultaMedicao.body.revisaoDocumentos,
      justificativa: 'Preço licitado conferido no documento fictício.',
    })).status).toBe(200);
    const aprovado = await prisma.manutencao.findUniqueOrThrow({ where: { id: chamado.id } });
    expect(Number(aprovado.valorMedicaoAprovado)).toBe(251.74);
    expect(Number(aprovado.custoFinal)).toBe(250);
    const dados = {
      medicaoId: consultaMedicao.body.medicaoId, tipoDocumentoFiscal: 'Nota fiscal', documentoFiscal: 'NF-TESTE', dataEmissao: '2026-07-01', referenciaSei: 'SEI TESTE',
      empenhos: [{ notaEmpenho: 'EXEMPLO-1', dotacao: 'DOTAÇÃO TESTE', fonte: 'FONTE TESTE', centavos: 25174 }],
    };
    expect((await api.patch(`${conferencias}/certificacao`).set(b).send(dados)).status).toBe(403);
    expect((await api.patch(`${conferencias}/certificacao`).set(a).send({ ...dados, empenhos: [{ ...dados.empenhos[0], centavos: 800 }] })).status).toBe(422);
    expect((await api.patch(`${conferencias}/certificacao`).set(a).send(dados)).status).toBe(204);
    const gestao = await api.get('/manutencoes/gestao-medicoes?tipo=EQUIPAMENTO').set(a);
    expect(gestao.body).toContainEqual(expect.objectContaining({
      id: chamado.id, centavos: 25174, descricaoProblema: chamado.descricaoProblema, certificacao: dados,
      linhas: [expect.objectContaining({ vigenciaPreco: '2026-01-01', total: 251.74 })],
    }));
    expect((await api.get(`/manutencoes/${chamado.id}`).set(b)).body).not.toHaveProperty('certificacaoMedicao');
  });
});
