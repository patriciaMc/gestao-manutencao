import { NumeroChamado } from '../components/NumeroChamado';
import { PrestadorCronograma, usePrestadoresCronograma } from './PrestadorCronograma';
import { Fragment, useEffect, useState } from 'react';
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
const rotulosCampos: Record<number, string> = { 0: 'Unidade', 1: 'Data Anterior', 2: 'Período Anterior', 7: 'Próxima Data', 8: 'Próximo Período' };
const colunasVisiveis = [0, 1, 2, 3, 7, 8];
const colunasCompactasAntigas = [0, 1, 2, 3, 4, 7, 8];
const hojeEmJoinville = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const regrasReservatorios = (unidade?: Unidade) => unidade?.regrasPorCronograma?.RESERVATORIOS ?? unidade?.regrasCronograma;
type PeriodoLimpeza = 'MANHA' | 'TARDE' | 'INTEGRAL';
type Agendamento = { data: string; periodo?: PeriodoLimpeza; chamado?: { id: string; numero: number; status: string } | null };
type CicloLimpeza = { unidadeId: string; atual: Agendamento; anterior: Agendamento | null };
const codigosPeriodo: Record<string, PeriodoLimpeza> = {
  manha: 'MANHA', matutino: 'MANHA', tarde: 'TARDE', vespertino: 'TARDE', 'dia inteiro': 'INTEGRAL', integral: 'INTEGRAL',
};
const formatarDia = (dia: string) => dia.split('-').reverse().join('/');
const dataIso = (valor: string) => valor.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');

