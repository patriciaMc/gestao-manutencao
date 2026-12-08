import { dadosPreenchidos } from './FichaCivil';
import { NumeroChamado } from '../../components/NumeroChamado';
import { useId, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { api } from '../../api/client';
import type { RelatorioManutencoes } from '../../types';
import { codigoManutencao, formatarMoeda, statusManutencaoExibido } from '../../utils/format';
import type { Unidade } from '../GestaoUnidade';
import './VistoriaUnidade.css';

const referencias = [
  ['RDC 50 · Projetos Físicos de Saúde', 'https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2002/res0050_21_02_2002.html'],
  ['Vigilância Sanitária de Joinville · PBA e Serviços', 'https://www.joinville.sc.gov.br/institucional/ses/dvs/uvi/'],
  ['CBMSC · Instruções Normativas', 'https://cbm.sc.gov.br/index.php/sci/instrucoes-normativas'],
  ['Ministério da Saúde · Infraestrutura de Saúde', 'https://www.gov.br/saude/pt-br/assuntos/novo-pac-saude/faq'],
];
const odonto = ['Anvisa · Roteiro de Inspeção Odontológica e RDC 1.002/2025', 'https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2026/anvisa-avanca-na-fiscalizacao-baseada-em-risco-com-novo-roteiro-para-servicos-odontologicos'];
const ehOdonto = (nome: string) => /odont|dent[aá]/i.test(nome);
const normas = (unidade: Unidade) => /ubsf/i.test(unidade.tipo + unidade.nome) || unidade.setores.some(({ nome }) => ehOdonto(nome))
  ? [...referencias, odonto] : referencias;

export function NormasDaUnidade({ unidade }: { unidade: Unidade }) {
  return <details className="equipamento-secao unidade-detalhe">
    <summary><h3>Normas e Referências</h3></summary>
    <ul>{normas(unidade).map(([nome, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{nome}</a></li>)}</ul>
  </details>;
}

type LayoutAgendado = {
  id: string; titulo: string; dataPrevista: string; processoSei?: string;
  iniciadaEm?: string | null; pbaFormato?: string; observacoes?: string;
};
type TipoVistoria = 'PREVENTIVA' | 'ALTERACAO_LAYOUT';
const rotulosTipo = { PREVENTIVA: 'Preventiva', ALTERACAO_LAYOUT: 'Alteração de Layout' };
const categorias = [
  { id: 'alvenaria', nome: 'Alvenaria, piso e esquadrias', colunas: ['Fissuras', 'Juntas', 'Reboco', 'Pintura', 'Piso', 'Portas', 'Fechaduras', 'Janelas', 'Teto e infiltração'] },
  { id: 'hidraulica', nome: 'Hidráulica', colunas: ['Ralos', 'Sifões', 'Torneiras', 'Tampas', 'Descarga', 'Válvulas de pia', 'Louças', 'Drenos'] },
  { id: 'eletrica', nome: 'Elétrica', colunas: ['Luminárias', 'Lâmpadas', 'Tomadas', 'Interruptores', 'Luz de emergência'] },
  { id: 'calhas', nome: 'Calhas e drenagem', itens: ['Limpeza das calhas, bocais e tubos de descida', 'Vedação, presença e estado dos rufos', 'Pingadeiras e escoamento'] },
  { id: 'cobertura', nome: 'Cobertura e telhas', itens: ['Estrutura do telhado', 'Encaixe e fixação das telhas', 'Limpeza e necessidade de substituição'] },
  { id: 'outros', nome: 'Outros serviços', colunas: ['Quadro e disjuntores', 'Ventilação', 'Rede de dados', 'Acessibilidade', 'Sinalização e rotas de fuga'] },
  { id: 'odonto', nome: 'Odontologia', colunas: ['Cadeira e periféricos', 'Compressor e sucção', 'Pontos de água e esgoto', 'Fluxo de instrumentais'], odonto: true },
];
const documentosPorTipo: Record<TipoVistoria, string[]> = {
  PREVENTIVA: ['Registro das últimas manutenções e próximas datas', 'Laudos e testes aplicáveis', 'Registros de limpeza dos reservatórios', 'PPCI ou RPCI e atestado, quando aplicáveis'],
  ALTERACAO_LAYOUT: ['Processo SEI e autorização da alteração', 'PBA aprovado e planta da situação atual', 'Projeto ou planta proposta dos ambientes afetados', 'Registro de acessibilidade e das rotas de fuga', 'PPCI ou RPCI e eventual revisão, quando aplicável'],
};
type Selecao = {
  tipo: TipoVistoria; ambientes: Unidade['setores']; categoriasIds: string[];
  documentos: string[]; processoSei?: string;
};

const data = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/');

function Grade({ itens }: { itens: string[] }) {
  return <table><thead><tr><th scope="col">Item a Verificar</th>{['C', 'NC', 'NA', 'NV'].map((sigla) => <th scope="col" key={sigla}>{sigla}</th>)}</tr></thead>
    <tbody>{itens.map((item) => <tr key={item}><td>{item}</td>
      {['C', 'NC', 'NA', 'NV'].map((sigla) => <td key={sigla}><input type="checkbox" aria-label={item + ' — ' + sigla} /></td>)}</tr>)}</tbody></table>;
}

function Documento({ unidade, layouts, relatorio, contexto, selecao }: { unidade: Unidade; layouts?: LayoutAgendado[]; relatorio?: RelatorioManutencoes; contexto: string; selecao: Selecao }) {
  const infra = unidade.dadosGestao;
  const documentos = [...(unidade.documentosGestao ?? [])].sort((a, b) => b.data.localeCompare(a.data));
  const edificacoes = infra?.edificacoes ?? [];
  const reservatorios = infra?.reservatorios ?? [];
  const fichasCivis = [
    { id: unidade.id, nome: 'Visão Geral da Unidade', itens: dadosPreenchidos('UNIDADE', infra?.fichaCivil?.unidade) },
    ...edificacoes.map(e => ({ ...e, itens: dadosPreenchidos('EDIFICACAO', infra?.fichaCivil?.edificacoes?.[e.id]) })),
    ...selecao.ambientes.map(s => ({ ...s, itens: dadosPreenchidos('AMBIENTE', infra?.fichaCivil?.ambientes?.[s.id]) })),
  ].filter(ficha => ficha.itens.length);
  const emissao = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date());
  const legenda = <p className="legenda">C · Conforme ·  NC · Não Conforme ·  NA · Não se Aplica ·  NV · Não Verificado</p>;

  return <>
    <button className="imprimir" id="imprimir">Imprimir ou Salvar em PDF</button>
    <section className="capa"><p>{rotulosTipo[selecao.tipo]} · {contexto}</p><h1>Caderno de Vistoria da Unidade</h1><h2>{unidade.nome}</h2>
      <p>{unidade.endereco || 'Endereço não informado'}</p><p>Emissão em {emissao}</p>
      {selecao.tipo === 'ALTERACAO_LAYOUT' && selecao.processoSei && <p>Processo SEI {selecao.processoSei}</p>}
    </section>
    <section><h2>Resumo da Unidade</h2>
      <p>Tipo {unidade.tipo} · Responsável {unidade.responsavel?.nome || 'não informado'}</p>
      <p>{unidade.setores.length} ambientes · {edificacoes.length} edificações · {documentos.filter((d) => d.tipo === 'PBA').length} registros de PBA · {documentos.filter((d) => d.tipo === 'LAUDO').length} laudos</p>
      <h3>Infraestrutura Registrada</h3>
      <p>{reservatorios.length ? reservatorios.map((r) => typeof r === 'number' ? r + ' L' : `${r.quantidade} × ${r.capacidadeLitros} L (${r.tipo === 'CISTERNA' ? 'cisterna' : 'caixa-d’água'})`).join(' · ') : 'Reservatórios sem cadastro'}</p>
      {edificacoes.map((e) => <div key={e.id}><h4>{e.nome}</h4>
        <p>PPCI {e.ppci?.numero || e.ppci?.processo || 'sem número informado'} · Atestado {e.atestado?.validade ? 'com validade até ' + data(e.atestado.validade) : 'sem validade informada'}</p>
        <ul>{e.sistemas?.filter((s) => s.existencia !== 'DESCONHECIDO' || s.instalado != null).map((s) => <li key={s.tipo}>{s.tipo} · Previsto {s.previsto ?? '—'} · Instalado {s.instalado ?? '—'} · {s.condicao === 'DESCONHECIDO' ? 'Condição não informada' : s.condicao}</li>)}</ul>
        {e.observacoes && <p>{e.observacoes}</p>}
      </div>)}
      {fichasCivis.length > 0 && <>
        <h3>Ficha Técnica de Manutenção Civil</h3>
        {fichasCivis.map(ficha => <div key={ficha.id}><h4>{ficha.nome}</h4>
          <ul>{ficha.itens.map(([rotulo, valor]) => <li key={rotulo}><strong>{rotulo}</strong> · {valor}</li>)}</ul>
        </div>)}
      </>}
      <h3>PBA e Laudos Cadastrados</h3>
      {documentos.length ? <ul>{documentos.map((d) => <li key={d.id}>{d.tipo === 'PBA' ? 'PBA' : 'Laudo'} · {data(d.data)} · {d.titulo}{d.referencia && ' · ' + d.referencia}</li>)}</ul> : <p>Sem documentos cadastrados.</p>}
      <h3>Alterações de Layout Abertas</h3>
      {layouts ? (layouts.length ? <ul>{layouts.map((l) => <li key={l.id}>{l.titulo} · {l.iniciadaEm ? 'Em andamento' : 'Prevista'} · {data(l.dataPrevista)}
        {l.processoSei && ' · SEI ' + l.processoSei}{l.pbaFormato && ' · PBA anexado'}{l.observacoes && <p className="obs">{l.observacoes}</p>}</li>)}</ul> : <p>Nenhuma alteração aberta.</p>) : <p>Consulta indisponível para esta emissão.</p>}
    </section>
    <section><h2>Relatórios de Manutenção da Unidade</h2>
      {relatorio ? <>
        <h3>Quantitativo</h3>
        <p>{relatorio.total} chamados · {relatorio.emAndamento} em andamento · {relatorio.concluidas} concluídos · {relatorio.negadas} negados · {relatorio.baixadas} baixados</p>
        <p>Custo registrado {formatarMoeda(relatorio.custoTotal)} · Prazo médio {relatorio.tempoMedioDias == null ? 'não informado' : relatorio.tempoMedioDias + ' dias'}</p>
        {relatorio.truncado && <p>Totais calculados sobre os registros mais recentes retornados pelo relatório.</p>}
        <h3>Qualitativo · Chamados Mais Recentes</h3>
        {relatorio.itens.length ? <ul>{[...relatorio.itens].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 10).map((m) =>
          <li key={m.numero}><NumeroChamado codigo={codigoManutencao(m.numero)} para={`/manutencoes/${m.id}`} /> · {m.titulo} · {statusManutencaoExibido(m).texto} · {data(m.criadoEm)}{m.equipamento && ' · ' + m.equipamento}</li>)}</ul> : <p>Sem chamados registrados.</p>}
      </> : <p>Relatórios indisponíveis para esta emissão.</p>}
    </section>
    {selecao.documentos.length > 0 && <section className="folha">
      <h2>Conferência Documental · {rotulosTipo[selecao.tipo]}</h2>{legenda}<Grade itens={selecao.documentos} />
      <h3>Pendências Documentais</h3><div className="linhas"><div /><div /><div /></div>
    </section>}
    {selecao.ambientes.map(ambiente => {
      const categoriasDoAmbiente = categorias.filter(c => c.colunas && selecao.categoriasIds.includes(c.id) &&
        (!c.odonto || ehOdonto(ambiente.nome)));
      return <section className="folha folha-ambiente" key={ambiente.id}>
        <p className="ambiente-contexto">{unidade.nome} · {rotulosTipo[selecao.tipo]}</p>
        <h2>{ambiente.nome}</h2>
        {categoriasDoAmbiente.length > 0 ? <>{legenda}<div className="categorias-ambiente">
          {categoriasDoAmbiente.map(c => <div className="categoria-ambiente" key={c.id}>
            <h3>{c.nome}</h3><Grade itens={c.colunas ?? []} />
          </div>)}
        </div></> : <p>Espaço para observações do ambiente.</p>}
        <h3>Anotações e Providências</h3><div className="linhas"><div /><div /><div /></div>
      </section>;
    })}
    {categorias.filter(c => c.itens && selecao.categoriasIds.includes(c.id)).map(c =>
      <section className="folha" key={c.id}><p>Vistoria geral da edificação</p><h2>{c.nome}</h2>
        {legenda}<Grade itens={c.itens ?? []} />
        <h3>Anotações e Providências</h3><div className="linhas"><div /><div /><div /></div>
      </section>)}
    <section className="folha contracapa"><h2>Registro da Vistoria</h2>
      <p>Data da vistoria ____________________________________</p><p>Responsável e assinatura ____________________________________</p>
      <h3>Referências Oficiais</h3><ul>{normas(unidade).map(([nome, url]) => <li key={url}><a href={url}>{nome}</a></li>)}</ul>
      <p>{unidade.nome} · Emitido em {emissao}</p>
    </section>
  </>;
}

const estilo = `
@page{size:A4;margin:15mm}
body{font:14px system-ui,sans-serif;color:#163247;max-width:810px;margin:24px auto}
h2{color:#164775;border-bottom:2px solid #8ac2c4;padding-bottom:8px}
h3{color:#176363} p,li{line-height:1.55} li{margin-bottom:5px}
.capa{background:#123957;color:white;border-left:14px solid #43b1ac;padding:26mm 13mm;min-height:175mm}
.capa h1{font-size:42px;max-width:450px}.capa h2{color:#ddf5f3}
.contracapa{background:#eaf5f5;padding:12mm;border-top:8px solid #176363}
table{border-collapse:collapse;width:100%;font-size:12px} thead{background:#164775;color:white}
th,td{border:1px solid #cfdee5;padding:5px 9px} td:not(:first-child){text-align:center;width:6%}
tbody tr:nth-child(even){background:#eef5f7}
.folha-ambiente .ambiente-contexto{margin:0;color:#426078}.folha-ambiente h2{font-size:26px;margin:6px 0 10px}
.categorias-ambiente{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;align-items:start}
.categoria-ambiente{break-inside:avoid}.categoria-ambiente h3{margin:0 0 5px;font-size:14px}
.categoria-ambiente table{font-size:11px}.categoria-ambiente th,.categoria-ambiente td{padding:3px 5px}
.categoria-ambiente input{margin:0;vertical-align:middle}
@media screen and (max-width:620px){.categorias-ambiente{grid-template-columns:1fr}}
.legenda{font-size:12px;color:#15405b}.linhas div{height:21px;border-bottom:1px solid #9ab1bf}
.obs{white-space:pre-wrap}.imprimir{padding:10px 16px;background:#164775;color:white;border:0;border-radius:6px;margin-bottom:14px;cursor:pointer}
@media print{body{margin:0;max-width:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}.capa{break-after:page}.folha{break-before:page}.imprimir{display:none}tr{break-inside:avoid}}
`;

export function useEmitirVistoria(rota: string, contexto: string, tipoInicial: TipoVistoria = 'PREVENTIVA', setoresIniciais: string[] = [], processoSei?: string) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const [unidade, setUnidade] = useState<Unidade>();
  const [tipo, setTipo] = useState(tipoInicial);
  const [todos, setTodos] = useState(true);
  const [ambientes, setAmbientes] = useState<string[]>([]);
  const [categoriasIds, setCategorias] = useState<string[]>([]);
  const [documentos, setDocumentos] = useState<string[]>([]);
  const ambientesSelecionados = unidade?.setores.filter(s => todos || ambientes.includes(s.id)) ?? [];
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  async function configurar() {
    if (!rota || carregando) return;
    setErro('');
    setCarregando(true);
    try {
      const dados = await api.get<Unidade>(rota);
      const sugestoes = dados.setores.filter(s => setoresIniciais.includes(s.id) || setoresIniciais.includes(s.nome)).map(s => s.id);
      setUnidade(dados);
      setTipo(tipoInicial);
      setTodos(!sugestoes.length);
      setAmbientes(sugestoes);
      setCategorias(categorias.filter(c => (!c.colunas || dados.setores.length > 0) && (!c.odonto || dados.setores.some(s => ehOdonto(s.nome)))).map(c => c.id));
      setDocumentos(documentosPorTipo[tipoInicial]);
      dialogo.current?.showModal();
    } catch { setErro('Não foi possível carregar os ambientes da unidade.'); }
    finally { setCarregando(false); }
  }

  async function emitir() {
    if (!unidade || carregando) return;
    setErro('');
    const previa = window.open('', '_blank');
    if (!previa) { setErro('Permita a abertura de uma nova aba para emitir o caderno.'); return; }
    previa.opener = null;
    previa.document.body.textContent = 'Preparando caderno de vistoria…';
    setCarregando(true);
    try {
      const selecao = { tipo, ambientes: ambientesSelecionados, categoriasIds, documentos, processoSei };
      const consultaRelatorio = api.get<RelatorioManutencoes>('/relatorios/manutencoes?' + new URLSearchParams({ unidadeId: unidade.id }))
        .catch(() => undefined);
      const filtros = new URLSearchParams({ unidadeId: unidade.id, tipo: 'ALTERACAO_LAYOUT', situacao: 'abertas' });
      const layouts: LayoutAgendado[] = [];
      let consultaCompleta = true;
      try {
        let pagina = 1;
        for (;;) {
          filtros.set('pagina', String(pagina++));
          const resultado = await api.get<{ itens: LayoutAgendado[]; total: number }>('/programacoes-manutencao?' + filtros);
          layouts.push(...resultado.itens);
          if (!resultado.itens.length || layouts.length >= resultado.total) break;
        }
      } catch { consultaCompleta = false; }
      const relatorio = await consultaRelatorio;
      const html = renderToStaticMarkup(<Documento unidade={unidade} layouts={consultaCompleta ? layouts : undefined} relatorio={relatorio} contexto={contexto} selecao={selecao} />);
      previa.document.open();
      previa.document.write(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Caderno de Vistoria</title><style>${estilo}</style><body>${html}</body></html>`);
      previa.document.close();
      previa.document.getElementById('imprimir')?.addEventListener('click', () => previa.print());
      dialogo.current?.close();
    } catch {
      previa.close();
      setErro('Não foi possível carregar os dados da unidade para emitir o caderno.');
    } finally { setCarregando(false); }
  }
  function alternar(lista: string[], valor: string) {
    return lista.includes(valor) ? lista.filter(item => item !== valor) : [...lista, valor];
  }
  const precisaAmbientes = categorias.some(c => c.colunas && categoriasIds.includes(c.id));
  const modal = <dialog ref={dialogo} className="equipamento-secao configuracao-caderno" aria-labelledby={tituloId}>
    <h3 id={tituloId}>Gerar Caderno de Vistoria</h3>
    <p>{unidade?.nome}</p>
    <label className="field">Tipo de Vistoria<select value={tipo} disabled={carregando} onChange={e => {
      const escolhido = e.target.value as TipoVistoria;
      setTipo(escolhido);
      setDocumentos(documentosPorTipo[escolhido]);
    }}>{Object.entries(rotulosTipo).map(([id, nome]) => <option value={id} key={id}>{nome}</option>)}</select></label>
    <fieldset disabled={carregando}>
      <legend>Ambientes · {ambientesSelecionados.length}</legend>
      <label><input type="checkbox" checked={todos} onChange={e => setTodos(e.target.checked)} /> Todos os Ambientes Cadastrados</label>
      {!todos && <div className="configuracao-caderno-opcoes">
        {unidade?.setores.map(s => <label key={s.id}><input type="checkbox" checked={ambientes.includes(s.id)}
          onChange={() => setAmbientes(atual => alternar(atual, s.id))} />{s.nome}</label>)}
      </div>}
      {unidade?.setores.length === 0 && <p>Nenhum ambiente cadastrado. Você ainda pode gerar as verificações gerais e documentais.</p>}
    </fieldset>
    <fieldset disabled={carregando}>
      <legend>Categorias da Vistoria</legend>
      <div className="configuracao-caderno-opcoes">
        {categorias.filter(c => !c.odonto || unidade?.setores.some(s => ehOdonto(s.nome))).map(c =>
          <label key={c.id}><input type="checkbox" checked={categoriasIds.includes(c.id)}
            onChange={() => setCategorias(atual => alternar(atual, c.id))} />{c.nome}</label>)}
      </div>
    </fieldset>
    <fieldset disabled={carregando}>
      <legend>Documentos a Conferir · {rotulosTipo[tipo]}</legend>
      <div className="configuracao-caderno-opcoes">
        {documentosPorTipo[tipo].map(doc => <label key={doc}><input type="checkbox" checked={documentos.includes(doc)}
          onChange={() => setDocumentos(atual => alternar(atual, doc))} />{doc}</label>)}
      </div>
    </fieldset>
    {precisaAmbientes && !ambientesSelecionados.length && <p role="status">Selecione ambientes para as categorias de vistoria por ambiente ou desmarque essas categorias.</p>}
    {erro && <p role="alert">{erro}</p>}
    <div className="actions-row">
      <button type="button" className="btn btn-outline" disabled={carregando} onClick={() => dialogo.current?.close()}>Cancelar</button>
      <button type="button" className="btn btn-primary" disabled={carregando || (!categoriasIds.length && !documentos.length) || (precisaAmbientes && !ambientesSelecionados.length)}
        onClick={() => void emitir()}>{carregando ? 'Preparando…' : 'Gerar caderno'}</button>
    </div>
  </dialog>;
  return { configurar, carregando, erro, modal };
}

export function EmitirVistoria({ rota, contexto, tipo, setores, processoSei }: {
  rota: string; contexto: string; tipo?: TipoVistoria; setores?: string[]; processoSei?: string;
}) {
  const { configurar, carregando, erro, modal } = useEmitirVistoria(rota, contexto, tipo, setores, processoSei);
  return <div><button className="btn btn-primary" type="button" disabled={carregando} onClick={() => void configurar()}>
    {carregando ? 'Preparando caderno…' : 'Emitir caderno de vistoria'}
  </button>{erro && <p role="alert">{erro}</p>}{modal}</div>;
}
