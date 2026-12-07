import { useRef, useState } from 'react';
import { correspondeOpcao } from '../utils/buscaOpcao';

interface Opcao {
  id: string;
  nome: string;
}

// Seleção de várias opções: um campo que mostra o que foi escolhido e abre uma lista com caixas de marcação.
export function MultiSelecao({
  id,
  opcoes,
  valor,
  onChange,
  placeholder = 'Selecione…',
  semOpcoes = 'Nenhuma opção disponível',
}: {
  id: string;
  opcoes: Opcao[];
  valor: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  semOpcoes?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const botao = useRef<HTMLButtonElement>(null);
  const filtradas = opcoes.filter((opcao) => correspondeOpcao(opcao.nome, busca));
  const raiz = useRef<HTMLDivElement>(null);
  const escolhidas = opcoes.filter((o) => valor.includes(o.id));
  const resumo = escolhidas.map((o) => o.nome).join(', ');

  const alternar = (opcaoId: string) =>
    onChange(valor.includes(opcaoId) ? valor.filter((v) => v !== opcaoId) : [...valor, opcaoId]);

  return (
    <div
      className="multi-selecao"
      ref={raiz}
      onBlur={(e) => {
        if (!raiz.current?.contains(e.relatedTarget as Node | null)) setAberto(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && aberto) {
          e.stopPropagation();
          botao.current?.focus();
          setAberto(false);
        }
      }}
    >
      <button
        type="button"
        ref={botao}
        id={id}
        className="multi-selecao-botao"
        aria-haspopup="true"
        aria-expanded={aberto}
        onClick={() => { setBusca(''); setAberto((a) => !a); }}
      >
        <span className={resumo ? 'multi-selecao-valor' : 'multi-selecao-vazio'}>{resumo || placeholder}</span>
      </button>
      {aberto && (
        <div className="multi-selecao-lista" role="group" aria-label="Opções">
          <input type="search" autoFocus aria-label="Buscar opções" placeholder="Digite para buscar"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          {filtradas.length === 0 ? (
            <p className="multi-selecao-sem" role="status">{opcoes.length ? 'Nenhum resultado para esta busca.' : semOpcoes}</p>
          ) : (
            filtradas.map((o) => (
              <label key={o.id} className="multi-selecao-opcao">
                <input type="checkbox" checked={valor.includes(o.id)} onChange={() => alternar(o.id)} />
                <span>{o.nome}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  );
}
