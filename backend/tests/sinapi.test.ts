import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
import { calcularVigencia, lerItensPreco } from '../src/modules/sinapi/importar-precos';
import { hojeCivil, valoresDoItemCivil } from '../src/modules/sinapi/precos';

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

  it('calcula as validades a partir da competência ou emissão', () => {
    expect(calcularVigencia('SINAPI', '2026-08').validaAte.toISOString()).toBe('2027-08-31T00:00:00.000Z');
    expect(calcularVigencia('ORCAMENTO', '2026-09-11').validaAte.toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(() => calcularVigencia('ORCAMENTO', '2026-02-31')).toThrow('Data de referência inválida');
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
