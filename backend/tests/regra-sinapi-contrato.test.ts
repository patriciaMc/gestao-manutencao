import { prismaMock } from './prisma-mock';
import { valoresDoItemCivil } from '../src/modules/sinapi/precos';
beforeEach(()=>{prismaMock.tabelaPrecoContrato.findMany.mockResolvedValue([]);prismaMock.itemSinapi.findUnique.mockResolvedValue({id:'i',ativo:true,tipo:'INSUMO',preco:'10',tabelaPrecoId:null,tabelaPreco:null} as never);});
it('recusa insumo quando o contrato exige somente composições',async()=>{
 prismaMock.contrato.findUnique.mockResolvedValue({regraSinapi:'COMPOSICOES'} as never);
 await expect(valoresDoItemCivil('i','c',0)).rejects.toThrow('somente composições');
});
it('recusa composição quando o contrato permite somente itens separados',async()=>{
 prismaMock.contrato.findUnique.mockResolvedValue({regraSinapi:'ITENS_SEPARADOS'} as never);
 prismaMock.itemSinapi.findUnique.mockResolvedValue({id:'i',ativo:true,tipo:'COMPOSICAO',preco:'10',tabelaPrecoId:null,tabelaPreco:null} as never);
 await expect(valoresDoItemCivil('i','c',0)).rejects.toThrow('somente itens separados');
});
it('mantém cálculo de desconto e consulta a regra vigente do contrato',async()=>{
 prismaMock.contrato.findUnique.mockResolvedValue({regraSinapi:'ITENS_SEPARADOS'} as never);
 expect((await valoresDoItemCivil('i','c',30)).valorUnitario).toBe(7);
 expect(prismaMock.contrato.findUnique).toHaveBeenCalledWith({where:{id:'c'},select:{regraSinapi:true}});
});
