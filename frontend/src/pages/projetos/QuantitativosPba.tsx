import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { useCarga } from '../../hooks/useCarga';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import { ROTA_PROJETOS_UNIDADES } from '../../utils/rotasGestaoUnidades';
import { arquivoPba, type LinhaComparacao, type TipoItem, type UnidadeProjeto } from './dados';

type Linha = { tipoEquipamentoId: string; minimo: string; maximo: string };

function sinais({ minimo, maximo, planta, inventario }: LinhaComparacao, plantaCompleta: boolean) {
  const falta = minimo !== null && inventario < minimo ? minimo - inventario : 0;
  const acimaPadrao = maximo !== null && inventario > maximo ? inventario - maximo : 0;
  const acimaPba = plantaCompleta && planta !== null && inventario > planta ? inventario - planta : 0;
  return { falta, acimaPadrao, acimaPba };
}

export function QuantitativosPba({ unidade, editavel, atualizar, podeAcessarProjetos }: {
  unidade: UnidadeProjeto; editavel: boolean; atualizar: () => void; podeAcessarProjetos: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const padronizacao = unidade.padronizacaoPatrimonial;
  const pba = unidade.pba;
  const itens = unidade.comparacao ?? [];
  const linhas = itens.map(item => ({ ...item, ...sinais(item, Boolean(pba?.completo)) })).filter(item => {
    const { nome, codigo, categoria } = item.tipoEquipamento;
    const inclui = filtro === 'falta' ? item.falta > 0 : filtro === 'excesso' ? item.acimaPadrao > 0 || item.acimaPba > 0 : true;
    return inclui && correspondeOpcao(`${nome} ${codigo} ${categoria.nome}`, busca);
  });

  return <section className="equipamento-secao projeto-secao">
    <header className="projeto-secao-topo">
      <div>
        <h3>Comparação com o Inventário</h3>
        <p className="projeto-texto-auxiliar">{unidade.nome}</p>
      </div>
      <div className="actions-row">
        {podeAcessarProjetos && <Link className="btn btn-outline"
          to={`${ROTA_PROJETOS_UNIDADES}?unidade=${encodeURIComponent(unidade.id)}`}>Conferir PBA em Projetos</Link>}
        {editavel && !editando && <button className="btn btn-primary" type="button" onClick={() => { setMensagem(''); setEditando(true); }}>
          {padronizacao ? 'Editar Padronização' : 'Definir Padronização'}
        </button>}
      </div>
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {!padronizacao && !editando && <p className="projeto-texto-auxiliar">Padronização patrimonial pendente nesta unidade.</p>}
    {editando && <EditorPadronizacao unidade={unidade} cancelar={() => setEditando(false)}
      salvo={() => { setEditando(false); setMensagem('Padronização salva.'); atualizar(); }} />}
    <p className="projeto-texto-auxiliar">{pba?.documento ? <>
      <LinkArquivoProtegido caminho={arquivoPba(unidade.id, pba.documento.id)}>
        Abrir PBA · {pba.documento.referencia || pba.documento.titulo}
      </LinkArquivoProtegido>
      {pba.legado ? ' · Quantitativos do registro anterior.'
        : ` · ${pba.setoresConferidos} de ${pba.totalSetores} setores conferidos.`}
      {Boolean(pba.setoresFora) && ` · ${pba.setoresFora} fora da planta.`}
      {!pba.completo && ' Os totais da planta são parciais.'}
    </> : 'PBA aprovada pendente.'}</p>
    {itens.length > 0 && <>
      <div className="projeto-campos">
        <label className="field">Buscar Item
          <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, código ou categoria" />
        </label>
        <label className="field">Situação
          <select value={filtro} onChange={e => setFiltro(e.target.value)}>
            <option value="">Todas as Situações</option>
            <option value="falta">Abaixo do Mínimo</option>
            <option value="excesso">Com Excedente</option>
          </select>
        </label>
      </div>
      {linhas.length > 0 ? <div className="projeto-tabela">
        <table aria-label="Comparação da padronização, PBA e inventário">
          <thead><tr><th scope="col">Tipo de Item</th><th scope="col">Padrão do Patrimônio</th><th scope="col">Na Planta</th>
            <th scope="col">Inventário</th><th scope="col">Situação</th></tr></thead>
          <tbody>{linhas.map(item => <tr key={item.tipoEquipamento.id}>
            <th scope="row">{item.tipoEquipamento.nome}
              <small>{[item.tipoEquipamento.codigo, item.tipoEquipamento.categoria.nome].filter(Boolean).join(' · ')}</small>
            </th>
            <td>{item.minimo === null ? '—' : `Mín. ${item.minimo}${item.maximo === null ? '' : ` · Máx. ${item.maximo}`}`}</td>
            <td>{item.planta ?? '—'}{item.planta !== null && !pba?.completo && <small>Parcial</small>}</td>
            <td>{item.inventario}</td>
            <td>
              {item.falta > 0 && <small className="projeto-situacao projeto-situacao--falta">Abaixo do mínimo · faltam {item.falta}</small>}
              {item.acimaPadrao > 0 && <small className="projeto-situacao projeto-situacao--excesso">{item.acimaPadrao} acima do padrão</small>}
              {item.acimaPba > 0 && <small className="projeto-situacao projeto-situacao--excesso">{item.acimaPba} acima da PBA</small>}
              {!item.falta && !item.acimaPadrao && !item.acimaPba && <small>{item.minimo === null ? 'Sem Padrão' : 'Dentro do Padrão'}</small>}
            </td>
          </tr>)}</tbody>
        </table>
      </div> : <p role="status">Nenhum item corresponde aos filtros.</p>}
    </>}
  </section>;
}

function EditorPadronizacao({ unidade, cancelar, salvo }: { unidade: UnidadeProjeto; cancelar: () => void; salvo: () => void }) {
  const padrao = unidade.padronizacaoPatrimonial;
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    padrao?.itens.map(item => ({ tipoEquipamentoId: item.tipoEquipamento.id, minimo: String(item.minimo), maximo: item.maximo == null ? '' : String(item.maximo) })) ?? []);
  const [tipo, setTipo] = useState('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  const catalogo = useCarga(() => api.get<TipoItem[]>('/projetos/catalogo'), true, 'Não foi possível carregar o catálogo.');
  const tipos = new Map((catalogo.dados ?? padrao?.itens.map(item => item.tipoEquipamento) ?? []).map(item => [item.id, item]));
  const opcoes = [...tipos.values()].filter(item => !linhas.some(linha => linha.tipoEquipamentoId === item.id) &&
    correspondeOpcao(`${item.nome} ${item.codigo} ${item.categoria.nome}`, busca));

  const itensDaPlanta = (unidade.comparacao ?? []).filter(item =>
    item.planta !== null && !linhas.some(linha => linha.tipoEquipamentoId === item.tipoEquipamento.id));

  function editar(id: string, campo: 'minimo' | 'maximo', valor: string) {
    setLinhas(atuais => atuais.map(linha => linha.tipoEquipamentoId === id ? { ...linha, [campo]: valor } : linha));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!linhas.length || gravando) return;
    setErro('');
    setGravando(true);
    try {
      await api.put(`/projetos/unidades/${unidade.id}/padronizacao`, {
        versao: padrao?.versao ?? 0,
        itens: linhas.map(item => ({
          tipoEquipamentoId: item.tipoEquipamentoId, minimo: Number(item.minimo), maximo: item.maximo === '' ? null : Number(item.maximo),
        })),
      });
      salvo();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a padronização.');
    } finally {
      setGravando(false);
    }
  }

  return <form className="projeto-formulario" onSubmit={salvar}>
    <fieldset disabled={gravando}>
      <legend>Editar Padronização</legend>
      <p>Defina o mínimo e, quando houver, o máximo de cada tipo de item para esta unidade.</p>
      <div className="projeto-campos">
        <label className="field">Filtrar Catálogo
          <input type="search" value={busca} onChange={e => { setBusca(e.target.value); setTipo(''); }} placeholder="Ex. cadeira, longarina ou periférico" />
        </label>
        <label className="field">Tipo de Item
          <select value={tipo} disabled={catalogo.carregando || Boolean(catalogo.falha)} onChange={e => setTipo(e.target.value)}>
            <option value="">Selecione um tipo</option>
            {opcoes.map(item => <option key={item.id} value={item.id}>{item.nome} · {item.codigo}</option>)}
          </select>
        </label>
        <button className="btn btn-outline" type="button" disabled={!tipo || linhas.length >= 1000}
          onClick={() => { setLinhas([...linhas, { tipoEquipamentoId: tipo, minimo: '', maximo: '' }]); setTipo(''); }}>Adicionar Item</button>
      </div>
      {itensDaPlanta.length > 0 && <div className="projeto-itens-inventario">
        <button type="button" className="btn btn-outline"
          disabled={catalogo.carregando || Boolean(catalogo.falha) || linhas.length + itensDaPlanta.length > 1000}
          onClick={() => {
            setLinhas(atuais => [...atuais, ...itensDaPlanta.map(item => ({
              tipoEquipamentoId: item.tipoEquipamento.id, minimo: '', maximo: '',
            }))]);
            setTipo('');
          }}>Trazer Itens da PBA ({itensDaPlanta.length})</button>
        <p>Os limites patrimoniais serão preenchidos pela equipe responsável.</p>
      </div>}
      {catalogo.falha && <p role="alert">{catalogo.falha} <button type="button" className="btn btn-outline" onClick={catalogo.recarregar}>Tentar Novamente</button></p>}
      {!!linhas.length && <div className="projeto-tabela"><table>
        <thead><tr><th scope="col">Item</th><th scope="col">Mínimo</th><th scope="col">Máximo (Opcional)</th><th scope="col">Ações</th></tr></thead>
        <tbody>{linhas.map(linha => {
          const nome = tipos.get(linha.tipoEquipamentoId)?.nome ?? 'Item';
          return <tr key={linha.tipoEquipamentoId}><th scope="row">{nome}</th>
            <td><input aria-label={`Mínimo de ${nome}`} type="number" min="0" max={linha.maximo || 1000000} step="1" required
              value={linha.minimo} onChange={e => editar(linha.tipoEquipamentoId, 'minimo', e.target.value)} /></td>
            <td><input aria-label={`Máximo de ${nome}`} type="number" min={linha.minimo || 0} max="1000000" step="1"
              value={linha.maximo} onChange={e => editar(linha.tipoEquipamentoId, 'maximo', e.target.value)} /></td>
            <td><button className="btn btn-outline" type="button" aria-label={`Remover parâmetro de ${nome}`}
              onClick={() => setLinhas(linhas.filter(item => item.tipoEquipamentoId !== linha.tipoEquipamentoId))}>Remover</button></td>
          </tr>;
        })}</tbody>
      </table></div>}
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row">
        <button className="btn btn-outline" type="button" onClick={cancelar}>Cancelar</button>
        <button className="btn btn-primary" type="submit" disabled={!linhas.length}>Salvar Padronização</button>
      </div>
    </fieldset>
  </form>;
}
