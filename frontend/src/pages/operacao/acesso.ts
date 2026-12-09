import type { Usuario } from '../../types';
import { pode } from '../../utils/permissoes';
import { setorDaAdministracao } from '../../utils/perfisAdministrativos';
import { setorDaTriagem } from '../../utils/perfisTriagem';

export function acessosOperacao(usuario: Usuario | null) {
  const setor = setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
  const patrimonio = (!setor || setor.modulo === 'patrimonio') &&
    (pode(usuario, 'INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR')
      || (usuario?.tipoConta === 'ADMINISTRATIVO_PATRIMONIO' && pode(usuario, 'ATAS_GERENCIAR')));
  const civil = (!setor || setor.modulo === 'civil') && pode(usuario, 'MANUTENCAO_CONSULTAR');
  const equipamentos = (!setor || setor.modulo === 'equipamentos') && pode(usuario, 'MANUTENCAO_CONSULTAR');
  return { patrimonio, civil, equipamentos, historico: patrimonio || civil || equipamentos,
    gestaoBens: patrimonio && pode(usuario, 'INVENTARIO_GERENCIAR', 'ATAS_GERENCIAR') };
}


export type AreaExecutiva = 'PATRIMONIO' | 'CIVIL' | 'EQUIPAMENTO';

export function areasExecutivas(usuario: Usuario | null): AreaExecutiva[] {
  if (usuario?.perfil !== 'OPERADOR') return [];
  const geral = ['GESTOR', 'DESENVOLVEDOR', 'ADMINISTRADOR'].includes(usuario.tipoConta ?? '') ||
    (!usuario.tipoConta && pode(usuario, 'USUARIOS_ADMINISTRAR'));
  const areas: AreaExecutiva[] = [];
  if ((geral || usuario.tipoConta === 'GESTOR_PATRIMONIO') &&
    pode(usuario, 'INVENTARIO_GERENCIAR') && pode(usuario, 'SOLICITACOES_GERENCIAR')) areas.push('PATRIMONIO');
  if ((geral || usuario.tipoConta === 'GESTOR_MANUTENCAO') &&
    pode(usuario, 'MANUTENCAO_CONSULTAR') && pode(usuario, 'RELATORIOS_VISUALIZAR')) areas.push('CIVIL', 'EQUIPAMENTO');
  return areas;
}
