import type { Request, Response } from 'express';
import { dadosVisiveisUnidade } from '../src/modules/unidades/gestao-unidade.schema';
import { unidadesRouter } from '../src/modules/unidades/unidades.routes';
describe('Gestão de unidade — projeção de acesso', () => {
  it('não devolve dados técnicos ao perfil unidade', () => {
    expect(dadosVisiveisUnidade({ telefone:'123', elevador:'SIM', hidrantes:'SIM', edificacoes:[{ppci:'interno'}], residuos:[] })).toEqual({telefone:'123',elevador:'SIM',residuos:[]});
  });
  it.each([
    ['patch', '/:id/gestao'],
    ['post', '/:id/gestao/documentos'],
  ])('restringe %s %s aos operadores autorizados', (metodo, rota) => {
    const camada = unidadesRouter.stack.find((item) => item.route?.path === rota && item.route.methods[metodo]);
    const autorizar = camada?.route.stack[0].handle;
    expect(autorizar).toBeDefined();
    const verificar = (perfil: string, permissoes: string[]) => {
      const proximo = jest.fn();
      autorizar!({ usuario: { perfil, permissoes } } as Request, {} as Response, proximo);
      return proximo;
    };
    expect(() => verificar('UNIDADE', [])).toThrow('permissão');
    expect(() => verificar('OPERADOR', ['MANUTENCAO_CONSULTAR'])).toThrow('permissão');
    expect(verificar('OPERADOR', ['MANUTENCAO_TRIAR'])).toHaveBeenCalledTimes(1);
    expect(verificar('OPERADOR', ['CONFIGURACOES_GERENCIAR'])).toHaveBeenCalledTimes(1);
  });
});
