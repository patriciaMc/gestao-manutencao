import { NumeroChamado } from '../components/NumeroChamado';
import { PrestadorCronograma, usePrestadoresCronograma } from './PrestadorCronograma';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { codigoManutencao } from '../utils/format';
import { pode } from '../utils/permissoes';
import { useAuth } from '../auth/AuthContext';
import type { Unidade } from '../types';
import { periodosCronograma } from './configuracoes/RegrasCronogramaUnidade';
import { useCarga } from '../hooks/useCarga';
import { proximoDiaPermitido, seisMesesDepois } from '../utils/datasReservatorios';
import type { CalendarioCronogramas } from './configuracoes/CalendarioCronogramas';

const colunas = ['Unidade', 'Data da limpeza', 'Período da limpeza', 'Nº do chamado', 'Laudo', 'Anotação da limpeza', 'Coluna auxiliar', 'Próxima data', 'Próximo período', 'Anotação do agendamento'];
const colunasVisiveis = [0, 1, 2, 3, 7, 8];
const colunasCompactasAntigas = [0, 1, 2, 3, 4, 7, 8];
const hojeEmJoinville = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const regrasReservatorios = (unidade?: Unidade) => unidade?.regrasPorCronograma?.RESERVATORIOS ?? unidade?.regrasCronograma;

