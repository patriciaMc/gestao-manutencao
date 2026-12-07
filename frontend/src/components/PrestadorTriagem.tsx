import type { Contrato, Manutencao } from '../types';

export function contratoDaTriagem(contratos: Contrato[], m: Manutencao, contratoId: string) {
  const contrato = contratos.find(({ id }) => id === contratoId)
    ?? (!contratoId ? contratos.find(({ itens }) => itens.some(({ id }) => id === m.contratoItem?.id)) : undefined);
  const item = contrato?.itens.find(({ id }) => id === m.contratoItem?.id)
    ?? contrato?.itens.reduce((melhor, candidato) => {
      const especificidade = (item: typeof candidato) => item.tipoEquipamentoId ? 2 : item.modalidade ? 1 : 0;
      return especificidade(candidato) > especificidade(melhor) ? candidato : melhor;
    });
  return { contrato, item };
}

export function PrestadorTriagem({ contratos, contratoId, alterar }: {
  contratos: Contrato[]; contratoId?: string; alterar: (id: string) => void;
}) {
  return <div className="field">
    <label htmlFor="triagem-prestador">Prestador</label>
    <select id="triagem-prestador" value={contratoId ?? ''} onChange={(e) => alterar(e.target.value)}>
      <option value="">Selecione o Prestador</option>
      {contratos.map((contrato) => <option key={contrato.id} value={contrato.id}>
        {contrato.prestador.nome} · {contrato.numero}
      </option>)}
    </select>
    {!contratos.length && <p className="itens-aviso" role="status">Nenhum prestador com contrato vigente cobre este chamado.</p>}
  </div>;
}
