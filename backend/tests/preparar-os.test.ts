import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
const app = criarApp();
const id = '99999999-9999-4999-8999-999999999999';
const dados = { equipe: 'João e Maria', anotacaoEquipe: 'Atender duas salas' };
const token = () => auth('TERCEIRIZADA', { prestadorId: 'p1' });
function preparar(extra = {}) {
  prismaMock.manutencao.findUnique.mockResolvedValue({ id, tipo: 'CIVIL', contrato: { prestadorId: 'p1' }, unidadeId: 'u1' } as never);
  prismaMock.manutencao.findUniqueOrThrow.mockResolvedValue({ id, status: 'EM_EXECUCAO', ordemServico: { id: 'os1', numero: 3, equipe: 'Equipe antiga', anotacaoEquipe: null, executadaEm: null, documentos: [] }, ...extra } as never);
}
it('atualiza apenas identificação e observação, preserva número/status e audita', async () => {
  preparar();
  const r = await request(app).post(`/manutencoes/${id}/preparar-os`).set(token()).send(dados);
  expect(r.status).toBe(200);
  expect(prismaMock.ordemServico.update).toHaveBeenCalledWith({ where: { id: 'os1' }, data: dados });
  expect(prismaMock.logAuditoria.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ acao: 'PREPARAR_OS' }) }));
  expect(prismaMock.ordemServico.create).not.toHaveBeenCalled();
  expect(prismaMock.manutencao.updateMany).not.toHaveBeenCalled();
});
it('recusa unidade, outro prestador e dados inválidos', async () => {
  preparar();
  expect((await request(app).post(`/manutencoes/${id}/preparar-os`).set(auth('UNIDADE', { unidadeId: 'u1' })).send(dados)).status).toBe(403);
  expect((await request(app).post(`/manutencoes/${id}/preparar-os`).set(auth('TERCEIRIZADA', { prestadorId: 'outra' })).send(dados)).status).toBe(403);
  expect((await request(app).post(`/manutencoes/${id}/preparar-os`).set(token()).send({ ...dados, equipe: '' })).status).toBe(422);
  expect(prismaMock.ordemServico.update).not.toHaveBeenCalled();
});
it.each([{ status: 'EXECUTADO' }, { ordemServico: { id: 'os1', executadaEm: new Date(), documentos: [] } }, { ordemServico: { id: 'os1', documentos: [{ id: 'd1' }] } }])('não altera OS executada ou documentada: %p', async extra => {
  preparar(extra);
  expect((await request(app).post(`/manutencoes/${id}/preparar-os`).set(token()).send(dados)).status).toBe(422);
  expect(prismaMock.ordemServico.update).not.toHaveBeenCalled();
});
