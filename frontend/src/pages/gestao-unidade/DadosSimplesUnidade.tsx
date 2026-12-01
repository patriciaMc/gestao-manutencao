import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';

const CAMPOS = [['telefone','Telefone da unidade'],['coordenacao','Coordenação'],['contatoCoordenacao','Contato da coordenação'],['apoio','Apoio'],['contatoApoio','Contato do apoio']] as const;
const INSTALACOES = [['vilaSaude','Integra a Vila da Saúde'],['splash','Splash'],['elevador','Elevador de passageiros'],['plataformaElevatoria','Plataforma elevatória de acessibilidade'],['escadaRolante','Escada rolante']] as const;
export type DadosSimples = Partial<Record<typeof CAMPOS[number][0], string> & Record<typeof INSTALACOES[number][0], 'SIM' | 'NAO' | 'DESCONHECIDO'>>;
export function DadosSimplesUnidade({ unidade, rota, inicial }: { unidade: { endereco?: string | null; emailBase?: string | null; responsavel?: {nome:string} | null }; rota: string; inicial: DadosSimples }) {
  const [dados, setDados] = useState<DadosSimples>(() => Object.fromEntries([...CAMPOS, ...INSTALACOES].filter(([k]) => inicial[k] !== undefined).map(([k]) => [k, inicial[k]])));
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setMensagem('');
    try { await api.patch(rota, dados); setMensagem('Dados cadastrais salvos.'); }
    catch (erro) { setMensagem(erro instanceof Error ? erro.message : 'Não foi possível salvar.'); }
    finally { setSalvando(false); }
  }
  return <details className="equipamento-secao unidade-detalhe" open><summary><h3>Dados da Unidade</h3></summary><form onSubmit={salvar}>
    <p>Endereço: {unidade.endereco || 'Não informado'}</p>
    <p>E-mail: {unidade.emailBase || 'Não informado'}</p>
    <p>Responsável cadastrado: {unidade.responsavel?.nome || 'Não informado'}</p>
    <div className="unidade-campos">
      {CAMPOS.map(([k, nome]) => <label className="field" key={k}>{nome}<input maxLength={240} value={dados[k] ?? ''} onChange={e => setDados(d => ({...d,[k]:e.target.value}))}/></label>)}
    </div><h4>Instalações e acessibilidade</h4><div className="unidade-campos">
      {INSTALACOES.map(([k,nome]) => <label className="field" key={k}>{nome}<select value={dados[k] ?? 'DESCONHECIDO'} onChange={e => setDados(d => ({...d,[k]:e.target.value}))}><option value="DESCONHECIDO">Não informado</option><option value="SIM">Sim</option><option value="NAO">Não</option></select></label>)}
    </div>
    <div className="sci-acoes sci-rodape"><button className="btn btn-primary" disabled={salvando}>Salvar dados cadastrais</button></div>
    {mensagem && <p role="status">{mensagem}</p>}
  </form></details>;
}
