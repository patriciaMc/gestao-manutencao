import { exigirSetorDoChamado } from '../../lib/escopo-triagem';
import { listar } from '../manutencoes/manutencoes.service';
import { entradaPublicacaoPreco, publicarPrecoOrcamento } from './publicar-preco';
import { Router } from 'express';
import { Perfil, Prisma } from '@prisma/client';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { LAUDOS_DIR, uploadLaudoPdf, assinaturaPdf, removerArquivosUpload } from '../../lib/uploads';
import { autenticar } from '../../middlewares/auth';
import { permitir, permitirCom } from '../../middlewares/rbac';
import { limitarFrequencia } from '../../middlewares/rateLimit';
import { validarBody } from '../../middlewares/validate';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { validarOrcamento, type DadosOrcamento } from './dados';

const texto = z.string().trim().min(1).max(1000);
const opcional = z.string().trim().max(1000).default('');
const loja = z.object({ razaoSocial:texto,cnpj:opcional,endereco:opcional,telefone:opcional,email:opcional,vendedor:opcional,assinatura:opcional,
 dataProposta:opcional,validade:opcional,preco:opcional,frete:opcional,grupo:opcional,socios:opcional,consultaEm:opcional,fonteConsulta:opcional,ativa:z.boolean().default(false) });
const esquema = z.object({ descricao:texto,unidade:opcional,quantidade:opcional,justificativa:opcional,lojas:z.array(loja).length(3),independentes:z.boolean().default(false),equivalentes:z.boolean().default(false) });
export const orcamentosRouter = Router();
orcamentosRouter.use(autenticar, permitirCom(['ORCAMENTOS_CONSULTAR', 'ORCAMENTOS_EDITAR'], Perfil.TERCEIRIZADA));
const incluir = {
 tabelaPublicada: { select: { id: true, dataBase: true, validaAte: true, referenciaSei: true,
  itens: { select: { codigo: true, descricao: true, unidade: true, preco: true }, take: 1 } } },
 manutencao: { select: { id:true,numero:true,titulo:true,unidade:{select:{nome:true}} } } } as const;
function escopo(req: import('express').Request): Prisma.PesquisaOrcamentoWhereInput {
 const u=req.usuario!;
 if(u.perfil==='TERCEIRIZADA') {
  if(!u.prestadorId)throw new AppError('Conta sem prestador.',403);
  return {prestadorId:u.prestadorId,manutencao:{contrato:{prestadorId:u.prestadorId}}};
 }
 return {};
}
orcamentosRouter.get('/equipamentos', async (req, res) => {
  exigirSetorDoChamado(req.usuario!, 'EQUIPAMENTO');
  const chamados = await listar(req.usuario!, { tipo: 'EQUIPAMENTO' });
  res.json(chamados.filter(m => m.status === 'AGUARDANDO_ORCAMENTO' || m.status === 'ORCAMENTO_REGISTRADO' || m.orcamentoValor != null)
    .map(({ id, numero, titulo, status, unidade, contrato, orcamentoValor }) => ({
      id, numero, titulo, status, unidade: { nome: unidade.nome }, contrato: contrato ? { numero: contrato.numero } : null, orcamentoValor,
    })));
});
orcamentosRouter.use((req, _res, next) => {
  exigirSetorDoChamado(req.usuario!, 'CIVIL');
  next();
});

