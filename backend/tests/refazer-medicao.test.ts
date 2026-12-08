import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
const app = criarApp();
const id = '99999999-9999-4999-8999-999999999999';
const anterior = '88888888-8888-4888-8888-888888888888';
const entrada = { numero: '3', chamadosIds: [id], medicaoAnteriorId: anterior };
const autorizado = () => auth('TERCEIRIZADA', { prestadorId: 'empresa-1' });
beforeEach(() => {
 prismaMock.$queryRaw.mockResolvedValue([{ id: 'c1' }]);
 prismaMock.periodoMedicao.findMany.mockResolvedValue([]);
 prismaMock.prestadorServico.findUniqueOrThrow.mockResolvedValue({ nome: 'Empresa', responsavelMedicao: 'Técnico', creaMedicao: '123' } as never);
 prismaMock.usuario.findFirst.mockResolvedValue({ nome: 'Autor' } as never);
 prismaMock.contrato.findUniqueOrThrow.mockResolvedValue({ regimeMedicao: 'ATUAL' } as never);
 prismaMock.medicaoPrestador.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: anterior, documento: {} } as never);
 prismaMock.manutencao.findMany.mockResolvedValue([{ id, numero: 15, unidade: { nome: 'UBS' }, contrato: { id: 'c1', regimeMedicao: 'ATUAL' }, tipo: 'CIVIL', linhasRelatorio: [{
   id: 'linha-1', descricao: 'Reparo', unidadeMedida: 'un', quantidade: 1, valorUnitario: 45,
   codigoSinapi: null, precoSinapi: null, descontoPercentual: null, origemPreco: null,
 }], ordemServico: { executadaEm: new Date(), documentos: [{ id: 'os-assinada' }] } }] as never);
 prismaMock.medicaoPrestadorChamado.deleteMany.mockResolvedValue({ count: 1 });
 prismaMock.medicaoPrestador.create.mockResolvedValue({ id: 'nova' } as never);
});
it('preserva o documento anterior e move apenas o vínculo do chamado na nova emissão', async () => {
 const r = await request(app).post('/medicao-prestador').set(autorizado()).send(entrada);
 expect(r.status).toBe(200);
 expect(prismaMock.medicaoPrestador.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: anterior, prestadorId: 'empresa-1', chamados: { some: { manutencaoId: id } } } }));
 expect(prismaMock.medicaoPrestadorChamado.deleteMany).toHaveBeenCalledWith({ where: { manutencaoId: id, medicaoId: anterior } });
 expect(prismaMock.medicaoPrestador.delete).not.toHaveBeenCalled();
 expect(prismaMock.medicaoPrestador.update).not.toHaveBeenCalled();
 expect(prismaMock.manutencao.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ conferidoMedicaoEm: null }) }));
});
it('recusa versão antiga ou de outra empresa antes de desvincular', async () => {
 prismaMock.medicaoPrestador.findFirst.mockReset().mockResolvedValue(null);
 expect((await request(app).post('/medicao-prestador').set(autorizado()).send(entrada)).status).toBe(409);
 expect(prismaMock.medicaoPrestadorChamado.deleteMany).not.toHaveBeenCalled();
});
it('recusa chamado indisponível ou já conferido', async () => {
 prismaMock.manutencao.findMany.mockResolvedValue([]);
 expect((await request(app).post('/medicao-prestador').set(autorizado()).send(entrada)).status).toBe(409);
 expect(prismaMock.medicaoPrestadorChamado.deleteMany).not.toHaveBeenCalled();
});
it('nega perfis internos e conta externa sem empresa', async () => {
 expect((await request(app).post('/medicao-prestador').set(auth('OPERADOR')).send(entrada)).status).toBe(403);
 expect((await request(app).post('/medicao-prestador').set(auth('TERCEIRIZADA')).send(entrada)).status).toBe(403);
});
