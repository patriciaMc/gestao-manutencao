import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { useCarga } from '../../hooks/useCarga';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import { arquivoPba, type Quantitativo, type TipoItem, type UnidadeProjeto } from './dados';

type Linha = { tipoEquipamentoId: string; minimo: string; aprovado: string };

function situacao(item: Quantitativo) {
  if (item.inventario > item.aprovado) return { tipo: 'excesso', texto: `Acima do aprovado · +${item.inventario - item.aprovado}` };
  if (item.inventario < item.minimo) return { tipo: 'falta', texto: `Abaixo do mínimo · faltam ${item.minimo - item.inventario}` };
  return { tipo: 'regular', texto: 'Dentro do previsto' };
}

export function QuantitativosPba({ unidade, editavel, atualizar }: {
  unidade: UnidadeProjeto; editavel: boolean; atualizar: () => void;
}) {
  const padrao = unidade.padraoPba;
  const [editando, setEditando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const cadastra = editavel && unidade.documentosGestao.some(pba => Boolean(pba.referencia));
  const linhas = (padrao?.itens ?? []).filter(item => {
    const { nome, codigo, categoria } = item.tipoEquipamento;
    return (!filtro || situacao(item).tipo === filtro) && correspondeOpcao(`${nome} ${codigo} ${categoria.nome}`, busca);
  });

  return <section className="equipamento-secao projeto-secao">
    <header className="projeto-secao-topo">
      <div><h3>Quantitativos da PBA</h3>
        {padrao && <LinkArquivoProtegido caminho={arquivoPba(unidade.id, padrao.documento.id)}>
          PBA de referência · {padrao.documento.referencia}
        </LinkArquivoProtegido>}
      </div>
      {cadastra && !editando && <button className="btn btn-primary" type="button" onClick={() => { setMensagem(''); setEditando(true); }}>
        {padrao ? 'Editar quantitativos' : 'Cadastrar quantitativos'}
      </button>}
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {!padrao && <p>{cadastra ? 'Cadastre os quantitativos que constam na PBA aprovada.' : 'Nenhum quantitativo vinculado a uma PBA nesta unidade.'}</p>}
    {editavel && !cadastra && <p>Anexe a PBA aprovada na aba <strong>PBAs da unidade</strong> para liberar o cadastro de itens.</p>}
    {editando && <EditorQuantitativos unidade={unidade} cancelar={() => setEditando(false)}
      salvo={() => { setEditando(false); setMensagem('Quantitativos salvos.'); atualizar(); }} />}
    {!!padrao?.itens.length && <>
      <div className="projeto-campos">
        <label className="field">Buscar item
          <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, código ou categoria" />
        </label>
        <label className="field">Situação
          <select value={filtro} onChange={e => setFiltro(e.target.value)}>
            <option value="">Todas</option><option value="excesso">Acima do aprovado</option>
            <option value="falta">Abaixo do mínimo</option><option value="regular">Dentro do previsto</option>
          </select>
        </label>
      </div>
      {linhas.length > 0 ? <div className="projeto-tabela">
        <table>
          <thead><tr><th scope="col">Item</th><th scope="col">Mínimo</th><th scope="col">Aprovado na PBA</th>
            <th scope="col">Inventário</th><th scope="col">Situação</th></tr></thead>
          <tbody>{linhas.map(item => {
            const sinal = situacao(item);
            return <tr key={item.tipoEquipamento.id}>
              <th scope="row">{item.tipoEquipamento.nome}<small>{item.tipoEquipamento.codigo} · {item.tipoEquipamento.categoria.nome}</small></th>
              <td>{item.minimo}</td><td>{item.aprovado}</td><td>{item.inventario}</td>
              <td><span className={`projeto-situacao projeto-situacao--${sinal.tipo}`}>{sinal.texto}</span></td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <p role="status">Nenhum item corresponde aos filtros.</p>}
    </>}
    {unidade.tiposSemPadrao > 0 && <p>{unidade.tiposSemPadrao} {unidade.tiposSemPadrao === 1 ? 'tipo no inventário sem quantitativo cadastrado.' : 'tipos no inventário sem quantitativo cadastrado.'}</p>}
  </section>;
}

function EditorQuantitativos({ unidade, cancelar, salvo }: { unidade: UnidadeProjeto; cancelar: () => void; salvo: () => void }) {
  const padrao = unidade.padraoPba;
  const [documento, setDocumento] = useState(padrao?.documento.id ?? '');
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    padrao?.itens.map(item => ({ tipoEquipamentoId: item.tipoEquipamento.id, minimo: String(item.minimo), aprovado: String(item.aprovado) })) ?? []);
  const [tipo, setTipo] = useState('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState('');
  const [gravando, setGravando] = useState(false);
  const catalogo = useCarga(() => api.get<TipoItem[]>('/projetos/catalogo'), true, 'Não foi possível carregar o catálogo.');
  const tipos = new Map((catalogo.dados ?? padrao?.itens.map(item => item.tipoEquipamento) ?? []).map(item => [item.id, item]));
  const opcoes = [...tipos.values()].filter(item => !linhas.some(linha => linha.tipoEquipamentoId === item.id) &&
    correspondeOpcao(`${item.nome} ${item.codigo} ${item.categoria.nome}`, busca));

  function editar(id: string, campo: 'minimo' | 'aprovado', valor: string) {
    setLinhas(atuais => atuais.map(linha => linha.tipoEquipamentoId === id ? { ...linha, [campo]: valor } : linha));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!documento || !linhas.length || gravando) return;
    setErro('');
    setGravando(true);
    try {
      await api.put(`/projetos/unidades/${unidade.id}/padronizacao`, {
        documentoId: documento, versao: padrao?.versao ?? 0,
        itens: linhas.map(item => ({
          tipoEquipamentoId: item.tipoEquipamentoId, aprovado: Number(item.aprovado),
          minimo: Number(item.minimo || item.aprovado),
        })),
      });
      salvo();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar os quantitativos.');
    } finally {
      setGravando(false);
    }
  }

  return <form className="projeto-formulario" onSubmit={salvar}>
    <fieldset disabled={gravando}>
      <legend>Editar padronização</legend>
      <label className="field">PBA aprovada de referência
        <select required value={documento} onChange={e => setDocumento(e.target.value)}>
          <option value="">Selecione o documento</option>
          {unidade.documentosGestao.filter(pba => pba.referencia).map(pba =>
            <option key={pba.id} value={pba.id}>{pba.titulo} · {pba.referencia}</option>)}
        </select>
      </label>
      <div className="projeto-campos">
        <label className="field">Filtrar catálogo
          <input type="search" value={busca} onChange={e => { setBusca(e.target.value); setTipo(''); }} placeholder="Ex. cadeira, longarina ou periférico" />
        </label>
        <label className="field">Tipo de item
          <select value={tipo} disabled={catalogo.carregando || Boolean(catalogo.falha)} onChange={e => setTipo(e.target.value)}>
            <option value="">Selecione um tipo</option>
            {opcoes.map(item => <option key={item.id} value={item.id}>{item.nome} · {item.codigo}</option>)}
          </select>
        </label>
        <button className="btn btn-outline" type="button" disabled={!tipo || linhas.length >= 1000}
          onClick={() => { setLinhas([...linhas, { tipoEquipamentoId: tipo, minimo: '', aprovado: '' }]); setTipo(''); }}>Adicionar item</button>
      </div>
      {catalogo.falha && <p role="alert">{catalogo.falha} <button type="button" className="btn btn-outline" onClick={catalogo.recarregar}>Tentar novamente</button></p>}
      {!!linhas.length && <p>Com o mínimo em branco, vale a quantidade aprovada.</p>}
      {!!linhas.length && <div className="projeto-tabela"><table>
        <thead><tr><th scope="col">Item</th><th scope="col">Mínimo</th><th scope="col">Aprovado na PBA</th><th scope="col">Ações</th></tr></thead>
        <tbody>{linhas.map(linha => {
          const nome = tipos.get(linha.tipoEquipamentoId)?.nome ?? 'Item';
          return <tr key={linha.tipoEquipamentoId}><th scope="row">{nome}</th>
            <td><input aria-label={`Mínimo de ${nome}`} type="number" min="0" max={linha.aprovado || 1000000} step="1"
              value={linha.minimo} onChange={e => editar(linha.tipoEquipamentoId, 'minimo', e.target.value)} /></td>
            <td><input aria-label={`Aprovado na PBA para ${nome}`} type="number" min="0" max="1000000" step="1" required
              value={linha.aprovado} onChange={e => editar(linha.tipoEquipamentoId, 'aprovado', e.target.value)} /></td>
            <td><button className="btn btn-outline" type="button" aria-label={`Remover parâmetro de ${nome}`}
              onClick={() => setLinhas(linhas.filter(item => item.tipoEquipamentoId !== linha.tipoEquipamentoId))}>Remover</button></td>
          </tr>;
        })}</tbody>
      </table></div>}
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row">
        <button className="btn btn-primary" type="submit" disabled={!documento || !linhas.length}>Salvar quantitativos</button>
        <button className="btn btn-outline" type="button" onClick={cancelar}>Cancelar</button>
      </div>
    </fieldset>
  </form>;
}