orcamentosRouter.get('/',async(req,res)=>res.json(await prisma.pesquisaOrcamento.findMany({where:escopo(req),include:incluir,orderBy:{enviadoEm:'desc'},take:200})));
orcamentosRouter.post('/',permitir(Perfil.TERCEIRIZADA),limitarFrequencia({janelaMs:60000,max:10,chave:req=>req.usuario!.sub}),
 uploadLaudoPdf.array('arquivos',3),assinaturaPdf,async(req,res,next)=>{
 const arquivos=Array.isArray(req.files)?req.files:[];
 try {
  const prestadorId=req.usuario!.prestadorId;if(!prestadorId)throw new AppError('Conta sem prestador.',403);
  const id=z.string().uuid().parse(req.body.manutencaoId);
  const dados=esquema.parse(JSON.parse(String(req.body.dados||'{}'))) as DadosOrcamento;
  const erro=validarOrcamento(dados);if(erro)throw new AppError(erro,422);
  if(arquivos.length!==3)throw new AppError('Anexe exatamente três PDFs, um por loja.',422);
  const hashes=await Promise.all(arquivos.map(async f=>crypto.createHash('sha256').update(await fs.readFile(f.path)).digest('hex')));
  if(new Set(hashes).size!==3)throw new AppError('Envie documentos diferentes, um de cada loja.',422);
  const registro=await prisma.$transaction(async tx=>{
   const m=await tx.manutencao.findFirst({where:{id,tipo:'CIVIL',contrato:{prestadorId}},select:{id:true}});
   if(!m)throw new AppError('Chamado não encontrado para seu prestador.',404);
   const r=await tx.pesquisaOrcamento.create({data:{manutencaoId:id,prestadorId,dados:JSON.parse(JSON.stringify(dados)),arquivos:arquivos.map(f=>f.filename),enviadoPor:req.usuario!.nome||req.usuario!.sub,enviadoPorId:req.usuario!.sub},include:incluir});
   await registrarAuditoria({usuarioId:req.usuario!.sub,acao:'ENVIAR_PESQUISA_ORCAMENTO',entidade:'pesquisa_orcamento',entidadeId:r.id,dadosDepois:{manutencaoId:id,status:r.status}},tx);
   return r;
  });res.status(201).json(registro);
 }catch(e){await removerArquivosUpload(arquivos);next(e instanceof SyntaxError?new AppError('Dados do orçamento inválidos.',422):e);}
});
orcamentosRouter.get('/:id/arquivo/:indice',async(req,res)=>{
 const id=z.string().uuid().parse(req.params.id),indice=z.coerce.number().int().min(0).max(2).parse(req.params.indice);
 const r=await prisma.pesquisaOrcamento.findFirst({where:{...escopo(req),id}});if(!r)throw new AppError('Orçamento não encontrado.',404);
 const nome=(r.arquivos as string[])[indice];if(!nome||!/^[0-9a-f-]{36}\.pdf$/.test(nome))throw new AppError('Arquivo não encontrado.',404);
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Disposition','inline');
 res.sendFile(path.join(LAUDOS_DIR,nome),e=>{if(e&&!res.headersSent)res.status(404).json({mensagem:'PDF não encontrado.'});});
});
const decisao=z.object({status:z.enum(['APROVADO','DEVOLVIDO']),indice:z.number().int().min(0).max(2),parecer:z.string().trim().min(10).max(2000),cadastroConferido:z.boolean(),independenciaConferida:z.boolean(),comparabilidadeConferida:z.boolean(),documentosConferidos:z.boolean()}).refine(d=>d.status!=='APROVADO'||(d.cadastroConferido&&d.independenciaConferida&&d.comparabilidadeConferida&&d.documentosConferidos),{message:'Conclua as conferências antes de aprovar.'});
orcamentosRouter.post('/:id/decidir',permitirCom('ORCAMENTOS_EDITAR'),validarBody(decisao),async(req,res)=>{
 const id=z.string().uuid().parse(req.params.id);
 const dados={...req.body,autor:req.usuario!.nome||req.usuario!.sub,data:new Date().toISOString()};
 const r=await prisma.$transaction(async tx=>{
  const atualizado=await tx.pesquisaOrcamento.updateMany({where:{id,status:'EM_ANALISE'},data:{status:req.body.status,decisao:dados}});
  if(!atualizado.count)throw new AppError('O orçamento já foi decidido ou não foi encontrado.',409);
  await registrarAuditoria({usuarioId:req.usuario!.sub,acao:'DECIDIR_PESQUISA_ORCAMENTO',entidade:'pesquisa_orcamento',entidadeId:id,dadosDepois:dados},tx);
  return tx.pesquisaOrcamento.findUniqueOrThrow({where:{id},include:incluir});
 });res.json(r);
});

orcamentosRouter.post('/:id/publicar-preco',
  permitirCom('ORCAMENTOS_EDITAR'),
  validarBody(entradaPublicacaoPreco),
  async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const tabela = await publicarPrecoOrcamento(id, req.usuario!.sub, req.body);
    res.status(201).json(tabela);
  });
