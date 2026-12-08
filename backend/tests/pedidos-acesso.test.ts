import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';

const app = criarApp();

it('expõe as funções solicitáveis e lista somente pedidos da conta autenticada', async () => {
  prismaMock.pedidoAcesso.findMany.mockResolvedValue([]);
  const res = await request(app).get('/pedidos-acesso').set(auth('SEM_ACESSO', { sub: 'solicitante' }));
  expect(res.status).toBe(200);
  expect(res.body.catalogo.map((grupo: { area: string }) => grupo.area)).toEqual([
    'Unidade', 'Prestador', 'Patrimônio', 'Manutenção civil', 'Manutenção de equipamentos', 'Desenvolvimento',
  ]);
  expect(res.body.catalogo.find((grupo: { area: string }) => grupo.area === 'Prestador').funcoes).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'PRESTADOR_CIVIL', campos: ['empresa', 'contrato'] }),
      expect.objectContaining({ id: 'PRESTADOR_EQUIPAMENTOS', campos: ['empresa', 'contrato'] }),
    ]),
  );
  expect(prismaMock.pedidoAcesso.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { usuarioId: 'solicitante' } }));
});

it('exige empresa e contrato no pedido de prestador e impede configuração de permissões pelo solicitante', async () => {
  const sessao = auth('SEM_ACESSO', { sub: 'solicitante' });
  const incompleto = await request(app).post('/pedidos-acesso').set(sessao)
    .send({ funcao: 'PRESTADOR', empresa: 'Empresa teste', justificativa: 'Executar chamado' });
  expect(incompleto.status).toBe(422);
  prismaMock.pedidoAcesso.create.mockResolvedValue({ id: 'pedido-1', funcao: 'PRESTADOR' } as never);
  const completo = await request(app).post('/pedidos-acesso').set(sessao)
    .send({ funcao: 'PRESTADOR', empresa: 'Empresa teste', contrato: '123/26', justificativa: 'Executar chamado', permissoes: ['USUARIOS_ADMINISTRAR'] });
  expect(completo.status).toBe(201);
  expect(prismaMock.pedidoAcesso.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
    usuarioId: 'solicitante', contrato: '123/26', empresa: 'Empresa teste',
  }) }));
  expect(prismaMock.usuario.update).not.toHaveBeenCalled();
});

it('reserva a análise a quem administra usuários e mantém o escopo dos contratos do prestador', async () => {
  const sessao = auth('TERCEIRIZADA', { prestadorId: 'empresa-a' });
  const fila = await request(app).get('/pedidos-acesso/administracao').set(sessao);
  expect(fila.status).toBe(403);
  prismaMock.contrato.findMany.mockResolvedValue([]);
  const contratos = await request(app).get('/contratos').query({ prestadorId: 'empresa-b', busca: 'CTR' }).set(sessao);
  expect(contratos.status).toBe(200);
  expect(prismaMock.contrato.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { prestadorId: 'empresa-a', numero: { contains: 'CTR', mode: 'insensitive' } },
  }));
});
