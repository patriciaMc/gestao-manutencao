import { useState, type FormEvent } from 'react';
import { AcoesEdicao } from './AcoesEdicao';
import { api } from '../../api/client';

type Presenca = 'SIM' | 'NAO' | 'DESCONHECIDO';
type Documento = { existencia: string; emissor: string; processo: string; numero: string; re: string; aprovacao: string; emissao: string; validade: string; observacoes: string };
type Sistema = { tipo: string; existencia: Presenca; previsto: number | null; instalado: number | null; condicao: string };
const DOCUMENTOS = [['ppci','PPCI'],['rpci','RPCI'],['habiteSe','Habite-se'],['atestado','Atestado de Funcionamento'],['reforma','Atestado de construção, reforma ou ampliação']] as const;
type ChaveDoc = typeof DOCUMENTOS[number][0];
export type Edificacao = Record<ChaveDoc,Documento> & { id: string; nome: string; documentacaoCBVJ: Presenca; migracao: string; processoCBVJ: string; processoESCI: string; sistemas: Sistema[]; observacoes: string };
const SISTEMAS = ['Extintores','Hidrantes','Mangueiras','Bombas de incêndio','Detectores de fumaça','Detectores térmicos','Central de alarme','Acionadores manuais','Sirenes','Iluminação de emergência','Sinalização de emergência','Sprinklers','Portas corta-fogo','Reserva técnica (litros)','Brigadistas','Mangotinhos','Abrigos','Esguichos','Chaves Storz','Barras antipânico'];
const novoDoc = (): Documento => ({existencia:'DESCONHECIDO',emissor:'DESCONHECIDO',processo:'',numero:'',re:'',aprovacao:'DESCONHECIDO',emissao:'',validade:'',observacoes:''});
const novaEdificacao = (): Edificacao => ({id:crypto.randomUUID(),nome:'',ppci:novoDoc(),rpci:novoDoc(),habiteSe:novoDoc(),atestado:novoDoc(),reforma:novoDoc(),documentacaoCBVJ:'DESCONHECIDO',migracao:'DESCONHECIDO',processoCBVJ:'',processoESCI:'',observacoes:'',sistemas:SISTEMAS.map(tipo=>({tipo,existencia:'DESCONHECIDO',previsto:null,instalado:null,condicao:'DESCONHECIDO'}))});
const rotulos: Record<string,string> = {SIM:'Sim',NAO:'Não',DESCONHECIDO:'Não informado',NAO_LOCALIZADO:'Não localizado',NAO_APLICAVEL:'Não aplicável (com justificativa)',CBVJ:'Bombeiros Voluntários de Joinville',CBMSC:'Bombeiros Militar de SC',APROVADO:'Aprovado',EM_ANALISE:'Em análise',PENDENTE:'Pendente',REPROVADO:'Reprovado',NAO_INICIADA:'Não iniciada',SOLICITADA:'Solicitada',EM_ANDAMENTO:'Em andamento',CONCLUIDA:'Concluída',OPERANTE:'Operante',INOPERANTE:'Inoperante',PARCIAL:'Parcial'};
function Opcoes({valor, valores, alterar}:{valor:string;valores:string[];alterar:(v:string)=>void}) {return <select value={valor} onChange={e=>alterar(e.target.value)}>{valores.map(v=><option key={v} value={v}>{rotulos[v]??v}</option>)}</select>}
const PRESENCA=['DESCONHECIDO','SIM','NAO'];
function validade(d:Documento) {
  if(d.existencia!=='SIM') return rotulos[d.existencia];
  if(!d.validade) return 'Validade não informada';
  const hoje=new Date(); const dataLocal=[hoje.getFullYear(),String(hoje.getMonth()+1).padStart(2,'0'),String(hoje.getDate()).padStart(2,'0')].join('-');
  const dias=Math.round((Date.parse(d.validade)-Date.parse(dataLocal))/86400000);
  return dias<0?'Vencido há '+(-dias)+' dias':dias===0?'Vence hoje':dias<=30?'Vence em '+dias+' dias':'Vigente — '+dias+' dias restantes';
}
export function SegurancaIncendio({rota,inicial,podeEditar,aoSalvar}:{rota:string;inicial:Edificacao[];podeEditar:boolean;aoSalvar?: () => void}) {
  const [lista,setLista]=useState(inicial); const [mensagem,setMensagem]=useState('');const [salvando,setSalvando]=useState(false);
  const [selecionada,setSelecionada]=useState(inicial[0]?.id??'');
  const [aba,setAba]=useState<'documentos'|'historico'|'sistemas'|'observacoes'>('documentos');
  const [ultimaListaSalva, setUltimaListaSalva] = useState(inicial);
  const [editando, setEditando] = useState(false);
  const [alterado,setAlterado]=useState(false);
  function editar(id:string, campos:Partial<Edificacao>){setAlterado(true);setLista(a=>a.map(x=>x.id===id?{...x,...campos}:x))}
  async function salvar(e:FormEvent){e.preventDefault();if(!podeEditar || !editando || salvando)return;if(lista.some(ed=>!ed.nome.trim()||DOCUMENTOS.some(([k])=>ed[k].existencia==='NAO_APLICAVEL'&&!ed[k].observacoes.trim()))){setMensagem('Informe o nome de todas as edificações e as justificativas de não aplicabilidade.');return;}setSalvando(true);setMensagem('');try{await api.patch(rota,{edificacoes:lista});setUltimaListaSalva(lista);setEditando(false);setAlterado(false);setMensagem('Segurança contra incêndio: dados salvos.');aoSalvar?.()}catch(err){setMensagem(err instanceof Error?err.message:'Falha ao salvar.')}finally{setSalvando(false)}}
  return <details className="equipamento-secao unidade-detalhe sci-painel"><summary><h3>Segurança contra Incêndio</h3></summary>
    {alterado&&<p className="unidade-texto-secundario">Existem alterações SCI ainda não salvas.</p>}
    <form onSubmit={salvar} noValidate>
    <p>Cadastre cada prédio ou bloco separadamente. Os dados da planilha são organizados em três partes: documentos e prazos, sistemas/equipamentos de prevenção e histórico de Bombeiros. A unidade e o endereço continuam sendo os dados cadastrais da unidade.</p>
    <div className="sci-mapa-dados" role="note"><strong>Como preencher:</strong><span><b>Documentação:</b> PPCI/RPCI, habite-se, atestados e processos.</span><span><b>Sistemas:</b> extintores, hidrantes, bombas, alarmes, iluminação, sinalização e demais equipamentos.</span><span><b>Brigada:</b> informe a quantidade em “Brigadistas”; nomes e certificados podem ser detalhados nas observações até o cadastro individual.</span></div>
    <div className="sci-indicadores"><div><span>Edificações</span><strong>{lista.length}</strong></div><div><span>Com atestado informado</span><strong>{lista.filter(e=>e.atestado.existencia==='SIM').length}</strong></div><div><span>Atestados vencidos</span><strong>{lista.filter(e=>validade(e.atestado).startsWith('Vencido')).length}</strong></div><div><span>PPCI não informado</span><strong>{lista.filter(e=>e.ppci.existencia==='DESCONHECIDO').length}</strong></div></div>
    <div className="sci-acoes"><label className="field">Edificação (Prédio ou Bloco)<select value={selecionada} onChange={e=>setSelecionada(e.target.value)}><option value="">Selecione uma Edificação</option>{lista.map(e=><option key={e.id} value={e.id}>{e.nome||'Nova Edificação'}</option>)}</select></label>
      <button type="button" className="btn btn-outline" disabled={!podeEditar||!editando||lista.length>=50||salvando} onClick={()=>{const ed=novaEdificacao();setLista(a=>[...a,ed]);setSelecionada(ed.id);setAba('documentos');setAlterado(true);}}>Adicionar Edificação</button></div>
    {lista.filter(e=>e.id===selecionada).map(ed=><fieldset key={ed.id} className="unidade-grupo"><legend>{ed.nome || 'Nova Edificação'}</legend>
      <fieldset className="unidade-grupo" disabled={!podeEditar || !editando || salvando}><label className="field">Nome/Identificação da Edificação<input required maxLength={160} placeholder="Ex.: Prédio principal, bloco da UBSF" value={ed.nome} onChange={e=>editar(ed.id,{nome:e.target.value})}/></label></fieldset>
      <div className="sci-abas" role="group" aria-label="Seções SCI">{([['documentos','Documentação'],['historico','Histórico CBVJ / e-SCI'],['sistemas','Sistemas preventivos'],['observacoes','Observações']] as const).map(([k,n])=><button type="button" key={k} aria-pressed={aba===k} onClick={()=>setAba(k)}>{n}</button>)}</div>
      <fieldset className="unidade-grupo" disabled={!podeEditar || !editando || salvando}><div hidden={aba!=='documentos'}><h4>Documentos e Regularização</h4>
      {DOCUMENTOS.map(([k,n])=>{const d=ed[k];const mudar=(p:Partial<Documento>)=>editar(ed.id,{[k]:{...d,...p}});return <details key={k} className="sci-documento"><summary><strong>{n}</strong><span className="sci-chip">{rotulos[d.existencia]}</span><span>{k==='atestado'?validade(d):d.validade||'Sem validade informada'}</span></summary>
        <div className="unidade-campos">
          <label className="field">Possui {n}?<Opcoes valor={d.existencia} valores={[...PRESENCA,'NAO_LOCALIZADO','NAO_APLICAVEL']} alterar={v=>mudar({existencia:v})}/></label>
          {d.existencia==='SIM'&&<>
            <label className="field">Órgão Emissor<Opcoes valor={d.emissor} valores={['DESCONHECIDO','CBVJ','CBMSC']} alterar={v=>mudar({emissor:v})}/></label>
            {([['processo','Processo'],['numero','Número do documento'],['re','RE do imóvel']] as const).map(([c,r])=><label key={c} className="field">{r}<input maxLength={240} value={d[c]} onChange={e=>mudar({[c]:e.target.value})}/></label>)}
            <label className="field">Aprovação<Opcoes valor={d.aprovacao} valores={['DESCONHECIDO','APROVADO','EM_ANALISE','PENDENTE','REPROVADO']} alterar={v=>mudar({aprovacao:v})}/></label>
            <label className="field">Emissão / Aprovação<input type="date" value={d.emissao} onChange={e=>mudar({emissao:e.target.value})}/></label>
            <label className="field">Válido até<input type="date" min={d.emissao||undefined} value={d.validade} onChange={e=>mudar({validade:e.target.value})}/></label>
          </>}
          <label className="field">Observações / Justificativa<textarea maxLength={2000} required={d.existencia==='NAO_APLICAVEL'} value={d.observacoes} onChange={e=>mudar({observacoes:e.target.value})}/></label>
        </div></details>})}
      </div><div hidden={aba!=='historico'}><h4>Documentação Histórica CBVJ</h4><div className="unidade-campos">
      <label className="field">Possui Documentos dos Bombeiros Voluntários?<Opcoes valor={ed.documentacaoCBVJ} valores={PRESENCA} alterar={v=>editar(ed.id,{documentacaoCBVJ:v as Presenca})}/></label>
      <label className="field">Migração para E-SCI<Opcoes valor={ed.migracao} valores={['DESCONHECIDO','NAO_INICIADA','SOLICITADA','EM_ANDAMENTO','CONCLUIDA','NAO_APLICAVEL']} alterar={v=>editar(ed.id,{migracao:v})}/></label>
      <label className="field">Processo CBVJ<input maxLength={240} value={ed.processoCBVJ} onChange={e=>editar(ed.id,{processoCBVJ:e.target.value})}/></label>
      <label className="field">Processo E-SCI<input maxLength={240} value={ed.processoESCI} onChange={e=>editar(ed.id,{processoESCI:e.target.value})}/></label></div>
      </div><div hidden={aba!=='sistemas'}><h4>Quantitativo dos Sistemas</h4><p className="unidade-texto-secundario">Em branco = desconhecido. Zero = quantidade confirmada.</p><div className="sci-table-wrap"><table className="sci-table"><thead><tr><th>Sistema</th><th>Existe?</th><th>Previsto</th><th>Instalado</th><th>Faltante</th><th>Condição</th></tr></thead><tbody>
      {ed.sistemas.map((s,i)=>{const mudar=(p:Partial<Sistema>)=>editar(ed.id,{sistemas:ed.sistemas.map((x,j)=>i===j?{...x,...p}:x)});return <tr key={s.tipo}><th scope="row">{s.tipo}</th>
        <td><label className="sci-sr">{s.tipo} — Existência</label><select aria-label={s.tipo+' existência'} value={s.existencia} onChange={e=>mudar({existencia:e.target.value as Presenca})}>{PRESENCA.map(v=><option key={v} value={v}>{rotulos[v]}</option>)}</select></td>
        <td><input aria-label={s.tipo+' previsto'} type="number" min="0" step={s.tipo.includes('litros')?'any':'1'} value={s.previsto??''} onChange={e=>mudar({previsto:e.target.value===''?null:Number(e.target.value)})}/></td>
        <td><input aria-label={s.tipo+' instalado'} type="number" min="0" step={s.tipo.includes('litros')?'any':'1'} value={s.instalado??''} onChange={e=>mudar({instalado:e.target.value===''?null:Number(e.target.value)})}/></td>
        <td>{s.previsto===null||s.instalado===null?'—':Math.max(0,s.previsto-s.instalado)}</td>
        <td><select aria-label={s.tipo+' condição'} value={s.condicao} onChange={e=>mudar({condicao:e.target.value})}>{['DESCONHECIDO','OPERANTE','INOPERANTE','PARCIAL'].map(v=><option key={v} value={v}>{rotulos[v]}</option>)}</select></td>
      </tr>})}</tbody></table></div></div>
      <div hidden={aba!=='observacoes'}>
      <label className="field">Observações Gerais<textarea maxLength={2000} value={ed.observacoes} onChange={e=>editar(ed.id,{observacoes:e.target.value})}/></label>
    </div></fieldset></fieldset>)}

    {podeEditar && <AcoesEdicao editando={editando} salvando={salvando} desabilitarSalvar={!alterado}
      editar={() => { setMensagem(''); setEditando(true); }} cancelar={() => {
        setLista(ultimaListaSalva);
        setSelecionada((id) => ultimaListaSalva.some((ed) => ed.id === id) ? id : ultimaListaSalva[0]?.id ?? '');
        setAlterado(false);
        setMensagem('');
        setEditando(false);
      }} />}{mensagem&&<p role="status">{mensagem}</p>}
  </form></details>
}
