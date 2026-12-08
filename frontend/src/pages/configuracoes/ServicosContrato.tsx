import { Link } from 'react-router-dom';
import { ListaCadastro } from '../../components/ListaCadastro';
import { useListaCadastro } from '../../hooks/useCadastro';
import type { ServicoContrato } from '../../types';

export function ServicosContrato() {
  const { itens: servicos, carregando, erro, recarregar: carregar } = useListaCadastro<ServicoContrato>(
    '/servicos-contrato',
    'Não foi possível carregar os tipos de serviço.',
  );

  return (
    <ListaCadastro
      id="servicos-contrato"
      titulo="Tipos de Serviço"
      nomes={{
        singular: 'tipo de serviço',
        plural: 'tipos de serviço',
        nenhum: 'Nenhum tipo de serviço cadastrado',
        nenhumEncontrado: 'Nenhum tipo de serviço encontrado',
      }}
      acoes={
        <>
          <Link to="/contratos/prestadores" className="btn btn-outline">Prestadores de Serviço</Link>
          <Link to="/contratos/prestadores/tipos/novo" className="btn btn-primary">
            Novo Tipo de Serviço
          </Link>
        </>
      }
      itens={servicos}
      carregando={carregando}
      erro={erro}
      onRecarregar={carregar}
      chave={(s) => s.id}
      textoBusca={(s) => [s.nome, s.descricao]}
      colunas={[
        {
          titulo: 'Tipo de serviço',
          celula: (s) => (
            <Link
              className="inventario-equipamento-link"
              to={`/contratos/prestadores/tipos/${s.id}`}
              aria-label={`Editar tipo de serviço ${s.nome}`}
            >
              {s.nome}
            </Link>
          ),
        },
        { titulo: 'Descrição', celula: (s) => s.descricao ?? '—', larga: true },
        { titulo: 'Avaliação técnica', celula: (s) => (s.exigeAvaliacaoTecnica ? 'Necessária' : 'Não necessária') },
        { titulo: 'Orçamento prévio', celula: (s) => (s.exigeOrcamentoPrevio ? 'Exigido' : 'Não exigido') },
        { titulo: 'Em contratos', celula: (s) => s._count.itens },
      ]}
    />
  );
}
