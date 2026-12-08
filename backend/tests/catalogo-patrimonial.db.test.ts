import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { auth } from './helpers';
import referencia from '../src/modules/categorias/referencia-patrimonial.json';

const banco = process.env.TEST_DATABASE_URL;
const rodar = banco ? describe : describe.skip;

rodar('Nomenclatura patrimonial no PostgreSQL', () => {
  let prisma: PrismaClient;
  let api: ReturnType<typeof request>;
  let unidadeId: string;
  let gestorId: string;
  let desenvolvedorId: string;
  let operadorId: string;
  let galpaoId: string;
  let categoriaId: string;

  beforeAll(async () => {
    if (!banco || !new URL(banco).pathname.startsWith('/sgp_regressao_')) throw new Error('Use um banco descartável.');
    process.env.DATABASE_URL = banco;
    ({ prisma } = await import('../src/lib/prisma'));
    const { criarApp } = await import('../src/app');
    api = request(criarApp());
    const criarUsuario = (tipoConta: string | null, perfil: 'OPERADOR' | 'GALPAO' = 'OPERADOR') => {
      const id = randomUUID();
      return prisma.usuario.create({ data: { id, nome: 'Usuário de teste', perfil, tipoConta, email: `${id}@example.invalid`, matricula: id } });
    };
    ({ id: gestorId } = await criarUsuario('GESTOR_PATRIMONIO'));
    ({ id: desenvolvedorId } = await criarUsuario('DESENVOLVEDOR'));
    ({ id: operadorId } = await criarUsuario('ADMINISTRADOR'));
    ({ id: galpaoId } = await criarUsuario(null, 'GALPAO'));
    ({ id: unidadeId } = await prisma.unidade.create({ data: { nome: 'UBSF Teste Catálogo', tipo: 'UBSF' } }));
    ({ id: categoriaId } = await prisma.categoria.create({ data: { nome: 'Família de Teste' } }));
  });

  afterAll(async () => { await prisma?.$disconnect(); });

  it('separa os perfis que cadastram e impede duplicata em requisições concorrentes', async () => {
    const dados = { codigo: 'CAT-X', nome: 'Peça de Teste', categoriaId, nomesAlternativos: ['Componente Alternativo'] };
    const operador = auth('OPERADOR', { sub: operadorId });
    const gestor = auth('OPERADOR', { sub: gestorId, permissoes: [] });
    const desenvolvedor = auth('OPERADOR', { sub: desenvolvedorId, permissoes: [] });
    expect((await api.post('/categorias/tipos').set(operador).send(dados)).status).toBe(403);
    expect((await api.post('/categorias/tipos').set(auth('GALPAO', { sub: galpaoId })).send(dados)).status).toBe(403);
    expect((await api.post('/categorias').set(operador).send({ nome: 'Outra Família' })).status).toBe(403);
    const resultados = await Promise.all([
      api.post('/categorias/tipos').set(gestor).send(dados),
      api.post('/categorias/tipos').set(desenvolvedor).send({ ...dados, nome: 'PECA  DE TESTE', codigo: 'CAT-Y' }),
    ]);
    expect(resultados.map(({ status }) => status).sort()).toEqual([201, 409]);
    const id = resultados.find(({ status }) => status === 201)!.body.id;
    expect((await api.patch(`/categorias/tipos/${id}`).set(operador).send({ nome: 'Outro nome' })).status).toBe(403);
    expect((await api.patch(`/categorias/tipos/${id}`).set(operador).send({ requerEletrica: true })).status).toBe(200);
    expect((await api.post('/categorias/tipos').set(gestor).send({ ...dados, codigo: 'CAT-Z', nome: 'Componente Alternativo' })).status).toBe(409);
    expect((await api.post('/categorias/tipos').set(gestor).send({ ...dados, codigo: 'CAT-G', nome: 'Compressor', nomesAlternativos: [] })).status).toBe(422);
    expect((await api.patch(`/categorias/${categoriaId}`).set(operador).send({ nome: 'Outra Família' })).status).toBe(403);
  });

  it('aplica a referência sem duplicar vínculos antigos ou repetir o cadastro', async () => {
    const legado = await prisma.tipoEquipamento.create({ data: { nome: 'Auto Clave', codigo: 'LEG-1', categoriaId } });
    const sessao = auth('OPERADOR', { sub: gestorId });
    const totalTipos = referencia.familias.reduce((total, familia) => total + familia.itens.length, 0);
    const previa = await api.get('/categorias/padrao-patrimonial').set(sessao);
    expect(previa.status).toBe(200);
    expect(previa.body.pendencias).toHaveLength(24);
    const aplicado = await api.post('/categorias/padrao-patrimonial').set(sessao).send({ confirmar: true });
    expect(aplicado.status).toBe(200);
    expect(aplicado.body).toMatchObject({ familiasCriadas: 19, tiposCriados: totalTipos - 1, vinculosParaConferir: 1 });
    expect((await prisma.tipoEquipamento.findUnique({ where: { id: legado.id } }))?.nome).toBe('Auto Clave');
    expect(await prisma.tipoEquipamento.count({ where: { nome: 'Autoclave' } })).toBe(0);
    const repetido = await api.post('/categorias/padrao-patrimonial').set(sessao).send({ confirmar: true });
    expect(repetido.status).toBe(200);
    expect(repetido.body).toMatchObject({ familiasCriadas: 0, tiposCriados: 0, aliasesAtualizados: 0 });
  });

  it('usa o nome aprovado no cadastro e nas importações sem criar tipos livres', async () => {
    const tipo = await prisma.tipoEquipamento.create({ data: { nome: 'Nomenclatura Aprovada', codigo: 'OFICIAL-X', categoriaId, nomesAlternativos: ['Apelido X'] } });
    const sessao = auth('OPERADOR', { sub: operadorId });
    const cadastrado = await api.post('/equipamentos').set(sessao).send({
      tombamento: 'TESTE-T1', descricao: 'Apelido X', tipoEquipamentoId: tipo.id, unidadeId, estadoConservacao: 'BOM',
    });
    expect(cadastrado.status).toBe(201);
    expect(cadastrado.body.descricao).toBe(tipo.nome);
    expect((await api.patch(`/equipamentos/${cadastrado.body.id}`).set(sessao).send({ descricao: 'Renomeado' })).status).toBe(422);

    const csv = [
      'tombamento;descricao;unidade;tipo_unidade;setor;familia;tipo_codigo;tipo_nome;estado_conservacao',
      'TESTE-T2;Apelido X;UBSF Teste Catálogo;UBSF;;;;;BOM',
    ].join('\n');
    const importar = (dados: string) => api.post('/importacao/cadastro?confirmar=true').set(sessao)
      .attach('arquivo', Buffer.from(dados), 'inventario.csv');
    expect((await importar(csv.replace('Apelido X', 'Nome desconhecido'))).status).toBe(422);
    expect((await importar(csv)).status).toBe(200);
    expect(await prisma.equipamento.findUnique({ where: { tombamento: 'TESTE-T2' } })).toMatchObject({
      descricao: tipo.nome, tipoEquipamentoId: tipo.id,
    });
    const epublica = await api.post('/importacao/csv').set(sessao)
      .attach('arquivo', Buffer.from('tombamento,descricao,tipo_codigo,unidade,estado_conservacao\nTESTE-T3,Nome ePública,OFICIAL-X,UBSF Teste Catálogo,BOM'), 'epublica.csv');
    expect(epublica.status).toBe(200);
    expect(await prisma.equipamento.findUnique({ where: { tombamento: 'TESTE-T3' } })).toMatchObject({
      descricao: tipo.nome, nomenclaturaEpublica: 'Nome ePública',
    });
  });
  it('recusa códigos desconhecidos no relatório Branet sem alterar o saldo dos demais', async () => {
    const galpao = await prisma.unidade.create({ data: { nome: 'Galpão Teste Catálogo', tipo: 'GALPAO' } });
    const tipo = await prisma.tipoEquipamento.create({ data: { nome: 'Banco de Teste', codigo: 'BRANET-T1', categoriaId } });
    const sessao = auth('OPERADOR', { sub: operadorId });
    const cabecalho = 'mercadoriacodigocliente;mercadorianome;quantidadeestoque';
    const linhaValida = 'BRANET-T1;Descrição antiga;5';
    const importar = (linhas: string[]) => api.post('/estoque/importar-csv').set(sessao).field('unidadeId', galpao.id)
      .attach('arquivo', Buffer.from([cabecalho, ...linhas].join('\n')), 'branet.csv');
    const invalida = await importar([linhaValida, 'BRANET-INEXISTENTE;Item sem cadastro;2']);
    expect(invalida.status).toBe(422);
    expect(invalida.body.mensagem).toContain('BRANET-INEXISTENTE');
    expect(await prisma.estoqueGalpao.count({ where: { unidadeId: galpao.id } })).toBe(0);
    expect((await importar([linhaValida])).status).toBe(200);
    expect(await prisma.estoqueGalpao.findFirst({ where: { unidadeId: galpao.id } })).toMatchObject({
      tipoEquipamentoId: tipo.id, quantidade: 5,
    });
  });

});
