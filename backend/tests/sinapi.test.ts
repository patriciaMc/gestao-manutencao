import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
import { calcularVigencia, lerItensPreco } from '../src/modules/sinapi/importar-precos';
import { hojeCivil, tabelasParaChamado, valoresDoItemCivil } from '../src/modules/sinapi/precos';

const app = criarApp();
const terc = () => auth('TERCEIRIZADA', { sub: 'terc-1', prestadorId: 'prestador-1' });

describe('Tabela SINAPI', () => {
  it('Administrador e terceirizada consultam; Unidade e Galpão não', async () => {
    prismaMock.itemSinapi.findMany.mockResolvedValue([] as never);
    expect((await request(app).get('/sinapi').set(auth('OPERADOR'))).status).toBe(200);
    expect((await request(app).get('/sinapi').set(terc())).status).toBe(200);
    expect((await request(app).get('/sinapi').set(auth('UNIDADE', { unidadeId: 'u-1' }))).status).toBe(403);
    expect((await request(app).get('/sinapi').set(auth('GALPAO'))).status).toBe(403);
    expect((await request(app).get('/sinapi')).status).toBe(401);
  });

  it('lista só itens ativos, filtra por código ou descrição e limita o resultado', async () => {
    prismaMock.itemSinapi.findMany.mockResolvedValue([] as never);
    await request(app).get('/sinapi').query({ busca: 'sifão' }).set(terc());
    const args = prismaMock.itemSinapi.findMany.mock.calls[0][0]!;
    expect(args.where).toMatchObject({ ativo: true, OR: expect.any(Array) });
    expect(args.take).toBe(50);
  });
});

