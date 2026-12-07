import { Link } from 'react-router-dom';
import { INFRAESTRUTURA_PATRIMONIO } from '../utils/aberturaManutencao';
import type { TipoSolicitacao } from '../types';
import './EscolhaAberturaManutencao.css';

export const FORMULARIOS_PATRIMONIO: { tipo: TipoSolicitacao; nome: string; ajuda: string }[] = [
  { tipo: 'AMPLIACAO', nome: 'Ampliação', ajuda: 'Solicitar novos bens para a unidade.' },
  { tipo: 'SUBSTITUICAO', nome: 'Substituição', ajuda: 'Solicitar a troca de um bem existente.' },
  { tipo: 'EMPRESTIMO', nome: 'Empréstimo', ajuda: 'Registrar a movimentação temporária de um bem.' },
  { tipo: 'RECOLHA', nome: 'Recolhimento', ajuda: 'Solicitar a retirada de um bem da unidade.' },
  { tipo: 'CESSAO_USO', nome: 'Cessão de Uso', ajuda: 'Registrar a cessão de um bem a uma entidade externa.' },
];

export function EscolhaAberturaPatrimonio({ podePatrimonio, podeManutencao }: {
  podePatrimonio: boolean; podeManutencao: boolean;
}) {
  return <section className="gestao-page abertura-manutencao" aria-labelledby="abertura-patrimonio">
    <header className="page-header">
      <h2 id="abertura-patrimonio">Abrir Chamado de Patrimônio</h2>
      <Link className="btn btn-outline" to="/inventario">Voltar ao Inventário</Link>
    </header>
    {podePatrimonio && <section className="equipamento-secao">
      <h3>Solicitações Patrimoniais</h3>
      <div className="abertura-manutencao-opcoes">
        {FORMULARIOS_PATRIMONIO.map(({ tipo, nome, ajuda }) =>
          <Link key={tipo} className="cronograma-tipo-card" to={`?modulo=patrimonio&tipo=${tipo}`}>
            <strong>{nome}</strong><span>{ajuda}</span>
          </Link>)}
      </div>
    </section>}
    {podeManutencao && <>
      <section className="equipamento-secao">
        <h3>Encaminhar à Manutenção Civil</h3>
        <div className="abertura-manutencao-opcoes">
          {INFRAESTRUTURA_PATRIMONIO.map(({ id, nome, ajuda }) =>
            <Link key={id} className="cronograma-tipo-card"
              to={`?modulo=civil&tipo=MANUTENCAO&natureza=CIVIL&atendimento=CORRETIVA&infra=${id}&origem=patrimonio`}>
              <strong>{nome}</strong><span>{ajuda}</span>
            </Link>)}
        </div>
      </section>
      <section className="equipamento-secao">
        <h3>Encaminhar à Manutenção de Equipamentos</h3>
        <div className="abertura-manutencao-opcoes">
          <Link className="cronograma-tipo-card" to="?modulo=equipamentos&tipo=MANUTENCAO&natureza=EQUIPAMENTO&origem=patrimonio">
            <strong>Manutenção do Equipamento</strong><span>Escolher o serviço e identificar o item no inventário da unidade.</span>
          </Link>
        </div>
      </section>
    </>}
  </section>;
}
