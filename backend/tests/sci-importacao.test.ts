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
