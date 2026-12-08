import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { TipoManutencao } from '../types';
import { modalidadeContratual } from '../utils/contratosNavegacao';
import { podeConsultarMedicao } from '../utils/permissoes';
import { NOME_MEDICOES_PAGAMENTO, ROTA_MEDICOES_PAGAMENTO } from '../utils/rotasMedicao';
import { GestaoMedicoes } from './GestaoMedicoes';
import { MedicaoContratual } from './MedicaoContratual';

export function MedicoesParaPagamento() {
  const { usuario } = useAuth();
  const [params] = useSearchParams();
  if (!podeConsultarMedicao(usuario)) return <Navigate to="/" replace />;

  const modalidade = modalidadeContratual(params.get('modalidade')) ?? 'CIVIL';
  const emConferencia = params.get('etapa') === 'conferencia';
  const simulacao = params.get('simulacao');
  const modalidades: { tipo: TipoManutencao; rotulo: string }[] = [
    { tipo: 'CIVIL', rotulo: 'Manutenção Civil' },
    { tipo: 'EQUIPAMENTO', rotulo: 'Equipamentos' },
  ];

  function caminho(tipo: TipoManutencao, conferencia: boolean) {
    const busca = new URLSearchParams({ modalidade: tipo });
    if (conferencia) busca.set('etapa', 'conferencia');
    if (simulacao) busca.set('simulacao', simulacao);
    return `${ROTA_MEDICOES_PAGAMENTO}?${busca}`;
  }

  return <>
    <nav className="navegacao-secao" aria-label="Modalidade da Conferência para Pagamento">
      <div className="navegacao-secao-opcoes">
        {modalidades.map(({ tipo, rotulo }) => <Link className="btn btn-outline" key={tipo}
          aria-current={modalidade === tipo ? 'page' : undefined} to={caminho(tipo, emConferencia)}>{rotulo}</Link>)}
      </div>
    </nav>
    {emConferencia ? <MedicaoContratual key={modalidade} modalidade={modalidade} planilhasPagamento={caminho(modalidade, false)} />
      : <GestaoMedicoes key={modalidade} modalidade={modalidade} titulo={NOME_MEDICOES_PAGAMENTO} caminhoConferencia={caminho(modalidade, true)} />}
  </>;
}
