import { it,expect } from 'vitest';
import { render,screen } from '@testing-library/react';
import { ResumoAberturaChamado } from '../components/ResumoAberturaChamado';
import type { Manutencao } from '../types';
const base={tipo:'CIVIL',descricaoProblema:'Vazamento contínuo no consultório.',categoriaCivil:{nome:'Hidráulica'},unidade:{id:'u1',nome:'UBSF Centro'},solicitante:{nome:'Nome Atual no Cadastro',perfil:'OPERADOR'},contratoItem:{servico:{nome:'Item financeiro que não deve aparecer'}}} as Manutencao;
it('integra descrição, tipo de problema e autoria dentro dos dados sem subcartão Sobre o Problema',()=>{
 render(<dl><ResumoAberturaChamado m={base}/></dl>);
 expect(screen.getByText('Descrição do Chamado').parentElement).toHaveTextContent(base.descricaoProblema);
 expect(screen.getByText('Tipo de Problema').parentElement).toHaveClass('manutencao-tipo-evidente');
 expect(screen.getByText('Hidráulica')).toBeVisible();
 expect(screen.queryByText('Sobre o Problema')).not.toBeInTheDocument();
 expect(screen.queryByText('Item do Contrato')).not.toBeInTheDocument();
 expect(screen.getByText('Nome Atual no Cadastro')).toBeVisible();expect(screen.getByText('Setor de Manutenção')).toBeVisible();
});
it('preserva nome e unidade registrados na abertura mesmo após mudança no cadastro',()=>{
 render(<dl><ResumoAberturaChamado m={{...base,solicitanteRegistro:{id:'u',nome:'Ana Souza',perfil:'UNIDADE',origem:'UNIDADE',unidadeId:'u1',unidadeNome:'UBSF Antiga'}}}/></dl>);
 expect(screen.getByText('Ana Souza')).toBeVisible();expect(screen.getByText('Unidade · UBSF Antiga')).toBeVisible();expect(screen.queryByText('Nome Atual no Cadastro')).not.toBeInTheDocument();
});
it('não inventa origem em registros antigos sem perfil ou fotografia da abertura',()=>{
 render(<dl><ResumoAberturaChamado m={{...base,solicitante:{nome:'Pessoa Registrada'}}}/></dl>);
 expect(screen.getByText('Pessoa Registrada')).toBeVisible();expect(screen.getByText('Origem Não Registrada')).toBeVisible();
});
