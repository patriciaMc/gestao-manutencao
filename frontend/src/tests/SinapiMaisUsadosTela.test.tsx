import { it,expect,vi } from 'vitest';
import { render,screen,waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SinapiMaisUsados } from '../components/SinapiMaisUsados';
import { salvarMaisUsados,chaveMaisUsados } from '../utils/sinapiMaisUsados';
import { api } from '../api/client';
vi.mock('../auth/AuthContext',()=>({useAuth:()=>({usuario:{id:'u',prestadorId:'p'}})}));
vi.mock('../api/client',()=>({api:{get:vi.fn()}}));
const atual={id:'item-atual',codigo:'88',descricao:'Adaptador atualizado',tipo:'INSUMO',preco:'30',unidade:'UN',referencia:'atual'} as const;
function preparar(){salvarMaisUsados(chaveMaisUsados('p','c'),{codigo:'88',descricao:'Adaptador antigo'},false);const selecionar=vi.fn();render(<SinapiMaisUsados chamadoId="m" contrato="c" versao={0} selecionar={selecionar}/>);return selecionar;}
it('resolve código salvo no catálogo atual do chamado em vez de reutilizar preço antigo',async()=>{
 vi.mocked(api.get).mockResolvedValue([atual]);const selecionar=preparar();
 await userEvent.click(screen.getByRole('button',{name:'Cadastrar Códigos SINAPI Mais Usados'}));
 await userEvent.click(screen.getByRole('button',{name:/88 · Adaptador antigo/}));
 await waitFor(()=>expect(selecionar).toHaveBeenCalledWith(atual));
 expect(api.get).toHaveBeenCalledWith('/sinapi?manutencaoId=m&busca=88');
});
it('não escolhe preço silenciosamente quando duas tabelas vigentes possuem o mesmo código',async()=>{
 vi.mocked(api.get).mockResolvedValue([atual,{...atual,id:'outra-tabela',preco:'50'}]);const selecionar=preparar();
 await userEvent.click(screen.getByRole('button',{name:'Cadastrar Códigos SINAPI Mais Usados'}));
 await userEvent.click(screen.getByRole('button',{name:/88 · Adaptador antigo/}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Mais de Uma Referência');expect(selecionar).not.toHaveBeenCalled();
});
