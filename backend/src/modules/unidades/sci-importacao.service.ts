import { parse } from 'csv-parse/sync';
import { randomUUID, createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import { edificacoesSchema, objetoGestao } from './gestao-unidade.schema';

export const MODELOS = {
  Edificacoes_SCI: ['unidade','edificacao_ref','nome_edificacao','documentacaoCBVJ','migracao','processoCBVJ','processoESCI','observacoes'],
  Documentacao_SCI: ['unidade','edificacao_ref','tipo_documento','existencia','emissor','processo','numero','re','aprovacao','emissao','validade','observacoes'],
  Sistemas_SCI: ['unidade','edificacao_ref','tipo','existencia','previsto','instalado','condicao'],
} as const;
type Aba = keyof typeof MODELOS;
type Linha = Record<string,string>;
type Ed = import('zod').infer<typeof edificacoesSchema>[number];
const DOCS = {'PPCI':'ppci','RPCI':'rpci','Habite-se':'habiteSe','Atestado de Funcionamento':'atestado','Atestado de construção, reforma ou ampliação':'reforma'} as const;
const SISTEMAS = ['Extintores','Hidrantes','Mangueiras','Bombas de incêndio','Detectores de fumaça','Detectores térmicos','Central de alarme','Acionadores manuais','Sirenes','Iluminação de emergência','Sinalização de emergência','Sprinklers','Portas corta-fogo','Reserva técnica (litros)','Brigadistas','Mangotinhos','Abrigos','Esguichos','Chaves Storz','Barras antipânico'];
const novoDoc = () => ({existencia:'DESCONHECIDO',emissor:'DESCONHECIDO',processo:'',numero:'',re:'',aprovacao:'DESCONHECIDO',emissao:'',validade:'',observacoes:''} as const);
const novoSistema = (tipo:string):Ed['sistemas'][number] => ({tipo,existencia:'DESCONHECIDO',previsto:null,instalado:null,condicao:'DESCONHECIDO'});
const novaEd = (nome:string):Ed => ({id:randomUUID(),nome,ppci:novoDoc(),rpci:novoDoc(),habiteSe:novoDoc(),atestado:novoDoc(),reforma:novoDoc(),documentacaoCBVJ:'DESCONHECIDO',migracao:'DESCONHECIDO',processoCBVJ:'',processoESCI:'',observacoes:'',sistemas:SISTEMAS.map(novoSistema)});
const normal = (s:string) => s.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
function falha(m:string):never {throw new AppError(m,422);}
export function lerCsv(aba:Aba, buffer:Buffer):Linha[] {
  const texto=buffer.toString('utf8');
  if(texto.includes('\ufffd') || texto.includes('\0')) falha(aba+': utilize CSV UTF-8.');
  let tabela:string[][];
  try { tabela=parse(texto,{bom:true,trim:true,skip_empty_lines:true,delimiter:texto.split(/\r?\n/)[0].includes(';')?';':',',max_record_size:16000}); }
  catch {return falha(aba+': CSV inválido.');}
  const [cab,...linhas]=tabela;
  const esperado=MODELOS[aba] as readonly string[];
  if(!cab || cab.length!==esperado.length || new Set(cab).size!==cab.length || !esperado.every(c=>cab.includes(c))) falha(aba+': cabeçalho diferente do modelo.');
  if(linhas.length>5000) falha(aba+': limite de 5.000 linhas.');
  return linhas.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(cab.map((c,i)=>[c,r[i]])));
}
function patch(l:Linha, campos:readonly string[]) {
  return Object.fromEntries(campos.filter(c=>l[c] && l[c]!=='DESCONHECIDO').map(c=>[c,l[c]]));
}
function numero(v:string, tipo:string) {
  if(!/^\d+(?:[.,]\d+)?$/.test(v)) falha('Quantidade inválida: '+tipo);
  const n=Number(v.replace(',','.'));
  if(!Number.isFinite(n)||n>10000000||(!tipo.includes('litros')&&!Number.isInteger(n))) falha('Quantidade inválida: '+tipo);
  return n;
}
export function prepararEdificacoes(atuais:Ed[], linhas:Linha[], docs:Linha[], sistemas:Linha[]) {
  const lista=structuredClone(atuais);
  const refs=new Map<string,Ed>();
  const nomes=new Set<string>();
  for(const l of linhas){
    if(!l.edificacao_ref||!l.nome_edificacao) falha('Preencha edificacao_ref e nome_edificacao: '+l.unidade);
    const ref=normal(l.edificacao_ref), nome=normal(l.nome_edificacao);
    if(refs.has(ref)||nomes.has(nome)) falha('Edificação duplicada: '+l.nome_edificacao);
    nomes.add(nome);
    const encontrados=lista.filter(e=>normal(e.nome)===nome);
    if(encontrados.length>1) falha('Edificação ambígua: '+l.nome_edificacao);
    const ed=encontrados[0]??novaEd(l.nome_edificacao);
    if(!encontrados.length) lista.push(ed);
    Object.assign(ed,patch(l,['documentacaoCBVJ','migracao','processoCBVJ','processoESCI','observacoes']));
    refs.set(ref,ed);
  }
  const vistos=new Set<string>();
  for(const [tipo,registros] of [['doc',docs],['sistema',sistemas]] as const){
    for(const l of registros){
      const ed=refs.get(normal(l.edificacao_ref));
      if(!ed) falha('Referência de edificação não encontrada: '+l.edificacao_ref);
      const nome=tipo==='doc'?l.tipo_documento:l.tipo;
      const chave=tipo+':'+ed.id+':'+nome;
      if(vistos.has(chave)) falha('Linha duplicada: '+nome+' / '+l.edificacao_ref);
      vistos.add(chave);
      if(tipo==='doc'){
        const k=Object.entries(DOCS).find(([n])=>n===nome)?.[1];
        if(!k) falha('Tipo de documento inválido: '+nome);
        Object.assign(ed[k],patch(l,['existencia','emissor','processo','numero','re','aprovacao','emissao','validade','observacoes']));
        if(ed[k].existencia==='NAO_APLICAVEL'&&!ed[k].observacoes.trim()) falha('Informe justificativa: '+nome);
      }else{
        if(!SISTEMAS.includes(nome)) falha('Sistema desconhecido: '+nome);
        const s=ed.sistemas.find(x=>x.tipo===nome)??novoSistema(nome);
        if(!ed.sistemas.includes(s)) ed.sistemas.push(s);
        Object.assign(s,patch(l,['existencia','condicao']));
        if(l.previsto) s.previsto=numero(l.previsto,nome);
        if(l.instalado) s.instalado=numero(l.instalado,nome);
      }
    }
  }
  const resultado=edificacoesSchema.safeParse(lista);
  if(!resultado.success) falha('Dados SCI inválidos: '+resultado.error.issues.slice(0,5).map(i=>i.path.join('.')+' '+i.message).join('; '));
  return resultado.data;
}
export async function importarSCI(usuarioId:string, arquivos:Partial<Record<Aba,Buffer>>, confirmar:boolean, versao?:string){
  const eds=lerCsv('Edificacoes_SCI',arquivos.Edificacoes_SCI??Buffer.alloc(0));
  const docs=arquivos.Documentacao_SCI?lerCsv('Documentacao_SCI',arquivos.Documentacao_SCI):[];
  const sis=arquivos.Sistemas_SCI?lerCsv('Sistemas_SCI',arquivos.Sistemas_SCI):[];
  if(!eds.length) falha('Informe pelo menos uma edificação.');
  if(eds.length+docs.length+sis.length>10000) falha('Limite de 10.000 linhas por lote.');
  const nomes=[...new Set([...eds,...docs,...sis].map(l=>l.unidade))].sort();
  if(nomes.length>100||nomes.some(n=>!n)) falha('Informe unidades válidas; máximo de 100 por lote.');
  return prisma.$transaction(async(tx)=>{
    const unidades=await tx.unidade.findMany({where:{nome:{in:nomes},ativo:true},select:{id:true,nome:true},orderBy:{id:'asc'}});
    if(unidades.length!==nomes.length) falha('Unidades não encontradas ou inativas: '+nomes.filter(n=>!unidades.some(u=>u.nome===n)).join(', '));
    const hash=createHash('sha256');
    for(const aba of Object.keys(MODELOS) as Aba[]) hash.update(aba).update(arquivos[aba]??Buffer.alloc(0));
    const planos=[];
    for(const u of unidades){
      if(confirmar) await tx.$queryRaw`SELECT id FROM unidade WHERE id = ${u.id} FOR UPDATE`;
      const atual=await tx.unidade.findUnique({where:{id:u.id},select:{dadosGestao:true,ativo:true,nome:true}});
      if(!atual||!atual.ativo||atual.nome!==u.nome) falha('Unidade alterada. Faça nova prévia.');
      const antes=objetoGestao(atual.dadosGestao);
      hash.update(u.id).update(JSON.stringify(antes));
      const existentes=edificacoesSchema.safeParse(antes.edificacoes??[]);
      if(!existentes.success) falha('Cadastro SCI existente inválido em '+u.nome);
      const depois=prepararEdificacoes(existentes.data,eds.filter(l=>l.unidade===u.nome),docs.filter(l=>l.unidade===u.nome),sis.filter(l=>l.unidade===u.nome));
      planos.push({u,antes,depois,resumo:{unidade:u.nome,novas:depois.length-existentes.data.length,edificacoes:eds.filter(l=>l.unidade===u.nome).length,documentos:docs.filter(l=>l.unidade===u.nome).length,sistemas:sis.filter(l=>l.unidade===u.nome).length}});
    }
    const token=hash.digest('hex');
    if(confirmar&&token!==versao) throw new AppError('A prévia mudou. Valide novamente antes de importar.',409);
    if(confirmar) for(const p of planos){
      const dados={...p.antes,edificacoes:p.depois} as Prisma.InputJsonObject;
      await tx.unidade.update({where:{id:p.u.id},data:{dadosGestao:dados}});
      await registrarAuditoria({usuarioId,acao:'IMPORTAR_SCI',entidade:'unidade',entidadeId:p.u.id,dadosAntes:p.antes,dadosDepois:dados},tx);
    }
    return {versao:token,importado:confirmar,unidades:planos.map(p=>p.resumo)};
  },{timeout:30000});
}
