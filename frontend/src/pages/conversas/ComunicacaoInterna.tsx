import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { ChatConversa } from '../../components/ChatConversa';
import { useCarga } from '../../hooks/useCarga';
import { avisarConversasAtualizadas } from '../../hooks/useConversas';
import { formatarDataHora, ROTULO_STATUS_MANUTENCAO, ROTULO_STATUS_SOLICITACAO } from '../../utils/format';
import { ROTULO_TIPO_CONTA } from '../../utils/permissoes';
import type { TipoConta } from '../../types';

export type CanalInterno = 'setores' | 'privadas';
const SETORES = { PATRIMONIO: 'Patrimônio', CIVIL: 'Manutenção Civil', EQUIPAMENTO: 'Equipamentos', TODOS: 'Todos os Setores' };
type Setor = keyof typeof SETORES;
type Pessoa = { id: string; nome: string; funcao?: string | null; tipoConta?: TipoConta | null; areas: Setor[] };
type Topico = { id: string; assunto: string; destino: Setor | null; atualizadaEm: string };
type Referencia = { codigo: string; tipo: 'BEM' | 'MAN' | 'SOL'; titulo: string | null; unidade: string; href: string; status: string | null };
type Detalhe = Topico & { pessoas: Pick<Pessoa, 'id' | 'nome'>[]; referencia: Referencia | null };

function NovoTopico({ canal, selecionar, referenciaInicial }: {
  canal: CanalInterno; selecionar: (id: string) => void; referenciaInicial: string;
}) {
  const [params] = useSearchParams();
  const destinoInicial = params.get('destino') ?? '';
  const [pessoas, definirPessoas] = useState<Pessoa[]>([]);
  const [busca, definirBusca] = useState('');
  const [termo, definirTermo] = useState('');
  const [tipo, definirTipo] = useState(referenciaInicial ? 'BEM' : '');
  const [falha, definirFalha] = useState('');
  const [enviando, definirEnviando] = useState(false);
  const buscaPessoas = useCarga(() => api.get<Pessoa[]>('/comunicacao/pessoas?' + new URLSearchParams({ busca: termo })),
    termo.length >= 2 && canal === 'privadas', 'Não foi possível buscar as pessoas.', termo);

  async function criar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const dados = new FormData(evento.currentTarget);
    definirFalha('');
    definirEnviando(true);
    try {
      const nova = await api.post<{ id: string }>('/comunicacao', {
        canal, assunto: dados.get('assunto'), texto: dados.get('texto'),
        ...(tipo && { referencia: { tipo, codigo: dados.get('referencia') } }),
        ...(canal === 'setores' ? { destino: dados.get('destino') } : { pessoas: pessoas.map(pessoa => pessoa.id) }),
      });
      avisarConversasAtualizadas();
      selecionar(nova.id);
    } catch (erro) {
      definirFalha(erro instanceof Error ? erro.message : 'Não foi possível abrir a conversa.');
    } finally { definirEnviando(false); }
  }

  return <form className="conversa-superficie interna-form" onSubmit={criar}>
    <h3>{canal === 'setores' ? 'Nova Conversa Entre Setores' : 'Nova Conversa Privada'}</h3>
    <div className="interna-campos">
      <label className="field">Assunto<input name="assunto" defaultValue={params.get('assunto') ?? ''} required minLength={3} maxLength={120}
        placeholder={canal === 'setores' ? 'Ex. Pedido de Auxílio com Equipamento' : 'Assunto da conversa'} /></label>
      {canal === 'setores' && <label className="field">Setor a Avisar<select name="destino" defaultValue={destinoInicial} required>
        <option value="" disabled>Selecione um setor</option>
        {Object.entries(SETORES).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>}
    </div>
    {canal === 'privadas' && <div className="interna-pessoas">
      <label className="field">Buscar Pessoa<input type="search" value={busca} onChange={e => definirBusca(e.target.value)} /></label>
      <button type="button" className="btn btn-outline" disabled={busca.trim().length < 2}
        onClick={() => definirTermo(busca.trim())}>Buscar</button>
      {buscaPessoas.carregando && termo && <p role="status">Buscando pessoas…</p>}
      {buscaPessoas.falha && <p role="alert">{buscaPessoas.falha}</p>}
      {buscaPessoas.dados?.length === 0 && <p>Nenhuma pessoa encontrada.</p>}
      {Boolean(buscaPessoas.dados?.length) && <div className="interna-resultados" aria-label="Pessoas encontradas">
        {buscaPessoas.dados?.map(pessoa => {
          const escolhida = pessoas.some(p => p.id === pessoa.id);
          return <button key={pessoa.id} type="button" className="btn btn-outline" disabled={escolhida || pessoas.length >= 15}
            onClick={() => definirPessoas([...pessoas, pessoa])}>
            {pessoa.nome} · {pessoa.funcao || (pessoa.tipoConta && ROTULO_TIPO_CONTA[pessoa.tipoConta]) || pessoa.areas.map(area => SETORES[area]).join(', ')}
          </button>;
        })}
      </div>}
      {pessoas.length > 0 && <div className="interna-resultados" aria-label="Participantes escolhidos">
        {pessoas.map(pessoa => <button className="btn btn-outline" type="button" key={pessoa.id}
          onClick={() => definirPessoas(pessoas.filter(item => item.id !== pessoa.id))}>Remover {pessoa.nome}</button>)}
      </div>}
    </div>}
    <div className="interna-campos">
      <label className="field">Vincular ao Assunto<select value={tipo} onChange={e => definirTipo(e.target.value)}>
        <option value="">Sem vínculo</option><option value="BEM">Item do Patrimônio</option>
        <option value="MAN">Chamado de Manutenção</option><option value="SOL">Solicitação Patrimonial</option>
      </select></label>
      {tipo && <label className="field">{tipo === 'BEM' ? 'Número de Tombamento' : 'Número do Chamado'}
        <input key={tipo} name="referencia" defaultValue={tipo === 'BEM' ? referenciaInicial : ''} maxLength={100} required
          placeholder={tipo === 'BEM' ? 'Ex. DEMO-015' : `Ex. ${tipo}-0001`} /></label>}
    </div>
    <label className="field">Mensagem<textarea name="texto" maxLength={2000} rows={3} required /></label>
    {falha && <p role="alert">{falha}</p>}
    <div className="actions-row"><button className="btn btn-primary" type="submit"
      disabled={enviando || (canal === 'privadas' && pessoas.length === 0)}>Enviar Mensagem</button></div>
  </form>;
}

