import { setorDaTriagem } from '../../utils/perfisTriagem';
import { setorDaAdministracao } from '../../utils/perfisAdministrativos';
import { setorDoPrestador } from '../../utils/perfisPrestador';
import { Navigate, useSearchParams } from 'react-router-dom';
import { OrcamentosEquipamentos } from './OrcamentosEquipamentos';
import '../MedicaoPrestador.css';
import { useState, useEffect, useRef, type FormEvent } from 'react';
import { api, baixarArquivoProtegido } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useCarga } from '../../hooks/useCarga';
import { pode } from '../../utils/permissoes';
import { codigoManutencao, formatarMoeda } from '../../utils/format';
import { NumeroChamado } from '../../components/NumeroChamado';
import type { Manutencao } from '../../types';
import { lojaVazia, validarOrcamento, totalLoja, type DadosOrcamento, type LojaOrcamento, type RegistroOrcamento } from './dados';
import { ManualOrcamentos } from './ManualOrcamentos';
import { PrecoOrcamento } from './PrecoOrcamento';
import './Orcamentos.css';
const vazio = (): DadosOrcamento => ({ descricao:'',unidade:'UN',quantidade:'1',justificativa:'',lojas:[lojaVazia(),lojaVazia(),lojaVazia()],independentes:false,equivalentes:false });
const rotulos: Record<string,string> = {EM_ANALISE:'Enviado para aprovação',APROVADO:'Aprovado',DEVOLVIDO:'Devolvido para correção'};
export function Orcamentos() {
 const [params] = useSearchParams();
 const { usuario } = useAuth();
 const setor = setorDoPrestador(usuario) ?? setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
 if (usuario?.perfil !== 'TERCEIRIZADA' && !pode(usuario, 'ORCAMENTOS_CONSULTAR', 'ORCAMENTOS_EDITAR')) return <Navigate to="/" replace />;
 if (setor?.modulo === 'patrimonio') return <Navigate to="/atas" replace />;
 return (setor?.modalidade ?? params.get('modalidade')) === 'EQUIPAMENTO' ? <OrcamentosEquipamentos /> : <OrcamentosCivis />;
}

