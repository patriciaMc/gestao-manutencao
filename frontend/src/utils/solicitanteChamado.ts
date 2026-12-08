import type { Manutencao } from '../types';
export function identificarSolicitante(m: Pick<Manutencao,'solicitante'|'solicitanteRegistro'|'unidade'>) {
 const r=m.solicitanteRegistro;
 const nome=r?.nome?.trim()||m.solicitante?.nome?.trim()||'Usuário Não Identificado no Registro';
 const perfil=r?.perfil||m.solicitante?.perfil;
 const unidade=r?.unidadeNome||m.solicitante?.unidade?.nome||(perfil==='UNIDADE'?m.unidade.nome:null);
 const origem=r?.origem==='SETOR_MANUTENCAO'||perfil==='OPERADOR'?'Setor de Manutenção':r?.origem==='UNIDADE'||perfil==='UNIDADE'?`Unidade${unidade?' · '+unidade:''}`:'Origem Não Registrada';
 const unidadeRepresentada = r?.unidadeRepresentada?.nome;
 return {nome, origem: unidadeRepresentada ? `${origem} · em nome de ${unidadeRepresentada}` : origem};
}