function TopicoAberto({ id, canal, voltar }: { id: string; canal: CanalInterno; voltar: () => void }) {
  const { dados, falha } = useCarga(() => api.get<Detalhe>('/comunicacao/' + id), true, 'Não foi possível abrir a conversa.', id);
  const ref = dados?.referencia;
  const status = ref?.status && (ref.tipo === 'MAN' ? ROTULO_STATUS_MANUTENCAO[ref.status] :
    ROTULO_STATUS_SOLICITACAO[ref.status] ?? ref.status);
  return <section className="conversa-superficie interna-topico">
    <header className="interna-cabecalho">
      <div><h3>{dados?.assunto ?? 'Conversa'}</h3>
        {dados && <p>{dados.destino ? `Setor avisado · ${SETORES[dados.destino]}` : dados.pessoas.map(pessoa => pessoa.nome).join(', ')}</p>}</div>
      <button type="button" className="btn btn-outline" onClick={voltar}>Voltar às Conversas</button>
    </header>
    {falha && <p role="alert">{falha}</p>}
    {ref && <aside className="interna-referencia">
      <strong>{ref.codigo}{ref.titulo && ' · ' + ref.titulo}</strong>
      <span>{ref.unidade}{status && ' · ' + status}</span>
      {canal === 'setores' && <Link to={ref.href}>Abrir Registro de Origem</Link>}
    </aside>}
    {dados && <ChatConversa id="chat-interno" caminho={`/comunicacao/${id}/mensagens`} />}
  </section>;
}

export function ComunicacaoInterna({ canal }: { canal: CanalInterno }) {
  const [params, definirParams] = useSearchParams();
  const id = params.get('topico');
  const referencia = params.get('bem') ?? '';
  const [novo, definirNovo] = useState(Boolean(referencia));
  const [pagina, definirPagina] = useState(1);
  const { dados, falha, carregando, recarregar } = useCarga(
    () => api.get<{ topicos: Topico[]; total: number }>(`/comunicacao?canal=${canal}&pagina=${pagina}`),
    !id, 'Não foi possível carregar as conversas.', canal + pagina);
  const selecionar = (topico: string) => { definirNovo(false); definirParams({ canal, topico }); };
  if (id) return <TopicoAberto key={id} id={id} canal={canal} voltar={() => { recarregar(); definirParams({ canal }); }} />;

  return <div className="interna-central">
    <div className="interna-cabecalho">
      <div>
        <h3>{canal === 'setores' ? 'Conversas Entre Setores' : 'Conversas Privadas'}</h3>
        <p>{canal === 'setores' ? 'Patrimônio, Civil e Equipamentos acompanham as conversas. O setor escolhido recebe o alerta no sino.'
          : 'Somente você e as pessoas escolhidas podem ler e responder.'}</p>
      </div>
      <div className="actions-row">
        {canal === 'setores' && <Link className="btn btn-outline" to="/historico-do-bem">Consultar Histórico Patrimonial</Link>}
        <button type="button" className={`btn ${novo ? 'btn-outline' : 'btn-primary'}`} aria-expanded={novo}
          onClick={() => definirNovo(!novo)}>{novo ? 'Fechar Formulário' : canal === 'setores' ? 'Escrever a um Setor' : 'Nova Mensagem Privada'}</button>
      </div>
    </div>
    {novo && <NovoTopico canal={canal} selecionar={selecionar} referenciaInicial={referencia} />}
    <div className="conversa-superficie">
      {falha && <p className="conversa-vazio" role="alert">{falha} <button className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
      {carregando && <p className="conversa-vazio" role="status">Carregando conversas…</p>}
      {dados?.topicos.length === 0 && <p className="conversa-vazio">{canal === 'setores' ? 'Nenhuma conversa por aqui. Você pode escrever a um setor para pedir apoio ou acompanhar um chamado.'
        : 'Você ainda não tem conversas privadas. Crie uma mensagem e escolha quem pode participar.'}</p>}
      {Boolean(dados?.topicos.length) && <ul className="conversa-lista">{dados?.topicos.map(topico => <li key={topico.id}>
        <button type="button" className="conversa-recado" onClick={() => selecionar(topico.id)}>
          <span><strong>{topico.assunto}</strong>
            {topico.destino && <span>{SETORES[topico.destino]}</span>}
            <time dateTime={topico.atualizadaEm}>{formatarDataHora(topico.atualizadaEm)}</time>
          </span>
          <span className="conversa-acao">Ler e Responder</span>
        </button>
      </li>)}</ul>}
    </div>
    {dados && dados.total > 20 && <div className="actions-row">
      <button className="btn btn-outline" onClick={() => definirPagina(pagina - 1)} disabled={pagina <= 1}>Anterior</button>
      <span>Página {pagina} de {Math.ceil(dados.total / 20)}</span>
      <button className="btn btn-outline" onClick={() => definirPagina(pagina + 1)} disabled={pagina * 20 >= dados.total}>Próxima</button>
    </div>}
  </div>;
}
