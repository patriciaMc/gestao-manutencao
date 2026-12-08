import { ORIENTACAO_TRIAGEM } from '../utils/triagemPatrimonial';
import './PrioridadesPatrimoniais.css';

const NIVEIS = [
  { chave: '1', rotulo: 'P1' },
  { chave: '2', rotulo: 'P2' },
  { chave: '3', rotulo: 'P3' },
  { chave: 'sem-cadastramento', rotulo: 'Sem Classificação' },
] as const;

export function chavePrioridadePatrimonial(prioridade?: number | null) {
  return NIVEIS.find(({ chave }) => chave === String(prioridade))?.chave ?? 'sem-cadastramento';
}

export function PrioridadePatrimonial({ prioridade }: { prioridade?: number | null }) {
  const chave = chavePrioridadePatrimonial(prioridade);
  const nivel = NIVEIS.find(item => item.chave === chave);
  return <span className={`triagem-patrimonial-prioridade prioridade-${chave}`}>{nivel?.rotulo}</span>;
}

export function PrioridadesPatrimoniais({ prioridades, selecionada, indisponivel, mostrarOrientacao, selecionar }: {
  prioridades: Array<number | null | undefined>;
  selecionada: string;
  indisponivel: boolean;
  mostrarOrientacao?: boolean;
  selecionar: (chave: string) => void;
}) {
  const contagens = new Map<string, number>();
  for (const prioridade of prioridades) {
    const chave = chavePrioridadePatrimonial(prioridade);
    contagens.set(chave, (contagens.get(chave) ?? 0) + 1);
  }

  return <div className="triagem-patrimonial-filas" role="group" aria-label="Prioridades da Triagem">
    {NIVEIS.map(({ chave, rotulo }) => {
      const contagem = indisponivel ? '—' : contagens.get(chave) ?? 0;
      const orientacao = mostrarOrientacao && ORIENTACAO_TRIAGEM[Number(chave)];
      return <button key={chave} type="button" className={`triagem-patrimonial-fila prioridade-${chave}`}
        aria-label={`${rotulo} · ${contagem}`} aria-pressed={chave === selecionada}
        onClick={() => selecionar(selecionada === chave ? '' : chave)}>
        <span className={`triagem-patrimonial-prioridade prioridade-${chave}`}>{rotulo}</span>
        <strong>{contagem}</strong>
        {orientacao && <small>{orientacao}</small>}
      </button>;
    })}
  </div>;
}
