import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';
const app=criarApp(), id='99999999-9999-4999-8999-999999999999';
const externo=()=>auth('TERCEIRIZADA',{prestadorId:'p1'});
it('lista somente pesquisas do prestador e de seus chamados',async()=>{
 prismaMock.pesquisaOrcamento.findMany.mockResolvedValue([]);
 expect((await request(app).get('/orcamentos').set(externo())).status).toBe(200);
 expect(prismaMock.pesquisaOrcamento.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{prestadorId:'p1',manutencao:{contrato:{prestadorId:'p1'}}}}));
});
it('nega consulta a unidade e a prestador sem empresa',async()=>{
 expect((await request(app).get('/orcamentos').set(auth('UNIDADE'))).status).toBe(403);
 expect((await request(app).get('/orcamentos').set(auth('TERCEIRIZADA'))).status).toBe(403);
});
it('não deixa o prestador aprovar a própria pesquisa',async()=>{
 expect((await request(app).post(`/orcamentos/${id}/decidir`).set(externo()).send({})).status).toBe(403);
 expect(prismaMock.pesquisaOrcamento.updateMany).not.toHaveBeenCalled();
});
it('exige as quatro conferências e parecer para aprovar',async()=>{
 const r=await request(app).post(`/orcamentos/${id}/decidir`).set(auth('OPERADOR')).send({status:'APROVADO',indice:0,parecer:'Conferido conforme documentos.',cadastroConferido:false,independenciaConferida:true,comparabilidadeConferida:true,documentosConferidos:true});
 expect(r.status).toBe(422);expect(prismaMock.pesquisaOrcamento.updateMany).not.toHaveBeenCalled();
});
it('decide de forma condicional sem liberar execução ou pagamento',async()=>{
 prismaMock.pesquisaOrcamento.updateMany.mockResolvedValue({count:1});
 prismaMock.pesquisaOrcamento.findUniqueOrThrow.mockResolvedValue({id,status:'APROVADO'} as never);
 const r=await request(app).post(`/orcamentos/${id}/decidir`).set(auth('OPERADOR')).send({status:'APROVADO',indice:1,parecer:'Proposta compatível e documentos conferidos.',cadastroConferido:true,independenciaConferida:true,comparabilidadeConferida:true,documentosConferidos:true});
 expect(r.status).toBe(200);expect(prismaMock.pesquisaOrcamento.updateMany).toHaveBeenCalledWith(expect.objectContaining({where:{id,status:'EM_ANALISE'}}));
 expect(prismaMock.manutencao.update).not.toHaveBeenCalled();expect(prismaMock.manutencao.updateMany).not.toHaveBeenCalled();
});
it('protege os PDFs por vínculo e nega arquivo de outro prestador',async()=>{
 prismaMock.pesquisaOrcamento.findFirst.mockResolvedValue(null);
 expect((await request(app).get(`/orcamentos/${id}/arquivo/0`).set(externo())).status).toBe(404);
 expect(prismaMock.pesquisaOrcamento.findFirst).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({prestadorId:'p1',id})}));
});

const payload=()=>({descricao:'Registro de pressão 3/4',unidade:'UN',quantidade:'2',justificativa:'Pesquisa de três lojas locais com itens idênticos.',independentes:true,equivalentes:true,lojas:['18.091.212/0001-97','11.222.333/0001-81','11.444.777/0001-61'].map((cnpj,i)=>({razaoSocial:`Loja ${i+1}`,cnpj,endereco:'Rua de teste 1',telefone:'47999999999',email:'loja@example.org',vendedor:'Responsável',assinatura:'Assinatura no rodapé',dataProposta:'2026-12-01',validade:'2026-12-30',preco:'10.00',frete:'0',grupo:`Grupo ${i+1}`,socios:`Sócio ${i+1}`,consultaEm:'2026-12-06',fonteConsulta:'https://www.gov.br/',ativa:true}))});
function envio(d=payload(),n=3){let r=request(app).post('/orcamentos').set(externo()).field('manutencaoId',id).field('dados',JSON.stringify(d));for(let i=0;i<n;i++)r=r.attach('arquivos',Buffer.from(`%PDF-1.4\n% Proposta ficticia ${i}\n%%EOF`),{filename:`loja-${i}.pdf`,contentType:'application/pdf'});return r;}
it('exige três PDFs e não grava uma pesquisa incompleta',async()=>{expect((await envio(payload(),2)).status).toBe(422);expect(prismaMock.pesquisaOrcamento.create).not.toHaveBeenCalled();});
it('recusa CNPJ de matriz e filial antes da gravação',async()=>{const d=payload();d.lojas[1].cnpj=d.lojas[0].cnpj;expect((await envio(d)).status).toBe(422);expect(prismaMock.pesquisaOrcamento.create).not.toHaveBeenCalled();});
it('não aceita upload relacionado a chamado de outro prestador',async()=>{prismaMock.manutencao.findFirst.mockResolvedValue(null);expect((await envio()).status).toBe(404);expect(prismaMock.pesquisaOrcamento.create).not.toHaveBeenCalled();});
it('grava três documentos e o autor sem alterar o chamado',async()=>{
 prismaMock.manutencao.findFirst.mockResolvedValue({id} as never);
 prismaMock.pesquisaOrcamento.create.mockResolvedValue({id,status:'EM_ANALISE'} as never);
 const r=await envio();
 // O teste remove somente os três arquivos que ele próprio acabou de criar.
 const arquivos=prismaMock.pesquisaOrcamento.create.mock.calls[0]?.[0].data.arquivos as string[]|undefined;
 if(arquivos){const fs=await import('fs/promises');const {LAUDOS_DIR}=await import('../src/lib/uploads');const path=await import('path');await Promise.all(arquivos.map(a=>fs.rm(path.join(LAUDOS_DIR,a),{force:true})));}
 expect(r.status).toBe(201);expect(arquivos).toHaveLength(3);
 expect(prismaMock.manutencao.findFirst).toHaveBeenCalledWith(expect.objectContaining({where:{id,tipo:'CIVIL',contrato:{prestadorId:'p1'}}}));
 expect(prismaMock.manutencao.updateMany).not.toHaveBeenCalled();
});