export function GradeLimpezaReservatorios({ unidades }: { unidades: Unidade[] }) {
  const prestadores = usePrestadoresCronograma();
  const [prestadorPorLinha, setPrestadorPorLinha] = useState<Record<string, string>>({});
  const { dados: calendario, carregando: carregandoFeriados, falha: erroFeriados, recarregar } = useCarga(
    () => api.get<CalendarioCronogramas>('/programacoes-manutencao/feriados'), true, 'Não foi possível carregar os feriados.');
  useEffect(() => {
    window.addEventListener('focus', recarregar);
    return () => window.removeEventListener('focus', recarregar);
  }, [recarregar]);
  const { dados: ciclos, carregando: carregandoCiclos, falha: erroCiclos, recarregar: recarregarCiclos } = useCarga(
    () => api.get<CicloLimpeza[]>('/programacoes-manutencao/reservatorios/ciclos'), true, 'Não foi possível carregar o cronograma salvo.');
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
  const [carregando, setCarregando] = useState(false);
  const unidadesPorNome = new Map(unidades.map((unidade) => [normalizar(unidade.nome), unidade]));
  const porUnidade = new Map((ciclos ?? []).map(ciclo => [ciclo.unidadeId, ciclo]));
  const unidadeDaLinha = (campos: string[]) => unidadesPorNome.get(normalizar(campos[0]));
  const cicloDaLinha = (campos: string[]) => porUnidade.get(unidadeDaLinha(campos)?.id ?? '');
  const unidadeHistoricoId = historico ? unidadesPorNome.get(historico)?.id : undefined;
  useEffect(() => {
    if (!unidadeHistoricoId) return;
    let atual = true;
    setEstadoHistorico('Carregando histórico…');
    setHistoricoSistema([]);
    api.get<{ itens: typeof historicoSistema }>(`/programacoes-manutencao?tipo=PREVENTIVA&modalidade=CIVIL&situacao=todas&ordem=desc&titulo=${encodeURIComponent('Limpeza de Reservatórios de Água')}&unidadeId=${encodeURIComponent(unidadeHistoricoId)}`)
      .then(({ itens }) => { if (atual) { setHistoricoSistema(itens); setEstadoHistorico(''); } })
      .catch(() => { if (atual) setEstadoHistorico('Não foi possível consultar as programações.'); });
    return () => { atual = false; };
  }, [unidadeHistoricoId, ciclos]);

  function calcularProximo(campos: string[], reagendar = false) {
    const ciclo = cicloDaLinha(campos);
    const regras = regrasReservatorios(unidadeDaLinha(campos));
    const ultimaData = ciclo?.atual.data ?? dataIso(campos[1]);
    const base = ultimaData && seisMesesDepois(ultimaData);
    const hoje = hojeEmJoinville();
    const data = base && regras && calendario
      ? proximoDiaPermitido(reagendar && base < hoje ? hoje : base, regras.dias, calendario) : null;
    const periodo = regras && regras.periodo !== 'LIVRE' ? regras.periodo : ciclo?.atual.periodo ?? codigosPeriodo[normalizar(campos[2])];
    return { data: data ?? '', periodo: periodo ? periodosCronograma[periodo] : '' };
  }

  function preencherProximo(campos: string[]) {
    const ciclo = cicloDaLinha(campos);
    if (!ciclo || (campos[7] && dataIso(campos[7]) > ciclo.atual.data)) return campos;
    const proximo = calcularProximo(campos);
    const linha = [...campos];
    linha[7] = proximo.data;
    linha[8] = proximo.periodo;
    linha[9] = '';
    return linha;
  }

  const hoje = hojeEmJoinville();
  const dataLimite = new Date(`${hoje}T00:00:00Z`);
  dataLimite.setUTCDate(dataLimite.getUTCDate() + 30);
  const limiteGeracao = dataLimite.toISOString().slice(0, 10);
  const visiveis = linhas.map((originais, indice) => ({ campos: preencherProximo(originais), originais, indice }))
    .filter(({ campos }) => normalizar(campos[0]).includes(normalizar(busca)));
  const chaveLinha = (campos: string[]) => `${normalizar(campos[0])}|${dataIso(campos[7])}`;
  const agendadas = visiveis.flatMap(({ campos, originais }) => {
    if (!campos[7] || fechadas.includes(chaveLinha(campos))) return [];
    const data = dataIso(campos[7]);
    const ciclo = cicloDaLinha(campos);
    const foiPlanejado = originais[7] && (!ciclo || dataIso(originais[7]) > ciclo.atual.data);
    return foiPlanejado || (data >= hoje && data <= limiteGeracao) ? [campos] : [];
  });

  function sugerirDatas() {
    if (!calendario) return;
    let sugeridas = 0;
    const hoje = hojeEmJoinville();
    const atualizadas = linhas.map((original) => {
      const campos = preencherProximo(original);
      if (campos[7] && dataIso(campos[7]) >= hoje) return original;
      const proximo = calcularProximo(campos, true);
      if (!proximo.data) return original;
      const alterada = [...campos];
      alterada[7] = proximo.data;
      alterada[8] = proximo.periodo || campos[8];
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
    if (gerando || carregandoCiclos || erroCiclos || !ciclos) return;
    const invalida = agendadas.find((campos) => conferir(campos));
    setErro('');
    if (invalida) { setErro(`${invalida[0]}: ${conferir(invalida)}.`); return; }
    if (!agendadas.length || !window.confirm(`Gerar chamados e solicitar ciência pelo chat para ${agendadas.length} agendamento(s)?`)) return;
    const itens = agendadas.map((campos) => {
      const temCiclo = Boolean(cicloDaLinha(campos));
      return {
        unidadeId: unidadeDaLinha(campos)!.id, data: dataIso(campos[7]),
        periodo: codigosPeriodo[normalizar(campos[8])], prestadorId: prestadorPorLinha[normalizar(campos[0])] || undefined,
        glpi: temCiclo ? '' : campos[3], anotacao: campos[9],
        ...(!temCiclo && campos[1] && { anterior: { data: dataIso(campos[1]), periodo: codigosPeriodo[normalizar(campos[2])] } }),
      };
    });
    setGerando(true);
    try {
      await api.post('/programacoes-manutencao/reservatorios/lote', { itens });
      salvarRascunho();
      setStatus('Chamados gerados. Confira o agendamento atual e a próxima data na planilha.');
      recarregarCiclos();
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
    if (data < hojeEmJoinville()) return 'Data vencida. Use Sugerir Datas ou informe uma nova data';
    const unidade = unidadeDaLinha(campos);
    if (!unidade) return 'Selecione uma unidade cadastrada';
    const ciclo = cicloDaLinha(campos);
    if (ciclo && data <= ciclo.atual.data) return 'Informe uma data posterior ao agendamento atual';
    if (!ciclo && campos[1] && data <= dataIso(campos[1])) return 'A data anterior deve preceder a próxima data';
    const regras = regrasReservatorios(unidade);
    if (!regras) return 'Unidade sem regras cadastradas';
    if (regras.dias.length && !regras.dias.includes(dia.getUTCDay())) return 'Dia da semana fora da regra';
    const periodo = normalizar(campos[8]);
    const periodos = { LIVRE: [], MANHA: ['manha', 'matutino'], TARDE: ['tarde', 'vespertino'], INTEGRAL: ['dia inteiro', 'integral'] };
    if (regras.periodo !== 'LIVRE' && !periodos[regras.periodo].includes(periodo)) {
      return `Período previsto para a unidade: ${periodosCronograma[regras.periodo]}`;
    }
    if (!codigosPeriodo[periodo]) return 'Informe o período do agendamento';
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
    const exportaveis = linhas.map(original => {
      const campos = [...preencherProximo(original)];
      const atual = cicloDaLinha(original)?.atual;
      if (atual) {
        campos[1] = atual.data;
        campos[2] = atual.periodo ? periodosCronograma[atual.periodo] : '';
        campos[3] = atual.chamado ? codigoManutencao(atual.chamado.numero) : '';
      }
      return campos;
    });
    const dados = [colunas, ...exportaveis].map((linha) => colunasVisiveis.map((indice) => valorSeguro(linha[indice])).join('\t')).join('\r\n');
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
      <button type="button" className="btn btn-outline" disabled={gerando} onClick={salvarRascunho}>Salvar Rascunho</button>
      <button type="button" className="btn btn-primary" disabled={gerando || !calendario || carregandoFeriados || Boolean(erroFeriados) ||
          carregandoCiclos || Boolean(erroCiclos) || !agendadas.length}
        onClick={() => void gerarChamados()}>Gerar Chamados</button>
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
    {carregandoCiclos && <p role="status">Consultando agendamentos salvos…</p>}
    {erroCiclos && <p role="alert">{erroCiclos} <button type="button" className="btn btn-outline" onClick={recarregarCiclos}>Tentar Novamente</button></p>}
    {carregando && <p role="status">Importando planilha…</p>}
    <div className="grade-reservatorios-tabela" tabIndex={0} role="region" aria-label="Registros de limpeza">
      <table>
        <colgroup><col className="grade-col-unidade" />
          {[0, 1, 2].map((grupo) => <Fragment key={grupo}><col className="grade-col-data" /><col className="grade-col-periodo" /></Fragment>)}<col /></colgroup>
        <thead>
          <tr><th scope="col" rowSpan={2}>Unidade</th><th scope="colgroup" colSpan={2}>Agendamento Anterior</th>
            <th scope="colgroup" colSpan={2} className="grade-atual">Agendamento Atual</th>
            <th scope="colgroup" colSpan={2} className="grade-proximo">Próximo Agendamento</th><th rowSpan={2} scope="col">Conferência e Ações</th></tr>
          <tr><th scope="col">Data Anterior</th><th scope="col">Período Anterior</th><th scope="col" className="grade-atual">Data Atual</th>
            <th scope="col" className="grade-atual">Período Atual</th><th scope="col" className="grade-proximo">Próxima Data</th>
            <th scope="col" className="grade-proximo">Próximo Período</th></tr>
        </thead>
        <tbody>{visiveis.map(({ campos, originais, indice }) => {
          const ciclo = cicloDaLinha(campos);
          const emBreve = campos[7] && dataIso(campos[7]) <= limiteGeracao;
          const renderCampo = (coluna: number, classe?: string) => <td className={classe}>
            <input aria-label={`${rotulosCampos[coluna]}, linha ${indice + 1}`}
              type={coluna === 1 || coluna === 7 ? 'date' : 'text'} value={coluna === 1 || coluna === 7 ? dataIso(campos[coluna]) : campos[coluna]}
              list={coluna === 0 ? 'grade-unidades' : coluna === 2 || coluna === 8 ? 'grade-periodos' : undefined}
              disabled={gerando} onChange={(evento) => {
                const valor = evento.target.value;
                setLinhas(atuais => atuais.map((linha, i) => i === indice
                  ? (coluna >= 7 ? campos : originais).map((celula, j) => j === coluna ? valor : celula) : linha));
              }} />
          </td>;
          const celulasAgendamento = (agendamento?: Agendamento | null, classe?: string) => <>
            <td className={classe}>{agendamento ? formatarDia(agendamento.data) : '—'}</td>
            <td className={classe}>{agendamento?.periodo ? periodosCronograma[agendamento.periodo] : '—'}</td>
          </>;
          return <tr key={indice}>
          {renderCampo(0)}
          {ciclo ? celulasAgendamento(ciclo.anterior) : <>{renderCampo(1)}{renderCampo(2)}</>}
          {celulasAgendamento(ciclo?.atual, 'grade-atual')}
          {renderCampo(7, 'grade-proximo')}{renderCampo(8, 'grade-proximo')}
          <td>
              <label>Prestador
              <PrestadorCronograma desabilitado={gerando} catalogo={prestadores} nome={campos[0] || `linha ${indice + 1}`}
                valor={prestadorPorLinha[normalizar(campos[0])] ?? ''} aoSelecionar={(id) => setPrestadorPorLinha((atual) => ({ ...atual, [normalizar(campos[0])]: id }))} />
              </label>
              <div>{fechadas.includes(chaveLinha(campos)) ? 'Unidade fechada' : conferir(campos) ||
                (campos[7] ? emBreve ? 'Agendamento nos próximos 30 dias' : 'Data e período conferidos'
                  : ciclo && calendario ? 'Confira as regras e o calendário para calcular a próxima data' : 'Sem data prevista')}</div>
              {regrasReservatorios(unidadesPorNome.get(normalizar(campos[0])))?.abastecimento && <div>Requer abastecimento de água</div>}
            {campos[5]?.trim() && <div className="grade-reservatorios-anotacao"><strong>Anotação Anterior</strong> · {campos[5]}</div>}
            {campos[9]?.trim() && <div className="grade-reservatorios-anotacao"><strong>Anotação do Agendamento</strong> · {campos[9]}</div>}
            <div className="grade-reservatorios-acoes">
            {campos[0] && <button type="button" className="btn btn-outline" aria-expanded={historico === normalizar(campos[0])}
              onClick={() => setHistorico(historico === normalizar(campos[0]) ? undefined : normalizar(campos[0]))}>Histórico da Unidade</button>}
            {ciclo?.atual.chamado && <Link className="btn btn-outline" to={`/manutencoes/${ciclo.atual.chamado.id}#os-documentos-titulo`}>
              {codigoManutencao(ciclo.atual.chamado.numero)}
            </Link>}
            {ciclo && campos[7] && !conferir(campos) && !emBreve && dataIso(originais[7]) !== dataIso(campos[7]) &&
              <button type="button" className="btn btn-outline" disabled={gerando} onClick={() => {
                setLinhas(atuais => atuais.map((linha, i) => i === indice ? campos : linha));
              }}>Selecionar para Geração</button>}
            {campos[0] && <button type="button" className="btn btn-outline" disabled={gerando || !campos[7]}
              title={!campos[7] ? 'Informe a próxima data para registrar o fechamento.' : undefined}
              onClick={() => alternarUnidadeFechada(campos)}>
              {fechadas.includes(chaveLinha(campos)) ? 'Desfazer Unidade Fechada' : 'Marcar Unidade Fechada'}
            </button>}
            </div>
          </td></tr>;
        })}</tbody>
      </table>
    </div>
    {historico && <section aria-label="Histórico da unidade">
      <h4>Histórico da Unidade</h4>
      {unidadeHistoricoId && estadoHistorico && <p role="status">{estadoHistorico}</p>}
      {!porUnidade.get(unidadeHistoricoId ?? '') && <ul>{linhas.filter((linha) => normalizar(linha[0]) === historico && linha[1]).map((linha, i) => <li key={i}>
        {linha[0]} · {formatarDia(dataIso(linha[1]))}{linha[2] && ` · ${linha[2]}`} {linha[3] && ` · GLPI ${linha[3]}`}
      </li>)}</ul>}
      {unidadeHistoricoId && historicoSistema.length > 0 && <ul>{historicoSistema.map((item) => <li key={item.id}>
        {item.dataPrevista.slice(0, 10).split('-').reverse().join('/')}
        {item.chamadoPreventiva && <> · <Link to={`/manutencoes/${item.chamadoPreventiva.id}`}><NumeroChamado codigo={codigoManutencao(item.chamadoPreventiva.numero)} /></Link></>}
        {!!item.prestadoresPrevistos?.length && <div>Prestador previsto · {item.prestadoresPrevistos.join(', ')}</div>}
        {item.observacoes && <div>{item.observacoes}</div>}
      </li>)}</ul>}
    </section>}
    {Boolean(ciclos?.length) && <p className="cadastro-sub">Datas sugeridas entram na geração nos 30 dias anteriores à limpeza. Para adiantar, confirme uma data na grade.</p>}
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
