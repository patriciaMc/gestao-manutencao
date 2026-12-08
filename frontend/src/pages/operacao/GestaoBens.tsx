import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useCarga } from '../../hooks/useCarga';
import { formatarData, formatarMoeda } from '../../utils/format';
import { pode } from '../../utils/permissoes';
import { ExportarRelatorio } from '../../components/ExportarRelatorio';
import { acessosOperacao } from './acesso';
import './Operacao.css';

type Controle = { vidaUtilMeses?: number; valorResidual?: string; inicioDepreciacao?: string;
  numeroEmenda?: string; autorEmenda?: string; processoSeiEmenda?: string };
type Bem = { id: string; tombamento: string; descricao: string; valorAquisicao: string | null; dataAquisicao: string | null;
  emendaParlamentar: boolean; unidade: { nome: string }; controle: Controle | null };
type Modulo = 'depreciacao' | 'emendas';

function depreciacao(bem: Bem, referencia: string) {
  const controle = bem.controle;
  if (!controle?.inicioDepreciacao || !controle.vidaUtilMeses || bem.valorAquisicao == null) return null;
  const base = Math.round(Number(bem.valorAquisicao) * 100);
  const residual = Math.round(Number(controle.valorResidual ?? 0) * 100);
  if (residual > base) return null;
  const inicio = new Date(controle.inicioDepreciacao);
  const fim = new Date(referencia + 'T00:00:00Z');
  const meses = (fim.getUTCFullYear() - inicio.getUTCFullYear()) * 12 + fim.getUTCMonth() - inicio.getUTCMonth()
    - Number(fim.getUTCDate() < inicio.getUTCDate());
  const acumulada = Math.round((base - residual) * Math.min(controle.vidaUtilMeses, Math.max(0, meses)) / controle.vidaUtilMeses);
  return { acumulada: acumulada / 100, liquido: (base - acumulada) / 100 };
}

export function GestaoBens({ modulo }: { modulo: Modulo }) {
  const { usuario } = useAuth();
  if (!acessosOperacao(usuario).gestaoBens) return <Navigate to="/" replace />;
  return <PainelBens key={modulo} modulo={modulo} editar={pode(usuario, 'INVENTARIO_GERENCIAR')} />;
}

