import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, TipoManutencao } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;
const modalidades = ['CIVIL', 'EQUIPAMENTO'] as const;
const permissoesFiscal = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_FISCALIZAR'];
type Ausencia = 'medição' | 'OS assinada' | 'relatório de execução';

rodar('Autorização da medição no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let fiscalId: string;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um PostgreSQL descartável com nome sgp_regressao_ e migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    const id = randomUUID();
    fiscalId = (await prisma.usuario.create({ data: {
      nome: 'Fiscal fictício', email: `${id}@example.invalid`, matricula: id, perfil: 'OPERADOR',
      permissoes: permissoesFiscal,
    } })).id;
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  async function preparar(tipo: TipoManutencao, opcoes: {
    ausencia?: Ausencia; divergente?: boolean; saldoInsuficiente?: boolean; paraGerarOS?: boolean;
  } = {}) {
    const id = randomUUID();
    const civil = tipo === 'CIVIL';
    const unidade = await prisma.unidade.create({ data: { nome: `UBS fictícia ${id}`, tipo: 'UBSF' } });
    const prestador = await prisma.prestadorServico.create({ data: { nome: `Empresa fictícia ${id}` } });
    const contrato = await prisma.contrato.create({ data: {
      numero: `Teste-${id}`, objeto: 'Contrato de regressão da medição', prestadorId: prestador.id,
      vigenciaInicio: new Date('2020-01-01'), vigenciaFim: new Date('2099-01-01'),
    } });
    const servico = await prisma.servicoContrato.create({ data: { nome: `Manutenção fictícia ${id}` } });
    const custo = civil ? 30 : 90;
    const valorMedicao = custo + (opcoes.divergente ? 20 : 0);
    const valorItem = opcoes.saldoInsuficiente ? custo + 10 : civil ? 100 : 300;
    const item = await prisma.contratoItem.create({ data: {
      contratoId: contrato.id, servicoId: servico.id, modalidade: tipo, valor: valorItem,
    } });
    const categoriaCivil = civil ? await prisma.categoriaCivil.create({ data: { nome: `Hidráulica ${id}` } }) : null;
    const equipamento = civil ? null : await prisma.equipamento.create({ data: {
      tombamento: id, descricao: 'Maca de teste', unidade: { connect: { id: unidade.id } }, estadoConservacao: 'BOM',
      tipoEquipamento: { create: { nome: 'Maca', codigo: id, categoria: { create: { nome: `Categoria ${id}` } } } },
    } });
    const quando = new Date('2026-12-07T12:00:00Z');
    const chamado = await prisma.manutencao.create({ data: {
      tipo, unidadeId: unidade.id, solicitanteId: fiscalId, titulo: 'Chamado de regressão',
      localAfetado: civil ? 'Recepção' : null, descricaoProblema: 'Reparo fictício',
      categoriaCivilId: categoriaCivil?.id, equipamentoId: equipamento?.id,
      status: opcoes.paraGerarOS ? 'AGUARDANDO_EXECUCAO' : civil ? 'AGUARDANDO_MEDICAO' : 'CONCLUIDA',
      confirmadoUnidade: !opcoes.paraGerarOS, confirmadoGestor: !civil && !opcoes.paraGerarOS,
      contratoId: contrato.id, contratoItemId: item.id, custoFinal: opcoes.paraGerarOS ? undefined : custo,
      orcamentoValor: civil ? undefined : 120,
    } });
    if (!opcoes.paraGerarOS) {
      await prisma.ordemServico.create({ data: {
        manutencaoId: chamado.id, geradaPorId: fiscalId, equipe: 'Equipe de teste',
        dataPrevista: quando, escopo: 'Executar reparo', executadaEm: quando,
        entradaEm: quando, saidaEm: quando, resultado: 'TOTAL',
        relatorioExecucao: opcoes.ausencia === 'relatório de execução' ? '   ' : 'Reparo executado e testado no SGP.',
        documentos: opcoes.ausencia === 'OS assinada' ? undefined : { create: {
          tipo: 'OS_ASSINADA', enviadoPorId: fiscalId, arquivo: `/uploads/laudos/${id}.pdf`,
        } },
      } });
    }
    const medicao = opcoes.paraGerarOS || opcoes.ausencia === 'medição' ? null : await prisma.medicaoPrestador.create({ data: {
      prestadorId: prestador.id, numero: '1',
      documento: { numero: '1', total: valorMedicao, chamados: [{ id: chamado.id, numero: chamado.numero, linhas: [{
        codigo: 'TESTE-01', descricao: 'Reparo verificado', quantidade: 1, unidade: 'UN', unitario: valorMedicao, total: valorMedicao,
      }] }] },
      chamados: { create: { manutencaoId: chamado.id } },
    } });
    return { chamado, prestador, contrato, item, medicao, valorMedicao, custo, valorItem };
  }

  const credencialFiscal = () => auth('OPERADOR', { sub: fiscalId, permissoes: permissoesFiscal });
  async function aprovar(caso: Awaited<ReturnType<typeof preparar>>, justificativa?: string, medicaoId = caso.medicao?.id, revisao?: string) {
    const revisaoDocumentos = revisao ?? (await api.get(`/manutencoes/${caso.chamado.id}/conferencia-medicao`).set(credencialFiscal())).body.revisaoDocumentos;
    const caminho = caso.chamado.tipo === 'CIVIL' ? 'autorizar-medicao' : 'conferencia-medicao/confirmar-equipamento';
    return api.post(`/manutencoes/${caso.chamado.id}/${caminho}`).set(credencialFiscal())
      .send({ medicaoId, revisaoDocumentos, justificativa });
  }

  function decisoes(id: string) {
    return prisma.logAuditoria.findMany({
      where: { entidadeId: id, acao: { in: ['AUTORIZAR_MEDICAO', 'CONFERIR_MEDICAO_EQUIPAMENTO'] } },
    });
  }

  async function saldoDoContrato(caso: Awaited<ReturnType<typeof preparar>>) {
    const resposta = await api.get('/contratos').set(credencialFiscal());
    expect(resposta.status).toBe(200);
    const contrato = resposta.body.find((c: { id: string }) => c.id === caso.contrato.id);
    return contrato.itens.find((i: { id: string }) => i.id === caso.item.id).saldo;
  }

  it('separa Civil e Equipamentos mesmo para usuários da mesma empresa', async () => {
    const civil = await preparar('CIVIL');
    const equipamento = await preparar('EQUIPAMENTO');
    const outraEmpresa = await preparar('EQUIPAMENTO');
    await prisma.contrato.update({ where: { id: equipamento.contrato.id }, data: { prestadorId: civil.prestador.id } });
    // O documento antigo ainda não traz a modalidade. O vínculo com o chamado identifica Equipamentos.
    await prisma.medicaoPrestador.update({ where: { id: equipamento.medicao!.id },
      data: { prestadorId: civil.prestador.id, numero: '2', pdfAssinado: Buffer.from('%PDF-1.4\n% demonstracao\n') } });
    const [contaCivil, contaEquipamento] = await Promise.all(['PRESTADOR_CIVIL', 'PRESTADOR_EQUIPAMENTOS'].map(async tipoConta => {
      const id = randomUUID();
      const usuario = await prisma.usuario.create({ data: {
        nome: tipoConta, tipoConta, perfil: 'TERCEIRIZADA', email: `${id}@example.invalid`, matricula: id,
        prestadorId: civil.prestador.id,
      } });
      return auth('TERCEIRIZADA', { sub: usuario.id, tipoConta, prestadorId: civil.prestador.id });
    }));
    for (const [conta, proprio, outro] of [
      [contaCivil, civil, equipamento], [contaEquipamento, equipamento, civil],
    ] as const) {
      const chamados = await api.get('/manutencoes').set(conta);
      expect(chamados.status).toBe(200);
      expect(chamados.body.map((m: { id: string }) => m.id)).toEqual([proprio.chamado.id]);
      expect((await api.get(`/manutencoes?tipo=${outro.chamado.tipo}`).set(conta)).status).toBe(403);
      expect((await api.get(`/manutencoes/${proprio.chamado.id}`).set(conta)).status).toBe(200);
      expect((await api.get(`/manutencoes/${outro.chamado.id}/mensagens`).set(conta)).status).toBe(403);
      expect((await api.get(`/manutencoes/${outraEmpresa.chamado.id}`).set(conta)).status).toBe(403);
      const contratos = await api.get('/contratos').set(conta);
      expect(contratos.body.map((c: { id: string }) => c.id)).toEqual([proprio.contrato.id]);
      expect((await api.get(`/contratos/${outro.contrato.id}/financeiro`).set(conta)).status).toBe(404);
      const medicoes = await api.get('/medicao-prestador').set(conta);
      expect(medicoes.status).toBe(200);
      expect(medicoes.body.medicoes.map((m: { id: string }) => m.id)).toEqual([proprio.medicao!.id]);
      expect((await api.get(`/medicao-prestador/${proprio.medicao!.id}`).set(conta)).status).toBe(200);
      expect((await api.get(`/medicao-prestador/${outro.medicao!.id}`).set(conta)).status).toBe(404);
      const relatorio = await api.patch(`/medicao-prestador/chamado/${outro.chamado.id}/relatorio`).set(conta)
        .send({ texto: 'Relatório de execução fictício' });
      expect(relatorio.status).toBe(404);
    }
    const rotaPDF = `/medicao-prestador/${equipamento.medicao!.id}/pdf-assinado`;
    expect((await api.get(rotaPDF).set(contaCivil)).status).toBe(404);
    expect((await api.get(rotaPDF).set(contaEquipamento)).status).toBe(200);
    expect((await api.get('/orcamentos').set(contaCivil)).status).toBe(200);
    expect((await api.get('/orcamentos').set(contaEquipamento)).status).toBe(403);
    expect((await api.get('/auth/impersonaveis').set(contaEquipamento)).status).toBe(403);
    expect((await api.get('/sinapi/favoritos').query({ contratoId: civil.contrato.id }).set(contaEquipamento)).status).toBe(403);
    expect((await api.get('/medicao-prestador/catalogo/equipamentos').set(contaCivil)).status).toBe(403);
    const catalogo = await api.get('/medicao-prestador/catalogo/equipamentos').set(contaEquipamento);
    expect(catalogo.status).toBe(200);
    expect(catalogo.body.contratos).toMatchObject([{ id: equipamento.contrato.id }]);

    const misto = await prisma.contratoItem.create({ data: {
      contratoId: civil.contrato.id, servicoId: equipamento.item.servicoId, modalidade: 'EQUIPAMENTO', valor: 20,
    } });
    const contratosMistos = await api.get('/contratos').set(contaEquipamento);
    expect(contratosMistos.body.find((c: { id: string }) => c.id === civil.contrato.id)).toMatchObject({
      valorTotal: null, itens: [{ id: misto.id, modalidade: 'EQUIPAMENTO' }],
    });
    expect((await api.get(`/contratos/${civil.contrato.id}/financeiro`).set(contaEquipamento)).status).toBe(404);
  });

  it.each(modalidades)('gera e persiste OS pelo prestador responsável em %s', async tipo => {
    const caso = await preparar(tipo, { paraGerarOS: true });
    const usuario = await prisma.usuario.create({ data: {
      nome: 'Prestador fictício', perfil: 'TERCEIRIZADA', prestadorId: caso.prestador.id,
      email: `${caso.prestador.id}@example.invalid`, matricula: caso.prestador.id,
    } });
    const r = await api.post(`/manutencoes/${caso.chamado.id}/gerar-os`)
      .set(auth('TERCEIRIZADA', { sub: usuario.id, prestadorId: caso.prestador.id }))
      .send({ equipe: 'Equipe fictícia', dataPrevista: '2026-12-07', escopo: 'Conferir o reparo' });
    const os = await prisma.ordemServico.findUnique({ where: { manutencaoId: caso.chamado.id } });
    expect({ http: r.status, osDoChamado: os?.manutencaoId ?? null })
      .toEqual({ http: 201, osDoChamado: caso.chamado.id });
  });

  it('percorre a OS, o retorno, os documentos e a reemissão de equipamento antes da aprovação', async () => {
    const caso = await preparar('EQUIPAMENTO', { paraGerarOS: true });
    const id = caso.chamado.id;
    const operadorId = randomUUID();
    const responsavel = await prisma.usuario.create({ data: {
      nome: 'Responsável do prestador', perfil: 'TERCEIRIZADA', prestadorId: caso.prestador.id,
      email: `${operadorId}@example.invalid`, matricula: operadorId,
    } });
    const prestador = auth('TERCEIRIZADA', { sub: responsavel.id, prestadorId: caso.prestador.id });
    await prisma.prestadorServico.update({ where: { id: caso.prestador.id }, data: {
      responsavelMedicao: 'Nome fictício', creaMedicao: 'CREA-TESTE',
    } });
    const membroUnidadeId = randomUUID();
    const membroUnidade = await prisma.usuario.create({ data: {
      nome: 'Equipe da unidade fictícia', perfil: 'UNIDADE', unidadeId: caso.chamado.unidadeId,
      email: `${membroUnidadeId}@example.invalid`, matricula: membroUnidadeId,
    } });
    const rota = `/manutencoes/${id}`;
    await prisma.manutencao.update({ where: { id }, data: { status: 'EM_EXECUCAO' } });
    expect((await api.post(`${rota}/registrar-retorno`).set(prestador).send({ custoFinal: 90 })).status).toBe(422);
    expect((await api.post(`${rota}/gerar-os`).set(prestador).send({
      equipe: 'Equipe de teste', dataPrevista: '2026-12-07', escopo: 'Conferir o reparo',
    })).status).toBe(201);
    expect((await api.post(`${rota}/registrar-retorno`).set(prestador).send({ custoFinal: 90 })).status).toBe(200);
    const obterOS = () => prisma.ordemServico.findUniqueOrThrow({ where: { manutencaoId: id } });
    expect((await obterOS()).executadaEm).toBeInstanceOf(Date);
    const anexarOS = () => api.post(`${rota}/documentos`).set(prestador).field('tipo', 'OS_ASSINADA')
      .attach('arquivo', Buffer.from('%PDF-1.4\n% teste\n'), { filename: 'os.pdf', contentType: 'application/pdf' });
    const anexo = await anexarOS();
    expect(anexo.status).toBe(201);
    const caminhoPDF = anexo.body.ordemServico.documentos[0].arquivo as string;
    expect((await api.get(caminhoPDF).set(prestador)).status).toBe(200);
    expect((await api.get(caminhoPDF).set(auth('TERCEIRIZADA', { prestadorId: randomUUID() }))).status).toBe(403);
    const unidade = auth('UNIDADE', { sub: membroUnidade.id, unidadeId: caso.chamado.unidadeId });
    const retornos = await Promise.all([
      api.post(`${rota}/confirmar-retorno`).set(credencialFiscal()).send({}),
      api.post(`${rota}/confirmar-retorno`).set(unidade).send({ estadoPosManutencao: 'BOM' }),
    ]);
    expect(retornos.map(resposta => resposta.status)).toEqual([200, 200]);
    expect((await prisma.manutencao.findUniqueOrThrow({ where: { id } })).status).toBe('CONCLUIDA');
    expect(await prisma.movimentacao.count({ where: { equipamentoId: caso.chamado.equipamentoId, tipo: 'RETORNO_MANUTENCAO' } })).toBe(1);
    const relatorio = 'Reparo efetuado e verificado na unidade.';
    const rotaRelatorio = `/medicao-prestador/chamado/${id}/relatorio`;
    expect((await api.patch(rotaRelatorio).set(prestador).send({ texto: relatorio })).status).toBe(200);
    expect((await obterOS()).relatorioExecucao).toBe(relatorio);
    await prisma.linhaRelatorioManutencao.create({ data: {
      manutencaoId: id, tipo: 'SERVICO', descricao: 'Reparo realizado', quantidade: 1, valorUnitario: 90,
    } });
    expect((await api.post('/medicao-prestador').set(prestador).send({ numero: '1', chamadosIds: [id] })).status).toBe(200);
    const ativa = () => prisma.medicaoPrestadorChamado.findUniqueOrThrow({ where: { manutencaoId: id } });
    const anterior = await ativa();
    expect((await api.post('/medicao-prestador').set(prestador).send({
      numero: '2', medicaoAnteriorId: anterior.medicaoId, chamadosIds: [id],
    })).status).toBe(200);
    expect(await prisma.medicaoPrestador.findUnique({ where: { id: anterior.medicaoId } })).not.toBeNull();
    expect((await aprovar(caso, undefined, anterior.medicaoId)).status).toBe(409);
    const medicaoId = (await ativa()).medicaoId;
    const revisar = () => api.get(`${rota}/conferencia-medicao`).set(credencialFiscal());
    const antes = (await revisar()).body.revisaoDocumentos;
    expect(antes).toMatch(/^[a-f0-9]{64}$/);
    const recusar = `${rota}/documentos/${anexo.body.ordemServico.documentos[0].id}/recusar`;
    expect((await api.post(recusar).set(credencialFiscal()).send({ motivo: 'Rubrica ausente no original.' })).status).toBe(200);
    expect((await aprovar(caso, undefined, (await ativa()).medicaoId)).status).toBe(422);
    expect((await anexarOS()).status).toBe(201);
    expect((await aprovar(caso, undefined, medicaoId, antes)).status).toBe(409);
    const aposAnexo = (await revisar()).body.revisaoDocumentos;
    const corrigido = 'Relatório corrigido antes da conferência.';
    expect((await api.patch(rotaRelatorio).set(prestador).send({ texto: corrigido })).status).toBe(200);
    expect((await aprovar(caso, undefined, medicaoId, aposAnexo)).status).toBe(409);
    expect((await aprovar(caso, undefined, medicaoId)).status).toBe(200);
    expect((await decisoes(id))[0].dadosDepois).toMatchObject({ medicaoId, relatorioExecucao: corrigido });
    expect((await api.patch(rotaRelatorio).set(prestador).send({ texto: 'Tentativa após a conferência.' })).status).toBe(409);
    expect(await saldoDoContrato(caso)).toBe(210);
  });

  it('sinaliza a medição parcialmente conferida e preserva o saldo do legado divergente', async () => {
    const caso = await preparar('EQUIPAMENTO', { divergente: true });
    const outro = await preparar('EQUIPAMENTO', { ausencia: 'medição' });
    await prisma.manutencao.update({ where: { id: outro.chamado.id }, data: {
      contratoId: caso.contrato.id, contratoItemId: caso.item.id,
    } });
    await prisma.medicaoPrestadorChamado.create({ data: { medicaoId: caso.medicao!.id, manutencaoId: outro.chamado.id } });
    await prisma.manutencao.update({ where: { id: caso.chamado.id }, data: { conferidoMedicaoEm: new Date() } });
    const resposta = await api.get('/manutencoes/gestao-medicoes?tipo=EQUIPAMENTO').set(credencialFiscal());
    expect(resposta.status).toBe(200);
    expect(resposta.body.find((linha: { id: string }) => linha.id === caso.chamado.id)).toMatchObject({
      centavos: null, medicao: { id: caso.medicao!.id, parcial: true },
    });
    expect(await saldoDoContrato(caso)).toBe(caso.valorItem - caso.custo - outro.custo);
  });

  it('identifica como parcial um lote com valor aprovado e legado a conciliar', async () => {
    const atual = await preparar('EQUIPAMENTO');
    const legado = await preparar('EQUIPAMENTO', { ausencia: 'medição' });
    const medicao = atual.medicao!;
    const documento = medicao.documento as { chamados: { id: string }[] };
    await prisma.medicaoPrestador.update({ where: { id: medicao.id }, data: {
      documento: { ...documento, chamados: [...documento.chamados, { id: legado.chamado.id, linhas: [{ total: 110 }] }] },
    } });
    await prisma.manutencao.update({ where: { id: legado.chamado.id }, data: {
      contratoId: atual.contrato.id, contratoItemId: atual.item.id, conferidoMedicaoEm: new Date(),
    } });
    await prisma.medicaoPrestadorChamado.create({ data: { medicaoId: medicao.id, manutencaoId: legado.chamado.id } });
    expect((await aprovar(atual)).status).toBe(200);
    const resposta = await api.get('/manutencoes/gestao-medicoes?tipo=EQUIPAMENTO').set(credencialFiscal());
    const lote = resposta.body.filter((linha: { medicao: { id: string } | null }) => linha.medicao?.id === medicao.id);
    expect(lote).toHaveLength(2);
    expect(lote).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: atual.chamado.id, centavos: 9000, medicao: expect.objectContaining({ parcial: true }) }),
      expect.objectContaining({ id: legado.chamado.id, centavos: null, medicao: expect.objectContaining({ parcial: true }) }),
    ]));
  });

  describe.each(modalidades)('%s', tipo => {
    it.each<Ausencia>(['medição', 'OS assinada', 'relatório de execução'])(
      'mantém o chamado sem conferência na ausência de %s', async ausencia => {
        const caso = await preparar(tipo, { ausencia });
        const r = await aprovar(caso);
        const atual = await prisma.manutencao.findUniqueOrThrow({ where: { id: caso.chamado.id } });
        expect({ recusou: [409, 422].includes(r.status), conferido: Boolean(atual.conferidoMedicaoEm), decisoes: (await decisoes(atual.id)).length })
          .toEqual({ recusou: true, conferido: false, decisoes: 0 });
      },
    );

    it('confere o caso completo e registra a decisão uma vez sob aprovação simultânea', async () => {
      const caso = await preparar(tipo);
      const respostas = await Promise.all([aprovar(caso), aprovar(caso)]);
      expect(respostas.some(r => r.status === 200)).toBe(true);
      expect(respostas.every(r => [200, 409, 422].includes(r.status))).toBe(true);
      expect(await decisoes(caso.chamado.id)).toHaveLength(1);
      const atual = await prisma.manutencao.findUniqueOrThrow({ where: { id: caso.chamado.id } });
      expect(atual.conferidoMedicaoPorId).toBe(fiscalId);
      expect(await saldoDoContrato(caso)).toBe(caso.valorItem - caso.valorMedicao);
    });

    it('recusa uma diferença sem justificativa e preserva o saldo anterior', async () => {
      const caso = await preparar(tipo, { divergente: true });
      const r = await aprovar(caso);
      expect({ recusou: [409, 422].includes(r.status), decisoes: (await decisoes(caso.chamado.id)).length, saldo: await saldoDoContrato(caso) })
        .toEqual({ recusou: true, decisoes: 0, saldo: caso.valorItem - caso.custo });
    });

    it('recusa valor acima do saldo, mesmo com justificativa, sem decisão gravada', async () => {
      const caso = await preparar(tipo, { divergente: true, saldoInsuficiente: true });
      const r = await aprovar(caso, 'Itens adicionais comprovados no relatório de execução.');
      expect({ recusou: [409, 422].includes(r.status), decisoes: (await decisoes(caso.chamado.id)).length, saldo: await saldoDoContrato(caso) })
        .toEqual({ recusou: true, decisoes: 0, saldo: caso.valorItem - caso.custo });
    });

    it('recusa a autorização quando a versão indicada já foi substituída', async () => {
      const caso = await preparar(tipo);
      const anterior = await prisma.medicaoPrestador.create({ data: {
        prestadorId: caso.prestador.id,
        numero: 'anterior',
        documento: caso.medicao!.documento as Prisma.InputJsonValue,
      } });
      const r = await aprovar(caso, undefined, anterior.id);
      const atual = await prisma.manutencao.findUniqueOrThrow({ where: { id: caso.chamado.id } });
      expect({ recusou: [409, 422].includes(r.status), conferido: Boolean(atual.conferidoMedicaoEm), decisoes: (await decisoes(atual.id)).length })
        .toEqual({ recusou: true, conferido: false, decisoes: 0 });
    });

    it('faz o valor aprovado da versão justificada coincidir entre evento, contrato e gestão', async () => {
      const caso = await preparar(tipo, { divergente: true });
      const motivo = 'Itens adicionais comprovados no relatório de execução.';
      const respostas = await Promise.all([aprovar(caso, motivo), aprovar(caso, motivo)]);
      expect(respostas.some(r => r.status === 200)).toBe(true);
      expect(respostas.every(r => [200, 409, 422].includes(r.status))).toBe(true);
      const eventos = await decisoes(caso.chamado.id);
      expect(eventos).toHaveLength(1);
      const [evento] = eventos;
      const dados = evento.dadosDepois as Prisma.JsonObject;
      const gestao = await api.get(`/manutencoes/gestao-medicoes?tipo=${tipo}`).set(credencialFiscal());
      expect(gestao.status).toBe(200);
      const linha = gestao.body.find((c: { id: string }) => c.id === caso.chamado.id);
      expect({ autorizado: dados.total, saldo: await saldoDoContrato(caso), centavos: linha.centavos, medicaoId: linha.medicao.id })
        .toEqual({ autorizado: caso.valorMedicao, saldo: caso.valorItem - caso.valorMedicao, centavos: caso.valorMedicao * 100, medicaoId: caso.medicao?.id });
    });
  });
});
