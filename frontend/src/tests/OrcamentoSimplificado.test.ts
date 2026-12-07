import {it,expect} from 'vitest';
import {validarOrcamento,lojaVazia,type DadosOrcamento} from '../pages/orcamentos/dados';
const dados=():DadosOrcamento=>({descricao:'Registro',unidade:'',quantidade:'',justificativa:'',lojas:['Fornecedor A','Fornecedor B','Fornecedor C'].map(razaoSocial=>({...lojaVazia(),razaoSocial})),independentes:false,equivalentes:false});
it('permite enviar só item e nomes dos fornecedores sem transcrever os dados dos PDFs',()=>{expect(validarOrcamento(dados())).toBeNull()});
it('exige os nomes e valida dados opcionais quando preenchidos',()=>{const d=dados();d.lojas[1].razaoSocial='';expect(validarOrcamento(d)).toMatch(/nome/);d.lojas[1].razaoSocial='Fornecedor B';d.lojas[1].cnpj='123';expect(validarOrcamento(d)).toMatch(/CNPJ/)});
