import { useState } from 'react';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import { referenciasPorAmbiente } from './referenciasPorAmbiente';

export function ReferenciaPorAmbiente() {
  const [ambiente, setAmbiente] = useState('');
  const [busca, setBusca] = useState('');
  const consultando = Boolean(ambiente || busca.trim());
  const grupos = consultando ? referenciasPorAmbiente
    .filter(referencia => !ambiente || referencia.ambiente === ambiente)
    .map(referencia => ({
      ambiente: referencia.ambiente,
      itens: referencia.itens.filter(([descricao]) => correspondeOpcao(descricao, busca)),
    }))
    .filter(referencia => referencia.itens.length) : [];
  const total = grupos.reduce((soma, grupo) => soma + grupo.itens.length, 0);

  const esperaExterna = grupos.some(grupo => grupo.ambiente === 'Espera Externa' &&
    grupo.itens.some(([descricao]) => descricao.startsWith('Longarina')));

  return <section className="equipamento-secao projeto-referencia" aria-labelledby="projeto-referencia-titulo">
    <h3 id="projeto-referencia-titulo">Quantitativos Sugeridos por Ambiente</h3>
    <p className="projeto-texto-auxiliar">Proposta de padronização para UBSF de Joinville, 2026. Use as sugestões como apoio ao planejamento. A comparação do inventário usa os valores registrados na PBA aprovada de cada unidade.</p>
    <div className="projeto-campos">
      <label className="field">Ambiente da Proposta
        <select value={ambiente} onChange={e => setAmbiente(e.target.value)}>
          <option value="">Todos os Ambientes</option>
          {referenciasPorAmbiente.map(({ ambiente }) => <option key={ambiente}>{ambiente}</option>)}
        </select>
      </label>
      <label className="field">Buscar Item na Proposta
        <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Ex. longarina ou cadeira odontológica" />
      </label>
    </div>
    {esperaExterna && <aside className="projeto-referencia-aviso" aria-label="Divergência na Espera Externa">
      <strong>Confira a Capacidade da Espera Externa</strong>
      <p>A proposta indica 3 longarinas de 3 ou 4 lugares, o que resulta em 9 a 12 assentos. A mesma linha menciona 30 a 40 assentos. Confira o projeto da unidade antes de usar esse número.</p>
    </aside>}
    {!consultando && <p role="status" className="projeto-estado">
      Selecione um ambiente ou digite o nome do item para buscar nos {referenciasPorAmbiente.length} ambientes da proposta.
    </p>}
    {total > 0 && <>
      <p role="status" className="projeto-texto-auxiliar">{total} {total === 1 ? 'linha encontrada' : 'linhas encontradas'}</p>
      <div className="projeto-tabela">
      <table aria-label="Quantitativos sugeridos por ambiente">
        <thead><tr>{!ambiente && <th scope="col">Ambiente</th>}<th scope="col">Item</th><th scope="col">Qtd. Sugerida</th></tr></thead>
        <tbody>{grupos.flatMap(grupo => grupo.itens.map(([descricao, sugerido]) => (
          <tr key={`${grupo.ambiente}:${descricao}`}>
            {!ambiente && <td>{grupo.ambiente}</td>}
            <th scope="row">{descricao}</th>
            <td>{sugerido}</td>
          </tr>
        )))}</tbody>
      </table>
      </div>
    </>}
    {consultando && !total && <p role="status" className="projeto-estado">Nenhum item corresponde aos filtros.</p>}
  </section>;
}
