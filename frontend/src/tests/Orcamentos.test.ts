import { expect, it } from 'vitest';
import { cnpjValido, normalizarCnpj, validarOrcamento, totalLoja, lojaVazia, type DadosOrcamento } from '../pages/orcamentos/dados';
function cnpj(base:string){const dv=(v:string)=>{let p=2,s=0;for(let i=v.length-1;i>=0;i--){s+=(v.charCodeAt(i)-48)*p;p=p===9?2:p+1;}const r=s%11;return r<2?0:11-r;};const v=base+dv(base);return v+dv(v);}
const dados=():DadosOrcamento=>({descricao:'Registro de pressão 3/4 do mesmo modelo',unidade:'UN',quantidade:'3',justificativa:'Lojas locais que fornecem o mesmo modelo.',independentes:true,equivalentes:true,lojas:['123456780001','234567890001','345678900001'].map((base,i)=>({...lojaVazia(),razaoSocial:`Loja ${i}`,cnpj:cnpj(base),endereco:'Rua teste 1',telefone:'47999999999',email:'teste@example.org',vendedor:'Responsável',assinatura:'Assinatura no rodapé',dataProposta:'2026-12-01',validade:'2026-12-30',preco:'10.05',frete:'2',grupo:`Grupo ${i}`,socios:`Sócio ${i}`,consultaEm:'2026-12-06',fonteConsulta:'https://www.gov.br/',ativa:true}))});
it('valida CNPJ numérico e alfanumérico e recusa dígitos falsos',()=>{expect(cnpjValido('18.091.212/0001-97')).toBe(true);expect(cnpjValido('00.000.000/E08G-12')).toBe(true);expect(cnpjValido('00.000.000/0000-00')).toBe(false);expect(cnpjValido('18.091.212/0001-98')).toBe(false);});
it('calcula o mesmo item com a quantidade comum e frete por proposta',()=>{const d=dados();expect(validarOrcamento(d)).toBeNull();expect(totalLoja(d,d.lojas[0])).toBe(32.15);});
it('impede matriz/filial como empresas independentes',()=>{const d=dados();d.lojas[1].cnpj=cnpj(normalizarCnpj(d.lojas[0].cnpj).slice(0,8)+'0002');expect(validarOrcamento(d)).toContain('raízes');});
it('exige situação ativa ao declarar independência e aceita o envio para análise quando a declaração é omitida', () => {
  const d = dados();
  d.lojas[0].ativa = false;
  expect(validarOrcamento(d)).toContain('ATIVA');
  d.independentes = false;
  expect(validarOrcamento(d)).toBeNull();
});
it('recusa preços inválidos e validade anterior à proposta',()=>{const d=dados();d.lojas[0].preco='NaN';expect(validarOrcamento(d)).toContain('preços');d.lojas[0].preco='10';d.lojas[0].validade='2026-11-01';expect(validarOrcamento(d)).toContain('validade');});

it('recusa o mesmo grupo comercial nas três empresas',()=>{const d=dados();d.lojas[1].grupo=d.lojas[0].grupo;expect(validarOrcamento(d)).toContain('mesmo grupo');});
