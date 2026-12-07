import { Link } from 'react-router-dom';
import { listaContratosDoPrestador, novoContratoDoPrestador } from './fluxoPrestador';

export function ContratosDoPrestador({ prestadorId, modalidade }: { prestadorId: string; modalidade: string }) {
  return <section id="contratos-vinculados" className="equipamento-secao" aria-labelledby="prestador-contratos-titulo">
    <h3 id="prestador-contratos-titulo">Contratos e Serviços</h3>
    <div className="inventario-lista-acoes">
      <Link to={listaContratosDoPrestador(prestadorId)} className="btn btn-outline">Ver Contratos do Prestador</Link>
      <Link to={novoContratoDoPrestador(prestadorId, modalidade)} className="btn btn-primary">Novo Contrato</Link>
    </div>
  </section>;
}
