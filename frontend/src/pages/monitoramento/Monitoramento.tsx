import { useState, type FormEvent } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { CampoAnexo } from '../../components/CampoAnexo';
import { StatusPill } from '../../components/StatusPill';
import { useCarga } from '../../hooks/useCarga';
import { formatarDataHora } from '../../utils/format';
import { pode } from '../../utils/permissoes';
import { setorDaAdministracao } from '../../utils/perfisAdministrativos';
import { comModalidadeContratual, modalidadeDeMonitoramento, PERMISSOES_MONITORAR_ATAS, PERMISSOES_MONITORAR_CONTRATOS,
  type EscopoMonitoramento } from '../../utils/contratosNavegacao';
import { ABAS, COLUNAS, COLUNAS_RESUMO, OBRIGATORIO, VAZIO, calcularMonitoramento, centavos, normalizarDecimal, reais,
  type Aba, type Dados, type Instrumento, type Linha, type Registro, type TipoInstrumento, type Versao } from './dados';
import './Monitoramento.css';

type Visao = { instrumento: Instrumento; registro: Registro | null; historico: Versao[] };
type Lista = { registros: Array<Instrumento & { versao: number | null }>; mais: boolean };
const ABAS_ORDENADAS = Object.keys(ABAS) as Aba[];
const PAGINA_LINHAS = 20;
const NOME_STATUS: Record<string, string> = {
  ATIVO: 'Ativo', INATIVO: 'Inativo', VENCIDO: 'Vencido', SEM_VIGENCIA: 'Sem Vigência',
};
const corStatus = (situacao: string) => situacao === 'VENCIDO' ? 'EXPIRADO' : situacao;

function data(valor: string | null) {
  return valor ? valor.split('-').reverse().join('/') : '—';
}

