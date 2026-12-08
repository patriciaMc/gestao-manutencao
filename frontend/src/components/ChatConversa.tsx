import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, API_URL, getToken } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { IconeSetaCima } from './icons';
import type { MensagemChat } from '../types';
import { formatarDataHora } from '../utils/format';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { avisarConversasAtualizadas } from '../hooks/useConversas';

const INTERVALO_ATUALIZACAO_MS = 10_000;
const LIMITE_TEXTO = 2000;

const perfilNaConversa: Record<MensagemChat['autor']['perfil'], string> = {
  UNIDADE: 'Unidade', OPERADOR: 'Equipe interna', GALPAO: 'Galpão', TERCEIRIZADA: 'Prestador', SEM_ACESSO: 'Usuário',
};

interface ChatConversaProps {
  // Caminho da conversa na API, ex.: /solicitacoes/<id>/mensagens
  caminho: string;
  // Prefixo dos ids (único por tela)
  id: string;
  atalhos?: boolean;
}

// Conversa dentro de uma solicitação ou manutenção. As mensagens são imutáveis e a
// lista se atualiza sozinha enquanto a aba está visível (sem conexão persistente).
export function ChatConversa({ caminho, id, atalhos }: ChatConversaProps) {
  const { usuario } = useAuth();
  const [mensagens, setMensagens] = useState<MensagemChat[] | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  useAlertaNativo(erroEnvio, () => setErroEnvio(null));
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const lista = useRef<HTMLOListElement>(null);
  const noFim = useRef(true);
  const campo = useRef<HTMLTextAreaElement>(null);
  const ultima = useRef<string | null>(null);
  const marcada = useRef<string | null>(null);

  const acrescentar = useCallback((novas: MensagemChat[]) => {
    if (novas.length === 0) return;
    setMensagens((atuais) => {
      const existentes = new Set((atuais ?? []).map((m) => m.id));
      const unicas = novas.filter((m) => !existentes.has(m.id));
      return unicas.length === 0 ? atuais : [...(atuais ?? []), ...unicas].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
    });
    const maisRecente = novas[novas.length - 1].criadoEm;
    if (!ultima.current || maisRecente > ultima.current) ultima.current = maisRecente;
  }, []);

  const carregar = useCallback(
    async (apenasNovas: boolean) => {
      try {
        const anterior = ultima.current ? new Date(Date.parse(ultima.current) - 1).toISOString() : null;
        const parametro = apenasNovas && anterior ? `?depois=${encodeURIComponent(anterior)}` : '';
        const recebidas = await api.get<MensagemChat[]>(`${caminho}${parametro}`);
        if (!Array.isArray(recebidas)) throw new Error('Resposta inesperada ao carregar a conversa.');
        setFalha(null);
        if (apenasNovas) {
          acrescentar(recebidas);
        }
        else {
          setMensagens(recebidas);
          ultima.current = recebidas.at(-1)?.criadoEm ?? null;
        }
      } catch (e) {
        // Uma falha ao atualizar em segundo plano não apaga a conversa já exibida
        if (!apenasNovas) setFalha(e instanceof Error ? e.message : 'Não foi possível carregar a conversa.');
      }
    },
    [caminho, acrescentar],
  );

  useEffect(() => {
    setMensagens(null);
    ultima.current = null;
    void carregar(false);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void carregar(true);
    }, INTERVALO_ATUALIZACAO_MS);
    return () => clearInterval(timer);
  }, [carregar]);

  const historicoCarregado = mensagens !== null;
  useEffect(() => {
    if (!historicoCarregado) return;
    const conexao = new AbortController();
    let reconectar: ReturnType<typeof setTimeout> | undefined;
    let ativa = true;
    const aoAtualizar = () => { void carregar(true); avisarConversasAtualizadas(); };
    const aoArmazenar = (evento: StorageEvent) => {
      if (evento.key === 'sgp-previa-inventario-mensagens') aoAtualizar();
    };
    async function conectar() {
      const token = getToken();
      if (!ativa || !token) return;
      try {
        const resposta = await fetch(`${API_URL}${caminho}/eventos`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal: conexao.signal,
        });
        if (resposta.status >= 500 && resposta.status !== 501) throw new Error('Conexão indisponível.');
        if (!resposta.ok || !resposta.headers.get('Content-Type')?.includes('text/event-stream') || !resposta.body) return;
        const leitor = resposta.body.getReader();
        const decodificador = new TextDecoder();
        let trecho = '';
        try {
          while (ativa) {
            const recebido = await leitor.read();
            if (recebido.done) break;
            trecho += decodificador.decode(recebido.value, { stream: true });
            const eventos = trecho.split('\n\n');
            trecho = eventos.pop() ?? '';
            if (eventos.some((evento) => evento === 'data: atualizar')) aoAtualizar();
          }
        } finally {
          leitor.releaseLock();
        }
      } catch {
        // Consultas periódicas continuam funcionando enquanto a conexão é restabelecida.
      }
      if (ativa) reconectar = setTimeout(conectar, 3000);
    }
    window.addEventListener('storage', aoArmazenar);
    void conectar();
    return () => {
      ativa = false;
      conexao.abort();
      if (reconectar) clearTimeout(reconectar);
      window.removeEventListener('storage', aoArmazenar);
    };
  }, [historicoCarregado, caminho, carregar]);

  // Marca como lida até a última mensagem exibida, mas só com a aba visível (quem está em outra aba
  // ainda não viu). Falha em segundo plano é tentada de novo na próxima atualização.
  const marcarLida = useCallback(() => {
    const ate = ultima.current;
    if (!ate || marcada.current === ate || document.visibilityState !== 'visible' || !noFim.current) return;
    marcada.current = ate;
    api
      .post(`${caminho}/lida`, { ate }, { silencioso: true })
      .then(avisarConversasAtualizadas)
      .catch(() => {
        marcada.current = null;
      });
  }, [caminho]);

  useEffect(() => {
    if (mensagens) marcarLida();
  }, [mensagens, marcarLida]);

  useEffect(() => {
    document.addEventListener('visibilitychange', marcarLida);
    return () => document.removeEventListener('visibilitychange', marcarLida);
  }, [marcarLida]);

  // Mantém a conversa rolada até o fim, a menos que a pessoa esteja lendo mensagens antigas
  useEffect(() => {
    const el = lista.current;
    if (el && noFim.current) el.scrollTop = el.scrollHeight;
  }, [mensagens]);

  // O campo cresce com o texto (até ~5 linhas)
  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [texto]);

  function aoRolar() {
    const el = lista.current;
    if (el) noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    // Chegou ao fim: o que estava abaixo agora foi visto
    if (noFim.current) marcarLida();
  }

  const somenteResposta = usuario?.perfil === 'TERCEIRIZADA';
  const podeEnviar = !somenteResposta || Boolean(mensagens?.some((mensagem) => mensagem.autor.perfil === 'OPERADOR'));

  async function enviar(e?: FormEvent) {
    e?.preventDefault();
    const conteudo = texto.trim();
    if (!podeEnviar || !conteudo || enviando) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const criada = await api.post<MensagemChat>(caminho, { texto: conteudo });
      noFim.current = true;
      acrescentar([criada]);
      setTexto('');
      avisarConversasAtualizadas();
    } catch (err) {
      setErroEnvio(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setEnviando(false);
    }
  }

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void enviar();
    }
  }

  return (
    <section className="chat-pagina" aria-label="Conversa">

      {falha && !mensagens ? (
        <div className="chat-estado" role="alert">
          <span>{falha}</span>
          <button type="button" className="btn btn-outline" onClick={() => carregar(false)}>
            Tentar Novamente
          </button>
        </div>
      ) : !mensagens ? (
        <div className="chat-estado" role="status">Carregando conversa…</div>
      ) : mensagens.length === 0 ? (
        <div className="chat-estado" role="status">Nenhuma mensagem ainda. Escreva a primeira.</div>
      ) : (
        <ol
          ref={lista}
          className="chat-lista"
          onScroll={aoRolar}
          aria-live="polite"
          aria-label="Mensagens da conversa"
          tabIndex={0}
        >
          {mensagens.map((m) => {
            const minha = m.autor.id === usuario?.id;
            return (
              <li key={m.id} className={`chat-mensagem${minha ? ' chat-mensagem--minha' : ''}`}>
                <div className="chat-meta">
                  <strong>{m.autor.nome}{minha && ' (você)'}</strong>
                  <span className="chat-perfil">{perfilNaConversa[m.autor.perfil]}</span>
                  <time dateTime={m.criadoEm}>{formatarDataHora(m.criadoEm)}</time>
                </div>
                <p>{m.texto}</p>
              </li>
            );
          })}
        </ol>
      )}

      {!podeEnviar && mensagens && <p className="chat-estado" role="status">Aguarde uma mensagem do setor da manutenção para responder.</p>}
      {podeEnviar && <form className="chat-formulario" onSubmit={enviar}>
        {atalhos && !texto && <div className="papo-atalhos" aria-label="Rascunhos de mensagem">
          {['Aviso sobre o chamado', 'Dúvida sobre o atendimento', 'Pedido de atualização'].map(assunto =>
            <button key={assunto} className="btn btn-outline" type="button" onClick={() => {
              setTexto(assunto + '\n');
              campo.current?.focus();
            }}>{assunto}</button>)}
        </div>}
        <label className="gestao-sr-only" htmlFor={`${id}-texto`}>Mensagem</label>
        <div className="chat-entrada">
          <textarea
            id={`${id}-texto`}
            ref={campo}
            rows={1}
            maxLength={LIMITE_TEXTO}
            placeholder={somenteResposta ? 'Responda ao setor da manutenção' : 'Escreva uma mensagem'}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={aoTeclar}
          />
          <button
            type="submit"
            className="chat-enviar"
            disabled={enviando || !texto.trim()}
            aria-label={enviando ? 'Enviando mensagem' : 'Enviar mensagem'}
            title="Enviar (Ctrl + Enter)"
          >
            <IconeSetaCima />
          </button>
        </div>
        {texto.length >= LIMITE_TEXTO - 200 && (
          <span className="chat-contador">{texto.length}/{LIMITE_TEXTO}</span>
        )}
      </form>}
    </section>
  );
}
