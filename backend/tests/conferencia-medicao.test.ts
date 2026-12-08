import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
import * as service from '../src/modules/manutencoes/manutencoes.service';
const app = criarApp();
const MAN = '99999999-9999-4999-8999-999999999999';
const url = `/manutencoes/${MAN}/conferencia-medicao`;
const autorizado = () => auth('OPERADOR', { permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_CONFERIR'] });
beforeEach(() => { jest.spyOn(service, 'buscarPorId').mockResolvedValue({ id: MAN } as never); });
it('exige autenticação e as permissões de consulta e medição', async () => {
  expect((await request(app).get(url)).status).toBe(401);
  expect((await request(app).get(url).set(auth('OPERADOR', { permissoes: ['MANUTENCAO_CONSULTAR'] }))).status).toBe(403);
  expect((await request(app).get(url).set(auth('OPERADOR', { permissoes: ['MANUTENCAO_MEDICAO_CONFERIR'] }))).status).toBe(403);
});
it.each(['UNIDADE', 'TERCEIRIZADA', 'GALPAO'] as const)('não libera documentos de conferência ao perfil %s', async (perfil) => {
  expect((await request(app).get(url).set(auth(perfil))).status).toBe(403);
  expect((await request(app).get(url + '/pdf-assinado').set(auth(perfil))).status).toBe(403);
});
it('consulta somente a medição vinculada ao chamado e omite o binário no JSON', async () => {
  const documento = { numero: '2', total: 10, chamados: [] };
  prismaMock.medicaoPrestadorChamado.findUnique.mockResolvedValue({ manutencao: { certificacaoMedicao: null },
    medicao: { id: 'medicao', documento, pdfAssinado: Buffer.from('%PDF-1.4\nassinado') } } as never);
  const r = await request(app).get(url).set(autorizado());expect(r.status).toBe(200);
  expect(r.body).toEqual({ documento, medicaoId: 'medicao', temPdfAssinado: true, historico: [], certificacao: null });
  expect(prismaMock.medicaoPrestadorChamado.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { manutencaoId: MAN } }));
});
it('informa ausência de medição sem tratar como erro', async () => {
  prismaMock.medicaoPrestadorChamado.findUnique.mockResolvedValue(null);
  const r = await request(app).get(url).set(autorizado());expect(r.status).toBe(200);expect(r.body.documento).toBeNull();
});
it('entrega o PDF anexado original sem regenerar e desabilita cache compartilhado', async () => {
  const pdf = Buffer.from('%PDF-1.4\nconteúdo original com assinatura');
  prismaMock.medicaoPrestadorChamado.findUnique.mockResolvedValue({ medicao: { pdfAssinado: new Uint8Array(pdf) } } as never);
  const r = await request(app).get(url + '/pdf-assinado').set(autorizado());expect(r.status).toBe(200);expect(r.body).toEqual(pdf);expect(r.headers['cache-control']).toBe('private, no-store');
});
it('recusa acesso a chamado inexistente antes de consultar a medição', async () => {
  jest.spyOn(service, 'buscarPorId').mockRejectedValue(new (await import('../src/errors/AppError')).AppError('Não encontrada.', 404));
  expect((await request(app).get(url).set(autorizado())).status).toBe(404);expect(prismaMock.medicaoPrestadorChamado.findUnique).not.toHaveBeenCalled();
});
