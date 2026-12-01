import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { auth } from './helpers';
import { criarApp } from '../src/app';
import { lerCsv, prepararEdificacoes, MODELOS } from '../src/modules/unidades/sci-importacao.service';
const ed={unidade:'CAC',edificacao_ref:'CAC-01',nome_edificacao:'Principal'};
describe('Importação SCI',()=>{
  it('preserva dados anteriores quando vazios ou desconhecidos, incluindo zero explícito',()=>{
    const a=prepararEdificacoes([], [ed], [], [{edificacao_ref:'CAC-01',tipo:'Extintores',existencia:'SIM',previsto:'3',instalado:'0'}]);
    const b=prepararEdificacoes(a,[ed],[],[{edificacao_ref:'CAC-01',tipo:'Extintores',existencia:'DESCONHECIDO',previsto:'',instalado:''}]);
    expect(b[0].sistemas.find(s=>s.tipo==='Extintores')).toMatchObject({existencia:'SIM',previsto:3,instalado:0});
    expect(b[0].id).toBe(a[0].id);
  });
  it('rejeita duplicidade, referência inválida e quantidade negativa',()=>{
    expect(()=>prepararEdificacoes([], [ed,ed], [], [])).toThrow();
    expect(()=>prepararEdificacoes([], [ed], [], [{edificacao_ref:'X',tipo:'Extintores'}])).toThrow();
    expect(()=>prepararEdificacoes([], [ed], [], [{edificacao_ref:'CAC-01',tipo:'Extintores',previsto:'-1'}])).toThrow();
  });
  it('valida cabeçalho do CSV',()=>{
    expect(lerCsv('Edificacoes_SCI',Buffer.from('\uFEFF'+MODELOS.Edificacoes_SCI.join(';')+'\nCAC;CAC-01;Principal;;;;;'))).toHaveLength(1);
    expect(()=>lerCsv('Edificacoes_SCI',Buffer.from('unidade;nome\nCAC;Principal'))).toThrow();
  });
});

describe('API de importação SCI', () => {
  const app = criarApp();
  const rota = '/unidades/gestao/sci/importar';
  const unidade = { id: '77777777-7777-4777-8777-777777777777', nome: 'Unidade Fictícia SCI', ativo: true, dadosGestao: { residuos: ['RECICLAVEL'] } };
  const csv = Buffer.from(MODELOS.Edificacoes_SCI.join(';') + '\nUnidade Fictícia SCI;01;Prédio principal;;;;;');
  const operador = auth('OPERADOR', { permissoes: ['CONFIGURACOES_GERENCIAR'] });
  const enviar = (credencial: ReturnType<typeof auth>, versao?: string) => {
    const req = request(app).post(rota).set(credencial).field('confirmar', String(Boolean(versao)));
    if (versao) req.field('versao', versao);
    return req.attach('Edificacoes_SCI', csv, 'edificacoes.csv');
  };

  it('restringe o lote ao operador autorizado e só grava uma prévia válida', async () => {
    prismaMock.unidade.findMany.mockResolvedValue([unidade] as never);
    prismaMock.unidade.findUnique.mockResolvedValue(unidade as never);
    expect((await enviar(auth('UNIDADE', { unidadeId: unidade.id }))).status).toBe(403);
    const previa = await enviar(operador);
    expect(previa.status).toBe(200);
    expect(previa.body).toMatchObject({ importado: false, unidades: [{ unidade: unidade.nome, novas: 1 }] });
    expect(prismaMock.unidade.update).not.toHaveBeenCalled();

    const alterada = { ...unidade, dadosGestao: { residuos: [] } };
    prismaMock.unidade.findUnique.mockResolvedValueOnce(alterada as never);
    expect((await enviar(operador, previa.body.versao)).status).toBe(409);
    expect(prismaMock.unidade.update).not.toHaveBeenCalled();

    expect((await enviar(operador, previa.body.versao)).status).toBe(200);
    expect(prismaMock.unidade.update).toHaveBeenCalledWith({
      where: { id: unidade.id },
      data: { dadosGestao: { residuos: ['RECICLAVEL'], edificacoes: expect.arrayContaining([
        expect.objectContaining({ nome: 'Prédio principal' }),
      ]) } },
    });
  });
});
