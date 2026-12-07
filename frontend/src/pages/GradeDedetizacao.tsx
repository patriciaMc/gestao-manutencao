import { PrestadorCronograma, usePrestadoresCronograma } from './PrestadorCronograma';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { ExportarRelatorio } from '../components/ExportarRelatorio';
import type { Unidade } from '../types';

export const TITULO_DEDETIZACAO = 'Dedetização';
const rota = '/programacoes/preventivas?modalidade=CIVIL&titulo=' + encodeURIComponent(TITULO_DEDETIZACAO);
const periodos = ['Manhã', 'Tarde', 'Dia inteiro'];
const acoes = ['Dedetização', 'Desratização', 'Descupinização', 'Controle integrado', 'Outro'];
type Linha = {
  id: string; unidadeId: string; acao: string; data: string; periodo: string; feito: boolean;
  reforco: boolean; dataReforco: string; periodoReforco: string; reforcoFeito: boolean;
  prestadorId?: string; prestadoresPrevistos?: string[]; salva?: boolean; legado?: boolean;
};
type Registro = { id: string; concluidaEm?: string; prestadoresPrevistos?: string[]; unidade: { id: string }; dataPrevista: string; observacoes?: string };
const novaLinha = (unidadeId: string): Linha => ({
  id: crypto.randomUUID(), unidadeId, acao: 'Dedetização', data: '', periodo: '', feito: false,
  reforco: false, dataReforco: '', periodoReforco: '', reforcoFeito: false,
});

function linhaSalva(item: Registro): Linha {
  const campos = new Map(item.observacoes?.split('\n').map((linha) => linha.split(': ', 2) as [string, string]));
  return {
    id: item.id, prestadoresPrevistos: item.prestadoresPrevistos, unidadeId: item.unidade.id, data: item.dataPrevista.slice(0, 10),
    acao: campos.get('Ação') ?? TITULO_DEDETIZACAO, periodo: campos.get('Período') ?? '',
    feito: campos.has('Executada') ? campos.get('Executada') === 'Sim' : Boolean(item.concluidaEm), reforco: campos.get('Reforço necessário') === 'Sim',
    dataReforco: campos.get('Data do reforço') ?? '', periodoReforco: campos.get('Período do reforço') ?? '',
    reforcoFeito: campos.get('Reforço executado') === 'Sim', salva: true, legado: !campos.has('Executada'),
  };
}

