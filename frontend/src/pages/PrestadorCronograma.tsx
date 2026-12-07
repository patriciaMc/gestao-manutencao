import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';

export function usePrestadoresCronograma(ativo = true) {
  return useCarga(() => api.get<{ id: string; nome: string }[]>('/programacoes-manutencao/prestadores-preventiva'),
    ativo, 'Não foi possível carregar os prestadores.');
}

export function PrestadorCronograma({ catalogo, valor, aoSelecionar, nome, desabilitado = false }: {
  catalogo: ReturnType<typeof usePrestadoresCronograma>;
  valor: string;
  aoSelecionar: (id: string) => void;
  nome: string;
  desabilitado?: boolean;
}) {
  return <select aria-label={`Prestador de ${nome}`} value={valor}
    disabled={desabilitado || catalogo.carregando || Boolean(catalogo.falha) || !catalogo.dados?.length}
    onChange={(evento) => aoSelecionar(evento.target.value)}>
    <option value="">{catalogo.carregando ? 'Carregando…' : catalogo.falha ? 'Lista Indisponível'
      : catalogo.dados?.length ? 'Definir Depois' : 'Sem Prestadores Cadastrados'}</option>
    {catalogo.dados?.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
  </select>;
}
