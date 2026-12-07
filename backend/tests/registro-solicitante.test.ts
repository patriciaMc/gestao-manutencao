import { prismaMock } from './prisma-mock';
import { registrarSolicitante } from '../src/modules/manutencoes/manutencoes.service';
import type { AuthPayload } from '../src/middlewares/auth';
import type { Prisma } from '@prisma/client';
const tx=prismaMock as unknown as Prisma.TransactionClient;
it('registra a identidade da sessão da manutenção sem usar nome enviado no formulário',async()=>{
 const usuario={sub:'autor-original',nome:'Marcos do Setor',perfil:'OPERADOR',unidadeId:null} as AuthPayload;
 expect(await registrarSolicitante(usuario,tx)).toEqual({id:'autor-original',nome:'Marcos do Setor',perfil:'OPERADOR',origem:'SETOR_MANUTENCAO',unidadeId:null,unidadeNome:null});
 expect(prismaMock.unidade.findUnique).not.toHaveBeenCalled();
});
it('registra qual usuário da unidade abriu a solicitação e o nome da unidade naquele momento',async()=>{
 prismaMock.unidade.findUnique.mockResolvedValue({nome:'UBSF Centro'} as never);
 const registro=await registrarSolicitante({sub:'ana',nome:'Ana Souza',perfil:'UNIDADE',unidadeId:'u1'} as AuthPayload,tx);
 expect(registro).toMatchObject({id:'ana',nome:'Ana Souza',origem:'UNIDADE',unidadeId:'u1',unidadeNome:'UBSF Centro'});
 expect(prismaMock.unidade.findUnique).toHaveBeenCalledWith({where:{id:'u1'},select:{nome:true}});
});
