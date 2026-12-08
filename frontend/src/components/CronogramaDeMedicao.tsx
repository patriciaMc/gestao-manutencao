import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { dataPeriodoMedicao, mesMedicao, type PeriodoMedicao } from '../utils/periodosMedicao';
import './CronogramaDeMedicao.css';

type PeriodoCadastrado = PeriodoMedicao & { _count: { emissoes: number } };
type Campos = { competencia: string; numero: string; inicio: string; fechamento: string };
const vazio: Campos = { competencia: '', numero: '', inicio: '', fechamento: '' };

export function CronogramaDeMedicao({ contratoId, podeEditar = false }: { contratoId: string; podeEditar?: boolean }) {
  const rota = `/contratos/${encodeURIComponent(contratoId)}/periodos-medicao`;
  const { dados, carregando, falha, recarregar } = useCarga(
    async () => {
      const periodos = await api.get<PeriodoCadastrado[]>(rota);
      if (!Array.isArray(periodos)) throw new Error('Resposta inválida do cronograma.');
      return periodos;
    }, true, 'Não foi possível carregar o cronograma.',
  );
  const anoAtual = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date());
  const [ano, setAno] = useState(anoAtual);
  const [campos, setCampos] = useState<Campos>();
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const anos = [...new Set([anoAtual, ano, ...(dados ?? []).map(p => p.competencia.slice(0, 4))])].sort();
  const periodos = dados?.filter(p => p.competencia.startsWith(`${ano}-`)) ?? [];

  function abrir(periodo?: PeriodoCadastrado) {
    setErro('');
    setMensagem('');
    setEditando(Boolean(periodo));
    setCampos(periodo ? {
      competencia: periodo.competencia, numero: String(periodo.numero),
      inicio: periodo.inicio.slice(0, 10), fechamento: periodo.fechamento.slice(0, 10),
    } : vazio);
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!campos || ocupado) return;
    setErro('');
    setOcupado(true);
    try {
      await api.put(rota, { ...campos, numero: Number(campos.numero) });
      setAno(campos.competencia.slice(0, 4));
      setCampos(undefined);
      setMensagem('Período de medição salvo.');
      recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o período.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className="equipamento-secao cronograma-medicao" id="cronograma-medicao" aria-labelledby="titulo-cronograma-medicao">
    <div className="cronograma-medicao-topo">
      <h3 id="titulo-cronograma-medicao">Cronograma de Medição</h3>
      <div className="actions-row">
        <label className="field">Ano de Referência
          <select value={ano} onChange={e => setAno(e.target.value)}>
            {anos.map(a => <option key={a}>{a}</option>)}
          </select>
        </label>
        {podeEditar && !campos && <button className="btn btn-outline" type="button" onClick={() => abrir()}>Adicionar Período</button>}
      </div>
    </div>
    {podeEditar && <p>A data de execução do chamado determina o número da medição. O dia do fechamento faz parte do período.</p>}
    {carregando && <p role="status">Carregando cronograma…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {dados && !periodos.length && <p>Nenhum período cadastrado para {ano}.</p>}
    {!!periodos.length && <div className="medicao-prestador-tabela"><table>
      <thead><tr><th>Competência</th><th>Medição</th><th>Início</th><th>Fechamento</th>{podeEditar && <th>Ações</th>}</tr></thead>
      <tbody>{periodos.map(p => <tr key={p.id}>
        <td>{mesMedicao(p.competencia)}</td><td>Nº {p.numero}</td>
        <td>{dataPeriodoMedicao(p.inicio)}</td><td>{dataPeriodoMedicao(p.fechamento)}</td>
        {podeEditar && <td>{p._count.emissoes ? 'Com emissão' : <button className="btn btn-outline" type="button"
          aria-label={`Editar período ${mesMedicao(p.competencia)}`} disabled={ocupado} onClick={() => abrir(p)}>Editar</button>}</td>}
      </tr>)}</tbody>
    </table></div>}
    {campos && podeEditar && <form onSubmit={salvar}>
      <fieldset disabled={ocupado} className="cronograma-medicao-campos">
        <legend>{editando ? 'Editar período' : 'Adicionar período'}</legend>
        <label className="field">Competência
          <input type="month" value={campos.competencia} readOnly={editando} required
            onChange={e => setCampos({ ...campos, competencia: e.target.value })} />
        </label>
        <label className="field">Número da Medição
          <input type="number" min="1" max="999999" value={campos.numero} required
            onChange={e => setCampos({ ...campos, numero: e.target.value })} />
        </label>
        <label className="field">Data de Início
          <input type="date" value={campos.inicio} required onChange={e => setCampos({ ...campos, inicio: e.target.value })} />
        </label>
        <label className="field">Data de Fechamento
          <input type="date" value={campos.fechamento} min={campos.inicio || undefined} required
            onChange={e => setCampos({ ...campos, fechamento: e.target.value })} />
        </label>
      </fieldset>
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row">
        <button type="submit" className="btn btn-primary" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar período'}</button>
        <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => setCampos(undefined)}>Cancelar</button>
      </div>
    </form>}
  </section>;
}
