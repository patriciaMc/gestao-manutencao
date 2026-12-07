import { type FormEvent, useId, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCarga } from '../hooks/useCarga';
import { formatarDataHora } from '../utils/format';
import '../pages/PlanejamentoManutencao.css';

type Exibicao = 'ativas' | 'inativas' | 'arquivadas';
type Pessoa = { id: string; nome: string };

interface Anotacao { id: string; texto: string; compartilhada: boolean; desativada?: boolean; destinatarios?: string[]; arquivadaEm?: string | null; criadoEm: string; autor: { id: string; nome: string } }

export function AnotacoesChamado({ chamadoId, aoAtualizar }: { chamadoId: string; aoAtualizar?: () => void }) {
  const [exibicao, setExibicao] = useState<Exibicao>('ativas');
  return <div className="planejamento-notas historico-anotacoes">
    <h4>Anotações Técnicas</h4>
    <p>As anotações são privadas por padrão. Você pode dar acesso a pessoas da equipe técnica ou incluir a anotação no histórico restrito do chamado.</p>
    <div className="actions-row" role="group" aria-label="Exibição de anotações">
      {(['ativas', 'inativas', 'arquivadas'] as const).map((aba) => <button key={aba}
        className={`btn ${exibicao === aba ? 'btn-primary' : 'btn-outline'}`} type="button"
        aria-pressed={exibicao === aba} onClick={() => setExibicao(aba)}>{aba[0].toUpperCase() + aba.slice(1)}</button>)}
    </div>
    <ListaAnotacoes key={exibicao} chamadoId={chamadoId} exibicao={exibicao} aoAtualizar={aoAtualizar} />
  </div>;
}