function OrcamentosCivis() {
 const {usuario}=useAuth();const prestador=usuario?.perfil==='TERCEIRIZADA';
 const titulo = setorDoPrestador(usuario) ? 'Orçamentos Civis' : 'Orçamentos';
 const {dados:registros,recarregar,falha}=useCarga(()=>api.get<RegistroOrcamento[]>('/orcamentos'),true,'Não foi possível carregar os orçamentos.');
 const [novo,setNovo]=useState(false),[manual,setManual]=useState(false),[erro,setErro]=useState(''),[mensagem,setMensagem]=useState('');
 const [busca,setBusca]=useState(''),[opcoes,setOpcoes]=useState<Manutencao[]>([]),[chamado,setChamado]=useState<Manutencao>();
 const [d,setD]=useState<DadosOrcamento>(vazio),[pdfs,setPdfs]=useState<(File|undefined)[]>([]),[ocupado,setOcupado]=useState(false);
 const [filtro,setFiltro]=useState('');
 async function pesquisar(e:FormEvent){e.preventDefault();setErro('');try{setOpcoes(await api.get<Manutencao[]>(`/manutencoes?tipo=CIVIL&busca=${encodeURIComponent(busca)}`));}catch(e){setErro((e as Error).message);}}
 function alterarLoja(i:number,k:keyof LojaOrcamento,v:string|boolean){setD(a=>({...a,lojas:a.lojas.map((l,j)=>j===i?{...l,[k]:v}:l)}));}
 async function enviar(e:FormEvent){e.preventDefault();if(ocupado)return;setErro('');setMensagem('');const erro=validarOrcamento(d);if(erro){setErro(erro);return;}if(!chamado||pdfs.filter(Boolean).length!==3){setErro('Selecione o chamado e anexe um PDF para cada loja.');return;}
  setOcupado(true);try{for(const f of pdfs){if(!f||f.size>8000000||await f.slice(0,4).text()!=='%PDF')throw new Error('Envie somente PDFs válidos de até 8 MB por loja.');}const corpo=new FormData();corpo.append('manutencaoId',chamado.id);corpo.append('dados',JSON.stringify(d));pdfs.forEach(f=>corpo.append('arquivos',f!));await api.post('/orcamentos',corpo);setNovo(false);setD(vazio());setPdfs([]);setChamado(undefined);setMensagem('Três orçamentos enviados para aprovação. Aguarde a decisão da administração.');recarregar();}catch(e){setErro((e as Error).message);}finally{setOcupado(false);}}
 async function abrirPdf(r:RegistroOrcamento,i:number){try{const url=await baixarArquivoProtegido(`/orcamentos/${r.id}/arquivo/${i}`);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){setErro((e as Error).message);}}
 return <section className="gestao-page orcamentos-pagina">
  <div className="page-header orcamentos-topo"><div><h2>{novo ? 'Cadastrar Orçamentos' : titulo}</h2><p>Três propostas para o mesmo item, vinculadas ao número do chamado.</p></div><div className="actions-row"><button className="btn btn-outline" onClick={()=>setManual(!manual)}>Manual de Instruções</button>{prestador&&<button className="btn btn-primary" disabled={ocupado} onClick={()=>{setNovo(!novo);setManual(false);setErro('');}}>{novo?'Voltar aos Orçamentos Enviados':'Cadastrar Orçamentos'}</button>}</div></div>
  {manual&&<JanelaManual aoFechar={()=>setManual(false)}/>}
  {(erro||falha)&&<p role="alert" className="error-banner">{erro||falha}</p>}{mensagem&&<p role="status">{mensagem}</p>}
  {novo&&prestador&&<section className="equipamento-secao"><h3>1. Identificar Chamado e Item</h3>
   <form className="orcamentos-busca-chamado" role="search" aria-label="Buscar Chamado para Orçamento" onSubmit={pesquisar}><label className="field">Número do Chamado<input required value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Ex.: MAN-0015"/></label><button type="submit" className="btn btn-primary">Buscar Chamado</button></form>
   {opcoes.length>0&&<label className="field">Selecione o Chamado<select value={chamado?.id||''} onChange={e=>setChamado(opcoes.find(m=>m.id===e.target.value))}><option value="">Selecione</option>{opcoes.map(m=><option key={m.id} value={m.id}>{codigoManutencao(m.numero)} · {m.unidade.nome} · {m.titulo}</option>)}</select></label>}
   {chamado&&<p><NumeroChamado codigo={codigoManutencao(chamado.numero)} para={`/manutencoes/${chamado.id}`}/> · {chamado.unidade.nome}</p>}
   <form onSubmit={enviar}>
    <label className="field">Nome do Item nos Orçamentos<textarea required maxLength={1000} value={d.descricao} onChange={e=>setD({...d,descricao:e.target.value})} placeholder="Digite o nome do item conforme os PDFs."/></label>
    <details className="orcamentos-opcionais"><summary>Informações Complementares (Opcional)</summary><div className="orcamentos-campos"><label className="field">Unidade de Medida<input maxLength={20} value={d.unidade} onChange={e=>setD({...d,unidade:e.target.value})}/></label><label className="field">Quantidade<input type="number" min="0.001" max="1000000" step="0.001" value={d.quantidade} onChange={e=>setD({...d,quantidade:e.target.value})}/></label></div>
    <label className="field">Justificativa da Pesquisa e da Escolha das Lojas<textarea maxLength={1000} value={d.justificativa} onChange={e=>setD({...d,justificativa:e.target.value})}/></label>
    </details><h3>2. Fornecedores e PDFs</h3><p>Informe o nome de cada fornecedor e anexe os três orçamentos. Os demais dados podem ser consultados nos PDFs.</p>
    <div className="orcamentos-lojas">{d.lojas.map((l,i)=><fieldset key={i} disabled={ocupado}><legend>Orçamento {i+1}</legend>
     <label className="field">Nome do Fornecedor *<input required maxLength={1000} value={l.razaoSocial} onChange={e=>alterarLoja(i,'razaoSocial',e.target.value)}/></label>
     <details open className="orcamentos-opcionais"><summary>Dados Adicionais (Opcional)</summary>
     {([['cnpj','CNPJ'],['endereco','Endereço completo'],['telefone','Telefone'],['email','E-mail'],['vendedor','Vendedor / responsável'],['assinatura','Identificação da assinatura no PDF'],['dataProposta','Data da proposta'],['validade','Validade da proposta'],['preco','Valor unitário (R$)'],['frete','Frete total (R$)'],['grupo','Grupo comercial / controlador'],['socios','Sócios e administradores consultados'],['consultaEm','Data da consulta cadastral'],['fonteConsulta','Link do comprovante / evidência da consulta']] as [keyof LojaOrcamento,string][]).map(([k,t])=><label className="field" key={k}>{t}<input maxLength={1000} type={['dataProposta','validade','consultaEm'].includes(k)?'date':['preco','frete'].includes(k)?'number':k==='email'?'email':k==='fonteConsulta'?'url':'text'} min={k==='preco'?'0.01':k==='frete'?'0':undefined} step={['preco','frete'].includes(k)?'0.01':undefined} value={String(l[k])} onChange={e=>alterarLoja(i,k,e.target.value)}/></label>)}
     <p className="orcamento-total">Total: {formatarMoeda(totalLoja(d,l)||0)}</p>

     <a href="https://www.gov.br/pt-br/servicos/consultar-cadastro-nacional-de-pessoas-juridicas" target="_blank" rel="noreferrer">Consultar CNPJ e QSA na Receita Federal</a>
     <label className="orcamento-check"><input type="checkbox" checked={l.ativa} onChange={e=>alterarLoja(i,'ativa',e.target.checked)}/> Consultei e Registrei a Situação ATIVA Desta Empresa.</label></details>
     <label className="field">PDF da Loja {i+1} — com Identificação e Assinatura<input required type="file" accept="application/pdf,.pdf" onChange={e=>setPdfs(a=>{const b=[...a];b[i]=e.target.files?.[0];return b;})}/></label>
    </fieldset>)}</div>
    <details className="orcamentos-opcionais"><summary>Conferências Complementares (Opcional)</summary>
    <label className="orcamento-check"><input type="checkbox" checked={d.equivalentes} onChange={e=>setD({...d,equivalentes:e.target.checked})}/> Confirmei nos Três PDFs a Mesma Descrição, Unidade, Quantidade e Condições Comparáveis.</label>
    <label className="orcamento-check"><input type="checkbox" checked={d.independentes} onChange={e=>setD({...d,independentes:e.target.checked})}/> Após Consultar Cadastro, Sócios e Controle, Declaro Que as Três Empresas Estão Ativas e Não Pertencem ao Mesmo Grupo Comercial.</label>
    </details><p>As informações e assinaturas serão conferidas pela administração. O sistema não consulta automaticamente a Receita nem valida assinatura digital.</p>
    <button className="btn btn-primary" disabled={ocupado||!chamado}>{ocupado?'Enviando…':'Enviar Três Orçamentos para Aprovação'}</button>
   </form></section>}
  {!novo&&<section className="equipamento-secao orcamentos-resultados"><div className="orcamentos-lista-cabecalho"><h3>Orçamentos Enviados</h3><span>{(registros||[]).filter(r=>!filtro||r.status===filtro).length} registro(s)</span></div>
   <div className="orcamentos-situacoes" role="group" aria-label="Filtrar Orçamentos por Situação">
    {[['','Todos'],...Object.entries(rotulos)].map(([valor,titulo])=><button type="button" key={valor} className={filtro===valor?'orcamentos-filtro ativo':'orcamentos-filtro'} aria-pressed={filtro===valor} onClick={()=>setFiltro(valor)}>{titulo}<span>{(registros||[]).filter(r=>!valor||r.status===valor).length}</span></button>)}
   </div>
   {(registros||[]).filter(r=>!filtro||r.status===filtro).map(r=><article className="orcamento-registro" key={r.id}><header><NumeroChamado codigo={codigoManutencao(r.manutencao.numero)} para={`/manutencoes/${r.manutencaoId}`}/><strong>{rotulos[r.status]}</strong><span>{r.manutencao.unidade.nome}</span></header><p>{r.dados.descricao} · {r.dados.quantidade} {r.dados.unidade}</p><small>Enviado por {r.enviadoPor} · {new Date(r.enviadoEm).toLocaleString('pt-BR')}</small>
    <div className="medicao-prestador-tabela"><table><thead><tr><th>Loja</th><th>CNPJ</th><th>Unitário</th><th>Frete</th><th>Total</th><th>Documento</th></tr></thead><tbody>{r.dados.lojas.map((l,i)=><tr key={i}><td>{l.razaoSocial}</td><td>{l.cnpj}</td><td>{l.preco?formatarMoeda(Number(l.preco)):'Consultar PDF'}</td><td>{formatarMoeda(Number(l.frete))}</td><td>{l.preco?formatarMoeda(totalLoja(r.dados,l)):'Consultar PDF'}</td><td><button className="btn btn-outline" onClick={()=>void abrirPdf(r,i)}>Abrir PDF {i+1}</button></td></tr>)}</tbody></table></div>
    <details><summary>Dados das Lojas e da Pesquisa</summary><p>{r.dados.justificativa}</p>{r.dados.lojas.map((l,i)=><div key={i}><h3>{l.razaoSocial}</h3><p>{l.endereco} · {l.telefone} · {l.email}</p><p>Vendedor: {l.vendedor} · Assinatura informada: {l.assinatura}</p><p>Proposta: {l.dataProposta} · Validade: {l.validade}</p><p>Grupo: {l.grupo} · Sócios: {l.socios} · Consulta: {l.consultaEm}</p><a href={/^https:\/\//.test(l.fonteConsulta)?l.fonteConsulta:undefined} target="_blank" rel="noreferrer">Evidência cadastral</a></div>)}</details>
    {r.decisao&&<p><strong>Parecer:</strong> {r.decisao.parecer} · {r.decisao.autor} · Proposta {r.decisao.indice+1}</p>}
    {!prestador&&pode(usuario,'ORCAMENTOS_EDITAR')&&r.status==='EM_ANALISE'&&<Decidir registro={r} atualizar={recarregar}/>}
    {r.status==='APROVADO'&&<PrecoOrcamento registro={r} atualizar={recarregar} podePublicar={!prestador
      && pode(usuario,'ORCAMENTOS_EDITAR')}/>}
   </article>)}
   {registros&&registros.filter(r=>!filtro||r.status===filtro).length===0&&<div className="orcamentos-vazio" role="status"><strong>{filtro?'Nenhum Orçamento Nesta Situação':'Nenhum Orçamento Enviado'}</strong><p>{filtro?'Selecione outra situação para consultar os registros disponíveis.':prestador?'Os orçamentos que você enviar aparecerão aqui para acompanhamento.':'As propostas enviadas pelos prestadores aparecerão aqui para conferência.'}</p>{filtro&&<button type="button" className="btn btn-outline" onClick={()=>setFiltro('')}>Ver Todos</button>}</div>}
  </section>}
 </section>;
}
function Decidir({registro:r,atualizar}:{registro:RegistroOrcamento;atualizar:()=>void}) {
 const [parecer,setParecer]=useState(''),[indice,setIndice]=useState('0'),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false);
 const [checks,setChecks]=useState<Record<string,boolean>>({cadastroConferido:false,independenciaConferida:false,comparabilidadeConferida:false,documentosConferidos:false});
 async function decidir(status:string){setOcupado(true);setErro('');try{await api.post(`/orcamentos/${r.id}/decidir`,{status,indice:Number(indice),parecer,...checks});atualizar();}catch(e){setErro((e as Error).message);}finally{setOcupado(false);}}
 return <div className="orcamento-decisao"><h3>Conferência da Administração</h3>{Object.entries({cadastroConferido:'Conferi os três CNPJs e a situação ativa.',independenciaConferida:'Conferi sócios, controle e independência comercial.',comparabilidadeConferida:'Conferi a equivalência do item e condições de preço.',documentosConferidos:'Conferi os três PDFs, dados e assinaturas.'}).map(([k,t])=><label className="orcamento-check" key={k}><input type="checkbox" checked={checks[k]} onChange={e=>setChecks({...checks,[k]:e.target.checked})}/>{t}</label>)}
 <label className="field">Proposta Escolhida<select value={indice} onChange={e=>setIndice(e.target.value)}>{r.dados.lojas.map((l,i)=><option key={i} value={i}>{i+1} · {l.razaoSocial} · {l.preco?formatarMoeda(totalLoja(r.dados,l)):'Consultar PDF'}</option>)}</select></label>
 <label className="field">Parecer e Justificativa da Decisão<textarea minLength={10} maxLength={2000} value={parecer} onChange={e=>setParecer(e.target.value)}/></label>{erro&&<p role="alert">{erro}</p>}
 <div className="actions-row"><button className="btn btn-primary" disabled={ocupado||parecer.trim().length<10||!Object.values(checks).every(Boolean)} onClick={()=>void decidir('APROVADO')}>Aprovar Pesquisa</button><button className="btn btn-outline" disabled={ocupado||parecer.trim().length<10} onClick={()=>void decidir('DEVOLVIDO')}>Devolver para Correção</button></div><p>A aprovação documental não libera execução, medição ou pagamento automaticamente.</p></div>;
}

function JanelaManual({aoFechar}:{aoFechar:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{ref.current?.showModal();},[]);
 return <dialog ref={ref} className="orcamentos-manual-dialog" aria-label="Manual de Instruções" onCancel={aoFechar} onClose={aoFechar}>
  <header><strong>Manual de Instruções</strong><button type="button" className="btn btn-outline" onClick={()=>ref.current?.close()} aria-label="Fechar Manual">Fechar ×</button></header>
  <div className="orcamentos-manual-conteudo"><ManualOrcamentos/></div>
 </dialog>;
}