function PainelBens({ modulo, editar }: { modulo: Modulo; editar: boolean }) {
  const emendas = modulo === 'emendas';
  const titulo = emendas ? 'Bens de Emenda Parlamentar' : 'Depreciação Patrimonial';
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [todos, setTodos] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [referencia, setReferencia] = useState(new Date().toISOString().slice(0, 10));
  const [aberto, setAberto] = useState<Bem>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const chave = `modulo=${modulo}&busca=${encodeURIComponent(termo)}&pagina=${pagina}${todos && emendas ? '&incluirTodos=1' : ''}`;
  const { dados, falha, carregando, recarregar } = useCarga(
    () => api.get<{ itens: Bem[]; mais: boolean }>('/gestao-bens?' + chave), true, 'Não foi possível consultar os bens.', chave,
  );

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!aberto) return;
    const campos = new FormData(evento.currentTarget);
    const texto = (nome: string) => String(campos.get(nome) ?? '').trim() || null;
    const dados = emendas ? { emendaParlamentar: campos.has('emendaParlamentar'),
      numeroEmenda: texto('numeroEmenda'), autorEmenda: texto('autorEmenda'), processoSeiEmenda: texto('processoSeiEmenda') }
      : { inicioDepreciacao: texto('inicio'), vidaUtilMeses: Number(campos.get('vidaUtilMeses')), valorResidual: Number(campos.get('valorResidual')) };
    setOcupado(true); setErro('');
    try {
      await api.patch(`/gestao-bens/${aberto.id}/${emendas ? 'emenda' : 'depreciacao'}`, dados);
      setAberto(undefined); recarregar();
    } catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.'); }
    finally { setOcupado(false); }
  }

  const exportacao = dados?.itens.map(bem => {
    const principais = [bem.tombamento, bem.descricao, bem.unidade.nome, bem.valorAquisicao == null ? null : Number(bem.valorAquisicao)];
    if (emendas) return [...principais, bem.controle?.numeroEmenda ?? null, bem.controle?.autorEmenda ?? null, bem.controle?.processoSeiEmenda ?? null];
    const estimativa = depreciacao(bem, referencia);
    return [...principais, estimativa?.acumulada ?? null, estimativa?.liquido ?? null];
  }) ?? [];

  return <section className="gestao-page operacao-page">
    <header className="page-header"><div><h2>{titulo}</h2>
      {!emendas && <p>Estimativa linear com valor residual e vida útil cadastrados por bem.</p>}</div>
      <ExportarRelatorio titulo={titulo} nome={modulo + '-patrimonio'} usarCsv desabilitado={!exportacao.length}
        colunas={['Patrimônio', 'Bem', 'Unidade', 'Aquisição', ...(emendas ? ['Emenda', 'Autoria', 'Processo SEI']
          : ['Depreciação Acumulada', 'Valor Líquido Estimado'])]} obterLinhas={() => exportacao} />
    </header>
    <section className="equipamento-secao">
      <form className="operacao-filtros operacao-filtro-patrimonio" onSubmit={e => { e.preventDefault(); setTermo(busca.trim()); setPagina(1); }}>
        <label className="field">Buscar Bem<input type="search" value={busca} onChange={e => setBusca(e.target.value)}
          placeholder={emendas ? 'Patrimônio, unidade ou emenda' : 'Patrimônio, item ou unidade'} /></label>
        {emendas ? <label className="field">Exibir<select value={todos ? 'todos' : 'emendas'} onChange={e => {
          setTodos(e.target.value === 'todos'); setPagina(1);
        }}><option value="emendas">Bens de Emenda</option><option value="todos">Todos os Bens</option></select></label>
          : <label className="field">Data de Referência<input type="date" required value={referencia}
            onChange={e => { if (e.target.value) setReferencia(e.target.value); }} /></label>}
        <button type="submit" className="btn btn-primary">Buscar</button>
      </form>
      {falha && <p role="alert">{falha}</p>}
      {carregando && <p role="status">Carregando bens…</p>}
      {dados?.itens.length === 0 && <p>Nenhum bem encontrado.</p>}
      {dados && dados.itens.length > 0 && <div className="operacao-tabela">
        <table className="table"><thead><tr><th>Patrimônio</th><th>Unidade</th><th>Aquisição</th>
          <th>{emendas ? 'Emenda' : 'Valor Líquido Estimado'}</th>{editar && <th>Ação</th>}</tr></thead>
          <tbody>{dados.itens.map(bem => {
            const estimativa = depreciacao(bem, referencia);
            return <tr key={bem.id}>
              <td><Link to={'/historico-do-bem/' + bem.id}>{bem.tombamento}</Link><small>{bem.descricao}</small></td>
              <td>{bem.unidade.nome}</td><td>{formatarMoeda(bem.valorAquisicao)}<small>{formatarData(bem.dataAquisicao)}</small></td>
              <td>{emendas ? bem.controle?.numeroEmenda || (bem.emendaParlamentar ? 'Número a Cadastrar' : 'Sem Emenda') :
                estimativa ? formatarMoeda(estimativa.liquido) : 'Cadastro Pendente'}
                {!emendas && estimativa && <small>Acumulada {formatarMoeda(estimativa.acumulada)}</small>}
                {emendas && bem.controle?.processoSeiEmenda && <small>SEI {bem.controle.processoSeiEmenda}</small>}</td>
              {editar && <td><button type="button" className="btn btn-outline" onClick={() => { setErro(''); setAberto(bem); }}>
                {emendas ? 'Editar Emenda' : 'Definir Depreciação'}
              </button></td>}
            </tr>;
          })}</tbody></table>
        </div>}
      {(pagina > 1 || dados?.mais) && <div className="actions-row">
        <button className="btn btn-outline" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina}</span><button className="btn btn-outline" disabled={!dados?.mais} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>}
    </section>
    {aberto && <section className="equipamento-secao">
      <h3>{aberto.tombamento} · {aberto.descricao}</h3>
      <form key={aberto.id} className="operacao-form" onSubmit={evento => void salvar(evento)}>
        {emendas ? <>
          <label><input type="checkbox" name="emendaParlamentar" defaultChecked={aberto.emendaParlamentar} /> Bem de Emenda Parlamentar</label>
          <div className="operacao-filtros">
            <label className="field">Número da Emenda<input name="numeroEmenda" maxLength={80} defaultValue={aberto.controle?.numeroEmenda} /></label>
            <label className="field">Autoria<input name="autorEmenda" maxLength={160} defaultValue={aberto.controle?.autorEmenda} /></label>
            <label className="field">Processo SEI<input name="processoSeiEmenda" maxLength={80} defaultValue={aberto.controle?.processoSeiEmenda} /></label>
          </div>
        </> : <div className="operacao-filtros">
          <label className="field">Início da Depreciação<input name="inicio" type="date" required
            defaultValue={(aberto.controle?.inicioDepreciacao ?? aberto.dataAquisicao)?.slice(0, 10)} /></label>
          <label className="field">Vida Útil em Meses<input name="vidaUtilMeses" type="number" min={1} max={1200} required defaultValue={aberto.controle?.vidaUtilMeses} /></label>
          <label className="field">Valor Residual (R$)<input name="valorResidual" type="number" min={0} step=".01" required defaultValue={aberto.controle?.valorResidual ?? '0'} /></label>
        </div>}
        {erro && <p role="alert">{erro}</p>}
        <div className="actions-row"><button type="button" className="btn btn-outline" onClick={() => setAberto(undefined)}>Cancelar</button>
          <button className="btn btn-primary" disabled={ocupado}>Salvar</button></div>
      </form>
    </section>}
  </section>;
}
