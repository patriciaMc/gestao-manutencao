import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../../api/client';
import { ListaCadastro } from '../../components/ListaCadastro';
import type { Categoria } from '../../types';

export function Categorias() {
  const emChamados = useLocation().pathname.startsWith('/configuracoes/chamados/');
  const rota = emChamados ? '/configuracoes/chamados/categorias-equipamentos' : '/configuracoes/itens/categorias';
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  function carregar() {
    setCarregando(true);
    setErro(null);
    api
      .get<Categoria[]>('/categorias')
      .then(setCategorias)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar as categorias.'))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  return (
    <ListaCadastro
      id="categorias"
      titulo={emChamados ? 'Chamados de equipamentos' : 'Categorias de itens'}
      nomes={{
        singular: 'categoria',
        plural: 'categorias',
        nenhum: 'Nenhuma categoria cadastrada',
        nenhumEncontrado: 'Nenhuma categoria encontrada',
      }}
      acoes={
        <Link to={`${rota}/nova`} className="btn btn-primary">
          Nova Categoria
        </Link>
      }
      itens={categorias}
      carregando={carregando}
      erro={erro}
      onRecarregar={carregar}
      chave={(c) => c.id}
      textoBusca={(c) => [c.nome, c.descricao]}
      colunas={[
        {
          titulo: 'Categoria',
          celula: (c) => (
            <>
              <Link
                className="inventario-equipamento-link"
                to={`${rota}/${c.id}`}
                aria-label={`Editar categoria ${c.nome}`}
              >
                {c.nome}
              </Link>
            </>
          ),
        },
        ...(emChamados ? [
          { titulo: 'Perguntas', celula: (c: Categoria) => c.perguntasChamado?.length ?? 0 },
          { titulo: 'Tipos com preparação de infraestrutura', celula: (c: Categoria) => c.tipos.filter((tipo) => tipo.requerHidraulica || tipo.requerEletrica || tipo.requerRede || tipo.requerDrenoNovo).length },
        ] : []),
        { titulo: 'Descrição', celula: (c) => c.descricao ?? '—' },
        { titulo: 'Equipamentos', celula: (c) => c.tipos.filter((tipo) => tipo.grupoChamado !== 'PERIFERICO').length },
        { titulo: 'Periféricos', celula: (c) => c.tipos.filter((tipo) => tipo.grupoChamado === 'PERIFERICO').length },
      ]}
    />
  );
}
