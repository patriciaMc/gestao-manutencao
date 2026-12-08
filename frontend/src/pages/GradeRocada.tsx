import { PrestadorCronograma, usePrestadoresCronograma } from './PrestadorCronograma';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { StatusPill } from '../components/StatusPill';
import { ExportarRelatorio } from '../components/ExportarRelatorio';
import type { Unidade } from '../types';
import { periodosCronograma } from './configuracoes/RegrasCronogramaUnidade';

export const TITULO_ROCADA = 'Roçada e áreas externas';
export const TITULO_CALHAS = 'Calhas e drenagem';
const grades = {
  ROÇADA: { titulo: TITULO_ROCADA, cabecalho: 'Roçada e Áreas Externas', planilha: 'Planilha de Roçada', rota: 'rocada', medida: 'm²' },
  CALHAS: { titulo: TITULO_CALHAS, cabecalho: 'Calhas e Drenagem', planilha: 'Planilha de Calhas e Drenagem', rota: 'calhas', medida: 'm' },
} as const;
const periodos = { MANHA: periodosCronograma.MANHA, TARDE: periodosCronograma.TARDE, INTEGRAL: periodosCronograma.INTEGRAL };
type Periodo = keyof typeof periodos;
const situacoes = { PROGRAMADA: 'Programada', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada' } as const;
type Situacao = keyof typeof situacoes;
type Linha = { id: string; unidadeId: string; metragem: string; data: string; periodo: Periodo | ''; situacao: Situacao; prestadorId?: string; prestadoresPrevistos?: string[]; salva?: boolean; programacaoId?: string };
const novaLinha = (unidadeId = ''): Linha => ({ id: crypto.randomUUID(), unidadeId, metragem: '', data: '', periodo: '', situacao: 'PROGRAMADA' });

export function GradeRocada({ unidades, categoria = 'ROÇADA' }: { unidades: Unidade[]; categoria?: keyof typeof grades }) {
  const prestadores = usePrestadoresCronograma();
  const grade = grades[categoria];
  const calhas = categoria === 'CALHAS';
  const colunaMetragem = `Metragem (${grade.medida})`;
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const ativas = unidades.filter(({ ativo }) => ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const agendadas = linhas.flatMap((linha) => {
    const unidade = ativas.find(({ id }) => id === linha.unidadeId);
    return unidade && linha.data && Number(linha.metragem) > 0 && linha.periodo
      ? [{ id: linha.id, unidade, data: linha.data, metragem: Number(linha.metragem), periodo: linha.periodo, situacao: linha.situacao, prestadorId: linha.prestadorId, salva: linha.salva }]
      : [];
  });
  const pendentes = agendadas.filter(({ salva }) => !salva);
  const incompletas = linhas.some((linha) => !linha.salva && (linha.data || linha.periodo || linha.metragem) &&
    (!linha.unidadeId || !linha.data || !linha.periodo || !(Number(linha.metragem) > 0)));
  const rota = '/programacoes/preventivas?' + new URLSearchParams({ modalidade: 'CIVIL', titulo: grade.titulo });

  useEffect(() => {
    let ativa = true;
    async function carregar() {
      const filtros = new URLSearchParams({ modalidade: 'CIVIL', tipo: 'PREVENTIVA', titulo: grade.titulo, ordem: 'desc', situacao: 'todas' });
      const encontrados: Linha[] = [];
      for (let pagina = 1; ativa; pagina++) {
        filtros.set('pagina', String(pagina));
        const { itens, total, porPagina } = await api.get<{
          itens: { id: string; unidade: { id?: string }; dataPrevista: string; observacoes?: string; concluidaEm?: string; canceladaEm?: string; prestadoresPrevistos?: string[] }[]; total: number; porPagina: number;
        }>(`/programacoes-manutencao?${filtros}`);
        for (const item of itens) {
          const id = item.unidade.id;
          if (!id) continue;
          const metragem = item.observacoes?.match(/^Metragem: ([\d.,]+) (?:m²|m)$/m)?.[1]?.replace(/\./g, '').replace(',', '.');
          const periodo = Object.entries(periodos).find(([, nome]) => item.observacoes?.includes(`Período: ${nome}`))?.[0] as Periodo | undefined;
          encontrados.push({ id: item.id, programacaoId: item.id, unidadeId: id, data: item.dataPrevista.slice(0, 10), metragem: metragem ?? '', periodo: periodo ?? '', prestadoresPrevistos: item.prestadoresPrevistos, situacao: item.canceladaEm ? 'CANCELADA' : item.concluidaEm ? 'CONCLUIDA' : 'PROGRAMADA', salva: true });
        }
        if (pagina * porPagina >= total) break;
      }
      if (ativa) setLinhas([
        ...encontrados,
        ...(!calhas ? unidades.filter((unidade) => unidade.ativo !== false && !encontrados.some((linha) => linha.unidadeId === unidade.id))
          .map(({ id }) => novaLinha(id)) : []),
      ]);
    }
    carregar()
      .catch(() => { if (ativa) setErro('Não foi possível carregar as programações salvas.'); })
      .finally(() => { if (ativa) setCarregando(false); });
    return () => { ativa = false; };
  }, [unidades, grade, calhas]);

  function editar(id: string, valores: Partial<Linha>) {
    setLinhas((atuais) => atuais.map((linha) => linha.id === id ? { ...linha, ...valores } : linha));
    setErro('');
    setMensagem('');
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (gravando || incompletas || !pendentes.length) return;
    setGravando(true);
    setErro('');
    try {
      const salvas = await api.post<{ id: string; unidade: { id: string }; dataPrevista: string; prestadoresPrevistos?: string[] }[]>(`/programacoes-manutencao/${grade.rota}/lote`, { itens: pendentes.map(({ unidade, data, metragem, periodo, situacao, prestadorId }) =>
        ({ unidadeId: unidade.id, data, metragem, periodo, situacao, prestadorId: prestadorId || undefined })) });
      const ids = new Set(pendentes.map(({ id }) => id));
      setLinhas((atuais) => atuais.map((linha) => {
        if (!ids.has(linha.id)) return linha;
        const registro = salvas.find((item) => item.unidade.id === linha.unidadeId && item.dataPrevista.slice(0, 10) === linha.data);
        return { ...linha, salva: true, prestadoresPrevistos: registro?.prestadoresPrevistos, programacaoId: registro?.id };
      }));
      setMensagem(pendentes.length === 1 ? 'Programação salva.' : `${pendentes.length} programações salvas.`);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as programações.');
    } finally {
      setGravando(false);
    }
  }

  return <div className="rocada-pagina">
    <header className="page-header">
      <h2 id="titulo-programacao">{grade.cabecalho}</h2>
      <div className="cronograma-cabecalho-acoes">
        <Link className="btn btn-outline" to={rota}>Ver Programações</Link>
        <ExportarRelatorio titulo={`Calendário de ${grade.cabecalho}`} nome={`calendario-${grade.rota}`} somentePdf
          rotuloPdf="Gerar Calendário em PDF" desabilitado={!agendadas.length}
          colunas={['Data Prevista', 'Unidade', colunaMetragem, 'Período', 'Situação']}
          obterLinhas={() => [...agendadas].sort((a, b) => a.data.localeCompare(b.data)).map(({ data, unidade, metragem, periodo, situacao }) =>
            [data.split('-').reverse().join('/'), unidade.nome, metragem, periodos[periodo], situacoes[situacao]])} />
        <button className="btn btn-primary" type="submit" form="form-grade-rocada"
          disabled={gravando || incompletas || !pendentes.length}>{gravando ? 'Salvando…' : 'Salvar Programações'}</button>
      </div>
    </header>
    <form id="form-grade-rocada" onSubmit={(e) => void salvar(e)} className="equipamento-secao rocada-planilha-painel">
      <div className="rocada-planilha-ferramentas">
        <h3 id="rocada-planilha-titulo">{grade.planilha}</h3>
        <div className="rocada-planilha-controles">
          <label className="field">Buscar Unidade
            <input type="search" placeholder="Nome da unidade" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
          <button className="btn btn-outline" type="button" disabled={carregando || gravando} onClick={() => {
            setBusca('');
            setLinhas((atuais) => [...atuais, novaLinha()]);
          }}>{calhas ? 'Adicionar Unidade' : 'Adicionar Linha'}</button>
        </div>
      </div>
      {carregando && <p role="status">Carregando programações…</p>}
      {calhas && !carregando && !erro && !linhas.length && <p>Use Adicionar Unidade para incluir a primeira programação.</p>}
      {erro && <p role="alert">{erro}</p>}
      {mensagem && <p role="status">{mensagem}</p>}
      {incompletas && <p role="status">Preencha unidade, metragem, data e período nas linhas em edição.</p>}
      <fieldset disabled={carregando || gravando} className="rocada-planilha" aria-labelledby="rocada-planilha-titulo">
        <div className="rocada-planilha-rolagem">
          <table>
            <thead><tr><th scope="col">Unidade</th><th scope="col">{colunaMetragem}</th>
              <th scope="col">Data Prevista</th><th scope="col">Período</th><th scope="col">Situação</th><th scope="col">Prestador</th><th scope="col">Ações</th></tr></thead>
            <tbody>{linhas.filter((linha) => {
              const nome = unidades.find(({ id }) => id === linha.unidadeId)?.nome;
              return !busca.trim() || nome?.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'));
            }).map((linha) => {
              const nome = unidades.find(({ id }) => id === linha.unidadeId)?.nome ?? 'nova linha';
              return <tr key={linha.id}>
                <td>{linha.salva ? nome : <select aria-label="Unidade da linha" value={linha.unidadeId}
                  onChange={(e) => editar(linha.id, { unidadeId: e.target.value })}>
                  <option value="">Selecione a Unidade</option>
                  {ativas.map(({ id, nome: unidade }) => <option key={id} value={id}>{unidade}</option>)}
                </select>}</td>
                <td><input aria-label={`Metragem de ${nome}`} type="number" step="0.01" min="0.01" max="1000000" readOnly={linha.salva}
                  value={linha.metragem} onChange={(e) => editar(linha.id, { metragem: e.target.value })} /></td>
                <td><input aria-label={`Data prevista de ${nome}`} type="date" readOnly={linha.salva}
                  value={linha.data} onChange={(e) => editar(linha.id, { data: e.target.value })} /></td>
                <td>{linha.salva ? (linha.periodo ? periodos[linha.periodo] : '—') : <select aria-label={`Período de ${nome}`} value={linha.periodo}
                  onChange={(e) => editar(linha.id, { periodo: e.target.value as Linha['periodo'] })}>
                  <option value="">Selecione</option>
                  {Object.entries(periodos).map(([id, periodo]) => <option value={id} key={id}>{periodo}</option>)}
                </select>}</td>
                <td>{linha.salva ? <StatusPill valor={linha.situacao}>{situacoes[linha.situacao]}</StatusPill>
                  : <select aria-label={`Situação de ${nome}`} value={linha.situacao}
                    onChange={(evento) => editar(linha.id, { situacao: evento.target.value === 'CONCLUIDA' ? 'CONCLUIDA' : 'PROGRAMADA' })}>
                    <option value="PROGRAMADA">Programada</option>
                    <option value="CONCLUIDA">Concluída</option>
                  </select>}</td>
                <td>{linha.salva ? linha.prestadoresPrevistos?.join(', ') || '—'
                  : <PrestadorCronograma catalogo={prestadores} nome={nome} valor={linha.prestadorId ?? ''}
                    aoSelecionar={(prestadorId) => editar(linha.id, { prestadorId })} />}</td>
                <td>{linha.programacaoId ? <Link className="btn btn-outline" to={rota + '&programacaoId=' + encodeURIComponent(linha.programacaoId)}>Gerenciar</Link>
                  : !linha.salva && <button type="button" className="btn btn-outline" aria-label={`Remover linha de ${nome}`}
                  onClick={() => setLinhas((atuais) => atuais.filter(({ id }) => id !== linha.id))}>Remover</button>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </fieldset>
    </form>
  </div>;
}
