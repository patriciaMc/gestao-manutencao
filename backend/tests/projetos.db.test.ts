import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth, fotoTestePng } from './helpers';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;
const pdf = Buffer.from('%PDF-1.4\n%%EOF');

rodar('Projetos e quantitativos no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let unidadeId: string;
  let outraId: string;
  let usuarioId: string;
  let tipoId: string;
  let perifericoId: string;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) {
      throw new Error('Use um banco descartável com as migrações aplicadas.');
    }
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    api = request((await import('../src/app')).criarApp());
    const chave = randomUUID();
    ({ id: unidadeId } = await prisma.unidade.create({ data: { nome: chave, tipo: 'UBSF' } }));
    ({ id: outraId } = await prisma.unidade.create({ data: { nome: `outra-${chave}`, tipo: 'UBSF' } }));
    ({ id: usuarioId } = await prisma.usuario.create({
      data: { nome: 'Projetos de teste', matricula: chave, email: `${chave}@example.invalid`, perfil: 'OPERADOR' },
    }));
    const categoria = await prisma.categoria.create({ data: { nome: `Odonto-${chave}` } });
    ({ id: tipoId } = await prisma.tipoEquipamento.create({
      data: { nome: 'Cadeira odontológica', codigo: chave, categoriaId: categoria.id },
    }));
    ({ id: perifericoId } = await prisma.tipoEquipamento.create({
      data: { nome: 'Periférico odontológico', codigo: `p-${chave}`, categoriaId: categoria.id },
    }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('separa a edição dos limites patrimoniais do cadastro da PBA e conta a guarda atual', async () => {
    const projetos = auth('OPERADOR', { sub: usuarioId, permissoes: ['PROJETOS_GERENCIAR'] });
    const patrimonio = auth('OPERADOR', { sub: usuarioId, permissoes: ['INVENTARIO_GERENCIAR'] });
    const gestor = auth('OPERADOR', { sub: usuarioId, permissoes: ['PADRONIZACAO_GERENCIAR'] });
    const rota = `/projetos/unidades/${unidadeId}`;
    const dados = { versao: 0, itens: [
      { tipoEquipamentoId: tipoId, minimo: 1, maximo: 4 },
      { tipoEquipamentoId: perifericoId, minimo: 1, maximo: null },
    ] };
    expect((await api.put(`${rota}/padronizacao`).set(patrimonio).send(dados)).status).toBe(403);
    expect((await api.put(`${rota}/padronizacao`).set(projetos).send(dados)).status).toBe(403);
    expect((await api.put(`${rota}/padronizacao`).set(gestor).send({ ...dados, itens: [
      { tipoEquipamentoId: tipoId, minimo: 3, maximo: 2 },
    ] })).status).toBe(422);
    const resultados = await Promise.all([1, 2].map(() => api.put(`${rota}/padronizacao`).set(gestor).send(dados)));
    expect(resultados.map(r => r.status).sort()).toEqual([204, 409]);
    expect((await api.get('/projetos/catalogo').set(gestor)).status).toBe(200);
    const anexarPba = (id: string, tipo: string, credencial = projetos) => api.post(`/unidades/${id}/gestao/documentos`).set(credencial)
      .field('tipo', tipo).field('titulo', 'Planta aprovada').field('referencia', 'PBA 2026/123').field('data', '2026-12-07')
      .attach('arquivo', pdf, { filename: 'pba.pdf', contentType: 'application/pdf' });
    const triagem = auth('OPERADOR', { sub: usuarioId, permissoes: ['MANUTENCAO_TRIAR'] });
    expect((await anexarPba(unidadeId, 'PBA', gestor)).status).toBe(403);
    expect((await anexarPba(unidadeId, 'PBA', triagem)).status).toBe(403);
    expect((await anexarPba(unidadeId, 'LAUDO')).status).toBe(403);
    expect((await anexarPba(unidadeId, 'LAUDO', triagem)).status).toBe(201);
    const pba = await anexarPba(unidadeId, 'PBA');
    expect(pba.status).toBe(201);
    expect((await anexarPba(outraId, 'PBA')).status).toBe(201);

    await prisma.equipamento.createMany({ data: [
      { unidadeId, status: 'ATIVO' as const },
      { unidadeId, status: 'EM_MANUTENCAO' as const },
      { unidadeId, unidadeTemporariaId: outraId, status: 'EMPRESTADO' as const },
      { unidadeId: outraId, unidadeTemporariaId: unidadeId, status: 'EMPRESTADO' as const },
      { unidadeId, status: 'BAIXADO' as const },
      { unidadeId, status: 'CEDIDO' as const },
    ].map(item => ({ ...item, tombamento: randomUUID(), tipoEquipamentoId: tipoId,
      descricao: 'Cadeira fictícia', estadoConservacao: 'BOM' })) });
    const consulta = await api.get(rota).set(patrimonio);
    expect(consulta.status).toBe(200);
    expect(consulta.body.registrosLayout).toBeUndefined();
    expect(consulta.body.comparacao).toMatchObject([
      { inventario: 3, minimo: 1, maximo: 4, planta: null },
      { inventario: 0, minimo: 1, maximo: null, planta: null },
    ]);
    expect(consulta.body.pba).toMatchObject({ completo: false, setoresConferidos: 0, documento: { id: pba.body.id } });
    expect((await api.get(`/unidades/${unidadeId}/gestao/documentos/${pba.body.id}`).set(patrimonio)).status).toBe(200);
    expect(await prisma.equipamento.count({ where: { tipoEquipamentoId: tipoId } })).toBe(6);
    expect(await prisma.logAuditoria.count({ where: { entidadeId: unidadeId, acao: 'SALVAR_PADRONIZACAO_PATRIMONIAL' } })).toBe(1);
  });

  it('registra alterações de layout e restringe o upload de revisionamentos de placa ao setor de Projetos', async () => {
    const projetos = auth('OPERADOR', { sub: usuarioId, permissoes: ['PROJETOS_GERENCIAR'] });
    const patrimonio = auth('OPERADOR', { sub: usuarioId, permissoes: ['INVENTARIO_GERENCIAR'] });
    const unidade = auth('UNIDADE', { unidadeId });
    const rotaLayout = `/projetos/unidades/${unidadeId}/layout`;
    const registro = { titulo: 'Adequação da sala', descricao: 'Estudo da sala de odontologia.', processoSei: 'SEI 123', pbaId: null, situacao: 'EM_ESTUDO' };
    const criada = await api.post(rotaLayout).set(projetos).send(registro);
    expect(criada.status).toBe(201);
    const edicao = `${rotaLayout}/${criada.body.id}`;
    expect((await api.patch(edicao).set(patrimonio).send(registro)).status).toBe(403);
    expect((await api.patch(edicao).set(projetos).send({ ...registro, situacao: 'EM_REVISAO' })).body.situacao).toBe('EM_REVISAO');

    const enviar = (credencial: ReturnType<typeof auth>, revisao: string, bytes = pdf) =>
      api.post('/projetos/placas').set(credencial).field('titulo', 'Manual das placas').field('aplicacao', 'VILA_SAUDE')
        .field('revisao', revisao).attach('arquivo', bytes, { filename: 'manual.pdf', contentType: 'application/pdf' });
    expect((await enviar(patrimonio, '01')).status).toBe(403);
    expect((await enviar(projetos, '01', Buffer.from('Não é PDF'))).status).toBe(422);
    expect((await enviar(projetos, '01')).status).toBe(201);
    expect((await enviar(projetos, '01')).status).toBe(409);
    const atual = await enviar(projetos, '02');
    expect(atual.status).toBe(201);
    expect((await api.get('/projetos/placas').set(unidade)).body.map((item: { revisao: string }) => item.revisao)).toEqual(['02']);
    const arquivo = await api.get(`/projetos/placas/${atual.body.id}/pdf`).set(unidade);
    expect(arquivo.status).toBe(200);
    expect(arquivo.headers['content-type']).toContain('application/pdf');
    expect(arquivo.body).toEqual(pdf);
  });

  it('confere o setor no lugar, cruza o inventário e exige aprovação comprovada para mudar o nome oficial', async () => {
    const projetos = auth('OPERADOR', { sub: usuarioId, permissoes: ['PROJETOS_GERENCIAR'] });
    const patrimonio = auth('OPERADOR', { sub: usuarioId, permissoes: ['INVENTARIO_GERENCIAR'] });
    const solicitante = auth('UNIDADE', { sub: usuarioId, unidadeId });
    const criada = await api.post('/setores').set(patrimonio).send({ unidadeId, nome: 'Sala do levantamento' });
    expect(criada.status).toBe(201);
    const setorId = criada.body.id as string;
    const outroSetor = await prisma.setor.create({ data: { unidadeId, nome: 'Outro setor' } });
    const [pba, pbaOutra] = await Promise.all([unidadeId, outraId].map(id => prisma.documentoGestaoUnidade.findFirstOrThrow({ where: { unidadeId: id, tipo: 'PBA' } })));
    await prisma.equipamento.create({ data: { unidadeId, setorId, tombamento: randomUUID(), tipoEquipamentoId: tipoId,
      descricao: 'Cadeira fictícia', estadoConservacao: 'BOM', status: 'ATIVO' } });
    const rotaUnidade = `/projetos/unidades/${unidadeId}`;
    const rota = `${rotaUnidade}/setores/${setorId}/pba`;
    const entrada = { documentoId: pba.id, nome: 'Consultório oficial', versao: 0, ambienteReferencia: 'Consultório Odontológico',
      processoSei: null, chamadoId: null, itens: [{ tipoEquipamentoId: tipoId, quantidade: 2, itemReferencia: null }] };
    expect((await api.put(rota).set(patrimonio).send(entrada)).status).toBe(403);
    expect((await api.put(rota).set(projetos).send({ ...entrada, documentoId: pbaOutra.id })).status).toBe(422);
    const resultados = await Promise.all([api.put(rota).set(projetos).send(entrada), api.put(rota).set(projetos).send(entrada)]);
    expect(resultados.map(r => r.status).sort()).toEqual([204, 409]);
    expect((await api.patch(`/setores/${setorId}`).set(patrimonio).send({ nome: 'Nome paralelo' })).status).toBe(409);
    const consulta = await api.get(`${rotaUnidade}/conferencia-setores`).set(patrimonio);
    expect(consulta.status).toBe(200);
    expect(consulta.body.setores).toContainEqual(expect.objectContaining({ id: setorId, nomeLevantamento: 'Sala do levantamento', nome: entrada.nome,
      itensPba: [expect.objectContaining({ quantidade: 2 })] }));
    expect(consulta.body.inventario).toContainEqual(expect.objectContaining({ setorId, quantidade: 1 }));
    expect((await api.get(`${rotaUnidade}/conferencia-setores`).set(solicitante)).status).toBe(403);

    const categoria = await prisma.categoriaCivil.upsert({ where: { nome: 'Confecção de Placas' },
      create: { nome: 'Confecção de Placas' }, update: {} });
    const nomeSolicitado = 'Consultório odontológico A';
    const abrirPlaca = (local: string) => api.post('/manutencoes/civil').set(solicitante).field('titulo', 'Adequação de placa')
      .field('descricaoProblema', 'A placa está com o nome antigo.').field('setorIds', local).field('categoriaCivilId', categoria.id)
      .field('adequacaoPlaca', JSON.stringify({ mudouLayout: 'SIM', placaAntiga: 'SIM', nomeSolicitado }));
    expect((await abrirPlaca(setorId).attach('artePlaca', pdf, { filename: 'arte.pdf', contentType: 'application/pdf' })).status).toBe(422);
    const comFoto = (local: string) => abrirPlaca(local).attach('fotos', fotoTestePng, { filename: 'placa.png', contentType: 'image/png' });
    const errado = await comFoto(outroSetor.id);
    const certo = await comFoto(setorId);
    expect([errado.status, certo.status]).toEqual([201, 201]);
    const antes = await api.get(`${rotaUnidade}/conferencia-setores`).set(projetos);
    expect(antes.body.chamados).toContainEqual(expect.objectContaining({ id: certo.body.id, fotos: [expect.any(String)] }));
    const mudanca = { ...entrada, nome: nomeSolicitado, versao: 1, processoSei: 'SEI 2026/001234', chamadoId: certo.body.id };
    expect((await api.put(rota).set(projetos).send(mudanca)).status).toBe(422);
    expect((await api.put(rota).set(projetos).send({ ...mudanca, confirmouAprovacao: true, chamadoId: errado.body.id })).status).toBe(422);
    expect((await api.put(rota).set(projetos).send({ ...mudanca, confirmouAprovacao: true })).status).toBe(204);
    expect(await prisma.setor.findUnique({ where: { id: setorId } })).toMatchObject({ nome: nomeSolicitado,
      chamadoPlacaPbaId: certo.body.id, processoSeiPba: mudanca.processoSei, nomeLevantamento: 'Sala do levantamento' });
    const depois = await api.get(`${rotaUnidade}/conferencia-setores`).set(projetos);
    expect(depois.body.chamados).not.toContainEqual(expect.objectContaining({ id: certo.body.id }));
    expect(await prisma.logAuditoria.count({ where: { entidadeId: setorId, acao: 'CONFERIR_PBA_SETOR' } })).toBe(2);
  });
  it('permite à Manutenção conferir apenas os itens da planta atual e mantém a validação do nome com Projetos', async () => {
    const projetos = auth('OPERADOR', { sub: usuarioId, permissoes: ['PROJETOS_GERENCIAR'] });
    const tecnico = auth('OPERADOR', { sub: usuarioId, permissoes: ['PBA_CONFERIR_ITENS'] });
    const triagem = auth('OPERADOR', { sub: usuarioId, permissoes: ['MANUTENCAO_TRIAR'] });
    const unidade = await prisma.unidade.create({ data: { tipo: 'UBSF', nome: 'Unidade de conferência delegada' } });
    const setor = await prisma.setor.create({ data: { unidadeId: unidade.id, nome: 'Sala do levantamento' } });
    const raiz = `/projetos/unidades/${unidade.id}`;
    const ficha = `/unidades/${unidade.id}/gestao`;
    const rota = `${raiz}/setores/${setor.id}/pba`;
    const entrada = { documentoId: randomUUID(), nome: setor.nome, versao: 0, ambienteReferencia: null,
      processoSei: null, chamadoId: null, itens: [{ tipoEquipamentoId: tipoId, quantidade: 3, itemReferencia: null }] };

    expect((await api.get(ficha).set(tecnico)).status).toBe(200);
    expect((await api.get('/projetos/catalogo').set(tecnico)).status).toBe(200);
    expect((await api.put(rota).set(tecnico).send(entrada)).status).toBe(422);
    expect((await api.post(`${ficha}/documentos`).set(tecnico)).status).toBe(403);
    expect((await api.put(`${raiz}/setores-fora-pba`).set(tecnico).send({})).status).toBe(403);

    const anexar = (data: string) => prisma.documentoGestaoUnidade.create({ data: {
      unidadeId: unidade.id, tipo: 'PBA', titulo: 'Planta de teste', referencia: 'PBA DEMO-02',
      data: new Date(data), formato: 'pdf', arquivo: pdf,
    } });
    const anterior = await anexar('2026-11-01');
    const atual = await anexar('2026-12-01');
    expect((await api.get(`${ficha}/documentos/${atual.id}`).set(tecnico)).status).toBe(200);
    expect((await api.put(rota).set(tecnico).send({ ...entrada, documentoId: anterior.id })).status).toBe(409);
    const itens = { ...entrada, documentoId: atual.id };
    expect((await api.put(rota).set(triagem).send(itens)).status).toBe(403);
    expect((await api.put(rota).set(tecnico).send({ ...itens, nome: 'Alteração indevida' })).status).toBe(403);
    expect((await api.put(rota).set(tecnico).send(itens)).status).toBe(204);

    const consulta = await api.get(`${raiz}/conferencia-setores`).set(tecnico);
    expect(consulta.status).toBe(200);
    expect(consulta.body.setores.find((item: { id: string }) => item.id === setor.id)).toMatchObject({ nome: setor.nome, nomePbaPendente: true, itensPba: [{ quantidade: 3 }] });
    expect((await api.put(rota).set(projetos).send({ ...itens, nome: 'Nome oficial', versao: 1 })).status).toBe(204);
    expect(await prisma.setor.findUnique({ where: { id: setor.id } })).toMatchObject({
      nome: 'Nome oficial', nomePbaPendente: false, nomeLevantamento: setor.nome,
    });
    expect(await prisma.logAuditoria.count({ where: { entidadeId: setor.id, acao: 'CONFERIR_PBA_SETOR' } })).toBe(2);
  });
  it('consolida os setores do mesmo documento e marca parciais quando sai uma nova planta', async () => {
    const projetos = auth('OPERADOR', { sub: usuarioId, permissoes: ['PROJETOS_GERENCIAR'] });
    const gestor = auth('OPERADOR', { sub: usuarioId, permissoes: ['PADRONIZACAO_GERENCIAR'] });
    const rota = `/projetos/unidades/${unidadeId}`;
    const documento = await prisma.documentoGestaoUnidade.create({ data: {
      unidadeId, tipo: 'PBA', titulo: 'PBA nova', data: new Date('2026-12-08'), referencia: 'PBA 2026/124',
      formato: 'pdf', arquivo: pdf,
    } });
    const setores = await prisma.setor.findMany({ where: { unidadeId, ativo: true }, orderBy: { nome: 'asc' } });
    const salvar = (setor: typeof setores[number], quantidade: number, credencial = projetos) =>
      api.put(`${rota}/setores/${setor.id}/pba`).set(credencial).send({
        documentoId: documento.id, nome: setor.nome, versao: setor.versaoPba, ambienteReferencia: null,
        processoSei: null, chamadoId: null, itens: [{ tipoEquipamentoId: tipoId, quantidade, itemReferencia: null }],
      });
    const antes = await api.get(rota).set(gestor);
    expect(antes.body.pba).toMatchObject({ documento: { id: documento.id }, setoresConferidos: 0, completo: false });
    expect((await salvar(setores[0], 2, gestor)).status).toBe(403);
    expect((await api.put(`${rota}/setores/${setores[0].id}/pba`).set(projetos).send({
      documentoId: documento.id, nome: setores[0].nome, versao: setores[0].versaoPba,
      ambienteReferencia: null, processoSei: null, chamadoId: null, itens: [],
    })).status).toBe(422);
    expect((await salvar(setores[0], 2)).status).toBe(204);
    const parcial = await api.get(rota).set(gestor);
    expect(parcial.body.pba).toMatchObject({ setoresConferidos: 1, totalSetores: setores.length, completo: false });
    expect(parcial.body.comparacao[0]).toMatchObject({ minimo: 1, maximo: 4, planta: 2 });
    expect((await salvar(setores[1], 3)).status).toBe(204);
    const fora = setores.slice(2).map(setor => ({ id: setor.id, versao: setor.versaoPba }));
    const rotaFora = `${rota}/setores-fora-pba`;
    expect((await api.put(rotaFora).set(gestor).send({ documentoId: documento.id, setores: fora })).status).toBe(403);
    expect((await api.put(rotaFora).set(projetos).send({
      documentoId: documento.id, setores: [...fora.slice(0, 1), { ...fora[1], versao: fora[1].versao + 1 }],
    })).status).toBe(409);
    expect((await api.put(rotaFora).set(projetos).send({ documentoId: documento.id, setores: fora })).status).toBe(204);
    expect(await prisma.setor.count({ where: { unidadeId, ativo: true } })).toBe(setores.length);
    const final = await api.get(rota).set(gestor);
    expect(final.body.pba).toMatchObject({ setoresConferidos: 2, totalSetores: setores.length, setoresFora: fora.length, completo: true });
    expect(final.body.comparacao[0]).toMatchObject({ minimo: 1, maximo: 4, planta: 5 });
    const setorVazio = setores[2];
    expect((await api.put(`${rota}/setores/${setorVazio.id}/pba`).set(projetos).send({
      documentoId: documento.id, nome: setorVazio.nome, versao: setorVazio.versaoPba + 1,
      ambienteReferencia: null, processoSei: null, chamadoId: null, itens: [], semItensNaPlanta: true,
    })).status).toBe(204);
    expect((await api.get(rota).set(gestor)).body.pba).toMatchObject({
      setoresConferidos: 3, setoresFora: fora.length - 1, completo: true,
    });

  });

});
