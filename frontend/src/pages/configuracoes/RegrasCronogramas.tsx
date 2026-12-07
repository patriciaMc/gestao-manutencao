import { useState } from 'react';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import type { RegrasCronograma, Unidade } from '../../types';
import { RegrasCronogramaUnidade } from './RegrasCronogramaUnidade';
import { TIPOS_CRONOGRAMA } from '../CronogramaManutencao';
import { CalendarioCronogramasFormulario } from './CalendarioCronogramas';

const tiposConfiguraveis = [...TIPOS_CRONOGRAMA,
  ['PREVENTIVA_EQUIPAMENTOS', 'Preventiva de Equipamentos'],
  ['ALTERACAO_LAYOUT', 'Alteração de Layout'],
] as const;

export function RegrasCronogramas() {
  const { dados, carregando, falha } = useCarga(() => api.get<Unidade[]>('/unidades'), true, 'Não foi possível carregar as unidades.');
  const [unidadeId, setUnidadeId] = useState('');
  const [tipo, setTipo] = useState('');
  const [salvas, setSalvas] = useState<Record<string, Record<string, RegrasCronograma>>>({});
  const unidade = dados?.find((item) => item.id === unidadeId);

  return <section className="gestao-page" aria-labelledby="titulo-regras-cronogramas">
    <header className="page-header"><h2 id="titulo-regras-cronogramas">Regras para Cronogramas</h2></header>
    <CalendarioCronogramasFormulario />
    <section className="equipamento-secao">
      <div className="novo-equipamento-grade">
        <div className="field">
          <label htmlFor="regras-cronograma-unidade">Unidade</label>
          <select id="regras-cronograma-unidade" value={unidadeId} disabled={carregando || Boolean(falha)}
            onChange={(evento) => setUnidadeId(evento.target.value)}>
            <option value="">{carregando ? 'Carregando Unidades…' : 'Selecione uma Unidade'}</option>
            {dados?.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="regras-cronograma-tipo">Tipo de Cronograma</label>
          <select id="regras-cronograma-tipo" value={tipo} onChange={(evento) => setTipo(evento.target.value)}>
            <option value="">Todos os Tipos</option>
            {tiposConfiguraveis.map(([codigo, nome]) => <option key={codigo} value={codigo}>{nome}</option>)}
          </select>
        </div>
      </div>
      {falha && <p role="alert">{falha}</p>}
    </section>
    {unidade && tiposConfiguraveis.filter(([codigo]) => !tipo || codigo === tipo).map(([codigo, titulo]) =>
      <RegrasCronogramaUnidade key={`${unidade.id}-${codigo}`} tipo={codigo} titulo={titulo}
        unidade={{ ...unidade, regrasPorCronograma: { ...unidade.regrasPorCronograma, ...salvas[unidade.id] } }}
        aoSalvar={(regras) => setSalvas((atuais) => ({ ...atuais, [unidade.id]: { ...atuais[unidade.id], [codigo]: regras } }))} />)}
  </section>;
}
