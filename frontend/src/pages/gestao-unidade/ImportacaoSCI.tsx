import { useState } from 'react';
import { api } from '../../api/client';
const MODELOS = {
  Edificacoes_SCI:['unidade','edificacao_ref','nome_edificacao','documentacaoCBVJ','migracao','processoCBVJ','processoESCI','observacoes'],
  Documentacao_SCI:['unidade','edificacao_ref','tipo_documento','existencia','emissor','processo','numero','re','aprovacao','emissao','validade','observacoes'],
  Sistemas_SCI:['unidade','edificacao_ref','tipo','existencia','previsto','instalado','condicao'],
} as const;
type Aba=keyof typeof MODELOS;
type Resultado={versao:string;importado:boolean;unidades:{unidade:string;novas:number;edificacoes:number;documentos:number;sistemas:number}[]};
function baixar(aba:Aba){
  const url=URL.createObjectURL(new Blob(['\uFEFF'+MODELOS[aba].join(';')+'\r\n'],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=aba+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ImportacaoSCI({aoImportar}:{aoImportar:()=>void}){
  const [arquivos,setArquivos]=useState<Partial<Record<Aba,File>>>({});
  const [previa,setPrevia]=useState<Resultado|null>(null);
  const [ocupado,setOcupado]=useState(false);const [erro,setErro]=useState('');const [sucesso,setSucesso]=useState('');
  async function enviar(confirmar:boolean){
    if(confirmar&&(!previa||!window.confirm('Confirmar atualização dos registros SCI das unidades listadas?')))return;
    setOcupado(true);setErro('');setSucesso('');
    try{
      const dados=new FormData();
      for(const aba of Object.keys(MODELOS) as Aba[]){const arq=arquivos[aba];if(arq)dados.append(aba,arq);}
      dados.append('confirmar',String(confirmar));if(confirmar&&previa)dados.append('versao',previa.versao);
      const r=await api.post<Resultado>('/unidades/gestao/sci/importar',dados);
      if(r.importado){setPrevia(null);setSucesso('Importação concluída: '+r.unidades.length+' unidade(s).');aoImportar();}else setPrevia(r);
    }catch(e){setPrevia(null);setErro(e instanceof Error?e.message:'Falha na importação.');}finally{setOcupado(false);}
  }
  return <details className="sci-importacao"><summary>Importar dados SCI em massa</summary>
    <p>Use somente as três abas SCI da planilha, exportadas individualmente como CSV UTF-8. Edificações é obrigatório; os outros dois arquivos são opcionais. Preencha o nome da edificação. Campos vazios ou DESCONHECIDO preservam dados anteriores.</p>
    <div className="sci-import-grid">{(Object.keys(MODELOS) as Aba[]).map(aba=><div key={aba} className="sci-import-arquivo">
      <label className="field">{aba.replaceAll('_',' ')}<input type="file" accept=".csv,text/csv" disabled={ocupado} onChange={e=>{const f=e.target.files?.[0];setArquivos(a=>({...a,[aba]:f}));setPrevia(null);setSucesso('');}}/></label>
      <button type="button" className="btn btn-outline" onClick={()=>baixar(aba)}>Baixar modelo CSV</button>
    </div>)}</div>
    <button type="button" className="btn btn-outline" disabled={ocupado||!arquivos.Edificacoes_SCI} onClick={()=>void enviar(false)}>Validar e visualizar prévia</button>
    {previa&&<><div className="sci-table-wrap"><table className="sci-table"><thead><tr><th>Unidade</th><th>Edificações</th><th>Novas</th><th>Documentos</th><th>Sistemas</th></tr></thead><tbody>{previa.unidades.map(u=><tr key={u.unidade}><th scope="row">{u.unidade}</th><td>{u.edificacoes}</td><td>{u.novas}</td><td>{u.documentos}</td><td>{u.sistemas}</td></tr>)}</tbody></table></div><button type="button" className="btn btn-primary" disabled={ocupado} onClick={()=>void enviar(true)}>Confirmar importação</button></>}
    {ocupado&&<p role="status">Processando…</p>}{erro&&<p role="alert" className="error-banner">{erro}</p>}{sucesso&&<p role="status">{sucesso}</p>}
  </details>;
}
