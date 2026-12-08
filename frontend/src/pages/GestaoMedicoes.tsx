import { mesMedicao } from '../utils/periodosMedicao';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { TipoManutencao } from '../types';
import { codigoManutencao, formatarMoeda } from '../utils/format';
import { GestaoMedicoesAnalise, competenciaMedida } from './GestaoMedicoesAnalise';
import { origemMedicao, type LinhaMedicao } from './MedicaoPrestadorArquivos';
import type { Certificacao } from '../components/CertificacaoMedicao';
import './GestaoMedicoes.css';

export type RegistroMedicao = {
  id: string; numero: number; titulo: string | null; conferidoMedicaoEm: string; centavos: number | null;
  unidade: { id: string; nome: string };
  contrato: { id: string; numero: string; processoSei: string | null; prestadorId: string; prestador: { nome: string } } | null;
  medicao: { id: string; numero: string; parcial?: boolean; periodo?: { id: string; competencia: string } } | null;
  setor?: string | null; categoria?: string | null; itemContrato?: string | null; descricaoProblema?: string;
  linhas?: LinhaMedicao[];
  certificacao?: Certificacao | null;
  simulacao?: boolean;
};

type Linha = { id: string; rotulo: string; centavos: number; chamado?: RegistroMedicao };
const visoes = ['Por medição', 'Por unidade', 'Por chamado'] as const;
const ordenar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true });
const br = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');
const moeda = (centavos: number) => formatarMoeda(centavos / 100);

function celulaPlanilha(valor: string) {
  const texto = valor.replace(/[\t\r\n]+/g, ' ');
  return /^\s*[=+\-@]/.test(texto) ? "'" + texto : texto;
}

function tabelaParaColar([cabecalho, ...linhas]: string[][]) {
  const tabela = document.createElement('table');
  tabela.style.borderCollapse = 'collapse';
  const inserir = (tr: HTMLTableRowElement, valores: string[], titulo = false) => {
    for (const valor of valores) {
      const celula = document.createElement(titulo ? 'th' : 'td');
      if (titulo) celula.scope = 'col';
      celula.textContent = valor;
      celula.style.border = '1px solid #a0a0a0';
      celula.style.padding = '4px 6px';
      tr.append(celula);
    }
  };
  inserir(tabela.createTHead().insertRow(), cabecalho, true);
  const corpo = tabela.createTBody();
  for (const linha of linhas) inserir(corpo.insertRow(), linha);
  return tabela.outerHTML;
}

