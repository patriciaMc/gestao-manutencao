export function AcoesEdicao({ editando, salvando, editar, cancelar, desabilitarSalvar = false, rotuloSalvar = 'Salvar' }: {
  editando: boolean;
  salvando: boolean;
  editar: () => void;
  cancelar: () => void;
  desabilitarSalvar?: boolean;
  rotuloSalvar?: string;
}) {
  return <div className="sci-acoes sci-rodape">
    {editando ? <>
      <button type="button" className="btn btn-outline" disabled={salvando} onClick={cancelar}>Cancelar</button>
      <button type="submit" className="btn btn-primary" disabled={salvando || desabilitarSalvar}>{rotuloSalvar}</button>
    </> : <button type="button" className="btn btn-outline" onClick={editar}>Editar</button>}
  </div>;
}