describe('Preços do contrato civil', () => {
  it('lê o custo base da planilha PCI e deixa o orçamento em outro cadastro', () => {
    const texto = [
      'PCI.817.01\tDATA EMISSÃO:',
      'CÓDIGO DA COMPOSIÇÃO\tDESCRICAO DA COMPOSICAO\tUNIDADE\tORIGEM DO PREÇO\tCUSTO TOTAL\tBDI',
      '3\tÁcido muriático\tL\t\t19,50\t16,67',
      'ORÇAMENTOS EMPRESA\t\t\t\t',
      'ORC1\tServiço extra\tUN\t\t',
    ].join('\n');
    expect(() => lerItensPreco(texto)).toThrow('não informa o tipo');
    expect(lerItensPreco(texto, 'MATERIAL')).toEqual([
      { codigo: '3', descricao: 'Ácido muriático', unidade: 'L', preco: 19.5, tipo: 'MATERIAL' },
    ]);
  });

  it('importa composição explícita e usa o tipo padrão apenas quando a linha está em branco', () => {
    const itens = lerItensPreco([
      'codigo;descricao;unidade;tipo;valor;categoria',
      'P1;Instalação com fornecimento;UN;Composição;120,00;Hidráulica',
      'P2;Torneira;UN;MATERIAL;80,00;Hidráulica',
      'P3;Fornecimento e instalação de sifão;UN;;50,00;',
    ].join('\n'), 'COMPOSICAO');
    expect(itens.map(({ tipo, categoria }) => [tipo, categoria])).toEqual([
      ['COMPOSICAO', 'Hidráulica'], ['MATERIAL', 'Hidráulica'], ['COMPOSICAO', undefined],
    ]);
  });

  it('importa a categoria do item pelo CSV', () => {
    const itens = lerItensPreco('codigo;descricao;unidade;tipo;valor;categoria\nP1;Sifão;UN;MATERIAL;19,50;Hidráulica');
    expect(itens).toEqual([{ codigo: 'P1', descricao: 'Sifão', unidade: 'UN', tipo: 'MATERIAL', preco: 19.5, categoria: 'Hidráulica' }]);
  });

  it('cadastra itens SINAPI manualmente e vincula a categoria ao contrato', async () => {
    prismaMock.contrato.findFirst.mockResolvedValue({
      id: 'contrato-1', itens: [{ categoriaCivil: { id: 'hidraulica', nome: 'Hidráulica' } }],
    } as never);
    prismaMock.tabelaPrecoContrato.create.mockResolvedValue({ id: 't1', origem: 'SINAPI' } as never);
    const res = await request(app).post('/contratos/contrato-1/precos').set(auth('OPERADOR')).send({
      nome: 'Referência', origem: 'SINAPI', dataBase: '2026-08', emitidaEm: '2026-09-11', localidade: 'FLORIANÓPOLIS', desconto: '0', bdi: '0',
      categoria: 'Hidráulica',
      itens: [{ codigo: 'P1', descricao: 'Fornecimento e instalação de sifão', unidade: 'UN', tipo: 'COMPOSICAO', preco: 19.5 }],
    });
    expect(res.status).toBe(201);
    expect(prismaMock.tabelaPrecoContrato.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ emitidaEm: new Date('2026-09-11'), localidade: 'FLORIANÓPOLIS' }),
    });
    expect(prismaMock.itemSinapi.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ codigo: 'P1', tipo: 'COMPOSICAO', categoriaCivilId: 'hidraulica', tabelaPrecoId: 't1' })],
    });
  });

  it('calcula as validades a partir da competência ou emissão', () => {
    expect(calcularVigencia('SINAPI', '2026-08').validaAte.toISOString()).toBe('2027-08-31T00:00:00.000Z');
    expect(calcularVigencia('ORCAMENTO', '2026-09-11').validaAte.toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(() => calcularVigencia('ORCAMENTO', '2026-02-31')).toThrow('Data de referência inválida');
  });

  it('ignora a competência desativada e usa a anterior ainda vigente', async () => {
    const agora = hojeCivil();
    prismaMock.tabelaPrecoContrato.findMany.mockResolvedValue([
      { id: 'recente', origem: 'SINAPI', dataBase: agora, validaAte: agora, ativo: false },
      { id: 'anterior', origem: 'SINAPI', dataBase: new Date(agora.getTime() - 86400000), validaAte: agora, ativo: true },
    ] as never);
    await expect(tabelasParaChamado('contrato-1')).resolves.toEqual(['anterior']);
  });

  it('permite desativar a referência e editar a validade, mas recusa ativação vencida', async () => {
    const rota = '/contratos/contrato-1/precos/t1';
    const registro = { id: 't1', ativo: true, dataBase: new Date('2000-01-01'), validaAte: new Date('2000-12-31') };
    prismaMock.tabelaPrecoContrato.findFirst.mockResolvedValue(registro as never);
    prismaMock.tabelaPrecoContrato.update.mockResolvedValue({ ...registro, ativo: false } as never);
    expect((await request(app).patch(rota).set(auth('OPERADOR')).send({ ativo: false })).status).toBe(200);
    expect((await request(app).patch(rota).set(auth('OPERADOR')).send({ ativo: true })).status).toBe(422);
    const validaAte = hojeCivil().toISOString().slice(0, 10);
    expect((await request(app).patch(rota).set(auth('OPERADOR')).send({ ativo: true, validaAte })).status).toBe(200);
    expect(prismaMock.tabelaPrecoContrato.update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: { ativo: true, validaAte: hojeCivil() },
    }));
  });

  it('aplica o desconto e o BDI da tabela vigente e recusa tabela vencida', async () => {
    const tabela = { id: 't1', origem: 'SINAPI', dataBase: hojeCivil(), validaAte: hojeCivil(), descontoPercentual: 30.01, bdiPercentual: 22.12 };
    prismaMock.tabelaPrecoContrato.findMany.mockResolvedValue([tabela] as never);
    prismaMock.itemSinapi.findUnique.mockResolvedValue({ ativo: true, preco: 19.5, tabelaPrecoId: 't1', tabelaPreco: tabela } as never);
    await expect(valoresDoItemCivil('item-1', 'contrato-1', 0)).resolves.toMatchObject({ valorUnitario: 16.67, desconto: 30.01 });
    prismaMock.tabelaPrecoContrato.findMany.mockResolvedValue([{ ...tabela, validaAte: new Date('2000-01-01') }] as never);
    await expect(valoresDoItemCivil('item-1', 'contrato-1', 0)).rejects.toThrow('tabela vigente deste contrato');
  });
});
