import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { useCarga } from '../../hooks/useCarga';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import { ROTA_PROJETOS_UNIDADES } from '../../utils/rotasGestaoUnidades';
import { codigoManutencao } from '../../utils/format';
import { arquivoPba } from './dados';
import { PbasDaUnidade } from './ProjetosUnidade';
import { compararSetores, type ConferenciaSetores, type SetorPba, type TipoItemPba } from './relatorioPbaSetor';
import { referenciasPorAmbiente } from './referenciasPorAmbiente';
import './Projetos.css';

export function SetoresPba({ unidadeId, edita, editaItens, aoAtualizar, revisaoSetores }: {
  unidadeId: string; edita: boolean; editaItens?: boolean; aoAtualizar?: () => void; revisaoSetores: string;
}) {
  const podePreencher = edita || editaItens;
  const rota = `/projetos/unidades/${encodeURIComponent(unidadeId)}`;
  const carga = useCarga(() => api.get<ConferenciaSetores>(`${rota}/conferencia-setores`), true,
    'Não foi possível carregar a conferência da PBA.', revisaoSetores);
  const [filtro, setFiltro] = useState('');
  const [situacao, setSituacao] = useState('todos');
  const [buscaSetor, setBuscaSetor] = useState('');
  const [editandoId, setEditandoId] = useState('');
  const [pedidoId, setPedidoId] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [salvandoFora, setSalvandoFora] = useState(false);
  const [erroFora, setErroFora] = useState('');
  const dados = carga.dados;
  const setor = dados?.setores.find(item => item.id === editandoId);
  const pbaAtual = dados?.documentosGestao[0];
  const foraDaPlanta = dados?.setores.filter(item => pbaAtual && item.foraPbaDocumentoId === pbaAtual.id) ?? [];
  const pendentes = dados?.setores.filter(item =>
    !pbaAtual || (item.pbaOficial?.id !== pbaAtual.id && item.foraPbaDocumentoId !== pbaAtual.id)) ?? [];
  const setoresVisiveis = (situacao === 'pendentes' ? pendentes : dados?.setores ?? [])
    .filter(item => situacao !== 'nome-pendente' || item.nomePbaPendente)
    .filter(item => correspondeOpcao(`${item.nome} ${item.nomeLevantamento ?? ''}`, buscaSetor));
  const relatorio = dados ? compararSetores({ ...dados, setores: dados.setores.filter(item => !foraDaPlanta.includes(item)) }, filtro) : [];
  const semSetor = filtro || !dados ? [] : dados.inventario.filter(bem => bem.setorId === null);
  const pedidos = edita && dados ? dados.chamados.flatMap(pedido => {
    const local = dados.setores.find(item => item.pbaOficial && pedido.setores.some(area => area.setorId === item.id));
    return local && pedido.fotos.length && pedido.adequacaoPlaca.nomeSolicitado !== local.nome ? [{ pedido, local }] : [];
  }) : [];

  function abrirEditor(setorId: string, chamadoId = '') {
    setMensagem('');
    setPedidoId(chamadoId);
    setEditandoId(setorId);
  }

  async function salvarForaDaPlanta() {
    if (!pbaAtual || salvandoFora) return;
    const setores = pendentes.filter(item => marcados.includes(item.id))
      .map(item => ({ id: item.id, versao: item.versaoPba }));
    if (!setores.length) return;
    setErroFora('');
    setMensagem('');
    setSalvandoFora(true);
    try {
      await api.put(`${rota}/setores-fora-pba`, { documentoId: pbaAtual.id, setores });
      setMarcados([]);
      setMensagem(setores.length === 1 ? 'Setor marcado fora da planta.' : `${setores.length} setores marcados fora da planta.`);
      carga.recarregar();
      aoAtualizar?.();
    } catch (erro) {
      setErroFora(erro instanceof Error ? erro.message : 'Não foi possível registrar os setores.');
    } finally {
      setSalvandoFora(false);
    }
  }

  function baixarRelatorio() {
    const fora = foraDaPlanta.filter(item => !filtro || item.id === filtro);
    const linhas = [
      ['Unidade', 'Setor', 'Referência da PBA', 'Item', 'Planta', 'Inventário', 'Proposta', 'Situação'],
      ...relatorio.map(item => [dados?.nome, item.setor, item.pba, item.item, item.planta, item.inventario, item.sugerido, item.situacao]),
      ...fora.map(item => [dados?.nome, item.nome, pbaAtual?.referencia, '', null, null, null, 'Fora da Planta Atual']),
      ...semSetor.map(item => [dados?.nome, 'Sem setor vinculado', '', item.tipoEquipamento.nome, null, item.quantidade, null, 'Localizar setor no inventário']),
    ];
    const celula = (valor: string | number | null | undefined) => {
      if (valor == null) return '';
      if (typeof valor === 'number') return String(valor);
      const texto = /^[\s]*[=+@-]/.test(valor) ? "'" + valor : valor;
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
      <h3 id="pba-setores-titulo">{podePreencher ? 'Itens da PBA por Setor' : 'Conferência da PBA por Setor'}</h3>
      <button className="btn btn-outline" type="button" disabled={!relatorio.length && !semSetor.length && !foraDaPlanta.length}
        onClick={baixarRelatorio}>Baixar Relatório CSV</button>
    </header>
    {carga.carregando && <p role="status">Carregando setores…</p>}
    {carga.falha && <p role="alert">{carga.falha} <button type="button" className="btn btn-outline" onClick={carga.recarregar}>Tentar Novamente</button></p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {dados && <>
      {!pbaAtual && podePreencher && <p className="projeto-texto-auxiliar">
        {edita ? 'Anexe a PBA aprovada para liberar o preenchimento dos itens.'
          : 'Peça à equipe de Projetos para anexar a PBA aprovada e liberar o preenchimento dos itens.'}
      </p>}
      {pbaAtual && <p className="projeto-texto-auxiliar">
        <LinkArquivoProtegido caminho={arquivoPba(unidadeId, pbaAtual.id)}>Abrir PBA Atual · {pbaAtual.referencia}</LinkArquivoProtegido>
        {' · '}{dados.setores.length - pendentes.length - foraDaPlanta.length} de {dados.setores.length} setores com itens conferidos nesta planta
        {foraDaPlanta.length > 0 && ` · ${foraDaPlanta.length} fora da planta`}
      </p>}
      {edita && <details className="projeto-como-conta" open={!dados.documentosGestao.length}>
        <summary>Documentos da PBA Aprovada</summary>
        <PbasDaUnidade unidade={dados} atualizar={() => { setMarcados([]); carga.recarregar(); }} embutido />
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
      {setor && <EditorSetor key={setor.id} setor={setor} dados={dados} rota={rota} pedidoId={pedidoId} gerenciaProjetos={edita}
        temProximo={pendentes.some(item => item.id !== setor.id)} cancelar={() => setEditandoId('')}
        salvo={continuar => {
          const proximo = pendentes.find(item => item.id !== setor.id);
          if (continuar && proximo) abrirEditor(proximo.id);
          else {
            setEditandoId('');
            setFiltro('');
          }
          setMensagem(`Itens de ${setor.nome} salvos.`);
          carga.recarregar();
          aoAtualizar?.();
        }} />}
      {!setor && <>
        <div className="projeto-campos">
          {podePreencher ? <>
            <label className="field">Buscar Setor
              <input type="search" value={buscaSetor} onChange={e => setBuscaSetor(e.target.value)} placeholder="Nome do setor" />
            </label>
            <label className="field">Situação na PBA Atual
              <select value={situacao} onChange={e => setSituacao(e.target.value)}>
                <option value="todos">Todos os Setores</option>
                <option value="pendentes">Aguardando Conferência</option>
                <option value="nome-pendente">Nome Oficial Pendente</option>
              </select>
            </label>
          </> : <label className="field">Setor
            <select value={filtro} onChange={e => setFiltro(e.target.value)}>
              <option value="">Todos os Setores</option>
              {dados.setores.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
            </select>
          </label>}
        </div>
        {edita && pbaAtual && pendentes.length > 0 && <div className="projeto-itens-inventario">
          <p>Selecione os setores que não constam nesta planta. O cadastro de salas será preservado.</p>
          <button type="button" className="btn btn-outline"
            disabled={salvandoFora || carga.carregando || !pendentes.some(item => marcados.includes(item.id))}
            onClick={() => void salvarForaDaPlanta()}>Marcar Selecionados Fora da Planta{marcados.length > 0 ? ` (${marcados.length})` : ''}</button>
          {erroFora && <p role="alert">{erroFora}</p>}
        </div>}
        {!dados.setores.length && <p>Cadastre as salas em Salas e Setores para iniciar a conferência.</p>}
        {edita && !dados.setores.length && <Link to={`/manutencao/unidades/${encodeURIComponent(unidadeId)}`}>Abrir Ficha da Unidade</Link>}
        {podePreencher && setoresVisiveis.length === 0 && dados.setores.length > 0 && <p>Nenhum setor para este filtro.</p>}
        <ul className="projeto-lista">
          {setoresVisiveis.filter(item => podePreencher || !filtro || item.id === filtro).map(item => <li key={item.id}>
            <div>
              {edita && pbaAtual && pendentes.includes(item) ? <label className="checkbox-linha">
                <input type="checkbox" aria-label={`Selecionar ${item.nome} para marcar fora da planta`}
                  checked={marcados.includes(item.id)} disabled={salvandoFora || (!marcados.includes(item.id) && marcados.length >= 100)}
                  onChange={e => setMarcados(atuais => e.target.checked ? [...atuais, item.id] : atuais.filter(id => id !== item.id))} />
                <strong>{item.nome}</strong>
              </label> : <strong>{item.nome}</strong>}
              <p>{pbaAtual && item.foraPbaDocumentoId === pbaAtual.id ? 'Fora da Planta Atual'
                : item.pbaOficial && item.pbaOficial.id === pbaAtual?.id
                ? `Itens conferidos na PBA atual · Tipos de item: ${item.itensPba.length}`
                : item.pbaOficial ? 'Conferido na PBA Anterior' : 'Aguardando Conferência'}</p>
              {item.nomePbaPendente && <p className="projeto-texto-auxiliar">Nome oficial pendente de validação por Projetos.</p>}
              {item.nomeLevantamento && item.nomeLevantamento !== item.nome && <small>Levantamento: {item.nomeLevantamento}</small>}
              {!edita && item.pbaOficial && <p><LinkArquivoProtegido caminho={arquivoPba(unidadeId, item.pbaOficial.id)}>
                Abrir PBA · {item.pbaOficial.referencia}
              </LinkArquivoProtegido>{item.processoSeiPba && <> · SEI {item.processoSeiPba}</>}</p>}
            </div>
            {podePreencher && <button type="button" className="btn btn-outline"
              disabled={!pbaAtual || salvandoFora || (!edita && foraDaPlanta.includes(item))}
              title={!pbaAtual ? 'Aguardando o anexo da PBA aprovada' : undefined}
              aria-label={`${pbaAtual && item.pbaOficial?.id === pbaAtual.id ? 'Revisar' : 'Preencher'} ${item.nome}`}
              onClick={() => abrirEditor(item.id)}>
              {pbaAtual && item.pbaOficial?.id === pbaAtual.id ? 'Revisar Itens' : 'Preencher Itens'}
            </button>}
          </li>)}
        </ul>
      </>}
      {(!podePreencher || !setor) && (relatorio.length > 0 || semSetor.length > 0) && <details className="projeto-como-conta" open={!edita}>
        <summary>Comparar Planta, Inventário e Manual</summary>
        <div className="projeto-tabela">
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
      </div></details>}
    </>}
  </section>;
}

function EditorSetor({ setor, dados, rota, pedidoId, gerenciaProjetos, temProximo, cancelar, salvo }: {
  setor: SetorPba; dados: ConferenciaSetores; rota: string; pedidoId: string; gerenciaProjetos: boolean; temProximo: boolean; cancelar: () => void; salvo: (continuar: boolean) => void;
}) {
  const nomeDoPedido = dados.chamados.find(item => item.id === pedidoId)?.adequacaoPlaca.nomeSolicitado;
  const [nome, setNome] = useState(nomeDoPedido ?? setor.nome);
  const [documentoId, setDocumento] = useState(dados.documentosGestao[0]?.id ?? '');
  const [ambiente, setAmbiente] = useState(setor.ambienteReferencia ?? '');
  const [itens, setItens] = useState(() => setor.itensPba.map(item => ({ ...item, quantidade: setor.pbaOficial?.id === dados.documentosGestao[0]?.id && setor.foraPbaDocumentoId !== dados.documentosGestao[0]?.id ? String(item.quantidade) : '' })));
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState('');
  const [chamadoId, setChamado] = useState(pedidoId);
  const [sei, setSei] = useState('');
  const [confirmouAprovacao, setConfirmouAprovacao] = useState(false);
  const [semItensNaPlanta, setSemItensNaPlanta] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const catalogo = useCarga(() => api.get<TipoItemPba[]>('/projetos/catalogo'), true, 'Não foi possível carregar o catálogo.');
  const opcoes = catalogo.dados?.filter(item => correspondeOpcao(`${item.nome} ${item.codigo} ${item.nomesAlternativos?.join(' ') ?? ''}`, busca) && !itens.some(i => i.tipoEquipamento.id === item.id)) ?? [];
  const tiposNoSetor = dados.inventario.filter(item => item.setorId === setor.id &&
    !itens.some(atual => atual.tipoEquipamento.id === item.tipoEquipamento.id));
  const sugestoes = referenciasPorAmbiente.find(ref => ref.ambiente === ambiente)?.itens ?? [];
  const renomeia = Boolean(gerenciaProjetos && setor.pbaOficial && !setor.nomePbaPendente && nome.trim() !== setor.nome);
  const chamados = dados.chamados.filter(item => item.adequacaoPlaca?.nomeSolicitado?.trim() === nome.trim() &&
    item.fotos.length > 0 && item.setores.some(local => local.setorId === setor.id));
  const chamado = chamados.find(item => item.id === chamadoId);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (salvando || (!itens.length && !semItensNaPlanta)) return;
    const continuar = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'proximo';
    setErro('');
    setSalvando(true);
    try {
      await api.put(`${rota}/setores/${encodeURIComponent(setor.id)}/pba`, {
        nome, documentoId, versao: setor.versaoPba, ambienteReferencia: ambiente || null,
        processoSei: renomeia ? sei : null, chamadoId: renomeia ? chamadoId : null,
        confirmouAprovacao: renomeia && confirmouAprovacao, semItensNaPlanta: !itens.length && semItensNaPlanta,
        itens: itens.map(item => ({ tipoEquipamentoId: item.tipoEquipamento.id, quantidade: Number(item.quantidade), itemReferencia: item.itemReferencia })),
      });
      salvo(continuar);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a conferência.');
    } finally {
      setSalvando(false);
    }
  }

  return <form className="projeto-formulario" onSubmit={salvar}>
    <fieldset disabled={salvando}>
      <legend>Conferir {setor.nome}</legend>
      {!gerenciaProjetos && <p className="projeto-texto-auxiliar">Confira os itens e as quantidades na planta aprovada. Se o nome do setor na planta for diferente, avise a equipe de Projetos.</p>}
      <div className="projeto-campos">
        {gerenciaProjetos && <label className="field">Nome Oficial na Planta *
          <input value={nome} required minLength={2} maxLength={80} onChange={e => {
            setNome(e.target.value);
            setChamado('');
            setConfirmouAprovacao(false);
          }} />
        </label>}
        <label className="field">PBA Aprovada *
          <select required disabled={!gerenciaProjetos} value={documentoId} onChange={e => {
            const id = e.target.value;
            setDocumento(id);
            setSemItensNaPlanta(false);
            setItens(atuais => atuais.map(item => ({
              ...item, quantidade: id === setor.pbaOficial?.id && id !== setor.foraPbaDocumentoId
                ? String(setor.itensPba.find(original => original.tipoEquipamento.id === item.tipoEquipamento.id)?.quantidade ?? '') : '',
            })));
          }}>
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
      <LinkArquivoProtegido caminho={arquivoPba(dados.id, documentoId)}>Abrir Planta Selecionada</LinkArquivoProtegido>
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
        <button type="button" className="btn btn-outline" disabled={!selecionado || itens.length >= 500} onClick={() => {
          const item = opcoes.find(opcao => opcao.id === selecionado);
          if (item) setItens(atuais => [...atuais, { tipoEquipamento: item, quantidade: '', itemReferencia: null }]);
          setSelecionado('');
        }}>Adicionar Item</button>
      </div>
      {tiposNoSetor.length > 0 && <div className="projeto-itens-inventario">
        <p>Inclua os tipos do inventário deste setor e informe as quantidades encontradas na planta.</p>
        <button type="button" className="btn btn-outline" disabled={itens.length + tiposNoSetor.length > 500} onClick={() => {
          setItens(atuais => [...atuais, ...tiposNoSetor.map(({ tipoEquipamento }) =>
            ({ tipoEquipamento, quantidade: '', itemReferencia: null }))]);
          setSelecionado('');
        }}>Trazer Itens do Inventário do Setor ({tiposNoSetor.length})</button>
      </div>}
      {!itens.length && <label className="projeto-confirmacao">
        <input type="checkbox" checked={semItensNaPlanta} onChange={e => setSemItensNaPlanta(e.target.checked)} />
        A planta deste setor não prevê bens.
      </label>}
      {catalogo.falha && <p role="alert">{catalogo.falha} <button type="button" className="btn btn-outline" onClick={catalogo.recarregar}>Tentar Novamente</button></p>}
      {itens.length > 0 && <div className="projeto-tabela"><table>
        <thead><tr><th scope="col">Item</th><th scope="col">Qtd. na Planta</th>{ambiente && <th scope="col">Correspondência no Manual</th>}<th scope="col">Ações</th></tr></thead>
        <tbody>{itens.map((item, i) => <tr key={item.tipoEquipamento.id}>
          <th scope="row">{item.tipoEquipamento.nome}</th>
          <td><input type="number" min="0" max="1000000" step="1" required aria-label={`Quantidade de ${item.tipoEquipamento.nome}`}
            value={item.quantidade} onChange={e => setItens(atuais => atuais.map((outro, j) => j === i ? { ...outro, quantidade: e.target.value } : outro))} /></td>
          {ambiente && <td><select aria-label={`Referência de ${item.tipoEquipamento.nome}`} value={item.itemReferencia ?? ''}
            onChange={e => setItens(atuais => atuais.map((outro, j) => j === i ? { ...outro, itemReferencia: e.target.value || null } : outro))}>
            <option value="">Sem Correspondência</option>
            {sugestoes.filter(([nomeItem]) => !itens.some((outro, j) => j !== i && outro.itemReferencia === nomeItem)).map(([nomeItem, quantidade]) =>
              <option key={nomeItem} value={nomeItem}>{nomeItem} · {quantidade}</option>)}
          </select></td>}
          <td><button type="button" className="btn btn-outline" onClick={() => setItens(atuais => atuais.filter((_, j) => j !== i))}>Remover</button></td>
        </tr>)}</tbody>
      </table></div>}
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row">
        <button type="button" className="btn btn-outline" onClick={cancelar}>Cancelar</button>
        {temProximo && <button type="submit" value="proximo" className="btn btn-outline"
          disabled={!itens.length && !semItensNaPlanta}>Salvar e Conferir Próximo</button>}
        <button type="submit" className="btn btn-primary" disabled={!itens.length && !semItensNaPlanta}>Salvar Conferência</button>
      </div>
    </fieldset>
  </form>;
}

export function FilaConferenciaPba() {
  const carga = useCarga(() => api.get<{ id: string; nome: string; distrito?: string; setores: number; conferidos: number; fora?: number; temPba: boolean }[]>('/projetos/conferencia-unidades'),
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
        <td>{unidade.conferidos} de {unidade.setores}{Boolean(unidade.fora) && <> · {unidade.fora} fora da planta</>}</td>
        <td><Link className="btn btn-outline" to={`${ROTA_PROJETOS_UNIDADES}?unidade=${encodeURIComponent(unidade.id)}`}>Conferir Unidade</Link></td>
      </tr>)}</tbody>
    </table>{!unidades.length && <p>Nenhuma unidade encontrada.</p>}</div>}
  </section>;
}
