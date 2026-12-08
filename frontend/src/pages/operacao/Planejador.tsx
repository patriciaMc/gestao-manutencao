import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { formatarData } from '../../utils/format';
import './Operacao.css';

const COLUNAS = { A_FAZER: 'A Fazer', EM_ANDAMENTO: 'Em Andamento', CONCLUIDA: 'Concluídas' } as const;
type Estado = keyof typeof COLUNAS;
type Tarefa = { id: string; titulo: string; descricao: string | null; prazo: string | null; estado: Estado };
const inicial = { titulo: '', descricao: '', prazo: '' };

export function Planejador() {
  const { dados, falha, carregando, recarregar } = useCarga(() => api.get<Tarefa[]>('/planejador'), true, 'Não foi possível carregar as tarefas.');
  const [form, setForm] = useState(inicial);
  const [id, setId] = useState<string>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function executar(acao: () => Promise<unknown>) {
    setErro('');
    setOcupado(true);
    try { await acao(); recarregar(); }
    catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível atualizar a tarefa.'); }
    finally { setOcupado(false); }
  }

  function salvar(evento: FormEvent) {
    evento.preventDefault();
    void executar(async () => {
      const dados = { ...form, descricao: form.descricao || null, prazo: form.prazo || null };
      if (id) await api.patch('/planejador/' + id, dados);
      else await api.post('/planejador', dados);
      setId(undefined);
      setForm(inicial);
    });
  }

  return <section className="gestao-page operacao-page" aria-labelledby="planejador-titulo">
    <header className="page-header"><h2 id="planejador-titulo">Meu Planejador</h2></header>
    <section className="equipamento-secao">
      <h3>{id ? 'Editar Tarefa' : 'Nova Tarefa'}</h3>
      <form className="operacao-form" onSubmit={salvar}>
        <div className="operacao-filtros">
          <label className="field">Tarefa<input required maxLength={150} value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} /></label>
          <label className="field">Prazo<input type="date" value={form.prazo} onChange={e => setForm({ ...form, prazo: e.target.value })} /></label>
        </div>
        <label className="field">Anotação<textarea rows={2} maxLength={1200} value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} /></label>
        <div className="actions-row">
          {id && <button type="button" className="btn btn-outline" onClick={() => { setId(undefined); setForm(inicial); }}>Cancelar</button>}
          <button className="btn btn-primary" disabled={ocupado || !form.titulo.trim()}>{id ? 'Salvar Alterações' : 'Adicionar Tarefa'}</button>
        </div>
      </form>
    </section>
    {(erro || falha) && <p role="alert">{erro || falha}</p>}
    {carregando && <p role="status">Carregando tarefas…</p>}
    <div className="operacao-grade">
      {(Object.keys(COLUNAS) as Estado[]).map(estado => <section className="equipamento-secao" key={estado}>
        <h3>{COLUNAS[estado]}</h3>
        <ul className="operacao-lista">
          {(dados ?? []).filter(t => t.estado === estado).map(t => <li key={t.id} className="operacao-tarefa">
            <strong>{t.titulo}</strong>
            {t.prazo && <small>Prazo {formatarData(t.prazo)}</small>}
            {t.descricao && <p>{t.descricao}</p>}
            <label className="field">Situação<select value={t.estado} disabled={ocupado} onChange={e => {
              const estado = e.target.value;
              void executar(() => api.patch('/planejador/' + t.id, { estado }));
            }}>{Object.entries(COLUNAS).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}</select></label>
            <div className="actions-row">
              <button type="button" className="btn btn-outline" onClick={() => {
                setId(t.id); setForm({ titulo: t.titulo, descricao: t.descricao ?? '', prazo: t.prazo?.slice(0, 10) ?? '' });
              }}>Editar</button>
              <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => {
                if (window.confirm('Excluir esta tarefa do seu planejador?')) void executar(() => api.delete('/planejador/' + t.id));
              }}>Excluir</button>
            </div>
          </li>)}
        </ul>
        {dados && !dados.some(t => t.estado === estado) && <p>Nenhuma tarefa nesta situação.</p>}
      </section>)}
    </div>
  </section>;
}
