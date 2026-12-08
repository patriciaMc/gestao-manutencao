export interface LojaOrcamento {
  razaoSocial: string; cnpj: string; endereco: string; telefone: string; email: string;
  vendedor: string; assinatura: string; dataProposta: string; validade: string;
  preco: string; frete: string; grupo: string; socios: string; consultaEm: string; fonteConsulta: string;
  ativa: boolean;
}
export interface DadosOrcamento {
  descricao: string; unidade: string; quantidade: string; justificativa: string;
  lojas: LojaOrcamento[]; independentes: boolean; equivalentes: boolean;
}
export interface RegistroOrcamento {
 id: string; manutencaoId: string; status: string; enviadoEm: string; enviadoPor: string;
 dados: DadosOrcamento; decisao?: { indice: number; parecer: string; autor: string; data: string };
 tabelaPublicada?: {
  id: string; dataBase: string; validaAte: string; referenciaSei: string;
  itens: { codigo: string; descricao: string; unidade: string; preco: string | number }[];
 } | null;
 manutencao: { id: string; numero: number; titulo: string; unidade: { nome: string } };
}
export const normalizarCnpj = (v: string) => v.toUpperCase().replace(/[./\s-]/g, '');
export function cnpjValido(v: string) {
 const c = normalizarCnpj(v);
 if (!/^[A-Z0-9]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
 const dv = (parte: string) => { let peso = 2, soma = 0; for (let i = parte.length - 1; i >= 0; i--) { soma += (parte.charCodeAt(i) - 48) * peso; peso = peso === 9 ? 2 : peso + 1; } const r = soma % 11; return r < 2 ? 0 : 11-r; };
 return c.endsWith(`${dv(c.slice(0,12))}${dv(c.slice(0,13))}`);
}
export const totalLoja = (d: DadosOrcamento, l: LojaOrcamento) => Math.round((Number(d.quantidade) * Number(l.preco) + Number(l.frete || 0)) * 100) / 100;
export function validarOrcamento(d: DadosOrcamento): string | null {
 if (!d.descricao.trim()) return 'Informe o nome do item como está nos orçamentos.';
 if (d.descricao.length>1000 || d.justificativa.length>1000 || d.unidade.length>20) return 'Um dos campos excede o limite.';
 if (d.quantidade && (!/^\d{1,7}(?:\.\d{1,3})?$/.test(d.quantidade) || Number(d.quantidade)<=0 || Number(d.quantidade)>1000000)) return 'Informe uma quantidade válida ou deixe em branco.';
 if (d.lojas.length !== 3) return 'Informe exatamente três fornecedores.';
 const raizes = d.lojas.map(loja => normalizarCnpj(loja.cnpj)).filter(Boolean).map(cnpj => cnpj.slice(0, 8));
 if (new Set(raizes).size !== raizes.length) return 'As propostas devem ter CNPJs de raízes diferentes.';
 const grupos = d.lojas.map(loja => loja.grupo.normalize('NFD').replace(/\p{M}/gu, '')
   .toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ')).filter(Boolean);
 if (new Set(grupos).size !== grupos.length) return 'As propostas não podem ser de fornecedores do mesmo grupo comercial.';
 if (d.independentes && d.lojas.some(loja => !loja.ativa)) return 'Para declarar independência, confira a situação ATIVA de cada fornecedor.';
 for (const [i,l] of d.lojas.entries()) {
  if (!l.razaoSocial.trim()) return `Fornecedor ${i+1}: informe o nome.`;
  if (Object.values(l).some(v=>typeof v==='string'&&v.length>1000)) return `Fornecedor ${i+1}: um dos campos excede o limite.`;
  if (l.cnpj && !cnpjValido(l.cnpj)) return `Fornecedor ${i+1}: CNPJ inválido.`;
  if (l.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(l.email)) return `Fornecedor ${i+1}: e-mail inválido.`;
  if (l.fonteConsulta && !/^https:\/\//.test(l.fonteConsulta)) return `Fornecedor ${i+1}: use um link HTTPS.`;
  for (const k of ['preco','frete'] as const) if(l[k] && (!/^\d{1,10}(?:\.\d{1,2})?$/.test(l[k]) || !Number.isFinite(Number(l[k])) || Number(l[k])<0 || (k==='preco'&&Number(l[k])===0))) return `Fornecedor ${i+1}: confira os preços e fretes informados.`;
  if ([l.dataProposta,l.validade,l.consultaEm].some(v=>v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))) return `Fornecedor ${i+1}: confira a data informada.`;
  if(l.validade&&l.dataProposta&&l.validade<l.dataProposta) return `Fornecedor ${i+1}: a validade não pode anteceder a proposta.`;
 }
 return null;
}
export const lojaVazia = (): LojaOrcamento => ({ razaoSocial:'', cnpj:'', endereco:'', telefone:'', email:'', vendedor:'', assinatura:'', dataProposta:'', validade:'', preco:'', frete:'0', grupo:'', socios:'', consultaEm:'', fonteConsulta:'', ativa:false });
