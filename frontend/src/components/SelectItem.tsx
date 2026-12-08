import type { Categoria, Equipamento } from '../types';
import { useState } from 'react';
import { correspondeOpcao } from '../utils/buscaOpcao';

// Seleção de item no mesmo componente (<select>) usado nos demais formulários,
// com as opções agrupadas por categoria.

interface SelectEquipamentoProps {
  equipamentos: Equipamento[];
  value: string;
  onChange: (equipamentoId: string) => void;
  label: string;
  required?: boolean;
  // Ids a esconder (ex: já escolhidos em outras linhas da mesma solicitação)
  idsExcluidos?: string[];
}

export function SelectEquipamento({
  equipamentos,
  value,
  onChange,
  label,
  required,
  idsExcluidos = [],
}: SelectEquipamentoProps) {
  const [busca, setBusca] = useState('');
  const excluidos = new Set(idsExcluidos);
  const grupos = new Map<string, Equipamento[]>();
  for (const eq of equipamentos) {
    if (excluidos.has(eq.id) && eq.id !== value) continue;
    const categoria = eq.tipoEquipamento.categoria?.nome ?? 'Outros';
    if (eq.id !== value && !correspondeOpcao(`${categoria} ${eq.tipoEquipamento.nome} ${eq.tombamento} ${(eq.tipoEquipamento.nomesAlternativos ?? []).join(' ')}`, busca)) continue;
    if (!grupos.has(categoria)) grupos.set(categoria, []);
    grupos.get(categoria)!.push(eq);
  }
  const ordenados = [...grupos.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));

  return (<div className="seletor-com-busca">
    <input type="search" aria-label={`Buscar opções de ${label}`} placeholder="Digite para buscar"
      value={busca} onChange={(e) => setBusca(e.target.value)} />
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">Selecione...</option>
      {ordenados.map(([categoria, itens]) => (
        <optgroup key={categoria} label={categoria}>
          {itens.map((eq) => (
            <option key={eq.id} value={eq.id}>
              {eq.tipoEquipamento.nome} — {eq.tombamento}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
    </div>
  );
}

interface SelectTipoEquipamentoProps {
  categorias: Categoria[];
  value: string;
  onChange: (tipoEquipamentoId: string) => void;
  label: string;
  required?: boolean;
  idsExcluidos?: string[];
  placeholder?: string;
  disabled?: boolean;
}

export function SelectTipoEquipamento({
  categorias,
  value,
  onChange,
  label,
  required,
  idsExcluidos = [],
  placeholder = 'Selecione...',
  disabled,
}: SelectTipoEquipamentoProps) {
  const [busca, setBusca] = useState('');
  const excluidos = new Set(idsExcluidos);

  return (<div className="seletor-com-busca">
    <input type="search" disabled={disabled} aria-label={`Buscar opções de ${label}`} placeholder="Digite para buscar"
      value={busca} onChange={(e) => setBusca(e.target.value)} />
    <select disabled={disabled} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{placeholder}</option>
      {categorias.map((categoria) => {
        const tipos = categoria.tipos.filter((t) => t.id === value ||
          (!excluidos.has(t.id) && correspondeOpcao(`${categoria.nome} ${t.nome} ${t.codigo} ${(t.nomesAlternativos ?? []).join(' ')}`, busca)));
        if (tipos.length === 0) return null;
        return (
          <optgroup key={categoria.id} label={categoria.nome}>
            {tipos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}{t.codigo?.trim() && ` (${t.codigo.trim()})`}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
    </div>
  );
}
