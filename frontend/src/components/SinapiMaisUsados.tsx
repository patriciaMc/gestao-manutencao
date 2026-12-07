import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { ItemSinapi } from '../types';
import { chaveMaisUsados,lerMaisUsados,salvarMaisUsados,removerMaisUsados } from '../utils/sinapiMaisUsados';
import { useAuth } from '../auth/AuthContext';
export function SinapiMaisUsados({chamadoId,contrato,item,versao,selecionar}:{chamadoId:string;contrato:string;item?:ItemSinapi;versao:number;selecionar:(i:ItemSinapi)=>void}) {
 const {usuario}=useAuth();const chave=chaveMaisUsados(usuario?.prestadorId||usuario?.id||'sem-sessao',contrato);
 const [aberto,setAberto]=useState(false),[lista,setLista]=useState(()=>lerMaisUsados(chave)),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(false);
 useEffect(()=>setLista(lerMaisUsados(chave)),[chave,versao]);
 async function escolher(codigo:string){setErro('');setCarregando(true);try{
  const atuais=await api.get<ItemSinapi[]>(`/sinapi?manutencaoId=${encodeURIComponent(chamadoId)}&busca=${encodeURIComponent(codigo)}`);
  const correspondentes=atuais.filter(i=>i.codigo===codigo&&i.tabelaPreco?.origem!=='ORCAMENTO');
  if(correspondentes.length>1)throw new Error('Há Mais de Uma Referência Vigente para Este Código. Escolha a Tabela Correta na Busca.');
  const atual=correspondentes[0];
  if(!atual)throw new Error('Código indisponível na tabela vigente ou não permitido pelo contrato deste chamado.');
  selecionar(atual);document.getElementById('medicao-quantidade')?.focus();
 }catch(e){setErro((e as Error).message);}finally{setCarregando(false);}}
 return <section className="sinapi-mais-usados"><button type="button" className="btn btn-outline" aria-expanded={aberto} onClick={()=>setAberto(!aberto)}>Cadastrar Códigos SINAPI Mais Usados</button>
 {aberto&&<div><h3>Códigos SINAPI Mais Usados</h3><p>Selecione um código na busca e salve-o como atalho. Os códigos adicionados à medição entram automaticamente nesta lista. Cada atalho consulta novamente a tabela vigente e a regra do contrato.</p>
 <button type="button" className="btn btn-outline" disabled={!item||item.tabelaPreco?.origem==='ORCAMENTO'} onClick={()=>{if(item){try{setLista(salvarMaisUsados(chave,item,false));setErro('');}catch{setErro('Não foi possível salvar os atalhos neste navegador.');}}}}>Cadastrar Código Selecionado</button>
 {erro&&<p role="alert">{erro}</p>}
 <ul>{lista.map(c=><li key={c.codigo}><button type="button" className="btn btn-outline" disabled={carregando} onClick={()=>void escolher(c.codigo)}><strong>{c.codigo}</strong> · {c.descricao} · {c.usos} Uso(S)</button><button type="button" className="btn btn-outline" aria-label={`Remover Código ${c.codigo}`} onClick={()=>{try{setLista(removerMaisUsados(chave,c.codigo));}catch{setErro('Não foi possível remover o atalho.');}}}>×</button></li>)}</ul>{!lista.length&&<p>Nenhum código salvo para este contrato.</p>}
 <small>Os atalhos ficam neste navegador e são separados por prestador e contrato. Um código salvo não autoriza sua cobrança.</small>
 </div>}</section>;
}
