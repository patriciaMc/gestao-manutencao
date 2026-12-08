import { useState } from 'react';
import { correspondeOpcao } from '../utils/buscaOpcao';

type UnidadeOpcao = { id: string; nome: string; distrito?: string | null; temDadosGestao?: boolean };

export function BuscaUnidade({ id, rotulo = 'Unidade', unidades, valor, onChange, required, disabled }: {
  id: string;
  rotulo?: string;
  unidades: UnidadeOpcao[];
  valor: string;
  onChange: (id: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  const [busca, setBusca] = useState('');
  const opcoes = unidades.filter(unidade => unidade.id === valor ||
    correspondeOpcao(`${unidade.nome} ${unidade.distrito ?? ''}`, busca));
  return <div className="field busca-unidade">
    <label htmlFor={id}>{rotulo}</label>
    <div className="seletor-com-busca">
      <input type="search" aria-label="Buscar Unidade" placeholder="Nome ou distrito" value={busca}
        disabled={disabled} onChange={e => setBusca(e.target.value)} />
      <select id={id} value={valor} required={required} disabled={disabled} onChange={e => onChange(e.target.value)}>
        <option value="">{opcoes.length || !busca ? 'Selecione uma Unidade' : 'Nenhuma unidade encontrada'}</option>
        {opcoes.map(unidade => <option key={unidade.id} value={unidade.id}>{unidade.nome}
          {unidade.temDadosGestao === undefined ? '' : unidade.temDadosGestao ? ' · Dados cadastrados' : ' · Sem ficha de gestão'}
        </option>)}
      </select>
    </div>
  </div>;
}
