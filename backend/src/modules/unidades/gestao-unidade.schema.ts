import { z } from 'zod';

const presenca = z.enum(['SIM', 'NAO', 'DESCONHECIDO']);
const texto = z.string().trim().max(240);
const residuos = z.array(z.enum(['COMUM', 'RECICLAVEL', 'PERFUROCORTANTE', 'MEDICAMENTOS'])).max(4);
export const dadosSimplesSchema = z.object({
  telefone: texto, coordenacao: texto, contatoCoordenacao: texto,
  apoio: texto, contatoApoio: texto,
  vilaSaude: presenca, splash: presenca, elevador: presenca,
  plataformaElevatoria: presenca, escadaRolante: presenca, residuos,
}).partial().strict();

const documento = z.object({
  existencia: z.enum(['SIM', 'NAO', 'DESCONHECIDO', 'NAO_LOCALIZADO', 'NAO_APLICAVEL']),
  emissor: z.enum(['CBVJ', 'CBMSC', 'DESCONHECIDO']),
  processo: texto, numero: texto, re: texto,
  aprovacao: z.enum(['DESCONHECIDO', 'APROVADO', 'EM_ANALISE', 'PENDENTE', 'REPROVADO']),
  emissao: z.union([z.iso.date(), z.literal('')]),
  validade: z.union([z.iso.date(), z.literal('')]),
  observacoes: z.string().max(2000),
}).refine(d => !d.emissao || !d.validade || d.validade >= d.emissao, {message: 'Validade anterior à emissão.'});
const sistema = z.object({
  tipo: z.string().min(1).max(100),
  existencia: presenca,
  previsto: z.number().nonnegative().nullable(),
  instalado: z.number().nonnegative().nullable(),
  condicao: z.enum(['DESCONHECIDO', 'OPERANTE', 'INOPERANTE', 'PARCIAL']),
});
export const edificacoesSchema = z.array(z.object({
  id: z.string().uuid(), nome: z.string().trim().min(1).max(160),
  ppci: documento, rpci: documento, habiteSe: documento, atestado: documento,
  reforma: documento,
  documentacaoCBVJ: presenca,
  migracao: z.enum(['DESCONHECIDO', 'NAO_INICIADA', 'SOLICITADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'NAO_APLICAVEL']),
  processoCBVJ: texto, processoESCI: texto,
  sistemas: z.array(sistema).max(50),
  observacoes: z.string().max(2000),
})).max(50).refine(a => new Set(a.map(e => e.id)).size === a.length, 'Edificações duplicadas.');

export function objetoGestao(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === 'object' && !Array.isArray(valor) ? valor as Record<string, unknown> : {};
}
export function dadosVisiveisUnidade(valor: unknown) {
  const origem = objetoGestao(valor);
  return Object.fromEntries(Object.keys(dadosSimplesSchema.shape).filter(k => Object.prototype.hasOwnProperty.call(origem, k)).map(k => [k, origem[k]]));
}
export const regrasCronogramaSchema = z.object({
  dias: z.array(z.number().int().min(0).max(6)).max(7),
  periodo: z.enum(['LIVRE', 'MANHA', 'TARDE', 'INTEGRAL']),
  abastecimento: z.boolean(),
}).strict();

export const tipoCronogramaSchema = z.enum([
  'RESERVATORIOS', 'ROÇADA', 'DEDETIZAÇÃO', 'PREVENTIVA_CIVIL', 'CALHAS', 'HIDRANTES',
  'TESTE_HIDROSTATICO', 'LUZES_EMERGENCIA', 'SPLASH_FONTANARIO', 'PREVENTIVA_EQUIPAMENTOS', 'ALTERACAO_LAYOUT',
]);

export function regrasDoCronograma(dados: unknown, tipo: z.infer<typeof tipoCronogramaSchema>) {
  const gestao = objetoGestao(dados);
  const regras = objetoGestao(gestao.regrasPorCronograma);
  const chave = tipo === 'TESTE_HIDROSTATICO' ? 'HIDRANTES' : tipo;
  return regrasCronogramaSchema.safeParse(regras[chave] ??
    (chave === 'HIDRANTES' ? regras.TESTE_HIDROSTATICO : undefined) ??
    (tipo === 'RESERVATORIOS' ? gestao.regrasCronograma : undefined));
}

const medidaCivil = z.number().positive().max(10_000_000);
const referenciaCivil = {
  dataLevantamento: z.iso.date(),
  fonte: texto,
  observacoes: z.string().trim().max(1500),
};
const medidasAmbiente = z.object({
  areaUtilM2: medidaCivil, comprimentoM: medidaCivil, larguraM: medidaCivil,
  peDireitoM: medidaCivil, pavimento: texto, piso: texto, paredes: texto, forro: texto,
  ...referenciaCivil,
}).partial().strict();
const dadosEdificacao = z.object({
  areaConstruidaM2: medidaCivil, areaTerrenoM2: medidaCivil, areaExternaM2: medidaCivil,
  peDireitoM: medidaCivil, pavimentos: z.number().int().min(1).max(200), anoReferencia: z.number().int().min(1000).max(9999),
  cobertura: texto, fachada: texto, drenagem: texto, acessibilidade: texto, acessoServico: texto,
  ...referenciaCivil,
}).partial().strict();

export const atualizacaoFichaCivilSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('UNIDADE'), dados: dadosEdificacao }).strict(),
  z.object({ tipo: z.literal('EDIFICACAO'), id: z.string().uuid(), dados: dadosEdificacao }).strict(),
  z.object({ tipo: z.literal('AMBIENTE'), id: z.string().uuid(), dados: medidasAmbiente }).strict(),
]);
