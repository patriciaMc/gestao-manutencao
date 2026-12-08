import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { auth } from './helpers';
import { criarApp } from '../src/app';

const app = criarApp();
const chamadoId = '99999999-9999-4999-8999-999999999999';
const unidadeId = '77777777-7777-4777-8777-777777777777';
const administrador = auth('OPERADOR');
const tecnico = auth('OPERADOR', { permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR'] });

describe('Avaliação, agenda e programação de manutenção', () => {
  it('consulta equipamentos da localização atual com categoria, sem bens baixados', async () => {
    const rota = '/programacoes-manutencao/equipamentos-preventiva';
    const item = { id: 'bem', tombamento: '123', descricao: 'Cadeira odontológica',
      setor: { nome: 'Odontologia' }, tipoEquipamento: { categoria: { nome: 'Equipamentos odontológicos' } } };
    prismaMock.equipamento.findMany.mockResolvedValue([item] as never);
    expect((await request(app).get(rota).query({ unidadeId }).set(tecnico)).status).toBe(403);
    expect((await request(app).get(rota).set(administrador)).status).toBe(422);
    const resposta = await request(app).get(rota).query({ unidadeId }).set(administrador);
    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual([item]);
    expect(prismaMock.equipamento.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        status: { not: 'BAIXADO' },
        OR: [{ unidadeTemporariaId: unidadeId }, { unidadeId, unidadeTemporariaId: null }],
      },
    }));
  });

  it('a triagem solicita avaliação sem vincular contrato nem enviar ao prestador', async () => {
    prismaMock.manutencao.findUnique.mockResolvedValue({ id: chamadoId, tipo: 'CIVIL', status: 'PENDENTE_APROVACAO' } as never);
    prismaMock.manutencao.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.manutencao.findUniqueOrThrow.mockResolvedValue({
      id: chamadoId, tipo: 'CIVIL', status: 'AGUARDANDO_AVALIACAO_TECNICA', numero: 8, unidadeId, unidade: { nome: 'UBS' },
    } as never);
    const rota = `/manutencoes/${chamadoId}/solicitar-avaliacao`;
    expect((await request(app).post(rota).set(tecnico)).status).toBe(403);
    expect((await request(app).post(rota).set(administrador)).status).toBe(200);
    expect(prismaMock.manutencao.updateMany.mock.calls[0][0].data).toEqual({
      status: 'AGUARDANDO_AVALIACAO_TECNICA', decididoPorId: 'user-1', informacoesSolicitadas: null,
    });
    expect(prismaMock.contratoItem.findUnique).not.toHaveBeenCalled();
  });

  it('filtra a fila por unidade e número e restringe a lista ao perfil técnico', async () => {
    prismaMock.manutencao.findMany.mockResolvedValue([]);
    const rota = `/avaliacao-tecnica?visao=fila&unidadeId=${unidadeId}&busca=MAN-0008`;
    expect((await request(app).get(rota).set(auth('UNIDADE'))).status).toBe(403);
    expect((await request(app).get(rota).set(tecnico)).status).toBe(200);
    expect(prismaMock.manutencao.findMany.mock.calls[0][0]).toMatchObject({
      where: { unidadeId, status: 'AGUARDANDO_AVALIACAO_TECNICA', AND: [{ OR: expect.arrayContaining([{ numero: 8 }]) }] },
      skip: 0, take: 25,
    });
  });

  it('só agenda uma vistoria pendente e registra a data na auditoria', async () => {
    const dataHora = new Date(Date.now() + 86400000).toISOString();
    const rota = `/avaliacao-tecnica/${chamadoId}/visita`;
    prismaMock.manutencao.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
    prismaMock.manutencao.findUniqueOrThrow.mockResolvedValue({ id: chamadoId } as never);
    expect((await request(app).patch(rota).set(tecnico).send({ dataHora: '2000-01-01T00:00:00Z' })).status).toBe(422);
    expect((await request(app).patch(rota).set(tecnico).send({ dataHora })).status).toBe(409);
    expect((await request(app).patch(rota).set(tecnico).send({ dataHora })).status).toBe(200);
    expect(prismaMock.logAuditoria.create.mock.calls[0][0].data).toMatchObject({ acao: 'AGENDAR_VISTORIA', entidadeId: chamadoId, dadosDepois: { vistoriaAgendadaEm: dataHora } });
  });

  it('grava uma anotação com autoria sem copiá-la para o log geral do chamado', async () => {
    prismaMock.manutencao.findUnique.mockResolvedValue({ id: chamadoId } as never);
    prismaMock.anotacaoTecnica.create.mockResolvedValue({ id: 'nota', texto: 'Conferir acesso ao setor.' } as never);
    const rota = `/avaliacao-tecnica/${chamadoId}/anotacoes`;
    expect((await request(app).post(rota).set(tecnico).send({ texto: 'Conferir acesso ao setor.' })).status).toBe(201);
    expect(prismaMock.anotacaoTecnica.create.mock.calls[0][0].data).toMatchObject({ manutencaoId: chamadoId, autorId: 'user-1', compartilhada: false });
    expect(prismaMock.logAuditoria.create.mock.calls[0][0].data.dadosDepois).toEqual({ anotacaoId: 'nota' });
  });

  it('lista as anotações acessíveis ao técnico e impede alteração por outro usuário', async () => {
    const caminho = `/avaliacao-tecnica/${chamadoId}/anotacoes`;
    prismaMock.anotacaoTecnica.findMany.mockResolvedValue([]);
    expect((await request(app).get(caminho).set(tecnico)).status).toBe(200);
    expect(prismaMock.anotacaoTecnica.findMany.mock.calls[0][0]?.where).toEqual({
      manutencaoId: chamadoId, arquivadaEm: null, desativada: false,
      OR: [{ autorId: 'user-1' }, { compartilhada: true }, { destinatarios: { has: 'user-1' } }],
    });
    prismaMock.anotacaoTecnica.findFirst.mockResolvedValueOnce(null);
    expect((await request(app).patch(`${caminho}/nota-1`).set(tecnico).send({ compartilhada: true })).status).toBe(404);
    expect(prismaMock.anotacaoTecnica.updateMany).not.toHaveBeenCalled();
    prismaMock.anotacaoTecnica.findFirst.mockResolvedValueOnce({ id: 'nota-1', compartilhada: false, arquivadaEm: null } as never);
    prismaMock.anotacaoTecnica.updateMany.mockResolvedValue({ count: 1 });
    expect((await request(app).patch(`${caminho}/nota-1`).set(tecnico).send({ compartilhada: true })).body.compartilhada).toBe(true);
    expect(prismaMock.anotacaoTecnica.updateMany.mock.calls[0][0].where).toEqual({
      id: 'nota-1', manutencaoId: chamadoId, autorId: 'user-1', compartilhada: false, arquivadaEm: null,
      desativada: undefined, destinatarios: { equals: undefined },
    });
  });

  it('arquiva e restaura somente notas próprias, preservando a escolha de compartilhamento', async () => {
    const notas = `/avaliacao-tecnica/${chamadoId}/anotacoes`;
    const rota = `${notas}/nota-1`;
    const arquivadaEm = new Date('2026-11-24T18:00:00Z');
    const nota = { id: 'nota-1', compartilhada: true, arquivadaEm: null };
    prismaMock.anotacaoTecnica.findMany.mockResolvedValue([]);
    expect((await request(app).get(notas).query({ arquivo: 'arquivadas' }).set(tecnico)).status).toBe(200);
    expect(prismaMock.anotacaoTecnica.findMany.mock.calls[0][0]?.where).toEqual({
      manutencaoId: chamadoId, autorId: 'user-1', arquivadaEm: { not: null },
    });
    prismaMock.anotacaoTecnica.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(nota as never)
      .mockResolvedValueOnce({ ...nota, arquivadaEm } as never)
      .mockResolvedValueOnce({ ...nota, arquivadaEm } as never);
    prismaMock.anotacaoTecnica.updateMany.mockResolvedValue({ count: 1 });
    expect((await request(app).patch(rota).set(tecnico).send({ arquivada: true })).status).toBe(404);
    const arquivamento = await request(app).patch(rota).set(tecnico).send({ arquivada: true });
    expect(arquivamento.body).toMatchObject({ compartilhada: true, arquivadaEm: expect.any(String) });
    expect((await request(app).patch(rota).set(tecnico).send({ compartilhada: false })).status).toBe(409);
    const restaurada = await request(app).patch(rota).set(tecnico).send({ arquivada: false });
    expect(restaurada.body).toMatchObject({ compartilhada: true, arquivadaEm: null });
    expect(prismaMock.anotacaoTecnica.updateMany.mock.calls[1][0].where).toMatchObject({ autorId: 'user-1', arquivadaEm });
  });

  it('arquiva no histórico e só retorna o texto aos perfis internos autorizados', async () => {
    const caminho = `/avaliacao-tecnica/${chamadoId}/anotacoes/nota-1`;
    const nota = { id: 'nota-1', texto: 'Inspeção interna', compartilhada: false, arquivadaEm: null };
    prismaMock.anotacaoTecnica.findFirst.mockResolvedValue(nota as never);
    prismaMock.anotacaoTecnica.updateMany.mockResolvedValue({ count: 1 });
    const arquivamento = await request(app).patch(caminho).set(tecnico).send({ arquivada: true, compartilhada: true });
    expect(arquivamento.status).toBe(200);
    expect(arquivamento.body).toMatchObject({ compartilhada: true, arquivadaEm: expect.any(String) });

    const criadoEm = new Date('2026-11-24T18:00:00Z');
    prismaMock.manutencao.findUnique.mockResolvedValue({ id: chamadoId, tipo: 'CIVIL', unidadeId, criadoEm } as never);
    prismaMock.logAuditoria.findMany.mockResolvedValue([{
      id: 'interno', acao: 'ARQUIVAR_ANOTACAO_TECNICA', criadoEm,
    } as never]);
    prismaMock.anotacaoTecnica.findMany.mockResolvedValue([{
      ...nota, arquivadaEm: criadoEm, autor: { nome: 'Equipe técnica' },
    } as never]);
    const historico = `/manutencoes/${chamadoId}/historico`;
    const leitura = await request(app).get(historico).set(auth('OPERADOR', {
      permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR'],
    }));
    expect(leitura.status).toBe(200);
    expect(leitura.body).toContainEqual(expect.objectContaining({ textoAnotacao: nota.texto }));
    expect(prismaMock.anotacaoTecnica.findMany.mock.calls[0][0]?.where).toEqual({
      manutencaoId: chamadoId, compartilhada: true, arquivadaEm: { not: null },
    });
    const consultaGeral = await request(app).get(historico).set(auth('OPERADOR', {
      permissoes: ['MANUTENCAO_CONSULTAR'],
    }));
    expect(consultaGeral.status).toBe(200);
    expect(consultaGeral.body.map((evento: { id: string }) => evento.id)).toEqual(['abertura']);
    expect(prismaMock.anotacaoTecnica.findMany).toHaveBeenCalledTimes(1);
  });

  it('filtra visitas agendadas no dia escolhido', async () => {
    prismaMock.manutencao.findMany.mockResolvedValue([]);
    const res = await request(app).get('/avaliacao-tecnica').set(tecnico).query({
      visao: 'agenda', situacao: 'agendadas', diaInicio: '2026-12-04T03:00:00Z', diaFim: '2026-12-05T03:00:00Z',
    });
    expect(res.status).toBe(200);
    expect(prismaMock.manutencao.findMany.mock.calls[0][0]?.where).toMatchObject({
      status: 'AGUARDANDO_VISTORIA', vistoriaAgendadaEm: { gte: new Date('2026-12-04T03:00:00Z'), lt: new Date('2026-12-05T03:00:00Z') },
    });
  });

  it('cadastra programação de layout apenas para unidade ativa e perfil de triagem', async () => {
    const body = { tipo: 'ALTERACAO_LAYOUT', modalidade: 'EQUIPAMENTO', unidadeId, titulo: 'Adequar recepção', etapa: 2, dataPrevista: '2026-12-04', processoSei: '26.0.123456-7', servicosIds: [unidadeId] };
    expect((await request(app).post('/programacoes-manutencao').set(tecnico).send(body)).status).toBe(403);
    expect((await request(app).post('/programacoes-manutencao').set(administrador).send({ ...body, etapa: 5 })).status).toBe(422);
    prismaMock.unidade.findFirst.mockResolvedValue(null);
    expect((await request(app).post('/programacoes-manutencao').set(administrador).send(body)).status).toBe(422);
    prismaMock.unidade.findFirst.mockResolvedValue({ id: unidadeId } as never);
    prismaMock.categoriaCivil.findMany.mockResolvedValue([{ nome: 'Elétrica' }] as never);
    prismaMock.programacaoManutencao.create.mockResolvedValue({ id: 'programacao' } as never);
    expect((await request(app).post('/programacoes-manutencao').set(administrador).send(body)).status).toBe(201);
    expect(prismaMock.programacaoManutencao.create.mock.calls[0][0].data).toMatchObject({
      unidadeId, tipo: 'ALTERACAO_LAYOUT', modalidade: 'EQUIPAMENTO', etapa: 2, dataPrevista: new Date('2026-12-04T00:00:00Z'), criadoPorId: 'user-1',
    });
  });

  it('salva setores, categorias civis, processo SEI e PBA no mesmo cadastro', async () => {
    const arquivo = Buffer.from('%PDF-1.4\n');
    const dados = {
      tipo: 'ALTERACAO_LAYOUT', modalidade: 'CIVIL', unidadeId, titulo: 'Adequar recepção',
      dataPrevista: '2026-12-04', processoSei: '26.0.123456-7', setoresIds: [unidadeId], servicosIds: [unidadeId], equipamentoInstalacaoId: unidadeId,
    };
    prismaMock.unidade.findFirst.mockResolvedValue({ id: unidadeId } as never);
    prismaMock.setor.findMany.mockResolvedValue([{ nome: 'Recepção' }] as never);
    prismaMock.categoriaCivil.findMany.mockResolvedValue([{ nome: 'Elétrica' }] as never);
    prismaMock.programacaoManutencao.create.mockResolvedValue({ id: 'programacao' } as never);
    const enviar = (conteudo: Buffer) => request(app).post('/programacoes-manutencao').set(administrador)
      .field('dados', JSON.stringify(dados)).attach('pba', conteudo, 'pba.pdf');

    expect((await enviar(Buffer.from('arquivo inválido'))).status).toBe(422);
    prismaMock.equipamento.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: unidadeId } as never);
    expect((await enviar(arquivo)).status).toBe(422);
    expect((await enviar(arquivo)).status).toBe(201);
    expect(prismaMock.programacaoManutencao.create.mock.calls[0][0].data).toMatchObject({
      setoresLayout: ['Recepção'], servicosLayout: ['Elétrica'], processoSei: dados.processoSei, equipamentoInstalacaoId: unidadeId, pbaFormato: 'pdf', pbaArquivo: arquivo,
    });

    prismaMock.programacaoManutencao.findUnique.mockResolvedValue({ pbaFormato: 'pdf', pbaArquivo: arquivo } as never);
    const download = await request(app).get('/programacoes-manutencao/programacao/pba').set(administrador);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toMatch(/^application\/pdf/);
  });
  it('ativa a preventiva civil criando chamado da mesma unidade e informa a referência à unidade logada', async () => {
    const item = { id: 'preventiva', tipo: 'PREVENTIVA', modalidade: 'CIVIL', unidadeId,
      titulo: 'Preventiva civil', dataPrevista: new Date('2026-12-08'), setoresLayout: [], servicosLayout: [], etapasGeradas: [], prestadoresPrevistos: [] };
    const ativa = { ...item, titulo: 'Preventiva', iniciadoEm: new Date(), chamadoPreventiva: { id: chamadoId, numero: 8 } };
    prismaMock.programacaoManutencao.findUnique.mockResolvedValue(item as never);
    prismaMock.programacaoManutencao.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(ativa as never);
    prismaMock.manutencao.create.mockResolvedValue({ id: chamadoId } as never);
    prismaMock.programacaoManutencao.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.programacaoManutencao.findUniqueOrThrow.mockResolvedValue(ativa as never);
    expect((await request(app).patch('/programacoes-manutencao/preventiva/ativar').set(administrador)
      .send({ fase: 'ESTUDO' })).status).toBe(200);
    expect(prismaMock.manutencao.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ unidadeId, tipo: 'CIVIL', status: 'AGUARDANDO_AVALIACAO_TECNICA' }),
    }));
    expect(prismaMock.programacaoManutencao.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ chamadoPreventivaId: chamadoId }),
    }));
    const resposta = await request(app).get('/programacoes-manutencao/preventiva-ativa').set(auth('UNIDADE', { unidadeId }));
    expect(resposta.status).toBe(200);
    expect(resposta.body.chamadoPreventiva).toEqual({ id: chamadoId, numero: 8 });
  });
});
