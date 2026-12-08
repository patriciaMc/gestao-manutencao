import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { RegrasCronograma } from '../types';
import { proximoDiaPermitido, seisMesesDepois } from '../utils/datasReservatorios';

interface ProximasLimpezas {
  calendario: Record<string, string[]>;
  itens: Array<{ id: string; nome: string; dataPrevista: string; regras: RegrasCronograma | null }>;
}

export function AlertasLimpezaReservatorios() {
  const { dados, falha, carregando } = useCarga(() => api.get<ProximasLimpezas>('/programacoes-manutencao/reservatorios/proximas'),
    true, 'Não foi possível consultar as próximas limpezas.');
  if (carregando || (!falha && !dados?.itens.length)) return null;
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const itens = (dados?.itens ?? []).map((item) => {
    const base = seisMesesDepois(item.dataPrevista.slice(0, 10));
    const proxima = base && item.regras && dados ? proximoDiaPermitido(base, item.regras.dias, dados.calendario) : null;
    return { ...item, proxima };
  }).sort((a, b) => (a.proxima ?? '').localeCompare(b.proxima ?? ''));
  const limite = new Date(`${hoje}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + 30);
  const ate = limite.toISOString().slice(0, 10);
  const aGerar = itens.filter(({ proxima }) => proxima && proxima >= hoje && proxima <= ate).length;
  const atrasadas = itens.filter((item) => item.proxima && item.proxima < hoje).length;

  return <details className="equipamento-secao" open>
    <summary><strong>Próximas Limpezas de Reservatórios</strong> · {itens.length} Unidade(S){aGerar ? ` · ${aGerar} nos próximos 30 dias` : ''}{atrasadas ? ` · ${atrasadas} com data vencida` : ''}</summary>
    {falha && <p role="alert">{falha}</p>}
    <ul>{itens.map((item) => <li key={item.id}>
      <strong>{item.nome}</strong> · {item.proxima ? item.proxima.split('-').reverse().join('/') : 'Confira as regras e o calendário'}
      {item.proxima && item.proxima < hoje ? ' · Data vencida' : ''}
    </li>)}</ul>
    <Link className="btn btn-outline" to="/programacoes/preventivas/nova?modalidade=CIVIL&categoria=RESERVATORIOS">Abrir Cronograma</Link>
  </details>;
}
