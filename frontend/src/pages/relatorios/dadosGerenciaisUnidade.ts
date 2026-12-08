import type { ManutencaoRelatorio } from '../../types';
import { codigoManutencao, ROTULO_ESTADO, ROTULO_STATUS_EQUIPAMENTO, statusManutencaoExibido } from '../../utils/format';
import { limiteComToleranciaCivil } from '../../utils/slaCivil';

export type ModalidadeMapa = ManutencaoRelatorio['tipo'];
export const DIMENSOES = {
  categoria: 'Categoria',
  setor: 'Sala ou Setor',
  status: 'Situação',
  tipo: 'Tipo de Item',
  prestador: 'Prestador',
  contrato: 'Contrato',
  sla: 'SLA',
  conservacao: 'Conservação',
  origem: 'Origem do Bem',
  periodo: 'Mês',
};
export type Dimensao = keyof typeof DIMENSOES;
export type RegistroGerencial = {
  id: string;
  codigo: string;
  descricao: string;
  tombamento: string | null;
  data: string | null;
  valor: number | null;
  prazo: string | null;
  aberto: boolean;
  concluido: boolean;
  duracaoDias: number | null;
  dimensoes: Partial<Record<Dimensao, string>>;
};
export type BemGerencial = {
  id: string;
  tombamento: string;
  descricao: string;
  status: string;
  estadoConservacao: string;
  dataAquisicao: string | null;
  valorAquisicao: number | null;
  emendaParlamentar: boolean;
  setor?: { nome: string } | null;
  tipoEquipamento: { nome: string; categoria: { nome: string } };
};

export const SLA = {
  vencido: 'Prazo Vencido', atencao: 'Vence em Até 24 Horas', normal: 'No Prazo',
  indefinido: 'Sem Prazo Definido', suspenso: 'Bloqueado', encerrado: 'Encerrado',
};
const DIA = 86_400_000;
const finais = new Set(['CONCLUIDA', 'ENCERRADA', 'NEGADA', 'BAIXADO']);
const diaLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' });
const mesPt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'short', year: '2-digit' });
export const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function nomeDoGrupo(dimensao: Dimensao, grupo: string) {
  return dimensao === 'periodo' && /^\d{4}-\d{2}$/.test(grupo)
    ? mesPt.format(new Date(grupo + '-01T12:00:00Z')).replace('.', '') : grupo;
}

export function registroChamado(chamado: ManutencaoRelatorio, agora: number): RegistroGerencial {
  const data = diaLocal.format(new Date(chamado.criadoEm));
  const aberto = !finais.has(chamado.status);
  const concluido = chamado.status === 'CONCLUIDA';
  const prazo = chamado.slaVenceEm ?? null;
  const limite = prazo ? (chamado.tipo === 'CIVIL' ? limiteComToleranciaCivil(prazo) : Date.parse(prazo)) : NaN;
  const sla = !aberto ? SLA.encerrado : chamado.status === 'BLOQUEADO' ? SLA.suspenso
    : !Number.isFinite(limite) ? SLA.indefinido : limite < agora ? SLA.vencido
      : Date.parse(prazo!) - agora <= DIA ? SLA.atencao : SLA.normal;
  return {
    id: chamado.id, codigo: codigoManutencao(chamado.numero), descricao: chamado.titulo || chamado.equipamento || 'Chamado',
    tombamento: chamado.tombamento, data, prazo, aberto, concluido, valor: chamado.custoFinal,
    duracaoDias: concluido && chamado.dataConclusao
      ? Math.max(0, (Date.parse(chamado.dataConclusao) - Date.parse(chamado.criadoEm)) / DIA) : null,
    dimensoes: {
      periodo: data.slice(0, 7), sla,
      status: statusManutencaoExibido(chamado).texto ?? chamado.status,
      categoria: chamado.categoria || 'Sem Categoria',
      setor: chamado.setor || 'Sem Setor Informado',
      tipo: chamado.tipoItem || 'Sem Tipo de Item',
      prestador: chamado.prestador || 'Sem Prestador',
      contrato: chamado.contrato || 'Sem Contrato',
    },
  };
}

export function registroBem(bem: BemGerencial): RegistroGerencial {
  const data = bem.dataAquisicao?.slice(0, 10) ?? null;
  return {
    id: bem.id, codigo: bem.tombamento, descricao: bem.descricao, tombamento: bem.tombamento,
    data, prazo: null, aberto: false, concluido: false, duracaoDias: null, valor: bem.valorAquisicao,
    dimensoes: {
      periodo: data?.slice(0, 7) ?? 'Sem Data de Aquisição',
      status: ROTULO_STATUS_EQUIPAMENTO[bem.status] ?? bem.status,
      conservacao: ROTULO_ESTADO[bem.estadoConservacao] ?? bem.estadoConservacao,
      categoria: bem.tipoEquipamento.categoria.nome,
      tipo: bem.tipoEquipamento.nome,
      setor: bem.setor?.nome || 'Sem Setor Informado',
      origem: bem.emendaParlamentar ? 'Emenda Parlamentar' : 'Demais Bens',
    },
  };
}

export type GrupoGerencial = { nome: string; quantidade: number; comValor: number; centavos: number };
export function agruparRegistros(itens: RegistroGerencial[], dimensao: Dimensao) {
  const grupos = new Map<string, GrupoGerencial>();
  for (const item of itens) {
    const nome = item.dimensoes[dimensao] ?? 'Não Informado';
    const grupo = grupos.get(nome) ?? { nome, quantidade: 0, comValor: 0, centavos: 0 };
    grupo.quantidade++;
    if (item.valor != null) {
      grupo.comValor++;
      grupo.centavos += Math.round(item.valor * 100);
    }
    grupos.set(nome, grupo);
  }
  return [...grupos.values()];
}

export function evolucaoMensal(grupos: GrupoGerencial[]) {
  const dados = new Map(grupos.filter((grupo) => /^\d{4}-\d{2}$/.test(grupo.nome)).map((grupo) => [grupo.nome, grupo]));
  const meses = [...dados.keys()].sort();
  const ultimo = meses.at(-1);
  if (!ultimo) return [];
  const data = new Date(ultimo + '-01T12:00:00Z');
  const resultado: GrupoGerencial[] = [];
  for (let i = 0; i < 12; i++) {
    const nome = data.toISOString().slice(0, 7);
    if (nome < meses[0]) break;
    resultado.unshift(dados.get(nome) ?? { nome, quantidade: 0, comValor: 0, centavos: 0 });
    data.setUTCMonth(data.getUTCMonth() - 1);
  }
  return resultado;
}
