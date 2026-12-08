import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { useCarga } from '../../hooks/useCarga';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import { codigoManutencao } from '../../utils/format';
import { arquivoPba } from './dados';
import { PbasDaUnidade } from './ProjetosUnidade';
import { compararSetores, type ConferenciaSetores, type SetorPba, type TipoItemPba } from './relatorioPbaSetor';
import { referenciasPorAmbiente } from './referenciasPorAmbiente';
import './Projetos.css';

export function SetoresPba({ unidadeId, edita, aoAtualizar, revisaoSetores }: {
  unidadeId: string; edita: boolean; aoAtualizar: () => void; revisaoSetores: string;
}) {
  const rota = `/projetos/unidades/${encodeURIComponent(unidadeId)}`;
  const carga = useCarga(() => api.get<ConferenciaSetores>(`${rota}/conferencia-setores`), true,
    'Não foi possível carregar a conferência da PBA.', revisaoSetores);
  const [filtro, setFiltro] = useState('');
  const [editandoId, setEditandoId] = useState('');
  const [pedidoId, setPedidoId] = useState('');
  const [mensagem, setMensagem] = useState('');
  const dados = carga.dados;
  const setor = dados?.setores.find(item => item.id === editandoId);
  const relatorio = dados ? compararSetores(dados, filtro) : [];
  const semSetor = filtro || !dados ? [] : dados.inventario.filter(bem => bem.setorId === null);
  const pedidos = edita && dados ? dados.chamados.flatMap(pedido => {
    const local = dados.setores.find(item => item.pbaOficial && pedido.setores.some(area => area.setorId === item.id));
    return local && pedido.fotos.length && pedido.adequacaoPlaca.nomeSolicitado !== local.nome ? [{ pedido, local }] : [];
  }) : [];

  function abrirEditor(setorId: string, chamadoId = '') {
    setMensagem('');
    setPedidoId(chamadoId);
    setEditandoId(setorId);
    setFiltro(setorId);
  }

  function baixarRelatorio() {
    const linhas = [
      ['Unidade', 'Setor', 'Referência da PBA', 'Item', 'Planta', 'Inventário', 'Proposta', 'Situação'],
      ...relatorio.map(item => [dados?.nome, item.setor, item.pba, item.item, item.planta, item.inventario, item.sugerido, item.situacao]),
      ...semSetor.map(item => [dados?.nome, 'Sem setor vinculado', '', item.tipoEquipamento.nome, null, item.quantidade, null, 'Localizar setor no inventário']),
    ];
    const celula = (valor: string | number | null | undefined) => {
      if (valor == null) return '';
      if (typeof valor === 'number') return String(valor);
      const texto = /^[\s]*[=+@\-]/.test(valor) ? "'" + valor : valor;
      return '"' + texto.replaceAll('"', '""') + '"';
    };
    const csv = linhas.map(linha => linha.map(celula).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'conferencia-pba-por-setor.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="equipamento-secao projeto-secao pba-setores" id="conferencia-pba" aria-labelledby="pba-setores-titulo">
    <header className="projeto-secao-topo">
      <h3 id="pba-setores-titulo">Conferência da PBA por Setor</h3>
      <button className="btn btn-outline" type="button" disabled={!relatorio.length && !semSetor.length}
        onClick={baixarRelatorio}>Baixar Relatório CSV</button>
    </header>
    <p>O Patrimônio registra as salas levantadas. Projetos confere a PBA aprovada, oficializa os nomes e registra os itens de cada sala. A proposta de padronização fica disponível para conciliar item a item.</p>
    {carga.carregando && <p role="status">Carregando setores…</p>}
    {carga.falha && <p role="alert">{carga.falha} <button type="button" className="btn btn-outline" onClick={carga.recarregar}>Tentar Novamente</button></p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {dados && <>
      {edita && <details className="projeto-como-conta">
        <summary>Documentos da PBA Aprovada</summary>
        <PbasDaUnidade unidade={{ ...dados, padraoPba: null }} atualizar={carga.recarregar} />
      </details>}
      {pedidos.length > 0 && <details className="projeto-como-conta" open>
        <summary>Pedidos de Alteração de Nome ({pedidos.length})</summary>
        <ul className="projeto-lista">{pedidos.map(({ pedido, local }) => <li key={pedido.id}>
          <div><strong>{codigoManutencao(pedido.numero)}</strong><p>{local.nome} → {pedido.adequacaoPlaca.nomeSolicitado}</p></div>
          <button type="button" className="btn btn-outline" disabled={Boolean(setor)} onClick={() => abrirEditor(local.id, pedido.id)}>
            Conferir Pedido
          </button>
        </li>)}</ul>
      </details>}
      <div className="projeto-campos">
        <label className="field">Setor
          <select value={filtro} onChange={e => setFiltro(e.target.value)}>
            <option value="">Todos os Setores</option>
            {dados.setores.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        </label>
      </div>
      {!dados.setores.length && <p>Cadastre as salas em Salas e Setores para iniciar a conferência.</p>}
      <ul className="projeto-lista">
        {dados.setores.filter(item => !filtro || item.id === filtro).map(item => <li key={item.id}>
          <div>
            <strong>{item.nome}</strong>
            <p>{item.pbaOficial ? 'Nome Oficial da PBA' : 'Nome do Levantamento · PBA Pendente'}</p>
            {item.nomeLevantamento && item.nomeLevantamento !== item.nome && <small>Levantamento: {item.nomeLevantamento}</small>}
            {item.pbaOficial && <p><LinkArquivoProtegido caminho={arquivoPba(unidadeId, item.pbaOficial.id)}>
              Abrir PBA · {item.pbaOficial.referencia}
            </LinkArquivoProtegido>{item.processoSeiPba && <> · SEI {item.processoSeiPba}</>}</p>}
          </div>
          {edita && <button type="button" className="btn btn-outline" disabled={!dados.documentosGestao.length || Boolean(setor)}
            onClick={() => abrirEditor(item.id)}>
            {item.pbaOficial ? 'Revisar Setor' : 'Conferir na Planta'}
          </button>}
        </li>)}
      </ul>
      {edita && !dados.documentosGestao.length && <p>Anexe a PBA com a referência da aprovação da Vigilância Sanitária para registrar os setores oficiais.</p>}
      {setor && <EditorSetor key={setor.id} setor={setor} dados={dados} rota={rota} pedidoId={pedidoId} cancelar={() => setEditandoId('')}
        salvo={() => {
          setEditandoId('');
          setMensagem('Setor conferido e quantitativos salvos.');
          carga.recarregar();
          aoAtualizar();
        }} />}
      {(relatorio.length > 0 || semSetor.length > 0) && <div className="projeto-tabela">
        <table aria-label="Conferência da planta, inventário e proposta">
          <thead><tr><th scope="col">Setor</th><th scope="col">Tipo de Item</th><th scope="col">Planta</th><th scope="col">Inventário</th>
            <th scope="col">Sugestão do Manual</th><th scope="col">Situação</th></tr></thead>
          <tbody>
            {relatorio.map(item => <tr key={`${item.setorId}:${item.id}`}><td>{item.setor}</td><th scope="row">{item.item}</th>
              <td>{item.planta ?? '—'}</td><td>{item.inventario ?? '—'}</td><td>{item.sugerido ?? '—'}</td><td>{item.situacao}</td></tr>)}
            {semSetor.map((item, i) => <tr key={`sem-setor:${item.tipoEquipamento.id}:${i}`}><td>Sem Setor Vinculado</td>
              <th scope="row">{item.tipoEquipamento.nome}</th><td>—</td><td>{item.quantidade}</td><td>—</td><td>Localizar no Inventário</td></tr>)}
          </tbody>
        </table>
      </div>}
    </>}
  </section>;
}

function EditorSetor({ setor, dados, rota, pedidoId, cancelar, salvo }: {
  setor: SetorPba; dados: ConferenciaSetores; rota: string; pedidoId: string; cancelar: () => void; salvo: () => void;
}) {
  const nomeDoPedido = dados.chamados.find(item => item.id === pedidoId)?.adequacaoPlaca.nomeSolicitado;
  const [nome, setNome] = useState(nomeDoPedido ?? setor.nome);
  const [documentoId, setDocumento] = useState(setor.pbaOficial?.id ?? dados.documentosGestao[0]?.id ?? '');
  const [ambiente, setAmbiente] = useState(setor.ambienteReferencia ?? '');
  const [itens, setItens] = useState(() => setor.itensPba.map(item => ({ ...item, quantidade: String(item.quantidade) })));
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState('');
  const [chamadoId, setChamado] = useState(pedidoId);
  const [sei, setSei] = useState('');
  const [confirmouAprovacao, setConfirmouAprovacao] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const catalogo = useCarga(() => api.get<TipoItemPba[]>('/projetos/catalogo'), true, 'Não foi possível carregar o catálogo.');
  const opcoes = catalogo.dados?.filter(item => correspondeOpcao(`${item.nome} ${item.codigo}`, busca) && !itens.some(i => i.tipoEquipamento.id === item.id)) ?? [];
  const sugestoes = referenciasPorAmbiente.find(ref => ref.ambiente === ambiente)?.itens ?? [];
  const renomeia = Boolean(setor.pbaOficial && nome.trim() !== setor.nome);
  const chamados = dados.chamados.filter(item => item.adequacaoPlaca?.nomeSolicitado?.trim() === nome.trim() &&
    item.fotos.length > 0 && item.setores.some(local => local.setorId === setor.id));
  const chamado = chamados.find(item => item.id === chamadoId);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro('');
    setSalvando(true);
    try {
      await api.put(`${rota}/setores/${encodeURIComponent(setor.id)}/pba`, {
        nome, documentoId, versao: setor.versaoPba, ambienteReferencia: ambiente || null,
        processoSei: renomeia ? sei : null, chamadoId: renomeia ? chamadoId : null,
        confirmouAprovacao: renomeia && confirmouAprovacao,
        itens: itens.map(item => ({ tipoEquipamentoId: item.tipoEquipamento.id, quantidade: Number(item.quantidade), itemReferencia: item.itemReferencia })),
      });
      salvo();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a conferência.');
    } finally {
      setSalvando(false);
    }
  }

  return <form className="projeto-formulario" onSubmit={salvar}>
    <fieldset disabled={salvando}>
      <legend>Conferir {setor.nome}</legend>
      <div className="projeto-campos">
        <label className="field">Nome Oficial na Planta *
          <input value={nome} required minLength={2} maxLength={80} onChange={e => {
            setNome(e.target.value);
            setChamado('');
            setConfirmouAprovacao(false);
          }} />
        </label>
        <label className="field">PBA Aprovada *
          <select required value={documentoId} onChange={e => setDocumento(e.target.value)}>
            {dados.documentosGestao.map(doc => <option key={doc.id} value={doc.id}>{doc.titulo} · {doc.referencia}</option>)}
          </select>
        </label>
        <label className="field">Ambiente no Manual
          <select value={ambiente} onChange={e => {
            setAmbiente(e.target.value);
            setItens(atuais => atuais.map(item => ({ ...item, itemReferencia: null })));
          }}>
            <option value="">Sem Correspondência</option>
            {referenciasPorAmbiente.map(ref => <option key={ref.ambiente}>{ref.ambiente}</option>)}
          </select>
        </label>
      </div>
      {renomeia && <div className="projeto-estado">
        <p>Para mudar um nome oficial, selecione o chamado de adequação de placa deste setor e informe o SEI da aprovação pela Vigilância Sanitária.</p>
        <div className="projeto-campos">
          <label className="field">Chamado de Adequação *
            <select required value={chamadoId} onChange={e => { setChamado(e.target.value); setConfirmouAprovacao(false); }}>
              <option value="">{chamados.length ? 'Selecione o Chamado' : 'Nenhum chamado para este nome'}</option>
              {chamados.map(item => <option key={item.id} value={item.id}>{codigoManutencao(item.numero)}</option>)}
            </select>
          </label>
          <label className="field">Processo SEI Aprovado *
            <input value={sei} onChange={e => setSei(e.target.value)} required minLength={5} maxLength={100} />
          </label>
        </div>
        {chamado && <div className="actions-row">{chamado.fotos.map((foto, index) => <LinkArquivoProtegido key={foto} caminho={foto}>
          Ver Foto {index + 1}
        </LinkArquivoProtegido>)}</div>}
        <label className="projeto-confirmacao">
          <input type="checkbox" required checked={confirmouAprovacao} onChange={e => setConfirmouAprovacao(e.target.checked)} />
          Conferi no SEI a aprovação da Vigilância Sanitária para este nome.
        </label>
      </div>}
      <div className="projeto-campos">
        <label className="field">Buscar no Catálogo
          <input type="search" placeholder="Nome ou código do item" value={busca} onChange={e => { setBusca(e.target.value); setSelecionado(''); }} />
        </label>
        <label className="field">Tipo de Item
          <select value={selecionado} onChange={e => setSelecionado(e.target.value)}>
            <option value="">Selecione o Item</option>
            {opcoes.map(item => <option key={item.id} value={item.id}>{[item.nome, item.codigo].filter(Boolean).join(' · ')}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-outline" disabled={!selecionado} onClick={() => {
          const item = opcoes.find(opcao => opcao.id === selecionado);
          if (item) setItens(atuais => [...atuais, { tipoEquipamento: item, quantidade: '', itemReferencia: null }]);
          setSelecionado('');
        }}>Adicionar Item</button>
      </div>
      {catalogo.falha && <p role="alert">{catalogo.falha} <button type="button" className="btn btn-outline" onClick={catalogo.recarregar}>Tentar Novamente</button></p>}
      {itens.length > 0 && <div className="projeto-tabela"><table>
        <thead><tr><th scope="col">Item</th><th scope="col">Qtd. na Planta</th><th scope="col">Correspondência no Manual</th><th scope="col">Ações</th></tr></thead>
        <tbody>{itens.map((item, i) => <tr key={item.tipoEquipamento.id}>
          <th scope="row">{item.tipoEquipamento.nome}</th>
          <td><input type="number" min="0" max="1000000" step="1" required aria-label={`Quantidade de ${item.tipoEquipamento.nome}`}
            value={item.quantidade} onChange={e => setItens(atuais => atuais.map((outro, j) => j === i ? { ...outro, quantidade: e.target.value } : outro))} /></td>
          <td><select aria-label={`Referência de ${item.tipoEquipamento.nome}`} value={item.itemReferencia ?? ''}
            onChange={e => setItens(atuais => atuais.map((outro, j) => j === i ? { ...outro, itemReferencia: e.target.value || null } : outro))}>
            <option value="">Sem Correspondência</option>
            {sugestoes.filter(([nomeItem]) => !itens.some((outro, j) => j !== i && outro.itemReferencia === nomeItem)).map(([nomeItem, quantidade]) =>
              <option key={nomeItem} value={nomeItem}>{nomeItem} · {quantidade}</option>)}
          </select></td>
          <td><button type="button" className="btn btn-outline" onClick={() => setItens(atuais => atuais.filter((_, j) => j !== i))}>Remover</button></td>
        </tr>)}</tbody>
      </table></div>}
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row">
        <button type="button" className="btn btn-outline" onClick={cancelar}>Cancelar</button>
        <button type="submit" className="btn btn-primary">Salvar Conferência</button>
      </div>
    </fieldset>
  </form>;
}

export function FilaConferenciaPba() {
  const carga = useCarga(() => api.get<{ id: string; nome: string; distrito?: string; setores: number; conferidos: number; temPba: boolean }[]>('/projetos/conferencia-unidades'),
    true, 'Não foi possível carregar a fila de conferência.');
  const [busca, setBusca] = useState('');
  const unidades = carga.dados?.filter(unidade => correspondeOpcao(`${unidade.nome} ${unidade.distrito ?? ''}`, busca)) ?? [];
  return <section className="equipamento-secao projeto-secao">
    <h3>Unidades para Conferência da PBA</h3>
    <label className="field projeto-filtro-manual">Buscar Unidade
      <input type="search" value={busca} placeholder="Nome ou distrito" onChange={e => setBusca(e.target.value)} />
    </label>
    {carga.carregando && <p role="status">Carregando unidades…</p>}
    {carga.falha && <p role="alert">{carga.falha} <button className="btn btn-outline" type="button" onClick={carga.recarregar}>Tentar Novamente</button></p>}
    {!carga.carregando && !carga.falha && <div className="projeto-tabela"><table>
      <thead><tr><th scope="col">Unidade</th><th scope="col">PBA</th><th scope="col">Setores Conferidos</th><th scope="col">Ação</th></tr></thead>
      <tbody>{unidades.map(unidade => <tr key={unidade.id}>
        <th scope="row">{unidade.nome}{unidade.distrito && <small>{unidade.distrito}</small>}</th>
        <td>{unidade.temPba ? 'Anexada' : 'Pendente'}</td>
        <td>{unidade.conferidos} de {unidade.setores}</td>
        <td><Link className="btn btn-outline" to={`/manutencao/unidades/${encodeURIComponent(unidade.id)}#conferencia-pba`}>Conferir Unidade</Link></td>
      </tr>)}</tbody>
    </table>{!unidades.length && <p>Nenhuma unidade encontrada.</p>}</div>}
  </section>;
}
