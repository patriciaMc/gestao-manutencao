import { it,expect,beforeEach } from 'vitest';
import { chaveMaisUsados,lerMaisUsados,salvarMaisUsados,removerMaisUsados } from '../utils/sinapiMaisUsados';
import { capitalizarPalavras } from '../utils/format';
beforeEach(()=>localStorage.clear());
it('mantém artigos e preposições em minúsculas e siglas preservadas',()=>{
 expect(capitalizarPalavras('Refazer medição')).toBe('Refazer Medição');
 expect(capitalizarPalavras('Enviar a medição ao setor de manutenção')).toBe('Enviar a Medição ao Setor de Manutenção');
 expect(capitalizarPalavras('PDF da OS e itens SINAPI')).toBe('PDF da OS e Itens SINAPI');
});
it('cadastra manualmente, soma usos sem duplicar código e persiste por prestador/contrato',()=>{
 const chave=chaveMaisUsados('p1','contrato-1'),item={codigo:'88',descricao:'Adaptador'};
 salvarMaisUsados(chave,item,false);expect(lerMaisUsados(chave)[0]).toMatchObject({usos:0,manual:true});
 salvarMaisUsados(chave,item,true);salvarMaisUsados(chave,item,true);
 expect(lerMaisUsados(chave)).toHaveLength(1);expect(lerMaisUsados(chave)[0].usos).toBe(2);
 expect(lerMaisUsados(chaveMaisUsados('p2','contrato-1'))).toEqual([]);
 expect(lerMaisUsados(chaveMaisUsados('p1','contrato-2'))).toEqual([]);
 expect(removerMaisUsados(chave,'88')).toEqual([]);
});
it('não guarda preço ou quantidade e ordena pelos mais usados',()=>{
 const c=chaveMaisUsados('p','c');salvarMaisUsados(c,{codigo:'1',descricao:'Um'},true);salvarMaisUsados(c,{codigo:'2',descricao:'Dois'},true);salvarMaisUsados(c,{codigo:'1',descricao:'Um'},true);
 expect(lerMaisUsados(c)[0].codigo).toBe('1');expect(lerMaisUsados(c)[0]).not.toHaveProperty('preco');expect(lerMaisUsados(c)[0]).not.toHaveProperty('quantidade');
});
