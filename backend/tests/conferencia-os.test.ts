import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
const app = criarApp();
const caminho = '/manutencoes/m1/conferir-os';
const dados = { ordemServicoId: 'os1', concorda: true, observacao: 'Serviço revisado.' };
function preparar() {
  prismaMock.manutencao.findUnique.mockResolvedValue({ id: 'm1', tipo: 'CIVIL', unidadeId: 'u1', unidade: { id: 'u1' } } as never);
  prismaMock.ordemServico.findUnique.mockResolvedValue({ id: 'os1', numero: 12 } as never);
}
it('grava a declaração com identidade do token na conversa e auditoria, sem mudar status', async () => {
  preparar();
  const r = await request(app).post(caminho).set(auth('UNIDADE', { unidadeId: 'u1', nome: 'Maria' })).send({ ...dados, nome: 'Nome falso' });
  expect(r.status).toBe(200);
  expect(r.body.mensagem).toContain('Eu, Maria');
  expect(r.body.mensagem).toContain('OS-0012');
  expect(prismaMock.mensagemChat.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ manutencaoId: 'm1', autorId: 'user-1', texto: expect.stringContaining('Serviço revisado.') }) }));
  expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  expect(prismaMock.manutencao.updateMany).not.toHaveBeenCalled();
});
it('registra discordância e exige observação', async () => {
  preparar();
  const h = auth('UNIDADE', { unidadeId: 'u1' });
  expect((await request(app).post(caminho).set(h).send({ ...dados, concorda: false, observacao: '' })).status).toBe(422);
  expect((await request(app).post(caminho).set(h).send({ ...dados, concorda: false })).body.mensagem).toContain('NÃO concordo');
});
it('recusa prestador, operador sem permissão e usuário não autenticado', async () => {
  for (const h of [auth('TERCEIRIZADA', { prestadorId: 'p1' }), auth('OPERADOR', { permissoes: [] }), {}]) {
    expect([401, 403]).toContain((await request(app).post(caminho).set(h).send(dados)).status);
  }
  expect(prismaMock.mensagemChat.create).not.toHaveBeenCalled();
});
it('isola unidades e recusa OS de outro chamado', async () => {
  preparar();
  expect((await request(app).post(caminho).set(auth('UNIDADE', { unidadeId: 'outra' })).send(dados)).status).toBe(403);
  expect((await request(app).post(caminho).set(auth('UNIDADE', { unidadeId: 'u1' })).send({ ...dados, ordemServicoId: 'outra' })).status).toBe(422);
  expect(prismaMock.mensagemChat.create).not.toHaveBeenCalled();
});