export function GradeDedetizacao({ unidades }: { unidades: Unidade[] }) {
  const prestadores = usePrestadoresCronograma();
  const ativas = unidades.filter(({ ativo }) => ativo !== false);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [salvas, setSalvas] = useState<Linha[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [gravando, setGravando] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  useEffect(() => {
    let ativo = true;
    async function carregar() {
      const filtros = new URLSearchParams({ tipo: 'PREVENTIVA', modalidade: 'CIVIL', titulo: TITULO_DEDETIZACAO, situacao: 'validas' });
      const registros: Linha[] = [];
      for (let pagina = 1; ativo; pagina++) {
        filtros.set('pagina', String(pagina));
        const dados = await api.get<{ itens: Registro[]; total: number; porPagina: number }>(`/programacoes-manutencao?${filtros}`);
        registros.push(...dados.itens.map(linhaSalva));
        if (pagina * dados.porPagina >= dados.total) break;
      }
      if (ativo) {
        setSalvas(registros);
        setLinhas([...registros, ...unidades.filter((u) => u.ativo !== false && !registros.some((r) => r.unidadeId === u.id))
          .map((u) => novaLinha(u.id))]);
      }
    }
    carregar().catch(() => { if (ativo) setErro('Não foi possível carregar as programações.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [unidades]);

  function editar(id: string, dados: Partial<Linha>) {
    setMensagem('');
    setLinhas((atual) => atual.map((linha) => linha.id === id ? { ...linha, ...dados } : linha));
  }

  async function salvar(linha: Linha) {
    setErro('');
    setMensagem('');
    setGravando(linha.id);
    try {
      const { id, unidadeId, acao, data, periodo, feito, reforco, dataReforco, periodoReforco, reforcoFeito } = linha;
      const registro = await api.post<Registro>('/programacoes-manutencao/dedetizacao', {
        id, unidadeId, acao, data, periodo, feito, prestadorId: linha.prestadorId === '' ? null : linha.prestadorId, reforco: reforco ? {
          data: dataReforco || undefined, periodo: periodoReforco || undefined, feito: reforcoFeito,
        } : undefined,
      });
      editar(id, { salva: true, prestadorId: undefined, prestadoresPrevistos: registro.prestadoresPrevistos });
      setSalvas((atual) => [...atual.filter((registro) => registro.id !== id), linha]);
      setMensagem('Programação salva.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a programação.');
    } finally {
      setGravando('');
    }
  }

  const nomeUnidade = (id: string) => unidades.find((u) => u.id === id)?.nome ?? 'Unidade';
  const registrosPdf = [...salvas].sort((a, b) => a.data.localeCompare(b.data));
  return <div className="rocada-pagina">
    <header className="page-header">
      <h2>Dedetização</h2>
      <div className="cronograma-cabecalho-acoes">
        <Link to={rota} className="btn btn-outline">Ver Programações</Link>
        <ExportarRelatorio titulo="Calendário de Dedetização" nome="calendario-dedetizacao" somentePdf
          rotuloPdf="Gerar Calendário em PDF" desabilitado={!registrosPdf.length}
          colunas={['Unidade', 'Ação', 'Data', 'Período', 'Executada', 'Reforço']}
          obterLinhas={() => registrosPdf.map((linha) => [nomeUnidade(linha.unidadeId), linha.acao, linha.data.split('-').reverse().join('/'),
            linha.periodo, linha.feito ? 'Sim' : linha.legado ? 'Não informado' : 'Não',
            linha.reforco ? [linha.dataReforco.split('-').reverse().join('/'), linha.periodoReforco, linha.reforcoFeito ? 'Executado' : 'Pendente'].filter(Boolean).join(' · ') : '—'])} />
      </div>
    </header>
    <section className="equipamento-secao rocada-planilha-painel" aria-label="Planilha de Dedetização">
      <div className="rocada-planilha-ferramentas">
        <label className="field">Buscar Unidade<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <button type="button" className="btn btn-outline" disabled={carregando || !!gravando || !ativas.length}
          onClick={() => { setBusca(''); setLinhas((atual) => [...atual, novaLinha('')]); }}>Adicionar Linha</button>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {mensagem && <p role="status">{mensagem}</p>}
      {carregando && <p role="status">Carregando programações…</p>}
      <fieldset className="rocada-planilha dedetizacao-planilha" disabled={!!gravando}>
        <div className="rocada-planilha-rolagem"><table>
          <thead><tr>{['Unidade', 'Ação', 'Data', 'Período', 'Foi Feito?', 'Reforço', 'Prestador', 'Ações'].map((texto) => <th key={texto} scope="col">{texto}</th>)}</tr></thead>
          <tbody>{linhas.filter((linha) => nomeUnidade(linha.unidadeId).toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))).map((linha) => {
            const { id } = linha;
            const nome = nomeUnidade(linha.unidadeId);
            return <tr key={id}>
              <td>{linha.salva ? nome : <select aria-label="Unidade da linha" value={linha.unidadeId} onChange={(e) => editar(id, { unidadeId: e.target.value })}>
                <option value="">Selecione</option>{ativas.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>}</td>
              {linha.legado ? <><td>{linha.acao}</td><td>{linha.data.split('-').reverse().join('/')}</td><td colSpan={3}>Registro anterior</td><td>{linha.prestadoresPrevistos?.join(', ') || '—'}</td>
                <td><Link to={rota + '&programacaoId=' + encodeURIComponent(id)}>Gerenciar</Link></td></> : <>
                <td><select aria-label={`Ação de ${nome}`} value={linha.acao} onChange={(e) => editar(id, { acao: e.target.value })}>
                  {acoes.map((acao) => <option key={acao}>{acao}</option>)}</select></td>
                <td><input aria-label={`Data de ${nome}`} type="date" value={linha.data} onChange={(e) => editar(id, { data: e.target.value })} /></td>
                <td><select aria-label={`Período de ${nome}`} value={linha.periodo} onChange={(e) => editar(id, { periodo: e.target.value })}>
                  <option value="">Selecione</option>{periodos.map((periodo) => <option key={periodo}>{periodo}</option>)}</select></td>
                <td><label className="checkbox-linha"><input type="checkbox" checked={linha.feito} onChange={(e) => editar(id, e.target.checked ? { feito: true } : { feito: false, reforcoFeito: false })} /> Executada</label></td>
                <td><label className="checkbox-linha"><input type="checkbox" checked={linha.reforco} onChange={(e) => editar(id, e.target.checked
                  ? { reforco: true } : { reforco: false, dataReforco: '', periodoReforco: '', reforcoFeito: false })} /> Necessário</label>
                  {linha.reforco && <div className="dedetizacao-reforco">
                    <label>Data do Reforço<input type="date" min={linha.data || undefined} value={linha.dataReforco} onChange={(e) => editar(id, { dataReforco: e.target.value })} /></label>
                    <label>Período do Reforço<select value={linha.periodoReforco} onChange={(e) => editar(id, { periodoReforco: e.target.value })}>
                      <option value="">Selecione</option>{periodos.map((periodo) => <option key={periodo}>{periodo}</option>)}</select></label>
                    <label className="checkbox-linha"><input type="checkbox" checked={linha.reforcoFeito} disabled={!linha.feito || !linha.dataReforco || !linha.periodoReforco}
                      onChange={(e) => editar(id, { reforcoFeito: e.target.checked })} /> Executado</label>
                  </div>}</td>
                <td><PrestadorCronograma catalogo={prestadores} nome={nome} valor={linha.prestadorId ??
                  prestadores.dados?.find((p) => linha.prestadoresPrevistos?.includes(p.nome))?.id ?? ''}
                  aoSelecionar={(prestadorId) => editar(id, { prestadorId })} />
                  {linha.prestadorId === undefined && !!linha.prestadoresPrevistos?.length && <small>{linha.prestadoresPrevistos.join(', ')}</small>}
                </td>
                <td><button type="button" className="btn btn-primary" disabled={!linha.unidadeId || !linha.data || !linha.periodo ||
                  (linha.reforco && (Boolean(linha.dataReforco) !== Boolean(linha.periodoReforco) || Boolean(linha.dataReforco && linha.dataReforco < linha.data) ||
                    (linha.reforcoFeito && (!linha.feito || !linha.dataReforco))))}
                  onClick={() => void salvar(linha)}>{gravando === id ? 'Salvando…' : 'Salvar'}</button>
                  {!linha.salva && <button type="button" className="btn btn-outline" onClick={() => setLinhas((atual) => atual.filter((l) => l.id !== id))}>Remover</button>}</td>
              </>}
            </tr>;
          })}</tbody>
        </table></div>
      </fieldset>
    </section>
  </div>;
}