export function GradeLimpezaReservatorios({ unidades }: { unidades: Unidade[] }) {
  const prestadores = usePrestadoresCronograma();
  const [prestadorPorLinha, setPrestadorPorLinha] = useState<Record<string, string>>({});
  const { dados: calendario, carregando: carregandoFeriados, falha: erroFeriados, recarregar } = useCarga(
    () => api.get<CalendarioCronogramas>('/programacoes-manutencao/feriados'), true, 'Não foi possível carregar os feriados.');
  useEffect(() => {
    window.addEventListener('focus', recarregar);
    return () => window.removeEventListener('focus', recarregar);
  }, [recarregar]);
  const { usuario } = useAuth();
  const chave = `sgp-limpeza-rascunho-${usuario?.id}`;
  const chaveFechadas = `${chave}-fechadas`;
  const [fechadas, setFechadas] = useState<string[]>(() => {
    try {
      const salvo: unknown = JSON.parse(sessionStorage.getItem(chaveFechadas) ?? '[]');
      return Array.isArray(salvo) ? salvo.filter((item): item is string => typeof item === 'string') : [];
    } catch { return []; }
  });
  const [linhas, setLinhas] = useState<string[][]>(() => {
    const iniciais = unidades.map((unidade) => {
      const periodo = regrasReservatorios(unidade)?.periodo;
      return colunas.map((_, indice) => indice === 0 ? unidade.nome : indice === 8 && periodo && periodo !== 'LIVRE' ? periodosCronograma[periodo] : '');
    });
    try {
      const salvo: unknown = JSON.parse(sessionStorage.getItem(chave) ?? 'null');
      return Array.isArray(salvo) ? salvo.filter((linha): linha is string[] =>
        Array.isArray(linha) && linha.length === colunas.length && linha.every((campo) => typeof campo === 'string')) : iniciais;
    } catch { return iniciais; }
  });
  const [salvas, setSalvas] = useState(linhas);
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState(false);
  const [historico, setHistorico] = useState<string>();
  const [historicoSistema, setHistoricoSistema] = useState<Array<{ id: string; dataPrevista: string; observacoes?: string; prestadoresPrevistos?: string[]; chamadoPreventiva?: { id: string; numero: number } }>>([]);
  const [estadoHistorico, setEstadoHistorico] = useState('');
  const [chamados, setChamados] = useState<Record<string, { id: string; numero: number }>>(() => {
    try { return JSON.parse(sessionStorage.getItem(`${chave}-chamados`) ?? '{}') ?? {}; } catch { return {}; }
  });
  const [carregando, setCarregando] = useState(false);
  const visiveis = linhas.map((campos, indice) => ({ campos, indice })).filter(({ campos }) =>
    campos[0].toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR')));
  const unidadesPorNome = new Map(unidades.map((unidade) => [normalizar(unidade.nome), unidade]));
  const unidadeHistoricoId = historico ? unidadesPorNome.get(historico)?.id : undefined;
  useEffect(() => {
    if (!unidadeHistoricoId) return;
    let atual = true;
    setEstadoHistorico('Carregando histórico…');
    setHistoricoSistema([]);
    api.get<{ itens: typeof historicoSistema }>(`/programacoes-manutencao?tipo=PREVENTIVA&modalidade=CIVIL&situacao=todas&unidadeId=${encodeURIComponent(unidadeHistoricoId)}`)
      .then(({ itens }) => { if (atual) { setHistoricoSistema(itens); setEstadoHistorico(''); } })
      .catch(() => { if (atual) setEstadoHistorico('Não foi possível consultar as programações.'); });
    return () => { atual = false; };
  }, [unidadeHistoricoId]);
  const dataIso = (valor: string) => valor.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
  const chaveLinha = (campos: string[]) => `${normalizar(campos[0])}|${dataIso(campos[7])}`;
  const elegivel = (campos: string[]) => campos[7] && !fechadas.includes(chaveLinha(campos)) && !chamados[chaveLinha(campos)];

  function sugerirDatas() {
    if (!calendario) return;
    const hoje = hojeEmJoinville();
    let sugeridas = 0;
    const atualizadas = linhas.map((campos) => {
      if (!campos[1] || campos[7]) return campos;
      const base = seisMesesDepois(dataIso(campos[1]));
      const regras = regrasReservatorios(unidadesPorNome.get(normalizar(campos[0])));
      if (!base || !regras) return campos;
      const proxima = proximoDiaPermitido(base < hoje ? hoje : base, regras.dias, calendario);
      if (!proxima) return campos;
      const alterada = [...campos];
      alterada[7] = proxima;
      if (regras.periodo !== 'LIVRE') alterada[8] = periodosCronograma[regras.periodo];
      sugeridas++;
      return alterada;
    });
    setErro('');
    if (sugeridas) setLinhas(atualizadas);
    setStatus(sugeridas ? `${sugeridas} data(s) sugerida(s).` : 'Nenhuma data sugerida. Confira o histórico, as regras e o calendário das unidades.');
  }


  function alternarUnidadeFechada(campos: string[]) {
    const id = chaveLinha(campos);
    const novas = fechadas.includes(id) ? fechadas.filter((item) => item !== id) : [...fechadas, id];
    try {
      sessionStorage.setItem(chaveFechadas, JSON.stringify(novas));
      setFechadas(novas);
    } catch { setErro('Não foi possível guardar a situação da unidade nesta sessão.'); }
  }

  async function gerarChamados() {
    const agendadas = linhas.filter(elegivel);
    const invalida = agendadas.find((campos) => conferir(campos));
    setErro('');
    if (invalida) { setErro(`${invalida[0]}: ${conferir(invalida)}.`); return; }
    if (!agendadas.length || !window.confirm(`Gerar chamados e solicitar ciência pelo chat para ${agendadas.length} agendamento(s)?`)) return;
    const periodos: Record<string, string> = { manha: 'MANHA', matutino: 'MANHA', tarde: 'TARDE', vespertino: 'TARDE', 'dia inteiro': 'INTEGRAL', integral: 'INTEGRAL' };
    const itens = agendadas.map((campos) => ({
      unidadeId: unidadesPorNome.get(normalizar(campos[0]))!.id, data: dataIso(campos[7]),
      periodo: periodos[normalizar(campos[8])], prestadorId: prestadorPorLinha[normalizar(campos[0])] || undefined, glpi: campos[3], anotacao: campos[9],
    }));
    if (itens.some((item) => !item.periodo)) { setErro('Informe o período dos agendamentos.'); return; }
    setGerando(true);
    try {
      const resultado = await api.post<Array<{ unidadeId: string; id: string; numero: number }>>('/programacoes-manutencao/reservatorios/lote', { itens });
      const novos = { ...chamados };
      for (const chamado of resultado) {
        const campos = agendadas.find((linha) => unidadesPorNome.get(normalizar(linha[0]))?.id === chamado.unidadeId);
        if (campos) novos[chaveLinha(campos)] = chamado;
      }
      setChamados(novos);
      salvarRascunho();
      sessionStorage.setItem(`${chave}-chamados`, JSON.stringify(novos));
      setStatus('Chamados vinculados. A solicitação de ciência fica na conversa de cada unidade.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível gerar os chamados.');
    } finally { setGerando(false); }
  }

  function conferir(campos: string[]) {
    if (!campos[7]) return '';
    const data = dataIso(campos[7]);
    const dia = new Date(`${data}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !Number.isFinite(+dia) || dia.toISOString().slice(0, 10) !== data) return 'Data inválida';
    const ano = data.slice(0, 4);
    if (!calendario?.[ano]?.length) return 'Calendário deste ano ainda não conferido';
    if (calendario[ano].includes(data)) return 'Feriado em Joinville';
    if (data < hojeEmJoinville()) return 'A data prevista já passou';
    const unidade = unidadesPorNome.get(normalizar(campos[0]));
    if (!unidade) return 'Selecione uma unidade cadastrada';
    const regras = regrasReservatorios(unidade);
    if (!regras) return 'Unidade sem regras cadastradas';
    if (regras.dias.length && !regras.dias.includes(dia.getUTCDay())) return 'Dia da semana fora da regra';
    const periodo = normalizar(campos[8]);
    const periodos = { LIVRE: [], MANHA: ['manha', 'matutino'], TARDE: ['tarde', 'vespertino'], INTEGRAL: ['dia inteiro', 'integral'] };
    if (regras.periodo !== 'LIVRE' && !periodos[regras.periodo].includes(periodo)) {
      return `Período previsto para a unidade: ${periodosCronograma[regras.periodo]}`;
    }
    return '';
  }

  function salvarRascunho() {
    try {
      sessionStorage.setItem(chave, JSON.stringify(linhas));
      setSalvas(linhas);
      setStatus('Rascunho salvo nesta sessão.');
    } catch {
      setStatus('Não foi possível salvar nesta sessão. Baixe a planilha para guardar as edições.');
    }
  }

  useEffect(() => {
    if (linhas === salvas) return;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(chave, JSON.stringify(linhas));
        setSalvas(linhas);
        setStatus('Rascunho salvo automaticamente nesta sessão.');
      } catch {
        setStatus('Salvamento automático indisponível. Baixe a planilha para guardar as edições.');
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [chave, linhas, salvas]);

  async function importar(arquivo: File) {
    setCarregando(true);
    setErro('');
    try {
      if (arquivo.size > 5_000_000) throw new Error('Escolha um arquivo de até 5 MB.');
      const registros = (await arquivo.text()).replace(/^\uFEFF/, '').split(/\r?\n/).map((linha) => linha.split('\t'));
      const cabecalho = registros.findIndex(([unidade, data]) => unidade.trim().toUpperCase() === 'UNIDADE' &&
        ['DATA', 'DATA DA LIMPEZA'].includes(data?.trim().toUpperCase()));
      if (cabecalho < 0) throw new Error('Use o arquivo tabulado com as colunas Unidade e Data da limpeza.');
      const dados = registros.slice(cabecalho + 1).filter((linha) => linha.some((campo) => campo.trim()));
      if (!dados.length || dados.some((linha) => linha.length > colunas.length)) {
        throw new Error('Confira se o arquivo contém registros e segue as dez colunas do modelo.');
      }
      const quantidade = registros[cabecalho].length;
      const ordem = quantidade === colunasVisiveis.length ? colunasVisiveis
        : quantidade === colunasCompactasAntigas.length ? colunasCompactasAntigas : null;
      setLinhas(dados.map((linha) => colunas.map((_, indice) =>
        linha[ordem ? ordem.indexOf(indice) : indice]?.trim() ?? '')));
      setBusca('');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível abrir o arquivo.');
    } finally {
      setCarregando(false);
    }
  }

  function baixar() {
    const valorSeguro = (valor: string) => /^[=+\-@]/.test(valor.trimStart()) ? "'" + valor : valor;
    const dados = [colunas, ...linhas].map((linha) => colunasVisiveis.map((indice) => valorSeguro(linha[indice])).join('\t')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', dados], { type: 'text/tab-separated-values;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cronograma-limpeza.tsv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="grade-reservatorios" aria-labelledby="grade-reservatorios-titulo">
    <header className="grade-reservatorios-topo">
    <h3 id="grade-reservatorios-titulo">Planilha de Limpeza</h3>
    <div className="actions-row">
      <button type="button" className="btn btn-outline" disabled={!calendario || carregandoFeriados || Boolean(erroFeriados) || gerando}
        onClick={sugerirDatas}>Sugerir Datas</button>
      <button type="button" className="btn btn-outline" onClick={baixar}>{linhas.length ? 'Baixar Planilha' : 'Baixar Modelo'}</button>
      {pode(usuario, 'CONFIGURACOES_GERENCIAR') && <Link className="btn btn-outline" to="/configuracoes/regras-cronogramas" target="_blank" rel="noopener noreferrer">
        Gerenciar Regras
      </Link>}
      <button type="button" className="btn btn-outline" disabled={gerando || !calendario || carregandoFeriados || Boolean(erroFeriados) || !linhas.some(elegivel)}
        onClick={() => void gerarChamados()}>Gerar Chamados</button>
      <button type="button" className="btn btn-primary" onClick={salvarRascunho}>Salvar Rascunho</button>
    </div>
    </header>
    <p role="status">{linhas !== salvas ? 'Alterações pendentes. O salvamento automático aguarda uma pausa na edição.' : status}</p>
    <datalist id="grade-unidades">{unidades.map((unidade) => <option key={unidade.id} value={unidade.nome} />)}</datalist>
    <datalist id="grade-periodos"><option value="Manhã" /><option value="Tarde" /><option value="Dia inteiro" /></datalist>
    <div className="planejamento-filtros">
      <div className="field"><label htmlFor="grade-arquivo">Importar Planilha (.Txt ou .Tsv)</label>
        <input id="grade-arquivo" type="file" accept=".txt,.tsv" disabled={carregando} onChange={(evento) => {
          const arquivo = evento.currentTarget.files?.[0];
          evento.currentTarget.value = '';
          if (arquivo && (!linhas.length || window.confirm('Substituir a grade atual pelo arquivo selecionado?'))) void importar(arquivo);
        }} /></div>
      <div className="field"><label htmlFor="grade-busca">Buscar Unidade</label>
        <input id="grade-busca" value={busca} onChange={(evento) => setBusca(evento.target.value)} /></div>
    </div>
    {erro && <p role="alert">{erro}</p>}
    {erroFeriados && <p role="alert">{erroFeriados}</p>}
    {carregando && <p role="status">Importando planilha…</p>}
    <div className="grade-reservatorios-tabela" tabIndex={0} role="region" aria-label="Registros de limpeza">
      <table>
        <colgroup><col className="grade-col-unidade" /><col className="grade-col-data" /><col className="grade-col-periodo" />
          <col className="grade-col-data" /><col className="grade-col-periodo" /><col /></colgroup>
        <thead>
          <tr><th scope="col" rowSpan={2}>Unidade</th><th scope="colgroup" colSpan={2}>Agendamento Anterior</th><th scope="colgroup" colSpan={2}>Próximo Agendamento</th><th rowSpan={2} scope="col">Conferência e Ações</th></tr>
          <tr>{[1, 2, 7, 8].map((indice) => <th key={indice} scope="col">{colunas[indice]}</th>)}</tr>
        </thead>
        <tbody>{visiveis.map(({ campos, indice }) =>
          <tr key={indice}>{[0, 1, 2, 7, 8].map((coluna) => <td key={colunas[coluna]}>
            <input aria-label={`${colunas[coluna]}, linha ${indice + 1}`}
              type={coluna === 1 || coluna === 7 ? 'date' : 'text'} value={coluna === 1 || coluna === 7 ? dataIso(campos[coluna]) : campos[coluna]}
              list={coluna === 0 ? 'grade-unidades' : coluna === 2 || coluna === 8 ? 'grade-periodos' : undefined} onChange={(evento) => {
              const valor = evento.target.value;
              setLinhas((atuais) => atuais.map((linha, i) => i === indice ? linha.map((celula, j) => j === coluna ? valor : celula) : linha));
            }} />
          </td>)}
          <td>
              <label>Prestador
              <PrestadorCronograma desabilitado={gerando || Boolean(chamados[chaveLinha(campos)])} catalogo={prestadores} nome={campos[0] || `linha ${indice + 1}`}
                valor={prestadorPorLinha[normalizar(campos[0])] ?? ''} aoSelecionar={(id) => setPrestadorPorLinha((atual) => ({ ...atual, [normalizar(campos[0])]: id }))} />
              </label>
              {fechadas.includes(chaveLinha(campos)) ? 'Unidade fechada' : conferir(campos) || (campos[7] ? 'Data e período conferidos' : 'Sem data prevista')}
              {regrasReservatorios(unidadesPorNome.get(normalizar(campos[0])))?.abastecimento && <div>Requer abastecimento de água</div>}
            {campos[5]?.trim() && <div className="grade-reservatorios-anotacao"><strong>Anotação anterior</strong> · {campos[5]}</div>}
            {campos[9]?.trim() && <div className="grade-reservatorios-anotacao"><strong>Anotação do agendamento</strong> · {campos[9]}</div>}
            <div className="grade-reservatorios-acoes">
            {campos[0] && <button type="button" className="btn btn-outline" aria-expanded={historico === normalizar(campos[0])}
              onClick={() => setHistorico(historico === normalizar(campos[0]) ? undefined : normalizar(campos[0]))}>Histórico da Unidade</button>}
            {chamados[chaveLinha(campos)] && <Link className="btn btn-outline" to={`/manutencoes/${chamados[chaveLinha(campos)].id}#os-documentos-titulo`}>Conferir Limpeza e Laudo</Link>}
            {campos[0] && <button type="button" className="btn btn-outline" disabled={gerando || !campos[7]}
              title={!campos[7] ? 'Informe a próxima data para registrar o fechamento.' : undefined}
              onClick={() => alternarUnidadeFechada(campos)}>
              {fechadas.includes(chaveLinha(campos)) ? 'Desfazer Unidade Fechada' : 'Marcar Unidade Fechada'}
            </button>}
            </div>
          </td></tr>)}</tbody>
      </table>
    </div>
    {historico && <section aria-label="Histórico da unidade">
      <h4>Histórico da Unidade</h4>
      {unidadeHistoricoId && estadoHistorico && <p role="status">{estadoHistorico}</p>}
      <ul>{linhas.filter((linha) => normalizar(linha[0]) === historico).map((linha, i) => <li key={i}>
        {linha[0]} · {linha[1] || 'Sem data anterior'}{linha[2] && ` · ${linha[2]}`} · GLPI {linha[3] || 'Não informado'}
        {chamados[chaveLinha(linha)] && <> · <Link to={`/manutencoes/${chamados[chaveLinha(linha)].id}`}>{codigoManutencao(chamados[chaveLinha(linha)].numero)}</Link></>}
      </li>)}</ul>
      {unidadeHistoricoId && historicoSistema.length > 0 && <ul>{historicoSistema.map((item) => <li key={item.id}>
        {item.dataPrevista.slice(0, 10).split('-').reverse().join('/')}
        {item.chamadoPreventiva && <> · <Link to={`/manutencoes/${item.chamadoPreventiva.id}`}><NumeroChamado codigo={codigoManutencao(item.chamadoPreventiva.numero)} /></Link></>}
        {!!item.prestadoresPrevistos?.length && <div>Prestador previsto · {item.prestadoresPrevistos.join(', ')}</div>}
        {item.observacoes && <div>{item.observacoes}</div>}
      </li>)}</ul>}
    </section>}
    {!visiveis.length && <p role="status">{linhas.length ? 'Nenhuma unidade encontrada.' : 'Nenhum registro importado.'}</p>}
    <div className="actions-row">
      <span>{visiveis.length} de {linhas.length} registros</span>
      <button type="button" className="btn btn-outline" onClick={() => {
        setBusca('');
        setLinhas([...linhas, colunas.map(() => '')]);
      }}>+ Adicionar Linha</button>
    </div>
  </section>;
}
