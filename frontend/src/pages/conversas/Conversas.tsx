import { NumeroChamado } from '../../components/NumeroChamado';
import { useAuth } from '../../auth/AuthContext';
import { type FormEvent, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { IconePapoDeServico } from '../../components/icons';
import { ChatConversa } from '../../components/ChatConversa';
import { ContagemNaoLidas } from '../../components/ContagemNaoLidas';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { useConversas } from '../../hooks/useConversas';
import type { ConversaResumo } from '../../types';
import { NOME_CHAT, caminhoConversa, caminhoMensagens, caminhoOrigem, codigoConversa, tituloConversa, type ContextoConversa } from '../../utils/conversas';
import { formatarDataHora } from '../../utils/format';
import './Conversas.css';

// Lista de conversas no corpo da página: ponto de partida no celular (onde o menu lateral fica fechado)
// e também as mensagens de carregando, vazio e erro no computador.
export function ListaConversas({ conversas, erro, aoTentar }: { conversas: ConversaResumo[] | null; erro: string | null; aoTentar: () => void }) {
  if (erro && !conversas) {
    return (
      <div className="conversa-vazio" role="alert">
        <span>{erro}</span>
        <button type="button" className="btn btn-outline" onClick={aoTentar}>Tentar Novamente</button>
      </div>
    );
  }
  if (!conversas) return <div className="conversa-vazio" role="status">Carregando conversas…</div>;
  if (conversas.length === 0) {
    return (
      <div className="conversa-vazio" role="status">
        Nenhuma conversa ainda.
      </div>
    );
  }
  return (
    <ul className="conversa-lista">
      {conversas.map((c) => (
        <li key={`${c.contexto}-${c.id}-${Boolean(c.canalPrestador)}`} className={c.naoLidas > 0 ? 'conversa-nao-lida' : undefined}>
          <NumeroChamado codigo={codigoConversa(c)} para={caminhoOrigem(c.contexto, c.id)} />
          <Link to={caminhoConversa(c.contexto, c.id, c.canalPrestador)}>
            <strong className="conversa-titulo">
              <span className="conversa-titulo-texto">{tituloConversa(c)}</span>
              {c.canalPrestador && <span className="papo-etiqueta">Prestador</span>}
            </strong>
            <span className="conversa-previa">
              {c.ultimoAutor}: {c.ultimoTexto}
            </span>
            <span className="conversa-meta">
              <time dateTime={c.ultimaEm}>{formatarDataHora(c.ultimaEm)}</time>
              {c.naoLidas > 0 && <ContagemNaoLidas total={c.naoLidas} />}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

interface ChamadoEncontrado {
  id: string;
  contexto: ContextoConversa;
  numero: number;
  titulo: string | null;
  setor: string;
  canalPrestador?: boolean;
}

function BuscarChamado({ prestador }: { prestador: boolean }) {
  const [numero, setNumero] = useState('');
  const [resultados, setResultados] = useState<ChamadoEncontrado[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  async function buscar(evento: FormEvent) {
    evento.preventDefault();
    const codigo = numero.trim();
    if (!codigo || buscando) return;
    setBuscando(true);
    setResultados(null);
    setErro('');
    try {
      const query = new URLSearchParams({ numero: codigo });
      setResultados(await api.get<ChamadoEncontrado[]>(`/conversas/buscar-chamado?${query}`));
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível buscar o chamado.');
    } finally {
      setBuscando(false);
    }
  }

  return <section className="conversa-superficie conversa-buscar-chamado" aria-labelledby="conversa-buscar-titulo">
    <h3 id="conversa-buscar-titulo">Iniciar Conversa</h3>
    <form onSubmit={buscar}>
      <div className="field">
        <label htmlFor="conversa-numero-chamado">Número do Chamado</label>
        <input id="conversa-numero-chamado" placeholder={prestador ? 'Ex.: MAN-0001' : 'Ex.: MAN-0001 ou SOL-0001'} value={numero}
          required maxLength={24} disabled={buscando} onChange={(evento) => {
            setNumero(evento.target.value);
            setResultados(null);
            setErro('');
          }} />
      </div>
      <button className="btn btn-primary" disabled={buscando || !numero.trim()} type="submit">
        {buscando ? 'Buscando…' : 'Buscar Chamado'}
      </button>
    </form>
    {erro && <p role="alert">{erro}</p>}
    {resultados?.length === 0 && <p role="status">Nenhum chamado disponível com esse número.</p>}
    {resultados && resultados.length > 0 && <ul className="conversa-lista">
      {resultados.map((item) => <li key={`${item.contexto}-${item.id}`}>
        <NumeroChamado codigo={codigoConversa(item)} para={caminhoOrigem(item.contexto, item.id)} />
        <div className="papo-resultado">
          <strong>{item.titulo || item.setor}</strong>
          <div className="actions-row">
            {!prestador && <Link className="btn btn-outline" to={caminhoConversa(item.contexto, item.id)}>
              {item.canalPrestador ? 'Falar com a Unidade' : 'Abrir Conversa'}
            </Link>}
            {item.canalPrestador && <Link className="btn btn-primary" to={caminhoConversa(item.contexto, item.id, true)}>
              {prestador ? 'Falar com a Manutenção' : 'Falar com o Prestador'}
            </Link>}
          </div>
        </div>
      </li>)}
    </ul>}
  </section>;
}

export function Conversas() {
  const { usuario } = useAuth();
  const { conversas, erro, recarregar } = useConversas();
  return (
    <section className="gestao-page conversas-page" aria-labelledby="conversas-titulo">
      <div className="page-header">
        <div>
          <h2 id="conversas-titulo" className="papo-marca"><IconePapoDeServico />{NOME_CHAT}</h2>
        </div>
      </div>
      <BuscarChamado prestador={usuario?.perfil === 'TERCEIRIZADA'} />
      {/* Celular: o menu lateral fica fechado, então a lista é o ponto de partida no corpo da página */}
      <div className="conversa-superficie conversa-indice-celular">
        <ListaConversas conversas={conversas} erro={erro} aoTentar={recarregar} />
      </div>
      {/* Computador: a lista fica só no menu lateral; aqui, um convite para escolher uma conversa.
          Carregando, vazio e erro continuam sendo mostrados (com nova tentativa). */}
      <div className="conversa-superficie conversa-indice-computador">
        {conversas && conversas.length > 0 ? (
          <div className="conversa-selecione">
            <strong>Selecione uma conversa para ler</strong>
            <span>As conversas ficam no menu ao lado.</span>
          </div>
        ) : (
          <ListaConversas conversas={conversas} erro={erro} aoTentar={recarregar} />
        )}
      </div>
    </section>
  );
}

// Tela dedicada de uma conversa: título (número do pedido), link para o registro de origem e a conversa em coluna única.
export function ConversaPagina() {
  const { contexto, id } = useParams<{ contexto: string; id: string }>();
  const [params] = useSearchParams();
  const { usuario } = useAuth();
  const canalPrestador = contexto === 'manutencao' && (usuario?.perfil === 'TERCEIRIZADA' || params.get('canal') === 'prestador');
  if ((contexto !== 'solicitacao' && contexto !== 'manutencao') || !id) return <Navigate to="/conversas" replace />;
  return <ConversaAberta key={`${contexto}-${id}-${canalPrestador}`} contexto={contexto} id={id} canalPrestador={canalPrestador} />;
}

function ConversaAberta({ contexto, id, canalPrestador }: { contexto: ContextoConversa; id: string; canalPrestador: boolean }) {
  const { conversas } = useConversas();
  const resumo = conversas?.find((c) => c.contexto === contexto && c.id === id && Boolean(c.canalPrestador) === canalPrestador);
  const { dados: registro } = useCarga<{
    numero: number; titulo?: string | null; tipo?: string; unidade?: { nome: string }; unidadeOrigem?: { nome: string };
  }>(
    () => api.get(caminhoOrigem(contexto, id), { silencioso: true }),
    conversas !== null && !resumo?.setor,
    'Não foi possível carregar os dados do chamado.',
  );

  const numero = resumo?.numero ?? registro?.numero;
  const codigo = numero === undefined ? 'Conversa' : codigoConversa({ contexto, numero });
  const assunto = resumo?.titulo ?? registro?.titulo ?? resumo?.item;
  const unidade = resumo?.unidade ?? registro?.unidade?.nome ?? registro?.unidadeOrigem?.nome;
  const setor = resumo?.setor ?? (contexto === 'solicitacao' ? 'Patrimônio'
    : registro?.tipo === 'CIVIL' ? 'Manutenção Civil'
      : registro?.tipo === 'EQUIPAMENTO' ? 'Manutenção de Equipamentos' : 'Manutenção');
  const origem = contexto === 'solicitacao' ? 'Ver Solicitação' : 'Ver Manutenção';

  return (
    <section className="gestao-page conversa-pagina" aria-labelledby="conversa-titulo">
      <div className="papo-barra">
        <Link className="papo-marca" to="/conversas"><IconePapoDeServico />{NOME_CHAT}</Link>
        {canalPrestador && <span className="papo-etiqueta">Setor e Prestador</span>}
      </div>
      <header className="conversa-cabecalho">
        <div className="conversa-assunto">
          <h2 id="conversa-titulo">{numero !== undefined ? <NumeroChamado codigo={codigo} para={id ? caminhoOrigem(contexto, id) : undefined} /> : codigo}</h2>
          {assunto && <p>{assunto}</p>}
          <dl className="conversa-partes">
            {unidade && <div><dt>Unidade Solicitante</dt><dd>{unidade}</dd></div>}
            <div><dt>{canalPrestador ? 'Setor de Manutenção' : 'Setor Responsável'}</dt><dd>{setor}</dd></div>
          </dl>
        </div>
        <div className="inventario-lista-acoes">
          <Link className="btn btn-outline" to={caminhoOrigem(contexto, id)}>
            {origem}
          </Link>
        </div>
      </header>
      <div className="conversa-superficie conversa-superficie--chat">
        <ChatConversa atalhos={canalPrestador} id="conversa-dedicada" caminho={caminhoMensagens(contexto, id, canalPrestador)} />
      </div>
    </section>
  );
}