export function MonitoramentoLista() {
  const { usuario } = useAuth();
  const [parametros, setParametros] = useSearchParams();
  const setor = setorDaAdministracao(usuario);
  const modalidade = setor ? setor.modalidade ?? 'PATRIMONIO' : modalidadeDeMonitoramento(parametros.get('modalidade'));
  const patrimonial = modalidade === 'PATRIMONIO';
  const contratos = !patrimonial && pode(usuario, ...PERMISSOES_MONITORAR_CONTRATOS);
  const atas = pode(usuario, ...PERMISSOES_MONITORAR_ATAS);
  const tipo: TipoInstrumento = patrimonial || (atas && (parametros.get('tipo') === 'atas' || !contratos)) ? 'atas' : 'contratos';
  const busca = parametros.get('busca') ?? '';
  const pagina = Math.max(1, Number(parametros.get('pagina')) || 1);
  const caminho = comModalidadeContratual(`/monitoramento/${tipo}?busca=${encodeURIComponent(busca)}&pagina=${pagina}`, modalidade);
  const podeConsultar = tipo === 'atas' ? atas : contratos;
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Lista>(caminho), podeConsultar,
    'Não foi possível carregar os instrumentos.', caminho);
  const podeCadastrar = tipo === 'atas' ? pode(usuario, 'ATAS_GERENCIAR') : !setor && pode(usuario, 'CONTRATOS_GERENCIAR');

  function atualizarLista(pesquisa: string, novaPagina = 1) {
    const novos = new URLSearchParams({ tipo, busca: pesquisa });
    if (modalidade) novos.set('modalidade', modalidade);
    if (novaPagina > 1) novos.set('pagina', String(novaPagina));
    setParametros(novos);
  }

  function pesquisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const campos = new FormData(evento.currentTarget);
    atualizarLista(String(campos.get('busca') ?? '').trim());
  }

  const area = modalidade === 'CIVIL' ? ' · Civil' : modalidade === 'EQUIPAMENTO' ? ' · Equipamentos' : '';
  if (!podeConsultar) return <Navigate to="/" replace />;
  return <section className="gestao-page monitoramento" aria-labelledby="monitoramento-lista">
    <header className="page-header"><h2 id="monitoramento-lista">{patrimonial ? 'Monitoramento de Atas Patrimoniais' : 'Monitoramento de Contratos e Atas' + area}</h2>
      {podeCadastrar && <Link className="btn btn-primary" to={comModalidadeContratual(tipo === 'atas' ? '/atas/nova' : '/contratos/novo', patrimonial ? null : modalidade)}>
        {tipo === 'atas' ? 'Nova Ata' : 'Novo Contrato'}
      </Link>}
    </header>
    <section className="equipamento-secao monitoramento-secao">
      <div className="monitoramento-barra">
        <nav className="actions-row" aria-label="Tipos de instrumento">
          {contratos && <Link className={tipo === 'contratos' ? 'btn btn-primary' : 'btn btn-outline'}
            aria-current={tipo === 'contratos' ? 'page' : undefined} to={comModalidadeContratual('/monitoramento?tipo=contratos', modalidade)}>Contratos</Link>}
          {atas && <Link className={tipo === 'atas' ? 'btn btn-primary' : 'btn btn-outline'}
            aria-current={tipo === 'atas' ? 'page' : undefined} to={comModalidadeContratual('/monitoramento?tipo=atas', modalidade)}>Atas</Link>}
        </nav>
        <form className="monitoramento-busca" onSubmit={pesquisar} key={tipo + busca}>
          <label>Pesquisar
            <input name="busca" defaultValue={busca} maxLength={100} placeholder="Número, fornecedor ou SEI" />
          </label>
          <button type="submit" className="btn btn-outline">Buscar</button>
        </form>
      </div>
      {carregando && <p role="status">Carregando instrumentos…</p>}
      {falha && <p className="error-banner" role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
      {dados && !dados.registros.length && <p>Nenhum instrumento encontrado.</p>}
      {!!dados?.registros.length && <div className="gestao-tabela-scroll monitoramento-tabela" role="region" aria-label="Instrumentos" tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Número</th><th scope="col">Fornecedor</th><th scope="col">Vencimento</th>
            <th scope="col">Situação</th><th scope="col">Acompanhamento</th></tr></thead>
          <tbody>{dados.registros.map(instrumento => <tr key={instrumento.id}>
            <td><Link className="inventario-equipamento-link" to={comModalidadeContratual(`/monitoramento/${tipo}/${instrumento.id}`, modalidade)}>{instrumento.numero}</Link>
              {instrumento.processoSei && <small>SEI {instrumento.processoSei}</small>}</td>
            <td>{instrumento.fornecedor}</td><td>{data(instrumento.fim)}</td>
            <td><StatusPill valor={corStatus(instrumento.situacao)}>{NOME_STATUS[instrumento.situacao]}</StatusPill></td>
            <td>{instrumento.versao ? `Versão ${instrumento.versao}` : 'Sem Registro'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {(pagina > 1 || dados?.mais) && <div className="actions-row monitoramento-paginacao">
        <button type="button" className="btn btn-outline" disabled={pagina <= 1 || carregando}
          onClick={() => atualizarLista(busca, pagina - 1)}>Anterior</button>
        <span>Página {pagina}</span>
        <button type="button" className="btn btn-outline" disabled={!dados?.mais || carregando}
          onClick={() => atualizarLista(busca, pagina + 1)}>Próxima</button>
      </div>}
    </section>
  </section>;
}

export function MonitoramentoDetalhe() {
  const { tipo: rota, id } = useParams();
  const { usuario } = useAuth();
  const [parametros] = useSearchParams();
  const setor = setorDaAdministracao(usuario);
  const modalidade = setor ? setor.modalidade ?? 'PATRIMONIO' : modalidadeDeMonitoramento(parametros.get('modalidade'));
  const lista = comModalidadeContratual('/monitoramento', modalidade);
  if (!id || (rota !== 'atas' && rota !== 'contratos')) return <Navigate to={lista} replace />;
  const permissoes = rota === 'atas' ? PERMISSOES_MONITORAR_ATAS : PERMISSOES_MONITORAR_CONTRATOS;
  if ((rota === 'contratos' && modalidade === 'PATRIMONIO') || !pode(usuario, ...permissoes)) return <Navigate to={lista} replace />;
  return <Detalhe key={rota + id} tipo={rota} id={id} modalidade={modalidade} />;
}

function Detalhe({ tipo, id, modalidade }: { tipo: TipoInstrumento; id: string; modalidade: EscopoMonitoramento }) {
  const { usuario } = useAuth();
  const ata = tipo === 'atas';
  const editar = pode(usuario, 'MONITORAMENTO_CONTRATUAL_EDITAR', ...(ata
    ? ['ATAS_GERENCIAR'] as const : ['CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR'] as const));
  const caminho = `/monitoramento/${tipo}/${encodeURIComponent(id)}`;
  const { dados: visao, falha, carregando, recarregar } = useCarga(
    () => api.get<Visao>(caminho), true, 'Não foi possível carregar o monitoramento.');
  return <section className="gestao-page monitoramento" aria-labelledby="monitoramento-titulo">
    <header className="page-header">
      <h2 id="monitoramento-titulo">Monitoramento {visao ? `${ata ? 'da Ata' : 'do Contrato'} ${visao.instrumento.numero}` : ''}</h2>
      <Link className="btn btn-outline" to={comModalidadeContratual(`/monitoramento?tipo=${tipo}`, modalidade)}>Voltar à Lista</Link>
    </header>
    {carregando && <p role="status">Carregando monitoramento…</p>}
    {falha && <p className="error-banner" role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {visao && <Acompanhamento key={visao.registro?.versao ?? 0} {...visao} tipo={tipo} caminho={caminho} editar={editar} modalidade={modalidade} />}
  </section>;
}

function Acompanhamento({ instrumento, registro, historico: inicial, tipo, caminho, editar, modalidade }: Visao & {
  tipo: TipoInstrumento; caminho: string; editar: boolean; modalidade: EscopoMonitoramento;
}) {
  const { usuario } = useAuth();
  const [historico, setHistorico] = useState(inicial);
  const [atual, setAtual] = useState(registro);
  const [versaoAntiga, setVersaoAntiga] = useState<Registro | null>(null);
  const [rascunho, setRascunho] = useState(registro?.dados ?? VAZIO);
  const [arquivo, setArquivo] = useState<string | null>(registro?.arquivo ?? null);
  const [previa, setPrevia] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [conflito, setConflito] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aba, setAba] = useState<Aba>('itens');
  const [pagina, setPagina] = useState(1);
  const [linhaEditada, setLinhaEditada] = useState<number | null>(null);
  const dados = versaoAntiga?.dados ?? rascunho;
  const calculos = calcularMonitoramento(dados);
  const itensNome = tipo === 'atas' ? 'Itens da Ata' : 'Itens de Contrato';
  const emEdicao = editar && !versaoAntiga;
  const podeVerFicha = tipo === 'atas' ? pode(usuario, 'ATAS_GERENCIAR')
    : pode(usuario, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR');
  const podeVerFinanceiro = tipo === 'contratos' && pode(usuario, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR');
  const mudancas = previa || rascunho !== (atual?.dados ?? VAZIO);
  const naoPodeSalvar = ocupado || !mudancas || linhaEditada !== null;
  const colunas = COLUNAS_RESUMO[aba].map(chave => COLUNAS[aba].find(coluna => coluna.chave === chave)!);
  const soma = (linhas: Array<bigint | null>) => linhas.some(valor => valor !== null)
    ? linhas.reduce<bigint>((total, a) => total + (a ?? 0n), 0n) : null;
  const paginas = Math.max(1, Math.ceil(dados[aba].length / PAGINA_LINHAS));
  const paginaAtual = Math.min(pagina, paginas);
  const inicio = (paginaAtual - 1) * PAGINA_LINHAS;

  function mostrarAba(nova: Aba) {
    setAba(nova);
    setLinhaEditada(null);
    setPagina(1);
  }

  async function lerArquivo(planilha: File) {
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      if (!/\.xlsx$/i.test(planilha.name) || planilha.size > 5 * 1024 * 1024) throw new Error('Selecione um arquivo XLSX de até 5 MB.');
      const { importarMonitoramento } = await import('./importar');
      const resultado = importarMonitoramento(new Uint8Array(await planilha.arrayBuffer()));
      if (!ABAS_ORDENADAS.some(secao => resultado.dados[secao].length)) {
        throw new Error('O modelo está vazio. Preencha as linhas antes de importar ou adicione os itens no sistema.');
      }
      setRascunho(resultado.dados);
      setArquivo(planilha.name.slice(0, 220));
      setAvisos(resultado.avisos);
      setPrevia(true);
      mostrarAba('itens');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível ler a planilha.');
    } finally {
      setOcupado(false);
    }
  }

  function descartar() {
    setRascunho(atual?.dados ?? VAZIO);
    setArquivo(atual?.arquivo ?? null);
    setPrevia(false);
    setAvisos([]);
    setLinhaEditada(null);
    setErro('');
  }

  async function atualizarVersao() {
    if (mudancas && !window.confirm('Descartar o rascunho e abrir a versão mais recente?')) return;
    setOcupado(true);
    setErro('');
    try {
      const visao = await api.get<Visao>(caminho);
      setAtual(visao.registro);
      setHistorico(visao.historico);
      setRascunho(visao.registro?.dados ?? VAZIO);
      setArquivo(visao.registro?.arquivo ?? null);
      setVersaoAntiga(null);
      setPrevia(false);
      setAvisos([]);
      setConflito(false);
      mostrarAba('itens');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível atualizar a versão.');
    } finally {
      setOcupado(false);
    }
  }

  async function salvar() {
    setErro('');
    setOcupado(true);
    try {
      const corpo = { dados: rascunho, arquivo, versaoBase: atual?.versao ?? 0, importacao: previa };
      if (new Blob([JSON.stringify(corpo)]).size > 1_900_000) throw new Error('O acompanhamento excede o tamanho permitido.');
      const salvo = await api.put<Registro>(caminho, corpo);
      const { dados: camposSalvos, ...meta } = salvo;
      setHistorico(anteriores => [meta, ...anteriores.filter(item => item.versao !== salvo.versao)].slice(0, 30));
      setAtual(salvo);
      setRascunho(camposSalvos);
      setPrevia(false);
      setConflito(false);
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 409) setConflito(true);
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o acompanhamento.');
    } finally {
      setOcupado(false);
    }
  }

  async function consultarVersao(numero: number) {
    if (numero === atual?.versao) {
      setVersaoAntiga(null);
      mostrarAba('itens');
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      const visao = await api.get<Visao>(`${caminho}?versao=${numero}`);
      setVersaoAntiga(visao.registro);
      mostrarAba('itens');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível abrir a versão.');
    } finally {
      setOcupado(false);
    }
  }

  function gravarLinha(linha: Linha) {
    setRascunho(anterior => {
      const linhas = [...anterior[aba]];
      if (linhaEditada === -1) linhas.push(linha);
      else if (linhaEditada !== null) linhas[linhaEditada] = linha;
      return { ...anterior, [aba]: linhas };
    });
    if (linhaEditada === -1) setPagina(Math.ceil((dados[aba].length + 1) / PAGINA_LINHAS));
    setLinhaEditada(null);
  }

  function removerLinha(indice: number) {
    if (window.confirm('Remover esta linha do rascunho?')) {
      setRascunho(anterior => ({ ...anterior, [aba]: anterior[aba].filter((_, i) => i !== indice) }));
      setLinhaEditada(null);
    }
  }

  function valorDaCelula(indice: number, chave: string, origem: string | undefined) {
    const calculado = (calculos[aba][indice] as Record<string, bigint | null>)[chave];
    const original = centavos(origem);
    if (calculado == null) return reais(original);
    return calculado === original || original === null ? reais(calculado)
      : <>{reais(calculado)}<small>Planilha {reais(original)}</small></>;
  }

  const somaItens = soma(calculos.itens.map(l => l.total));
  const aEmpenhar = soma(calculos.itens.map(l => l.aEmpenhar));
  const somaCertificacoes = soma(calculos.certificacoes.map(l => l.total));

  return <>
    <section className="equipamento-secao monitoramento-secao">
      <div className="monitoramento-barra">
        <div><h3>{instrumento.fornecedor}</h3>
          <p>{instrumento.inicio && instrumento.fim ? `${data(instrumento.inicio)} a ${data(instrumento.fim)}`
            : instrumento.fim ? `Vence em ${data(instrumento.fim)}`
            : instrumento.inicio ? `Início em ${data(instrumento.inicio)}` : 'Vigência não informada'}
            {instrumento.processoSei && ` · SEI ${instrumento.processoSei}`}</p></div>
        <div className="actions-row">
          {podeVerFicha && <Link className="btn btn-outline" to={comModalidadeContratual(`/${tipo}/${instrumento.id}`, modalidade === 'PATRIMONIO' ? null : modalidade)}>Abrir {tipo === 'atas' ? 'Ata' : 'Contrato'}</Link>}
          {podeVerFinanceiro && <Link className="btn btn-outline" to={comModalidadeContratual(`/contratos/${instrumento.id}/financeiro`, modalidade)}>Financeiro Oficial</Link>}
          <StatusPill valor={corStatus(instrumento.situacao)}>{NOME_STATUS[instrumento.situacao]}</StatusPill>
        </div>
      </div>
      <dl className="monitoramento-valores">
        <div><dt>Valor Oficial Cadastrado</dt><dd>{reais(centavos(instrumento.valorOficial ?? undefined))}</dd></div>
        {tipo === 'atas' && <div><dt>Saldo Oficial da Ata</dt><dd>{reais(centavos(instrumento.saldoOficial ?? undefined))}</dd></div>}
        <div><dt>Valor dos Itens da Planilha</dt><dd>{reais(somaItens)}</dd></div>
        <div><dt>Saldo a Empenhar na Planilha</dt><dd>{reais(aEmpenhar)}</dd></div>
        <div><dt>Total Certificado na Planilha</dt><dd>{reais(somaCertificacoes)}</dd></div>
      </dl>
    </section>

    <section className="equipamento-secao monitoramento-secao">
      <div className="monitoramento-barra">
        <div><h3>Acompanhamento Administrativo</h3>
          <p role="status">{versaoAntiga ? `Consultando a versão ${versaoAntiga.versao}`
            : previa ? 'Prévia da importação. Confira os dados antes de salvar.'
              : mudancas ? 'Rascunho com alterações.' : atual ? `Versão ${atual.versao} salva em ${formatarDataHora(atual.criadoEm)}`
                : 'Adicione linhas ou importe a planilha para iniciar.'}</p></div>
        {emEdicao && <div className="actions-row">
          {mudancas && <button type="button" className="btn btn-outline" disabled={ocupado} onClick={descartar}>Descartar Rascunho</button>}
          <button type="button" className="btn btn-primary" disabled={naoPodeSalvar} onClick={() => void salvar()}>
            {previa ? 'Confirmar Importação' : 'Salvar Versão'}
          </button>
        </div>}
      </div>
      <div className="monitoramento-ferramentas">
        {emEdicao && <fieldset className="monitoramento-importacao" disabled={ocupado || mudancas || linhaEditada !== null}>
          <legend>Importar Planilha de Monitoramento</legend>
          <CampoAnexo arquivo={null} preview={null} accept=".xlsx" dica="Arquivo XLSX de até 5 MB"
            onSelecionar={arquivo => void lerArquivo(arquivo)} onRemover={() => undefined} />
        </fieldset>}
        {!!historico.length && <label className="field">Versão do Acompanhamento
          <select disabled={ocupado || mudancas || linhaEditada !== null} value={versaoAntiga?.versao ?? atual?.versao}
            onChange={evento => void consultarVersao(Number(evento.target.value))}>
            {historico.map(versao => <option key={versao.versao} value={versao.versao}>
              Versão {versao.versao} · {formatarDataHora(versao.criadoEm)}{versao.autorNome && ` · ${versao.autorNome}`}
            </option>)}
          </select>
        </label>}
      </div>
      {(versaoAntiga?.arquivo ?? arquivo) && <p className="dado-apoio">Planilha de origem · {versaoAntiga ? versaoAntiga.arquivo : arquivo}</p>}
      {erro && <p className="error-banner" role="alert">{erro}</p>}
      {conflito && <div className="actions-row"><button type="button" className="btn btn-outline"
        disabled={ocupado} onClick={() => void atualizarVersao()}>Abrir Versão Mais Recente</button></div>}
      {avisos.length > 0 && <details><summary>Avisos da Importação ({avisos.length})</summary>
        <ul>{avisos.map((aviso, i) => <li key={i}>{aviso}</li>)}</ul>
      </details>}
    </section>

    <section className="equipamento-secao monitoramento-secao">
      <div className="monitoramento-barra">
        <div className="actions-row" role="group" aria-label="Abas do acompanhamento">
          {ABAS_ORDENADAS.map(secao => <button key={secao} type="button" className={aba === secao ? 'btn btn-primary' : 'btn btn-outline'}
            disabled={linhaEditada !== null} aria-pressed={aba === secao} onClick={() => mostrarAba(secao)}>
            {secao === 'itens' ? itensNome : ABAS[secao]} <span>({dados[secao].length})</span></button>)}
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-outline" disabled={!dados[aba].length}
            onClick={() => baixarCsv(dados, aba, instrumento.numero, calculos)}>Baixar CSV</button>
          {emEdicao && <button type="button" className="btn btn-outline" disabled={ocupado || linhaEditada !== null || dados[aba].length >= 500}
            onClick={() => setLinhaEditada(-1)}>Adicionar Linha</button>}
        </div>
      </div>
      {calculos.vinculosParaConferir > 0 && (aba === 'empenhos' || aba === 'notas') &&
        <p role="status">{calculos.vinculosParaConferir} vínculo(s) de nota com empenho precisam de conferência.
          Confira o número do empenho e o item correspondente.</p>}
      {calculos.itensParaConferir > 0 && (aba === 'itens' || aba === 'empenhos') &&
        <p role="status">{calculos.itensParaConferir} vínculo(s) de empenho com item precisam de conferência.
          Confira o período e o código do item.</p>}
      {!dados[aba].length && <p>Nenhuma linha cadastrada nesta seção.</p>}
      {!!dados[aba].length && <div className="gestao-tabela-scroll monitoramento-tabela" role="region" aria-label={aba === 'itens' ? itensNome : ABAS[aba]} tabIndex={0}>
        <table>
          <thead><tr>{colunas.map(c => <th key={c.chave} scope="col">{c.rotulo}</th>)}<th scope="col">Detalhes</th></tr></thead>
          <tbody>{dados[aba].slice(inicio, inicio + PAGINA_LINHAS).map((linha, i) => {
            const indice = i + inicio;
            return <tr key={indice}>
              {colunas.map(({ chave, tipo }) => <td key={chave} className={tipo === 'valor' ? 'monitoramento-dinheiro' : undefined}>
                {tipo === 'valor' ? valorDaCelula(indice, chave, linha.campos[chave]) : linha.campos[chave] || '—'}
              </td>)}
              <td>
                <details>
                  <summary>Ver Linha</summary>
                  <dl>{COLUNAS[aba].filter(c => linha.campos[c.chave]).map(c => <div key={c.chave}><dt>{c.rotulo}</dt>
                    <dd>{c.tipo === 'valor' ? reais(centavos(linha.campos[c.chave])) : linha.campos[c.chave]}</dd></div>)}
                    {linha.linha && <div><dt>Linha no Excel</dt><dd>{linha.linha}</dd></div>}</dl>
                </details>
                {emEdicao && <div className="actions-row">
                  <button type="button" className="btn btn-outline" disabled={ocupado || linhaEditada !== null} onClick={() => setLinhaEditada(indice)}>Editar</button>
                  <button type="button" className="btn btn-outline" disabled={ocupado || linhaEditada !== null} onClick={() => removerLinha(indice)}>Remover</button>
                </div>}
              </td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      {paginas > 1 && <div className="actions-row monitoramento-paginacao">
        <button type="button" className="btn btn-outline" disabled={paginaAtual <= 1 || linhaEditada !== null} onClick={() => setPagina(paginaAtual - 1)}>Anterior</button>
        <span>Página {paginaAtual} de {paginas}</span>
        <button type="button" className="btn btn-outline" disabled={paginaAtual >= paginas || linhaEditada !== null} onClick={() => setPagina(paginaAtual + 1)}>Próxima</button>
      </div>}
    </section>
    {linhaEditada !== null && <EditorLinha key={`${aba}-${linhaEditada}`} aba={aba}
      linha={linhaEditada === -1 ? undefined : dados[aba][linhaEditada]} gravar={gravarLinha} cancelar={() => setLinhaEditada(null)} />}
    {(emEdicao || dados.observacoes) && <section className="equipamento-secao monitoramento-secao">
      <label className="field">Observações Administrativas
        <textarea value={dados.observacoes} rows={4} maxLength={25_000} readOnly={!emEdicao} disabled={ocupado}
          onChange={evento => setRascunho({ ...rascunho, observacoes: evento.target.value })} />
      </label>
    </section>}
  </>;
}

function EditorLinha({ aba, linha, gravar, cancelar }: {
  aba: Aba; linha?: Linha; gravar: (linha: Linha) => void; cancelar: () => void;
}) {
  const [erro, setErro] = useState('');
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const campos: Record<string, string> = {};
    for (const { chave, rotulo, tipo } of COLUNAS[aba]) {
      const bruto = String(formulario.get(chave) ?? '').trim();
      if (!bruto) continue;
      const valor = tipo === 'texto' ? bruto : normalizarDecimal(bruto);
      if (!valor) {
        setErro(`Informe um número válido para ${rotulo}.`);
        return;
      }
      campos[chave] = valor;
    }
    gravar({ ...linha, campos });
  }
  return <form className="equipamento-secao monitoramento-secao" onSubmit={enviar}>
    <h3>{linha ? 'Editar Linha' : 'Nova Linha'}</h3>
    {erro && <p className="error-banner" role="alert">{erro}</p>}
    <div className="monitoramento-edicao">
      {COLUNAS[aba].map((campo, i) => {
        const obrigatorio = OBRIGATORIO[aba].includes(campo.chave);
        return <label key={campo.chave} className="field">{campo.rotulo}{obrigatorio && ' *'}
          <input name={campo.chave} inputMode={campo.tipo === 'texto' ? 'text' : 'decimal'}
            defaultValue={linha?.campos[campo.chave]} required={obrigatorio}
            autoFocus={i === 0} maxLength={obrigatorio ? 220 : campo.tipo === 'texto' ? 4000 : 30} />
        </label>;
      })}
    </div>
    <div className="actions-row monitoramento-paginacao">
      <button type="button" className="btn btn-outline" onClick={cancelar}>Cancelar</button>
      <button type="submit" className="btn btn-primary">Aplicar ao Rascunho</button>
    </div>
  </form>;
}

function baixarCsv(dados: Dados, aba: Aba, numero: string, calculos: ReturnType<typeof calcularMonitoramento>) {
  const colunas = COLUNAS[aba];
  const calculados = Object.keys(calculos[aba][0] ?? {});
  const fazerCelula = (valor: string, numerico = false) => {
    const seguro = numerico ? valor.replace('.', ',') : (/^[\s\uFEFF]*[=+\-@\t\r\n]/.test(valor) ? "'" + valor : valor);
    return '"' + seguro.replace(/"/g, '""') + '"';
  };
  const linhas = [
    [...colunas.map(c => c.rotulo), ...calculados.map(chave => `${colunas.find(c => c.chave === chave)?.rotulo ?? chave} Calculado`)]
      .map(valor => fazerCelula(valor)),
    ...dados[aba].map((linha, i) => [
      ...colunas.map(c => fazerCelula(linha.campos[c.chave] ?? '', c.tipo !== 'texto')),
      ...calculados.map(chave => {
        const valor = (calculos[aba][i] as Record<string, bigint | null>)[chave];
        if (valor == null) return fazerCelula('');
        return fazerCelula(reais(valor).replace('R$ ', '').replace(/\./g, '').replace('−', '-'), true);
      }),
    ]),
  ];
  const conteudo = '\uFEFF' + linhas.map(linha => linha.join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `monitoramento-${numero.replace(/[^\w.-]/g, '-')}-${aba}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