export function GestaoMedicoes({ modalidade, titulo = 'Gestão de Medição', caminhoConferencia }: {
  modalidade: TipoManutencao; titulo?: string; caminhoConferencia?: string;
}) {
  const { dados, carregando, falha } = useCarga(
    () => api.get<RegistroMedicao[]>(`/manutencoes/gestao-medicoes?tipo=${modalidade}`),
    true, 'Não foi possível carregar as medições conferidas.',
  );
  const [prestador, setPrestador] = useState('');
  const [contrato, setContrato] = useState('');
  const [medicao, setMedicao] = useState('');
  const [unidade, setUnidade] = useState('');
  const [categoria, setCategoria] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [analise, setAnalise] = useState(false);
  const [fiscal, setFiscal] = useState(false);
  const [visao, setVisao] = useState<typeof visoes[number]>('Por medição');
  const [fechados, setFechados] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const registros = dados ?? [];
  const temSimulacao = registros.some(registro => registro.simulacao);
  const prestadores = new Map(registros.flatMap(({ contrato: c }) => c ? [[c.prestadorId, c.prestador.nome]] as const : []));
  const contratos = new Map(registros.flatMap(({ contrato: c }) => c && (!prestador || c.prestadorId === prestador) ? [[c.id, c]] as const : []));
  const base = registros.filter(r => (!prestador || r.contrato?.prestadorId === prestador) && (!contrato || r.contrato?.id === contrato));
  const unidades = new Map(base.map(r => [r.unidade.id, r.unidade.nome]));
  const categorias = [...new Set(base.flatMap(r => r.categoria ? [r.categoria] : []))].sort(ordenar);
  const filtrados = base.filter(r => (!unidade || r.unidade.id === unidade) && (!categoria || r.categoria === categoria) &&
    (!inicio || competenciaMedida(r) >= inicio) && (!fim || competenciaMedida(r) <= fim));
  const idGrupo = (r: RegistroMedicao) => r.medicao?.periodo?.id ?? r.medicao?.id ?? 'sem-numero';
  const recorte = filtrados.filter(r => !medicao || idGrupo(r) === medicao);
  const conciliados = (r: RegistroMedicao): r is RegistroMedicao & { centavos: number } => r.centavos !== null;
  const selecao = recorte.filter(conciliados);
  const grupos = new Map<string, { nome: string; centavos: number; parcial: boolean; linhas: Map<string, Linha> }>();
  for (const r of filtrados.filter(conciliados)) {
    const id = idGrupo(r);
    if (!grupos.has(id)) grupos.set(id, {
      nome: r.medicao ? `Medição ${r.medicao.numero}${r.medicao.periodo ? ` · ${mesMedicao(r.medicao.periodo.competencia)}${contrato ? '' : ` · ${r.contrato?.numero ?? ''}`}` : ''}${prestador ? '' : ` · ${r.contrato?.prestador.nome ?? ''}`}` : 'Sem número de medição',
      centavos: 0, parcial: false, linhas: new Map(),
    });
    const grupo = grupos.get(id)!;
    grupo.parcial ||= Boolean(r.medicao?.parcial);
    grupo.centavos += r.centavos;
    const unidade = visao === 'Por unidade';
    const chave = unidade ? r.unidade.id : r.id;
    const linha = grupo.linhas.get(chave) ?? {
      id: chave, rotulo: unidade ? r.unidade.nome : [codigoManutencao(r.numero), r.titulo].filter(Boolean).join(' · '),
      centavos: 0, chamado: unidade ? undefined : r,
    };
    linha.centavos += r.centavos;
    grupo.linhas.set(chave, linha);
  }
  const gruposOrdenados = [...grupos].sort((a, b) => ordenar(a[1].nome, b[1].nome));
  const exibidos = gruposOrdenados.filter(([id]) => !medicao || id === medicao)
    .map(([id, grupo]) => ({ ...grupo, id, linhas: [...grupo.linhas.values()].sort((a, b) => ordenar(a.rotulo, b.rotulo)) }));
  const acumulado = base.reduce((soma, r) => soma + (r.centavos ?? 0), 0);
  const parcial = recorte.some(r => r.medicao?.parcial);
  const aConciliar = recorte.filter(r => r.centavos === null);
  const total = exibidos.reduce((soma, grupo) => soma + grupo.centavos, 0);
  const detalhe = visao !== 'Por medição';
  const coluna = visao === 'Por unidade' ? 'Localização' : 'Chamado';
  const processo = contratos.get(contrato)?.processoSei;
  const cabecalho = ['Medição', ...(detalhe ? [coluna] : []), 'Valor total (R$)'];
  const rotaConferencia = caminhoConferencia ?? `/medicao/${modalidade === 'CIVIL' ? 'civil' : 'equipamentos'}`;
  const conferirMedicoes = contrato
    ? `${rotaConferencia}${rotaConferencia.includes('?') ? '&' : '?'}contratoId=${encodeURIComponent(contrato)}` : rotaConferencia;
  const colunasFiscais = ['Prestador', 'Contrato', 'Processo SEI', 'Medição', 'Competência', 'Chamado', 'Unidade', 'Tipo de Documento', 'Documento Fiscal',
    'Data de Emissão', 'Referência da Certificação no SEI', 'Nota de Empenho', 'Dotação', 'Fonte', 'Valor Certificado (R$)'];
  const linhasFiscais = selecao.flatMap(r => {
    const cert = r.certificacao;
    return cert?.empenhos.map(empenho => [r.contrato?.prestador.nome ?? '', r.contrato?.numero ?? '', r.contrato?.processoSei ?? '',
      r.medicao?.numero ?? '', competenciaMedida(r), codigoManutencao(r.numero), r.unidade.nome, cert.tipoDocumentoFiscal, cert.documentoFiscal, cert.dataEmissao,
      cert.referenciaSei, empenho.notaEmpenho, empenho.dotacao, empenho.fonte, br(empenho.centavos)]) ?? [];
  });
  const podeExportar = fiscal ? linhasFiscais.length > 0 : selecao.length > 0;

  function linhasDetalhadas() {
    return [
      ['Prestador', 'Contrato', 'Processo SEI', 'Medição', 'Competência', 'Conferido em', 'Chamado', 'Unidade', 'Setor', 'Categoria',
        'Item do Contrato', 'Problema', 'Origem do Preço', 'Código', 'Descrição do Item Medido', 'Unidade de Medida', 'Quantidade Medida',
        'Quantidade Contratada', 'Valor Unitário (R$)', 'Valor Total (R$)', 'Início da Vigência do Preço', 'Referência do Preço no SEI',
        'Versão da Medição', 'Conferência do Lote'],
      ...selecao.flatMap(r => (r.linhas?.length ? r.linhas : [null]).map(linha => [
        r.contrato?.prestador.nome ?? '', r.contrato?.numero ?? '', r.contrato?.processoSei ?? '',
        r.medicao?.numero ?? '', competenciaMedida(r), r.conferidoMedicaoEm.slice(0, 10), codigoManutencao(r.numero),
        r.unidade.nome, r.setor ?? '', r.categoria ?? '', r.itemContrato ?? '', r.descricaoProblema ?? r.titulo ?? '',
        linha ? origemMedicao(linha.origem) : '', linha?.codigo ?? '', linha?.descricao ?? '', linha?.unidade ?? '',
        linha?.quantidade.toString().replace('.', ',') ?? '', linha?.quantidadeContratada?.toString().replace('.', ',') ?? '',
        linha ? br(Math.round(linha.unitario * 100)) : '', linha ? br(Math.round(linha.total * 100)) : br(r.centavos),
        linha?.vigenciaPreco ?? '', linha?.referenciaPreco ?? '', r.medicao?.id ?? '', r.medicao?.parcial ? 'Parcial' : 'Concluída',
      ])),
    ];
  }

  function linhasExportadas() {
    const porChamado = visao === 'Por chamado';
    const linhas = exibidos.flatMap(g => detalhe ? g.linhas.map(l => [
      g.nome, l.rotulo, br(l.centavos),
      ...(l.chamado ? [codigoManutencao(l.chamado.numero), l.chamado.unidade.nome,
        l.chamado.contrato?.numero ?? '', l.chamado.contrato?.processoSei ?? '',
        l.chamado.medicao?.id ?? '', l.chamado.medicao?.parcial ? 'Parcial' : 'Concluída'] : []),
    ]) : [[g.nome, br(g.centavos)]]);
    if (porChamado) {
      return [[...cabecalho, 'Número do chamado', 'Unidade', 'Contrato', 'Processo SEI',
        'Versão da medição', 'Conferência do lote'], ...linhas];
    }
    return [
      ...(contrato ? [['Contrato', contratos.get(contrato)?.numero ?? '']] : []),
      ...(processo ? [['Processo SEI', processo]] : []),
      ['Total atendido até o momento (R$)', br(acumulado)], [], cabecalho, ...linhas,
    ];
  }

  function linhasDaVisao() {
    return fiscal ? [colunasFiscais, ...linhasFiscais] : analise ? linhasDetalhadas() : linhasExportadas();
  }

  function baixar(detalhado = false) {
    const csv = (detalhado && !fiscal ? linhasDetalhadas() : linhasDaVisao()).map(l => l.map(c => '"' + celulaPlanilha(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `gestao-medicoes-${modalidade.toLowerCase()}-${fiscal ? 'certificacao' : detalhado || analise ? 'detalhado' : visao.toLowerCase().replaceAll(' ', '-')}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copiar() {
    setErro('');
    setMensagem('');
    try {
      await navigator.clipboard.writeText(linhasDaVisao().map(l => l.map(celulaPlanilha).join('\t')).join('\n'));
      setMensagem('Dados copiados. Cole na planilha de destino.');
    } catch {
      setErro('A área de transferência está indisponível. Use Baixar CSV.');
    }
  }

  async function copiarParaSei() {
    setErro('');
    setMensagem('');
    const temFicticios = selecao.some(registro => registro.simulacao);
    const colunas = ['Contrato', 'Processo SEI', 'Medição', 'Competência', 'Chamado', 'Unidade', 'Setor', 'Categoria', 'Valor Aprovado (R$)', 'Conferência'];
    const valores = selecao.map(r => [
      r.contrato?.numero ?? '', r.contrato?.processoSei ?? '', r.medicao?.numero ?? '', competenciaMedida(r),
      codigoManutencao(r.numero), r.unidade.nome, r.setor ?? '', r.categoria ?? '', br(r.centavos),
      r.medicao?.parcial ? 'Lote parcial' : 'Concluída',
    ]);
    const linhas = fiscal ? [colunasFiscais, ...linhasFiscais] : analise ? linhasDetalhadas() : [colunas, ...valores];
    const titulo = temFicticios ? 'Simulação · Dados Fictícios' : '';
    const texto = (titulo ? [[titulo], ...linhas] : linhas).map(linha => linha.map(celulaPlanilha).join('\t')).join('\n');
    const html = (titulo ? '<p><strong>Simulação · Dados Fictícios</strong></p>' : '') + tabelaParaColar(linhas);
    try {
      if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        try {
          await navigator.clipboard.write([new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([texto], { type: 'text/plain' }),
          })]);
          setMensagem('Tabela copiada com formatação. Cole no editor do SEI.');
          return;
        } catch {
          // Ainda é possível copiar os dados para uma planilha quando o navegador bloqueia HTML.
        }
      }
      await navigator.clipboard.writeText(texto);
      setMensagem('Dados copiados em texto. Cole em uma planilha para manter as colunas.');
    } catch {
      setErro('Não foi possível copiar. Use Baixar CSV.');
    }
  }

  return <section className="gestao-page gestao-medicoes">
    <header className="page-header">
      <h2>{titulo} · {modalidade === 'CIVIL' ? 'Civil' : 'Equipamentos'}</h2>
      <div className="actions-row">
        <Link to={conferirMedicoes} className="btn btn-outline">Conferir Medições</Link>
        <button type="button" className="btn btn-outline" disabled={!podeExportar} onClick={() => void copiar()}>Copiar para Planilha</button>
        <button type="button" className="btn btn-outline" disabled={!podeExportar} onClick={() => baixar()}>Baixar CSV</button>
        <button type="button" className="btn btn-outline" disabled={!podeExportar} onClick={() => baixar(true)}>Baixar CSV para o CM</button>
        <button type="button" className="btn btn-primary" disabled={!podeExportar} onClick={() => void copiarParaSei()}>Copiar Tabela para o SEI</button>
      </div>
    </header>
    {temSimulacao && <p className="gestao-medicoes-aviso">Simulação com dados fictícios. Use a tabela para testar a cópia e o acompanhamento.</p>}
    <section className="equipamento-secao gestao-medicoes-filtros" aria-label="Filtros de medições">
      <label className="field">Prestador<select value={prestador} onChange={e => { setPrestador(e.target.value); setContrato(''); setMedicao(''); setUnidade(''); setCategoria(''); }}>
        <option value="">Todos os Prestadores</option>
        {[...prestadores].sort((a, b) => ordenar(a[1], b[1])).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label className="field">Contrato<select value={contrato} onChange={e => { setContrato(e.target.value); setMedicao(''); setUnidade(''); setCategoria(''); }}>
        <option value="">Todos os Contratos</option>
        {[...contratos].sort((a, b) => ordenar(a[1].numero, b[1].numero)).map(([id, c]) => <option key={id} value={id}>{c.numero}</option>)}
      </select></label>
      <label className="field">Unidade<select value={unidade} onChange={e => { setUnidade(e.target.value); setMedicao(''); }}>
        <option value="">Todas as Unidades</option>
        {[...unidades].sort((a, b) => ordenar(a[1], b[1])).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label className="field">Categoria<select value={categoria} onChange={e => { setCategoria(e.target.value); setMedicao(''); }}>
        <option value="">Todas as Categorias</option>
        {categorias.map(nome => <option key={nome}>{nome}</option>)}
      </select></label>
      <label className="field">Competência Inicial<input type="month" value={inicio} max={fim || undefined} onChange={e => { setInicio(e.target.value); setMedicao(''); }} /></label>
      <label className="field">Competência Final<input type="month" value={fim} min={inicio || undefined} onChange={e => { setFim(e.target.value); setMedicao(''); }} /></label>
      <label className="field">Medição<select value={medicao} onChange={e => setMedicao(e.target.value)}>
        <option value="">Todas as Medições</option>
        {gruposOrdenados.map(([id, g]) => <option key={id} value={id}>{g.nome}</option>)}
      </select></label>
    </section>
    {processo && <p className="cadastro-sub">Processo SEI {processo}</p>}
    {aConciliar.length > 0 && <details className="equipamento-secao gestao-medicoes-pendencias">
      <summary>Chamados com Valores Históricos a Conciliar ({aConciliar.length})</summary>
      <p>Os totais e a exportação incluem apenas os chamados com valor conciliado.</p>
      <ul>{aConciliar.map(r => <li key={r.id}>
        <Link to={`/manutencoes/${r.id}?visao=medicao`}>{codigoManutencao(r.numero)} · {r.titulo}</Link>
      </li>)}</ul>
    </details>}
    {parcial && <p role="status" className="gestao-medicoes-aviso">Há medições parcialmente conferidas neste recorte. Os valores incluem apenas os chamados já conferidos.</p>}
    <dl className="gestao-medicoes-totais">
      <div><dt>Total Atendido até o Momento</dt><dd>{moeda(acumulado)}</dd></div>
      <div><dt>{medicao ? (parcial ? 'Total parcial da medição' : 'Total da medição selecionada') : 'Total geral da tabela'}</dt><dd>{moeda(total)}</dd></div>
      <div><dt>Chamados Conferidos na Seleção</dt><dd>{selecao.length}</dd></div>
    </dl>
    {(falha || erro) && <p role="alert">{falha || erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    <section className="equipamento-secao gestao-medicoes-resultados">
      <div className="actions-row gestao-medicoes-visoes" role="group" aria-label="Agrupar medições">
        {visoes.map(v => <button key={v} type="button" className={`btn ${!fiscal && !analise && visao === v ? 'btn-primary' : 'btn-outline'}`}
          aria-pressed={!fiscal && !analise && visao === v} onClick={() => { setVisao(v); setAnalise(false); setFiscal(false); setFechados([]); }}>{v}</button>)}
        <button type="button" className={`btn ${analise ? 'btn-primary' : 'btn-outline'}`} aria-pressed={analise}
          onClick={() => { setAnalise(true); setFiscal(false); }}>Consumo e Recorrência</button>
        <button type="button" className={`btn ${fiscal ? 'btn-primary' : 'btn-outline'}`} aria-pressed={fiscal}
          onClick={() => { setFiscal(true); setAnalise(false); }}>Certificação Fiscal</button>
      </div>
      {carregando ? <p role="status">Carregando medições conferidas…</p> : fiscal ? (linhasFiscais.length ?
        <div className="medicao-prestador-tabela gestao-medicoes-tabela"><table aria-label="Certificação Fiscal">
          <thead><tr>{colunasFiscais.map(titulo => <th key={titulo} scope="col">{titulo}</th>)}</tr></thead>
          <tbody>{linhasFiscais.map((linha, i) => <tr key={i}>{linha.map((valor, j) => <td key={j}>{valor}</td>)}</tr>)}</tbody>
        </table></div> : <p className="gestao-medicoes-vazio" role="status">Nenhuma certificação fiscal registrada para os filtros selecionados.</p>
      ) : analise ? <GestaoMedicoesAnalise selecao={selecao} registros={registros.filter(conciliados)} /> : !exibidos.length && !falha ?
        <p className="gestao-medicoes-vazio" role="status">Nenhuma medição conferida para os filtros selecionados.</p> : exibidos.length > 0 &&
        <div className="medicao-prestador-tabela gestao-medicoes-tabela" role="region" aria-label="Tabela de medições" tabIndex={0}><table>
          <thead><tr>{cabecalho.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          {exibidos.map(g => <tbody key={g.id}>
            <tr className="gestao-medicoes-subtotal">
              <th scope="row" colSpan={detalhe ? 2 : 1}>{detalhe ?
                <button type="button" className="btn btn-link" aria-expanded={!fechados.includes(g.id)}
                  onClick={() => setFechados(ids => ids.includes(g.id) ? ids.filter(id => id !== g.id) : [...ids, g.id])}>{g.nome}</button> : g.nome}
                {g.parcial && <span className="gestao-medicoes-parcial">Parcial</span>}
              </th>
              <td>{moeda(g.centavos)}</td>
            </tr>
            {detalhe && !fechados.includes(g.id) && g.linhas.map(l => <tr key={l.id}>
              <td></td><td>{l.chamado ? <Link to={`/manutencoes/${l.chamado.id}?visao=medicao`}>{l.rotulo}</Link> : l.rotulo}</td><td>{moeda(l.centavos)}</td>
            </tr>)}
          </tbody>)}
          <tfoot><tr><th scope="row" colSpan={detalhe ? 2 : 1}>Total Geral</th><td>{moeda(total)}</td></tr></tfoot>
        </table></div>}
    </section>
  </section>;
}