function ListaAnotacoes({ chamadoId, exibicao, aoAtualizar }: { chamadoId: string; exibicao: Exibicao; aoAtualizar?: () => void }) {
  const { usuario } = useAuth();
  const campoNota = useId();
  const arquivadas = exibicao === 'arquivadas';
  const [escrevendo, setEscrevendo] = useState(false);
  const [partilha, setPartilha] = useState<{ notaId: string; ids: string[]; pessoas: Pessoa[] }>();
  const caminho = `/avaliacao-tecnica/${chamadoId}/anotacoes`;
  const { dados, carregando, falha } = useCarga(() => api.get<Anotacao[]>(exibicao === 'ativas' ? caminho : `${caminho}?arquivo=${exibicao}`), true, 'Não foi possível carregar as anotações.');
  const [novas, setNovas] = useState<Anotacao[]>([]);
  const [texto, setTexto] = useState('');
  const [compartilhada, setCompartilhada] = useState(false);
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (gravando) return;
    setErro('');
    setGravando(true);
    try {
      const criada = await api.post<Anotacao>(caminho, { texto, compartilhada });
      setNovas((itens) => [criada, ...itens]);
      setTexto('');
      setEscrevendo(false);
      setCompartilhada(false);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a anotação.');
    } finally {
      setGravando(false);
    }
  }
  async function alterarAnotacao(nota: Anotacao, acao: { compartilhada: boolean } | { arquivada: boolean; compartilhada?: true } | { desativada: boolean } | { destinatarios: string[] }) {
    if (gravando) return;
    setGravando(true);
    setErro('');
    try {
      const atualizada = await api.patch<Anotacao>(`${caminho}/${nota.id}`, acao);
      setNovas((itens) => [atualizada, ...itens.filter((item) => item.id !== nota.id)]);
      if ('destinatarios' in acao) setPartilha(undefined);
      if ('arquivada' in acao) aoAtualizar?.();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível atualizar a anotação.');
    } finally {
      setGravando(false);
    }
  }
  async function selecionarPessoas(nota: Anotacao) {
    setGravando(true);
    setErro('');
    try {
      const pessoas = await api.get<Pessoa[]>('/avaliacao-tecnica/destinatarios-anotacoes');
      setPartilha({ notaId: nota.id, ids: nota.destinatarios ?? [], pessoas });
    } catch {
      setErro('Não foi possível carregar as pessoas da equipe técnica.');
    } finally { setGravando(false); }
  }
  const registros = [...novas, ...(dados ?? []).filter((item) => !novas.some((nova) => nova.id === item.id))]
    .filter((nota) => arquivadas ? Boolean(nota.arquivadaEm) : !nota.arquivadaEm && Boolean(nota.desativada) === (exibicao === 'inativas'));
  return <div className="planejamento-notas">
    {exibicao === 'ativas' && <button type="button" className="btn btn-primary" aria-expanded={escrevendo}
      onClick={() => setEscrevendo(!escrevendo)}>Adicionar Anotação ou Parecer</button>}
    {carregando && <p role="status">Carregando anotações…</p>}
    {falha && <p role="alert">{falha}</p>}
    {registros.length > 0 ? <ul>{registros.map((nota) => <li key={nota.id}><strong>{nota.autor.nome}</strong>
      <span> · {formatarDataHora(nota.criadoEm)} · {arquivadas ? (nota.compartilhada ? 'No histórico restrito do chamado' : 'Arquivada em privado') : nota.compartilhada ? 'Compartilhada com a equipe' : nota.destinatarios?.length ? 'Compartilhada com pessoas selecionadas' : 'Privada'}</span>
      <p>{nota.texto}</p>
      {nota.autor.id === usuario?.id && <div className="planejamento-nota-acoes">
        {!arquivadas && <button className="btn btn-outline" type="button" disabled={gravando}
          onClick={() => void alterarAnotacao(nota, { desativada: !nota.desativada })}>{nota.desativada ? 'Ativar' : 'Desativar'}</button>}
        {exibicao === 'ativas' && <button className="btn btn-outline" type="button" disabled={gravando}
          onClick={() => void selecionarPessoas(nota)}>Compartilhar com Pessoas</button>}
        {(!arquivadas || !nota.compartilhada) && <button className="btn btn-outline" type="button" disabled={gravando}
          onClick={() => void alterarAnotacao(nota, { arquivada: true, compartilhada: true })}>
          {arquivadas ? 'Incluir no Histórico Restrito' : 'Arquivar no Histórico do Chamado'}
        </button>}
        {(arquivadas || !nota.compartilhada) && <button className="btn btn-outline" type="button" disabled={gravando}
          onClick={() => void alterarAnotacao(nota, { arquivada: !arquivadas })}>{arquivadas ? 'Desarquivar' : 'Arquivar em Privado'}</button>}
        {!arquivadas && <button className="btn btn-outline" type="button" disabled={gravando}
          onClick={() => void alterarAnotacao(nota, { compartilhada: !nota.compartilhada })}>{nota.compartilhada ? 'Tornar Privada' : 'Compartilhar com a Equipe'}</button>}
      </div>}
      {partilha?.notaId === nota.id && <fieldset>
        <legend>Pessoas com Acesso</legend>
        {partilha.pessoas.map((pessoa) => <label className="checkbox-linha" key={pessoa.id}>
          <input type="checkbox" checked={partilha.ids.includes(pessoa.id)} onChange={(e) => setPartilha({
            ...partilha, ids: e.target.checked ? [...partilha.ids, pessoa.id] : partilha.ids.filter((id) => id !== pessoa.id),
          })} /> {pessoa.nome}
        </label>)}
        {!partilha.pessoas.length && <p>Nenhuma outra pessoa autorizada disponível.</p>}
        <div className="planejamento-nota-acoes">
          <button className="btn btn-primary" type="button" disabled={gravando}
            onClick={() => void alterarAnotacao(nota, { destinatarios: partilha.ids.filter((id) => partilha.pessoas.some((p) => p.id === id)) })}>Salvar Compartilhamento</button>
          <button className="btn btn-outline" type="button" disabled={gravando} onClick={() => setPartilha(undefined)}>Cancelar</button>
        </div>
      </fieldset>}
      </li>)}</ul> :
      !carregando && !falha && <p>{arquivadas ? "Nenhuma anotação arquivada." : exibicao === "inativas" ? "Nenhuma anotação inativa." : "Nenhuma anotação ativa."}</p>}
    {exibicao === 'ativas' && escrevendo && <form onSubmit={salvar}>
      <div className="field"><label htmlFor={campoNota}>Anotação ou Parecer</label>
        <textarea id={campoNota} autoFocus rows={3} maxLength={2000} value={texto} onChange={(evento) => setTexto(evento.target.value)} /></div>
      <label className="checkbox-linha planejamento-compartilhar">
        <input type="checkbox" checked={compartilhada} onChange={(evento) => setCompartilhada(evento.target.checked)} />
        Compartilhar com a Equipe Técnica
      </label>
      <button className="btn btn-outline" disabled={gravando || texto.trim().length < 3} type="submit">Salvar Anotação</button>
    </form>}
    {erro && <p role="alert">{erro}</p>}
  </div>;
}

