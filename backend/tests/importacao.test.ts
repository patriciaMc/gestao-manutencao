import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';

const app = criarApp();

function enviarCsv(conteudo: string, perfil: 'GALPAO' | 'UNIDADE' = 'GALPAO') {
  return request(app)
    .post('/importacao/csv')
    .set(auth(perfil, { unidadeId: 'galpao-1' }))
    .attach('arquivo', Buffer.from(conteudo, 'utf-8'), 'inventario.csv');
}

const CSV_VALIDO = `tombamento,descricao,tipo_codigo,unidade,estado_conservacao,emenda_parlamentar
30001/2026,Autoclave Vertical 21L,AUT-V21,UBS Centro,BOM,nao
30002/2026,Autoclave Vertical 21L,AUT-V21,UBS Norte,OTIMO,sim`;

describe('Importação CSV (UC01, RF05, FA06)', () => {
  beforeEach(() => {
    prismaMock.unidade.findMany.mockResolvedValue([
      { id: 'u-1', nome: 'UBS Centro' },
      { id: 'u-2', nome: 'UBS Norte' },
    ] as never);
    prismaMock.tipoEquipamento.findMany.mockResolvedValue([
      { id: 't-1', codigo: 'AUT-V21', nome: 'Autoclave Vertical 21 L' },
    ] as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.equipamento.create.mockResolvedValue({ id: 'novo', unidadeId: 'u-1' } as never);
  });

  it('importa arquivo válido com movimentações e auditoria', async () => {
    const res = await enviarCsv(CSV_VALIDO);
    expect(res.status).toBe(200);
    expect(res.body.importados).toBe(2);
    expect(res.body.conflitos).toEqual([]);
    expect(prismaMock.equipamento.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.movimentacao.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('bloqueia arquivo sem as colunas obrigatórias (FA06)', async () => {
    const res = await enviarCsv('a,b,c\n1,2,3');
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('colunas ausentes');
    expect(prismaMock.equipamento.create).not.toHaveBeenCalled();
  });

  it('bloqueia integralmente arquivo com linhas inválidas (importação atômica)', async () => {
    const csv = `tombamento,descricao,tipo_codigo,unidade,estado_conservacao
30001/2026,Autoclave,AUT-V21,UBS Centro,BOM
,Sem tombamento,AUT-V21,UBS Centro,ESTADO_INVALIDO`;
    const res = await enviarCsv(csv);
    expect(res.status).toBe(422);
    expect(prismaMock.equipamento.create).not.toHaveBeenCalled();
  });

  it('ignora tombamentos já existentes e gera relatório de conflitos (FA06)', async () => {
    prismaMock.equipamento.findMany.mockResolvedValue([
      { tombamento: '30001/2026' },
    ] as never);
    const res = await enviarCsv(CSV_VALIDO);
    expect(res.status).toBe(200);
    expect(res.body.importados).toBe(1);
    expect(res.body.conflitos).toEqual(['30001/2026']);
  });

  it('bloqueia unidade/tipo não cadastrados', async () => {
    const csv = `tombamento,descricao,tipo_codigo,unidade,estado_conservacao
30001/2026,Autoclave,CODIGO-INEXISTENTE,UBS Inexistente,BOM`;
    const res = await enviarCsv(csv);
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('não cadastrad');
  });

  it('bloqueia tombamento duplicado dentro do próprio arquivo', async () => {
    const csv = `tombamento,descricao,tipo_codigo,unidade,estado_conservacao
30001/2026,Autoclave,AUT-V21,UBS Centro,BOM
30001/2026,Autoclave,AUT-V21,UBS Norte,BOM`;
    const res = await enviarCsv(csv);
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('duplicado');
  });

  it('somente Galpão e Gestor de Patrimônio importam (RBAC)', async () => {
    const res = await enviarCsv(CSV_VALIDO, 'UNIDADE');
    expect(res.status).toBe(403);
  });

  it('rejeita requisição sem arquivo', async () => {
    const res = await request(app)
      .post('/importacao/csv')
      .set(auth('GALPAO', { unidadeId: 'galpao-1' }));
    expect(res.status).toBe(422);
  });
});

describe('Importação com catálogo patrimonial', () => {
  const csv = [
    'tombamento;descricao;unidade;tipo_unidade;setor;familia;tipo_codigo;tipo_nome;estado_conservacao;grupo',
    '0001;Contra-ângulo;UBSF Modelo;UBSF;Odontologia;Periféricos Odontológicos;ANG;Contra-ângulo;BOM;PERIFERICO',
    '0002;Compressor;UBSF Modelo;UBSF;Odontologia;Compressores Odontológicos;CMP;Compressor;BOM;EQUIPAMENTO',
  ].join('\n');

  function enviar(conteudo: string, confirmar = false, perfil: 'OPERADOR' | 'UNIDADE' = 'OPERADOR') {
    return request(app).post(`/importacao/cadastro?confirmar=${confirmar}`)
      .set(auth(perfil)).attach('arquivo', Buffer.from(conteudo), 'inventario.csv');
  }

  beforeEach(() => {
    prismaMock.unidade.findMany.mockResolvedValue([]);
    prismaMock.setor.findMany.mockResolvedValue([]);
    prismaMock.categoria.findMany.mockResolvedValue([
      { id: 'c1', nome: 'Periféricos Odontológicos' },
      { id: 'c2', nome: 'Compressores Odontológicos' },
    ] as never);
    prismaMock.tipoEquipamento.findMany.mockResolvedValue([
      { id: 't1', codigo: 'ANG', nome: 'Contra-ângulo Odontológico', categoriaId: 'c1', nomesAlternativos: ['Contra-ângulo'], grupoChamado: 'PERIFERICO' },
      { id: 't2', codigo: 'CMP', nome: 'Compressor Odontológico', categoriaId: 'c2', nomesAlternativos: ['Compressor'], grupoChamado: 'EQUIPAMENTO' },
    ] as never);
    prismaMock.equipamento.findMany.mockResolvedValue([]);
  });

  it('confere as famílias e reutiliza unidade e setor da própria planilha antes de gravar', async () => {
    const previa = await enviar(csv);
    expect(previa.status).toBe(200);
    expect(previa.body).toMatchObject({ bens: 2, unidades: 1, setores: 1, familias: 0, tipos: 0, totalErros: 0 });
    expect(prismaMock.equipamento.createMany).not.toHaveBeenCalled();

    const confirmado = await enviar(csv, true);
    expect(confirmado.status).toBe(200);
    const bens = prismaMock.equipamento.createMany.mock.calls[0][0]?.data;
    expect(bens).toEqual([
      expect.objectContaining({ tombamento: '0001', descricao: 'Contra-ângulo Odontológico', setorId: expect.any(String) }),
      expect.objectContaining({ tombamento: '0002', setorId: expect.any(String) }),
    ]);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('ignora tombamento cadastrado, mas impede confirmação com duplicata no arquivo', async () => {
    prismaMock.equipamento.findMany.mockResolvedValue([{ tombamento: '0001' }] as never);
    expect((await enviar(csv)).body.conflitos).toEqual(['0001']);
    const duplicado = await enviar(csv.replace('0002;', '0001;'), true);
    expect(duplicado.status).toBe(422);
    expect(prismaMock.equipamento.createMany).not.toHaveBeenCalled();
  });

  it('restringe o cadastro em bloco ao operador autorizado', async () => {
    expect((await enviar(csv, true, 'UNIDADE')).status).toBe(403);
  });
});
