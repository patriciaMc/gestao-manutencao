import type { Manutencao } from '../types';
import { identificarSolicitante } from '../utils/solicitanteChamado';
/** Dados do registro: nunca substitui o solicitante pelo usuário que está visualizando. */
export function ResumoAberturaChamado({m}:{m:Manutencao}) {
 const solicitante=identificarSolicitante(m);
 const tipo=m.tipo==='CIVIL'?m.categoriaCivil?.nome:m.equipamento?.tipoEquipamento?.categoria?.nome;
 return <>
  <div className="manutencao-tipo-evidente"><dt>Tipo de Problema</dt><dd>{tipo||'Tipo Não Informado'}</dd></div>
  <div className="manutencao-descricao-integrada"><dt>Descrição do Chamado</dt><dd>{m.descricaoProblema||'Descrição Não Informada'}</dd></div>
  <div className="manutencao-solicitante"><dt>Solicitado por</dt><dd>{solicitante.nome}</dd></div>
  <div><dt>Origem da Solicitação</dt><dd>{solicitante.origem}</dd></div>
 </>;
}
