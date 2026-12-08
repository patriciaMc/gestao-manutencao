import { matchPath } from 'react-router-dom';
import { setorDaAdministracao } from './perfisAdministrativos';
import type { TipoManutencao, Usuario } from '../types';
import { pode, type Permissao } from './permissoes';

type UsuarioNavegacao = Pick<Usuario, 'perfil' | 'permissoes' | 'tipoConta'> | null | undefined;
export type EscopoMonitoramento = TipoManutencao | 'PATRIMONIO' | null;

export const PERMISSOES_LISTAR_CONTRATOS = ['CONTRATOS_GERENCIAR', 'MANUTENCAO_CONSULTAR'] satisfies Permissao[];
export const PERMISSOES_MONITORAR_CONTRATOS = [
  'MONITORAMENTO_CONTRATUAL_EDITAR', 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR',
] satisfies Permissao[];
export const PERMISSOES_MONITORAR_ATAS = ['MONITORAMENTO_CONTRATUAL_EDITAR', 'ATAS_GERENCIAR'] satisfies Permissao[];
export const PERMISSOES_MONITORAMENTO = [...PERMISSOES_MONITORAR_CONTRATOS, 'ATAS_GERENCIAR'] satisfies Permissao[];

const SECOES = [
  { id: 'contratos', nome: 'Contratos', para: '/contratos', permissoes: PERMISSOES_LISTAR_CONTRATOS },
  { id: 'atas', nome: 'Atas', para: '/atas', permissoes: ['ATAS_GERENCIAR'] },
  { id: 'monitoramento', nome: 'Monitoramento', para: '/monitoramento', permissoes: PERMISSOES_MONITORAMENTO },
  { id: 'relatorios', nome: 'Relatórios', para: '/relatorios/manutencao-civil', permissoes: ['RELATORIOS_VISUALIZAR'] },
] satisfies { id: string; nome: string; para: string; permissoes: Permissao[] }[];

export function modalidadeContratual(valor: string | null): TipoManutencao | null {
  return valor === 'CIVIL' || valor === 'EQUIPAMENTO' ? valor : null;
}

export function modalidadeDeMonitoramento(valor: string | null): EscopoMonitoramento {
  return valor === 'PATRIMONIO' ? valor : modalidadeContratual(valor);
}

export function comModalidadeContratual(caminho: string, modalidade: EscopoMonitoramento) {
  if (!modalidade) return caminho;
  return `${caminho}${caminho.includes('?') ? '&' : '?'}modalidade=${modalidade}`;
}

export function modalidadeContratualAtiva(caminho: string, busca: string) {
  if (matchPath('/relatorios/manutencao-civil', caminho)) return 'CIVIL';
  if (matchPath('/relatorios/manutencao-equipamentos', caminho)) return 'EQUIPAMENTO';
  return modalidadeContratual(new URLSearchParams(busca).get('modalidade'));
}

export function secoesContratuais(usuario: UsuarioNavegacao, modalidade: TipoManutencao | null = null) {
  const setor = setorDaAdministracao(usuario);
  const modalidadeDaConta = setor ? setor.modalidade : modalidade;
  return SECOES.filter(secao => (setor?.modulo !== 'patrimonio' || secao.id !== 'contratos') &&
    pode(usuario, ...secao.permissoes)).map(secao => ({
    ...secao,
    para: secao.id === 'relatorios'
      ? setor?.relatorio ?? (modalidadeDaConta === 'EQUIPAMENTO' ? '/relatorios/manutencao-equipamentos' : secao.para)
      : comModalidadeContratual(secao.para, modalidadeDaConta),
  }));
}

export function secoesPatrimoniais(usuario: UsuarioNavegacao) {
  return secoesContratuais(usuario).flatMap(secao => {
    if (secao.id === 'atas') return [secao];
    if (secao.id === 'monitoramento' && pode(usuario, ...PERMISSOES_MONITORAR_ATAS)) {
      return [{ ...secao, para: '/monitoramento?tipo=atas&modalidade=PATRIMONIO' }];
    }
    if (secao.id === 'relatorios') {
      return [{ ...secao, para: setorDaAdministracao(usuario)?.relatorio ?? '/relatorios/inventario?visao=dashboard' }];
    }
    return [];
  });
}

export function emAdministracaoPatrimonial(caminho: string, busca: string) {
  const secao = secaoContratualAtiva(caminho);
  return (secao === 'atas' && !modalidadeContratualAtiva(caminho, busca)) ||
    (secao === 'monitoramento' && new URLSearchParams(busca).get('modalidade') === 'PATRIMONIO');
}

export function secaoContratualAtiva(caminho: string) {
  if (matchPath('/relatorios/manutencao-equipamentos', caminho)) return 'relatorios';
  return SECOES.find(secao => matchPath(secao.id === 'relatorios' ? secao.para : secao.para + '/*', caminho))?.id;
}
