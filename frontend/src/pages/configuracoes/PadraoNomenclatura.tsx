import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ListaCadastro } from '../../components/ListaCadastro';
import { useCarga } from '../../hooks/useCarga';
import './PadraoNomenclatura.css';

const rotulos = {
  NOVO: 'A Cadastrar',
  CADASTRADO: 'Cadastrado',
  CONFERIR: 'Conferir Vínculo',
  PENDENTE: 'Identificar Item',
};

type Linha = {
  nome: string;
  familia: string;
  quantidade: number;
  estado: keyof typeof rotulos;
  aliases?: string[];
  codigo?: string;
  motivo?: string | null;
  vinculo?: string | null;
  vinculoId?: string | null;
};

type Referencia = {
  familias: { nome: string; itens: Omit<Linha, 'familia'>[] }[];
  pendencias: { descricao: string; quantidade: number; motivo: string }[];
  totais: { linhasComDescricao: number; descricoesOriginais: number };
};

type Resultado = {
  tiposCriados: number;
  familiasCriadas: number;
  aliasesAtualizados: number;
  vinculosParaConferir: number;
};

export function PadraoNomenclatura() {
  const [familia, setFamilia] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroAplicacao, setErroAplicacao] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Referencia>('/categorias/padrao-patrimonial'),
    true,
    'Não foi possível carregar a referência patrimonial.',
  );
  const tipos = dados?.familias.flatMap(({ nome, itens }) => itens.map((item) => ({ ...item, familia: nome }))) ?? [];
  const pendencias: Linha[] = dados?.pendencias.map(({ descricao, quantidade, motivo }) => ({
    nome: descricao, quantidade, motivo, familia: '', estado: 'PENDENTE',
  })) ?? [];
  const itens = [...tipos, ...pendencias];
  const aCadastrar = tipos.filter((item) => item.estado === 'NOVO').length;

  async function aplicar() {
    setSalvando(true);
    setResultado(null);
    setErroAplicacao(null);
    try {
      const resposta = await api.post<Resultado>('/categorias/padrao-patrimonial', { confirmar: true });
      setResultado(resposta);
      recarregar();
    } catch (erro) {
      setErroAplicacao(erro instanceof Error ? erro.message : 'Não foi possível aplicar o padrão.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ListaCadastro<Linha>
      id="padrao-nomenclatura"
      titulo="Padrão de Nomenclatura"
      nomes={{ singular: 'registro', plural: 'registros', nenhum: 'Nenhum registro na referência', nenhumEncontrado: 'Nenhum registro para estes filtros' }}
      acoes={<>
        <Link className="btn btn-outline" to="/configuracoes/itens/tipos">Voltar aos Tipos de Itens</Link>
        <button type="button" className="btn btn-primary" onClick={() => void aplicar()}
          disabled={salvando || carregando || !dados || Boolean(falha)}>
          {salvando ? 'Aplicando…' : 'Aplicar Padrão ao Catálogo'}
        </button>
      </>}
      filtros={<div className="nomenclatura-filtros">
        {dados && <p className="dado-apoio">{dados.familias.length} famílias · {tipos.length} nomes técnicos · {aCadastrar} a cadastrar · {pendencias.length} descrições a identificar</p>}
        <div className="field">
          <label htmlFor="catalogo-familia">Família</label>
          <select id="catalogo-familia" value={familia} onChange={(evento) => setFamilia(evento.target.value)}>
            <option value="">Todas as Famílias</option>
            {dados?.familias.map(({ nome }) => <option key={nome}>{nome}</option>)}
          </select>
        </div>
        {resultado && <p role="status">
          {resultado.tiposCriados} tipos e {resultado.familiasCriadas} famílias cadastrados.
          {' '}{resultado.aliasesAtualizados} tipos receberam variações de busca.
          {' '}{resultado.vinculosParaConferir} vínculos aguardam conferência.
        </p>}
        {erroAplicacao && <p role="alert">{erroAplicacao}</p>}
      </div>}
      itens={familia ? itens.filter((item) => item.familia === familia) : itens}
      carregando={carregando}
      erro={falha}
      onRecarregar={recarregar}
      chave={(item) => `${item.estado === 'PENDENTE' ? 'pendente' : 'tipo'}:${item.nome}`}
      textoBusca={(item) => [item.nome, item.familia, item.codigo, item.vinculo, ...(item.aliases ?? [])]}
      visualizacoes={[{ valor: 'todas', rotulo: 'Todos' }, { valor: 'pendencias', rotulo: 'Para Conferir' }]}
      correspondeVisualizacao={(item) => item.estado === 'CONFERIR' || item.estado === 'PENDENTE'}
      colunas={[
        { titulo: 'Nome do Item', larga: true, celula: (item) => <>
          <strong>{item.nome}</strong>
          {item.aliases?.length ? <div className="cadastro-sub">{item.aliases.join(' · ')}</div> : null}
        </> },
        { titulo: 'Família', celula: (item) => item.familia || '—' },
        { titulo: 'Ocorrências na Lista', celula: (item) => item.quantidade.toLocaleString('pt-BR') },
        { titulo: 'Situação', larga: true, celula: (item) => <>
          <strong>{rotulos[item.estado]}</strong>
          {item.motivo && <div className="cadastro-sub">{item.motivo}</div>}
          {item.motivo && item.vinculoId && <Link className="inventario-equipamento-link"
            to={`/configuracoes/itens/tipos/${item.vinculoId}`}>{item.vinculo}</Link>}
        </> },
      ]}
    />
  );
}
