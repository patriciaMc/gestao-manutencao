import { CronogramaDeMedicao } from '../components/CronogramaDeMedicao';
import {useEffect,useState} from 'react';
import {api} from '../api/client';
import type {Contrato} from '../types';
import {formatarMoeda} from '../utils/format';
import {ROTULO_STATUS_CONTRATO} from '../utils/cadastros';
import './ContratoConsultaPrestador.css';
interface Financeiro { empenhos:{id:string;numero:string;codigo:string;data:string;valor:number;anulado:number;confirmadoEm?:string}[]; }
const data=(v:string)=>v?.slice(0,10).split('-').reverse().join('/')||'Não informado';
export function ContratoConsultaPrestador({contrato:c,voltar}:{contrato:Contrato;voltar:()=>void}) {
 const [financeiro,setFinanceiro]=useState<Financeiro>();const [erro,setErro]=useState('');
 useEffect(()=>{let ativo=true;api.get<Financeiro>(`/contratos/${c.id}/financeiro`).then(r=>{if(ativo)setFinanceiro(r)}).catch((e:Error)=>{if(ativo)setErro(e.message)});return()=>{ativo=false}},[c.id]);
 const categorias=[...new Set(c.itens.map(i=>i.categoriaCivil?.nome||i.categoriaEquipamento?.nome||i.categoriaManual||i.tipoEquipamento?.nome).filter(Boolean))];
 return <section className="gestao-page contrato-consulta-prestador">
  <header className="page-header"><div><h2>Contrato {c.numero}</h2><p>{c.prestador.nome} · Consulta do Contrato</p></div><button type="button" className="btn btn-outline" onClick={voltar}>Voltar</button></header>
  <section className="equipamento-secao contrato-nota"><h3>Referências para Emissão da Nota</h3><dl>
   <div><dt>Número do Contrato</dt><dd>{c.numero}</dd></div><div><dt>Processo SEI do Contrato</dt><dd>{c.processoSei||'Não informado'}</dd></div>
   <div><dt>Prestador</dt><dd>{c.prestador.nome}</dd></div><div><dt>Vigência</dt><dd>{data(c.vigenciaInicio)} a {data(c.vigenciaFim)}</dd></div>
  </dl></section>
  <CronogramaDeMedicao key={c.id} contratoId={c.id} />
  <section className="equipamento-secao"><h3>Empenhos do Contrato</h3><p>Consulte o número do empenho e os dados registrados para preparar a nota fiscal.</p>
   {erro&&<p role="alert">Não foi possível consultar os empenhos: {erro}</p>}
   {!financeiro&&!erro&&<p role="status">Consultando empenhos…</p>}
   {financeiro&&!financeiro.empenhos.length&&<p>Nenhum empenho cadastrado neste contrato.</p>}
   {Boolean(financeiro?.empenhos.length)&&<div className="contrato-consulta-tabela"><table><thead><tr><th>Empenho</th><th>Dotação</th><th>Data</th><th>Valor</th><th>Anulado</th><th>Situação</th></tr></thead><tbody>{financeiro?.empenhos.map(e=><tr key={e.id}><td><strong>{e.numero}</strong></td><td>{e.codigo}</td><td>{data(e.data)}</td><td>{formatarMoeda(e.valor/100)}</td><td>{formatarMoeda(e.anulado/100)}</td><td>{e.confirmadoEm?'Confirmado':'Aguardando Confirmação'}</td></tr>)}</tbody></table></div>}
  </section>
  <section className="equipamento-secao"><h3>Objeto e Cobertura do Contrato</h3><dl>
   <div className="contrato-consulta-largo"><dt>Objeto</dt><dd>{c.objeto||'Não informado'}</dd></div>
   <div><dt>Categorias Atendidas</dt><dd>{categorias.join(' · ')||'Não informadas'}</dd></div>
   <div><dt>Escopo dos Serviços</dt><dd>{c.escopoServicos?.join(' · ')||'Não informado'}</dd></div>
   <div><dt>Situação</dt><dd>{ROTULO_STATUS_CONTRATO[c.status]} · {c.ativo?'Habilitado':'Desabilitado'}</dd></div>
   <div><dt>Valor Global</dt><dd>{c.valorTotal?formatarMoeda(Number(c.valorTotal)):'Não informado'}</dd></div>
   <div><dt>Regra SINAPI</dt><dd>{c.regraSinapi==='COMPOSICOES'?'Somente Composições':c.regraSinapi==='ITENS_SEPARADOS'?'Somente Itens Separados':'Conforme o Contrato'}</dd></div>
   {c.orientacaoSinapi&&<div className="contrato-consulta-largo"><dt>Orientação para Medição</dt><dd>{c.orientacaoSinapi}</dd></div>}
  </dl></section>
  <section className="equipamento-secao"><h3>Serviços e Itens Contratados</h3><div className="contrato-consulta-tabela"><table><thead><tr><th>Serviço</th><th>Categoria</th><th>Valor Contratado</th><th>Desconto</th></tr></thead><tbody>{c.itens.map(i=><tr key={i.id}><td>{i.servico?.nome||'Cobertura por Categoria'}</td><td>{i.categoriaCivil?.nome||i.categoriaEquipamento?.nome||i.categoriaManual||'—'}</td><td>{i.somenteCobertura?'Cobertura do Contrato':formatarMoeda(Number(i.valor))}</td><td>{Number(i.descontoPercentual||0).toLocaleString('pt-BR')}%</td></tr>)}</tbody></table></div></section>
 </section>;
}
