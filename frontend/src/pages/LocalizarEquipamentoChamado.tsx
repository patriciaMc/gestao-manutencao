import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { BarraConsulta } from '../components/BarraConsulta';
import { BuscaUnidade } from '../components/BuscaUnidade';
import { EsqueletoTabela } from '../components/Esqueletos';
import { useCarga } from '../hooks/useCarga';
import type { EquipamentoChamado, Unidade } from '../types';

type Opcao = { id: string; nome: string };
type Consulta = {
  itens: EquipamentoChamado[];
  total: number;
  setores: Opcao[];
  categorias: Opcao[];
  semSetor: boolean;
  porPagina: number;
};

export function LocalizarEquipamentoChamado({ atendimento, parametros }: { atendimento: Opcao; parametros: URLSearchParams }) {
  const { usuario } = useAuth();
  const perfilUnidade = usuario?.perfil === 'UNIDADE';
  const [unidadeEscolhida, setUnidade] = useState(parametros.get('unidadeId') ?? '');
  const unidadeId = perfilUnidade ? usuario.unidadeId ?? '' : unidadeEscolhida;
  const [modo, setModo] = useState<'inventario' | 'local'>('inventario');
  const [setorId, setSetor] = useState('');
  const [categoriaId, setCategoria] = useState('');
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [itemId, setItem] = useState('');
  const [pagina, setPagina] = useState(1);
  const unidades = useCarga(() => api.get<Unidade[]>('/unidades'), !perfilUnidade, 'Não foi possível carregar as unidades.');
  const buscaGuiada = modo === 'local';
  const filtros = new URLSearchParams({ pagina: String(pagina) });
  if (!perfilUnidade) filtros.set('unidadeId', unidadeId);
  if (setorId && setorId !== 'todos') filtros.set('setorId', setorId);
  if (categoriaId) filtros.set('categoriaId', categoriaId);
  if (!buscaGuiada && termo) filtros.set('busca', termo);
  const chave = `${unidadeId}:${filtros}`;
  const consulta = useCarga(async () => ({
    chave, dados: await api.get<Consulta>(`/equipamentos/para-chamado?${filtros}`),
  }), Boolean(unidadeId), 'Não foi possível consultar o inventário da unidade.', chave);
  const dados = consulta.dados?.chave === chave ? consulta.dados.dados : undefined;
  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.porPagina)) : 1;
  const mostrandoItens = Boolean(unidadeId && (!buscaGuiada || (setorId && categoriaId)));
  const consultando = Boolean(unidadeId && !consulta.falha && (!dados || (!buscaGuiada && busca.trim() !== termo)));

  useEffect(() => {
    const timer = window.setTimeout(() => setTermo(busca.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [busca]);

  useEffect(() => {
    if (dados && pagina > totalPaginas) setPagina(totalPaginas);
  }, [dados, pagina, totalPaginas]);

  function limparFiltros() {
    setSetor('');
    setCategoria('');
    setBusca('');
    setTermo('');
    setItem('');
    setPagina(1);
  }

  function abrirItem(id: string) {
    const destino = new URLSearchParams(parametros);
    destino.delete('grupo');
    destino.set('modulo', 'equipamentos');
    destino.set('tipo', 'MANUTENCAO');
    destino.set('natureza', 'EQUIPAMENTO');
    destino.set('equipamento', id);
    destino.set('atendimento', atendimento.id);
    if (perfilUnidade) destino.delete('unidadeId');
    else destino.set('unidadeId', unidadeId);
    return `/solicitacoes/nova?${destino}`;
  }

  const paginacao = dados && (
    <div className="gestao-rodape">
      <span role="status">{dados.total} {dados.total === 1 ? 'equipamento' : 'equipamentos'}</span>
      <div className="gestao-paginacao" role="group" aria-label="Paginação dos equipamentos">
        <button className="btn btn-outline" type="button" disabled={pagina <= 1} onClick={() => { setPagina(pagina - 1); setItem(''); }}>Anterior</button>
        <span>Página {pagina} de {totalPaginas}</span>
        <button className="btn btn-outline" type="button" disabled={pagina >= totalPaginas} onClick={() => { setPagina(pagina + 1); setItem(''); }}>Próxima</button>
      </div>
    </div>
  );

  return <div className="gestao-lista inventario-lista localizar-equipamento">
    <div className="localizar-equipamento-modos" role="group" aria-label="Forma de localizar o equipamento">
      <h3>{atendimento.nome}</h3>
      {([
        ['inventario', 'Buscar no Inventário'],
        ['local', 'Selecionar por Local'],
      ] as const).map(([valor, rotulo]) => <button key={valor} type="button"
        className={`btn ${modo === valor ? 'btn-primary' : 'btn-outline'}`}
        aria-pressed={modo === valor} onClick={() => {
          if (modo === valor) return;
          if (valor === 'inventario' && setorId === 'todos') setSetor('');
          setModo(valor); setBusca(''); setTermo(''); setItem(''); setPagina(1);
        }}>{rotulo}</button>)}
    </div>
    <div className="localizar-equipamento-filtros">
      {perfilUnidade ? <div className="field">
        <label htmlFor="localizar-unidade">Unidade</label>
        <input id="localizar-unidade" readOnly value={usuario.unidadeNome ?? 'Unidade Vinculada'} />
      </div> : (
        <BuscaUnidade id="localizar-unidade" unidades={(unidades.dados ?? []).map(({ id, nome, distrito }) => ({ id, nome, distrito }))}
          valor={unidadeEscolhida} onChange={(id) => { setUnidade(id); limparFiltros(); }}
          disabled={unidades.carregando || Boolean(unidades.falha)} />
      )}
      <div className="field">
        <label htmlFor="localizar-setor">Setor</label>
        <select id="localizar-setor" value={setorId} disabled={!unidadeId}
          onChange={(e) => { setSetor(e.target.value); setCategoria(''); setItem(''); setPagina(1); }}>
          {buscaGuiada && <option value="">Selecione um Setor</option>}
          <option value={buscaGuiada ? 'todos' : ''}>Todos os Setores</option>
          {dados?.semSetor && <option value="sem-setor">Sem Setor Cadastrado</option>}
          {dados?.setores.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="localizar-categoria">Categoria</label>
        <select id="localizar-categoria" value={categoriaId} disabled={!unidadeId || (buscaGuiada && !setorId)}
          onChange={(e) => { setCategoria(e.target.value); setItem(''); setPagina(1); }}>
          <option value="">{buscaGuiada ? 'Selecione a Categoria' : 'Todas as Categorias'}</option>
          {dados?.categorias.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </div>
      {!buscaGuiada && <button type="button" className="btn btn-outline" disabled={!setorId && !categoriaId && !busca} onClick={limparFiltros}>
        Limpar Filtros
      </button>}
    </div>
    {!buscaGuiada && unidadeId && <BarraConsulta pesquisa="Inventário da Unidade" campoBusca="Buscar Equipamento"
      placeholderBusca="Tombamento, descrição, tipo, categoria ou setor" busca={busca}
      onBusca={(valor) => { setBusca(valor.slice(0, 120)); setPagina(1); }} />}

    {unidades.carregando && <div className="empty-state inventario-vazio" role="status">Carregando unidades…</div>}
    {unidades.falha && <div className="empty-state inventario-vazio">
      <p role="alert">{unidades.falha}</p><button className="btn btn-outline" type="button" onClick={unidades.recarregar}>Tentar Novamente</button>
    </div>}
    {!unidadeId && !unidades.carregando && !unidades.falha && <p className="empty-state inventario-vazio">
      {perfilUnidade ? 'Sua conta precisa estar vinculada a uma unidade.' : 'Selecione a unidade para consultar os equipamentos.'}
    </p>}
    {consulta.falha && <div className="empty-state inventario-vazio">
      <p role="alert">{consulta.falha}</p><button className="btn btn-outline" type="button" onClick={consulta.recarregar}>Tentar Novamente</button>
    </div>}
    {buscaGuiada && mostrandoItens && !consulta.falha && <div className="localizar-equipamento-filtros localizar-equipamento-item">
      <div className="field">
        <label htmlFor="localizar-item">Item</label>
        <select id="localizar-item" value={itemId} disabled={consultando || !dados?.itens.length} onChange={(e) => setItem(e.target.value)}>
          <option value="">{consultando ? 'Carregando Itens…' : 'Selecione o Equipamento'}</option>
          {dados?.itens.map((item) => <option key={item.id} value={item.id}>{item.tombamento} · {item.descricao}</option>)}
        </select>
      </div>
      {itemId && dados?.itens.some((item) => item.id === itemId) &&
        <Link className="btn btn-primary" to={abrirItem(itemId)}>Abrir Chamado</Link>}
    </div>}
    {!buscaGuiada && mostrandoItens && !consulta.falha && <div className="gestao-tabela-scroll lista-cartoes lista-cartoes--fluxo"
      role="region" tabIndex={0} aria-label="Equipamentos encontrados" aria-busy={consultando}>
      <table>
        <caption className="gestao-sr-only">Equipamentos Disponíveis para Chamado</caption>
        <thead><tr><th scope="col">Equipamento</th><th scope="col">Setor</th><th scope="col">Categoria</th><th scope="col">Ação</th></tr></thead>
        <tbody>
          {consultando ? <EsqueletoTabela colunas={4} /> : dados?.itens.map((item) => <tr key={item.id}>
            <td className="cartao-larga">
              <span className="req-numero">{item.tombamento}</span>
              <strong className="localizar-equipamento-descricao">{item.descricao}</strong>
              {item.tipoEquipamento.nome !== item.descricao && <small>{item.tipoEquipamento.nome}</small>}
            </td>
            <td data-label="Setor">{item.setor?.nome ?? 'Sem setor cadastrado'}</td>
            <td data-label="Categoria">{item.tipoEquipamento.categoria?.nome ?? '—'}</td>
            <td className="cartao-larga localizar-equipamento-acao">
              <Link className="btn btn-outline" to={abrirItem(item.id)} aria-label={`Abrir chamado para ${item.tombamento}`}>Abrir Chamado</Link>
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>}
    {!consultando && !consulta.falha && dados?.total === 0 && <p className="empty-state inventario-vazio" role="status">
      Nenhum equipamento disponível nesta seleção.
    </p>}
    {mostrandoItens && !consultando && !consulta.falha && paginacao}
  </div>;
}
