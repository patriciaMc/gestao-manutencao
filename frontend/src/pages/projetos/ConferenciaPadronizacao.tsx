import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { ROTA_GESTAO_UNIDADES } from '../../utils/rotasGestaoUnidades';
import { compararSetores, type ConferenciaSetores } from './relatorioPbaSetor';

export function ConferenciaPadronizacao({ unidadeId }: { unidadeId: string }) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<ConferenciaSetores>(`/projetos/unidades/${encodeURIComponent(unidadeId)}/conferencia-setores`),
    true, 'Não foi possível carregar a conferência de Projetos.',
  );

  if (carregando && !dados) return <p role="status">Carregando conferência de Projetos…</p>;
  if (falha) return <p role="alert">{falha} <button className="btn btn-outline" type="button" onClick={recarregar}>Tentar Novamente</button></p>;
  if (!dados) return null;
  return <ComparacaoPorSetor dados={dados} />;
}

function ComparacaoPorSetor({ dados }: { dados: ConferenciaSetores }) {
  const [filtro, setFiltro] = useState('todos');
  const documento = dados.documentosGestao[0];
  const foraDaPlanta = (setor: ConferenciaSetores['setores'][number]) => Boolean(documento && setor.foraPbaDocumentoId === documento.id);
  const conferido = (setor: ConferenciaSetores['setores'][number]) =>
    Boolean(documento && setor.pbaOficial?.id === documento.id && !foraDaPlanta(setor));
  const linhas = compararSetores({
    ...dados,
    setores: dados.setores.filter(setor => !foraDaPlanta(setor)).map(setor => conferido(setor) ? setor : { ...setor, pbaOficial: null, itensPba: [] }),
  }, '');
  const porSetor = new Map<string, typeof linhas>();
  let excedenteTotal = 0;
  let temComparacao = false;
  for (const linha of linhas) {
    const itens = porSetor.get(linha.setorId);
    if (itens) itens.push(linha);
    else porSetor.set(linha.setorId, [linha]);
    if (linha.excedente !== null) {
      excedenteTotal += linha.excedente;
      temComparacao = true;
    }
  }
  const conferidos = dados.setores.filter(conferido).length;
  const fora = dados.setores.filter(foraDaPlanta).length;
  const pendentes = dados.setores.length - conferidos - fora;
  const semSetor = dados.inventario.reduce((total, bem) => total + (bem.setorId === null ? bem.quantidade : 0), 0);
  const exibidos = dados.setores.map(setor => ({
    ...setor,
    itens: (porSetor.get(setor.id) ?? []).filter(linha => filtro !== 'excedentes' || (linha.excedente ?? 0) > 0),
  })).filter(setor => {
    if (filtro === 'conferidos') return conferido(setor);
    if (filtro === 'pendentes') return !conferido(setor) && !foraDaPlanta(setor);
    if (filtro === 'fora') return foraDaPlanta(setor);
    if (filtro === 'excedentes') return setor.itens.length > 0;
    return true;
  });

  return <section className="equipamento-secao projeto-secao" aria-labelledby="titulo-conferencia-padronizacao">
    <header className="projeto-secao-topo">
      <div>
        <h3 id="titulo-conferencia-padronizacao">Conferência de Projetos por Setor</h3>
        <p className="projeto-texto-auxiliar">{dados.nome}</p>
      </div>
      <Link className="btn btn-outline" to={`${ROTA_GESTAO_UNIDADES}/${encodeURIComponent(dados.id)}#conferencia-pba`}>
        Abrir Ficha da Unidade
      </Link>
    </header>
    <dl className="projeto-resumo" aria-label="Resumo da Conferência">
      <div><dt>Setores Conferidos</dt><dd>{conferidos}</dd></div>
      <div><dt>Setores Pendentes</dt><dd>{pendentes}</dd></div>
      <div><dt>Bens Excedentes</dt><dd>{temComparacao ? excedenteTotal : '—'}</dd></div>
    </dl>
    <p className="projeto-texto-auxiliar">O excedente usa a quantidade registrada por Projetos na PBA atual de cada setor. A sugestão do manual serve de referência.</p>
    {fora > 0 && <p className="projeto-texto-auxiliar">{fora} {fora === 1 ? 'setor fora' : 'setores fora'} da planta atual.</p>}
    {semSetor > 0 && <p className="projeto-texto-auxiliar">{semSetor === 1
      ? '1 bem sem setor vinculado. Localize-o no inventário para comparar.'
      : `${semSetor} bens sem setor vinculado. Localize-os no inventário para comparar.`}</p>}
    <div className="projeto-campos">
      <label className="field projeto-filtro-manual">Situação da Conferência
        <select value={filtro} onChange={evento => setFiltro(evento.target.value)}>
          <option value="todos">Todos os Setores</option>
          <option value="conferidos">Conferidos por Projetos</option>
          <option value="pendentes">Pendentes de Conferência</option>
          <option value="fora">Fora da Planta Atual</option>
          <option value="excedentes">Somente Itens com Excedente</option>
        </select>
      </label>
    </div>
    {exibidos.length ? <div className="projeto-tabela">
      <table aria-label="Padronização por Setor">
        <thead><tr>
          <th scope="col">Tipo de Item</th><th scope="col">Aprovado na PBA</th><th scope="col">Inventário</th>
          <th scope="col">Sugestão do Manual</th><th scope="col">Excedente</th>
        </tr></thead>
        {exibidos.map(setor => <tbody key={setor.id}>
          <tr className="projeto-setor-comparacao">
            <th scope="rowgroup" colSpan={5}>
              {setor.nome}{' '}
              <span className={`projeto-situacao projeto-situacao--${conferido(setor) ? 'regular' : 'falta'}`}>
                {conferido(setor) ? 'Conferido por Projetos' : foraDaPlanta(setor) ? 'Fora da Planta Atual' : setor.pbaOficial ? 'PBA Anterior · Revisão Pendente' : 'Pendente de Conferência'}
              </span>
            </th>
          </tr>
          {setor.itens.length ? setor.itens.map(linha => <tr key={linha.id}>
            <th scope="row">{linha.item}{linha.planta === null && linha.inventario !== null && conferido(setor) &&
              <small>Sem Quantitativo na PBA</small>}</th>
            <td>{linha.planta ?? '—'}</td>
            <td>{linha.inventario ?? '—'}</td>
            <td>{linha.sugerido ?? '—'}</td>
            <td>{linha.excedente === null ? '—' : linha.excedente > 0
              ? <strong className="projeto-situacao projeto-situacao--excesso">{linha.excedente}</strong>
              : linha.excedente}</td>
          </tr>) : <tr><td colSpan={5}>Nenhum item registrado neste setor.</td></tr>}
        </tbody>)}
      </table>
    </div> : <p>{dados.setores.length ? 'Nenhum setor para este filtro.' : 'Nenhum setor cadastrado na unidade.'}</p>}
  </section>;
}
