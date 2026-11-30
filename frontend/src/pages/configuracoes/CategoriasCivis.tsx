import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { StatusPill } from '../../components/StatusPill';
import { ListaCadastro } from '../../components/ListaCadastro';
import type { CategoriaCivil } from '../../types';

// Tipos de problema do chamado civil e as perguntas feitas a quem abre o chamado
export function CategoriasCivis() {
  const [categorias, setCategorias] = useState<CategoriaCivil[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  function carregar() {
    setCarregando(true);
    setErro(null);
    api
      .get<CategoriaCivil[]>('/categorias-civis?todas=true')
      .then(setCategorias)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar as categorias civis.'))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  return (
    <ListaCadastro
      id="categorias-civis"
      titulo="Categorias civis"
      porPagina={50}
      nomes={{
        singular: 'categoria',
        plural: 'categorias civis',
        nenhum: 'Nenhuma categoria cadastrada',
        nenhumEncontrado: 'Nenhuma categoria encontrada',
      }}
      acoes={
        <Link to="/configuracoes/chamados/categorias-civis/nova" className="btn btn-primary">
          Nova categoria
        </Link>
      }
      itens={categorias}
      carregando={carregando}
      erro={erro}
      onRecarregar={carregar}
      chave={(c) => c.id}
      visualizacoes={[{ valor: '', rotulo: 'Todas' }, { valor: 'ATIVAS', rotulo: 'Ativas' }, { valor: 'INATIVAS', rotulo: 'Inativas' }]}
      correspondeVisualizacao={(categoria, valor) => categoria.ativo === (valor === 'ATIVAS')}
      textoBusca={(c) => [c.nome, c.significado, ...c.perguntas.map((p) => p.texto)]}
      colunas={[
        {
          titulo: 'Categoria',
          celula: (c) => (
            <Link className="inventario-equipamento-link" to={`/configuracoes/chamados/categorias-civis/${c.id}`} aria-label={`Editar categoria ${c.nome}`}>
              {c.nome}
            </Link>
          ),
        },
        { titulo: 'Perguntas', celula: (c) => c.perguntas.filter((p) => p.ativo).length },
        { titulo: 'Chamados', celula: (c) => c._count?.manutencoes ?? 0 },
        { titulo: 'Situação', celula: (c) => <StatusPill valor={c.ativo ? 'ATIVO' : 'INATIVO'}>{c.ativo ? 'Ativa' : 'Inativa'}</StatusPill> },
      ]}
    />
  );
}
