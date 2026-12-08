import { useState } from 'react';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';

export type CalendarioCronogramas = Record<string, string[]>;

export function CalendarioCronogramasFormulario() {
  const { dados, carregando, falha } = useCarga(() => api.get<CalendarioCronogramas>('/programacoes-manutencao/feriados'), true, 'Não foi possível carregar os feriados.');
  const [ano, setAno] = useState(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()));
  const [edicoes, setEdicoes] = useState<CalendarioCronogramas>({});
  const [data, setData] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const datas = edicoes[ano] ?? dados?.[ano] ?? [];
  const anoValido = /^\d{4}$/.test(ano) && Number(ano) >= 2000 && Number(ano) <= 2100;

  async function salvar() {
    setSalvando(true);
    setErro('');
    setMensagem('');
    try {
      const salvas = await api.patch<string[]>('/programacoes-manutencao/feriados', { ano: Number(ano), datas });
      setEdicoes((atual) => ({ ...atual, [ano]: salvas }));
      setMensagem(`Calendário de ${ano} salvo.`);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o calendário.');
    } finally { setSalvando(false); }
  }

  return <details className="equipamento-secao">
    <summary><strong>Feriados Nacionais e Municipais por Ano</strong></summary>
    {carregando && <p role="status">Carregando calendário…</p>}
    {(falha || erro) && <p role="alert">{falha || erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    <fieldset disabled={!dados || salvando}>
      <legend>Calendário de Joinville</legend>
      <div className="novo-equipamento-grade">
        <div className="field"><label htmlFor="feriados-ano">Ano</label>
          <input id="feriados-ano" type="number" min={2000} max={2100} value={ano} onChange={(e) => { setAno(e.target.value); setData(''); setMensagem(''); }} /></div>
        <div className="field"><label htmlFor="feriados-data">Data do Feriado</label>
          <input id="feriados-data" type="date" value={data} min={anoValido ? `${ano}-01-01` : undefined} max={anoValido ? `${ano}-12-31` : undefined}
            onChange={(e) => setData(e.target.value)} /></div>
      </div>
      <button type="button" className="btn btn-outline" disabled={!anoValido || !data.startsWith(`${ano}-`) || datas.includes(data)}
        onClick={() => { setEdicoes({ ...edicoes, [ano]: [...datas, data].sort() }); setData(''); }}>Adicionar Feriado</button>
      {datas.length ? <ul>{datas.map((dia) => <li key={dia}>{dia.split('-').reverse().join('/')} <button type="button" className="btn btn-link"
        aria-label={`Remover feriado de ${dia.split('-').reverse().join('/')}`}
        onClick={() => setEdicoes({ ...edicoes, [ano]: datas.filter((item) => item !== dia) })}>Remover</button></li>)}</ul>
        : <p>Nenhum feriado cadastrado neste ano.</p>}
      <div className="actions-row"><button type="button" className="btn btn-primary" disabled={!anoValido || !datas.length}
        onClick={() => void salvar()}>Salvar Calendário</button></div>
    </fieldset>
  </details>;
}
