import { dadosVisiveisUnidade, dadosSimplesSchema } from '../src/modules/unidades/gestao-unidade.schema';
describe('Gestão de unidade — projeção de acesso', () => {
  it('não devolve dados técnicos ao perfil unidade', () => {
    expect(dadosVisiveisUnidade({ telefone:'123', elevador:'SIM', hidrantes:'SIM', edificacoes:[{ppci:'interno'}], residuos:[] })).toEqual({telefone:'123',elevador:'SIM'});
  });
  it('rejeita alteração de dados técnicos pelo perfil unidade', () => {
    expect(dadosSimplesSchema.safeParse({elevador:'SIM',hidrantes:'NAO'}).success).toBe(false);
    expect(dadosSimplesSchema.safeParse({edificacoes:[]}).success).toBe(false);
    expect(dadosSimplesSchema.safeParse({splash:'SIM'}).success).toBe(true);
  });
});
