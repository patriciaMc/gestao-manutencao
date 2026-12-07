import { useState, type FormEvent } from 'react';
import { AcoesEdicao } from './AcoesEdicao';
import { api } from '../../api/client';

const CAMPOS = [['telefone','Telefone da Unidade'],['coordenacao','Coordenação'],['contatoCoordenacao','Contato da Coordenação'],['apoio','Apoio'],['contatoApoio','Contato do Apoio']] as const;
const INSTALACOES = [['vilaSaude','Integra a Vila da Saúde'],['splash','Splash'],['elevador','Elevador de Passageiros'],['plataformaElevatoria','Plataforma Elevatória de Acessibilidade'],['escadaRolante','Escada Rolante']] as const;
export type DadosSimples = Partial<Record<typeof CAMPOS[number][0], string> & Record<typeof INSTALACOES[number][0], 'SIM' | 'NAO' | 'DESCONHECIDO'>>;
export function DadosSimplesUnidade({ unidade, rota, inicial, podeEditar }: { unidade: { endereco?: string | null; emailBase?: string | null; responsavel?: {nome:string} | null }; rota: string; inicial: DadosSimples; podeEditar: boolean }) {
  const [dados, setDados] = useState<DadosSimples>(() => Object.fromEntries([...CAMPOS, ...INSTALACOES].filter(([k]) => inicial[k] !== undefined).map(([k]) => [k, inicial[k]])));
  const [ultimoSalvo, setUltimoSalvo] = useState(dados);
  const [editando, setEditando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!podeEditar || !editando || salvando) return;
    setSalvando(true); setMensagem('');
    try { await api.patch(rota, dados); setUltimoSalvo(dados); setEditando(false); setMensagem('Dados cadastrais salvos.'); }
    catch (erro) { setMensagem(erro instanceof Error ? erro.message : 'Não foi possível salvar.'); }
    finally { setSalvando(false); }
  }
  return <details className="equipamento-secao unidade-detalhe" open><summary><h3>Dados da Unidade</h3></summary><form onSubmit={salvar}>
    <p>Endereço: {unidade.endereco || 'Não informado'}</p>
    <p>E-mail: {unidade.emailBase || 'Não informado'}</p>
    <p>Responsável cadastrado: {unidade.responsavel?.nome || 'Não informado'}</p>
    <fieldset className="unidade-grupo" disabled={!podeEditar || !editando || salvando}>
    <div className="unidade-campos">
      {CAMPOS.map(([k, nome]) => <label className="field" key={k}>{nome}<input maxLength={240} value={dados[k] ?? ''} onChange={e => setDados(d => ({...d,[k]:e.target.value}))}/></label>)}
    </div><h4>Instalações e Acessibilidade</h4><div className="unidade-campos">
      {INSTALACOES.map(([k,nome]) => <label className="field" key={k}>{nome}<select value={dados[k] ?? 'DESCONHECIDO'} onChange={e => setDados(d => ({...d,[k]:e.target.value}))}><option value="DESCONHECIDO">Não Informado</option><option value="SIM">Sim</option><option value="NAO">Não</option></select></label>)}
    </div>
    </fieldset>
    {podeEditar && <AcoesEdicao editando={editando} salvando={salvando} editar={() => { setMensagem(''); setEditando(true); }}
      cancelar={() => { setDados(ultimoSalvo); setMensagem(''); setEditando(false); }} />}
    {mensagem && <p role="status">{mensagem}</p>}
  </form></details>;
}
