import { mesMedicao } from '../utils/periodosMedicao';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { TipoManutencao } from '../types';
import { codigoManutencao, formatarMoeda } from '../utils/format';
import './GestaoMedicoes.css';

type Registro = {
  id: string; numero: number; titulo: string | null; conferidoMedicaoEm: string; centavos: number;
  unidade: { id: string; nome: string };
  contrato: { id: string; numero: string; processoSei: string | null; prestadorId: string; prestador: { nome: string } } | null;
  medicao: { id: string; numero: string; periodo?: { id: string; competencia: string } } | null;
};

type Linha = { id: string; rotulo: string; centavos: number; chamado?: string };
const visoes = ['Por medição', 'Por unidade', 'Por chamado'] as const;
const ordenar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true });
const br = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');
const moeda = (centavos: number) => formatarMoeda(centavos / 100);

function celulaPlanilha(valor: string) {
  const texto = valor.replace(/[\t\r\n]+/g, ' ');
  return /^\s*[=+\-@]/.test(texto) ? "'" + texto : texto;
}

export function GestaoMedicoes({ modalidade }: { modalidade: TipoManutencao }) {
  const { dados, carregando, falha } = useCarga(
    () => api.get<Registro[]>(`/manutencoes/gestao-medicoes?tipo=${modalidade}`),
    true, 'Não foi possível carregar as medições conferidas.',
  );
  const [prestador, setPrestador] = useState('');
  const [contrato, setContrato] = useState('');
  const [medicao, setMedicao] = useState('');
  const [visao, setVisao] = useState<typeof visoes[number]>('Por medição');
  const [fechados, setFechados] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const registros = dados ?? [];
  const prestadores = new Map(registros.flatMap(({ contrato: c }) => c ? [[c.prestadorId, c.prestador.nome]] as const : []));
  const contratos = new Map(registros.flatMap(({ contrato: c }) => c && (!prestador || c.prestadorId === prestador) ? [[c.id, c]] as const : []));
  const base = registros.filter(r => (!prestador || r.contrato?.prestadorId === prestador) && (!contrato || r.contrato?.id === contrato));
  const grupos = new Map<string, { nome: string; centavos: number; linhas: Map<string, Linha> }>();
  for (const r of base) {
    const id = r.medicao?.periodo?.id ?? r.medicao?.id ?? 'sem-numero';
    if (!grupos.has(id)) grupos.set(id, {
      nome: r.medicao ? `Medição ${r.medicao.numero}${r.medicao.periodo ? ` · ${mesMedicao(r.medicao.periodo.competencia)}${contrato ? '' : ` · ${r.contrato?.numero ?? ''}`}` : ''}${prestador ? '' : ` · ${r.contrato?.prestador.nome ?? ''}`}` : 'Sem número de medição',
      centavos: 0, linhas: new Map(),
    });
    const grupo = grupos.get(id)!;
    grupo.centavos += r.centavos;
    const unidade = visao === 'Por unidade';
    const chave = unidade ? r.unidade.id : r.id;
    const linha = grupo.linhas.get(chave) ?? {
      id: chave, rotulo: unidade ? r.unidade.nome : [codigoManutencao(r.numero), r.titulo].filter(Boolean).join(' · '),
      centavos: 0, chamado: unidade ? undefined : r.id,
    };
    linha.centavos += r.centavos;
    grupo.linhas.set(chave, linha);
  }
  const gruposOrdenados = [...grupos].sort((a, b) => ordenar(a[1].nome, b[1].nome));
  const exibidos = gruposOrdenados.filter(([id]) => !medicao || id === medicao)
    .map(([id, grupo]) => ({ ...grupo, id, linhas: [...grupo.linhas.values()].sort((a, b) => ordenar(a.rotulo, b.rotulo)) }));
  const acumulado = base.reduce((soma, r) => soma + r.centavos, 0);
  const total = exibidos.reduce((soma, grupo) => soma + grupo.centavos, 0);
  const detalhe = visao !== 'Por medição';
  const coluna = visao === 'Por unidade' ? 'Localização' : 'Chamado';
  const processo = contratos.get(contrato)?.processoSei;
  const cabecalho = ['Medição', ...(detalhe ? [coluna] : []), 'Valor total (R$)'];

  function linhasExportadas() {
    return [
      ...(contrato ? [['Contrato', contratos.get(contrato)?.numero ?? '']] : []),
      ...(processo ? [['Processo SEI', processo]] : []), ['Total atendido até o momento (R$)', br(acumulado)], [],
      cabecalho,
      ...exibidos.flatMap(g => detalhe ? [
        ...g.linhas.map(l => [g.nome, l.rotulo, br(l.centavos)]), [g.nome, 'Subtotal', br(g.centavos)],
      ] : [[g.nome, br(g.centavos)]]),
      ['Total geral', ...(detalhe ? [''] : []), br(total)],
    ];
  }

  function baixar() {
    const csv = linhasExportadas().map(l => l.map(c => '"' + celulaPlanilha(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `gestao-medicoes-${modalidade.toLowerCase()}-${visao.toLowerCase().replaceAll(' ', '-')}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copiar() {
    setErro('');
    setMensagem('');
    try {
      await navigator.clipboard.writeText(linhasExportadas().map(l => l.map(celulaPlanilha).join('\t')).join('\n'));
      setMensagem('Dados copiados. Cole na planilha do Google Sheets.');
    } catch {
      setErro('A área de transferência está indisponível. Use Baixar CSV.');
    }
  }

  return <section className="gestao-page gestao-medicoes">
    <header className="page-header">
      <h2>Gestão de Medição · {modalidade === 'CIVIL' ? 'Civil' : 'Equipamentos'}</h2>
      <div className="actions-row">
        <button type="button" className="btn btn-outline" disabled={!exibidos.length} onClick={() => void copiar()}>Copiar para planilha</button>
        <button type="button" className="btn btn-primary" disabled={!exibidos.length} onClick={baixar}>Baixar CSV</button>
      </div>
    </header>
    <section className="equipamento-secao gestao-medicoes-filtros" aria-label="Filtros de medições">
      <label className="field">Prestador<select value={prestador} onChange={e => { setPrestador(e.target.value); setContrato(''); setMedicao(''); }}>
        <option value="">Todos os prestadores</option>
        {[...prestadores].sort((a, b) => ordenar(a[1], b[1])).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label className="field">Contrato<select value={contrato} onChange={e => { setContrato(e.target.value); setMedicao(''); }}>
        <option value="">Todos os contratos</option>
        {[...contratos].sort((a, b) => ordenar(a[1].numero, b[1].numero)).map(([id, c]) => <option key={id} value={id}>{c.numero}</option>)}
      </select></label>
      <label className="field">Medição<select value={medicao} onChange={e => setMedicao(e.target.value)}>
        <option value="">Todas as medições</option>
        {gruposOrdenados.map(([id, g]) => <option key={id} value={id}>{g.nome}</option>)}
      </select></label>
    </section>
    {processo && <p className="cadastro-sub">Processo SEI {processo}</p>}
    <dl className="gestao-medicoes-totais">
      <div><dt>Total atendido até o momento</dt><dd>{moeda(acumulado)}</dd></div>
      <div><dt>{medicao ? 'Total da medição selecionada' : 'Total geral da tabela'}</dt><dd>{moeda(total)}</dd></div>
    </dl>
    {(falha || erro) && <p role="alert">{falha || erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    <section className="equipamento-secao gestao-medicoes-resultados">
      <div className="actions-row gestao-medicoes-visoes" role="group" aria-label="Agrupar medições">
        {visoes.map(v => <button key={v} type="button" className={`btn ${visao === v ? 'btn-primary' : 'btn-outline'}`}
          aria-pressed={visao === v} onClick={() => { setVisao(v); setFechados([]); }}>{v}</button>)}
      </div>
      {carregando ? <p role="status">Carregando medições conferidas…</p> : !exibidos.length && !falha ?
        <p className="gestao-medicoes-vazio" role="status">Nenhuma medição conferida para os filtros selecionados.</p> : exibidos.length > 0 &&
        <div className="medicao-prestador-tabela gestao-medicoes-tabela"><table>
          <thead><tr>{cabecalho.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          {exibidos.map(g => <tbody key={g.id}>
            <tr className="gestao-medicoes-subtotal">
              <th scope="row" colSpan={detalhe ? 2 : 1}>{detalhe ?
                <button type="button" className="btn btn-link" aria-expanded={!fechados.includes(g.id)}
                  onClick={() => setFechados(ids => ids.includes(g.id) ? ids.filter(id => id !== g.id) : [...ids, g.id])}>{g.nome}</button> : g.nome}</th>
              <td>{moeda(g.centavos)}</td>
            </tr>
            {detalhe && !fechados.includes(g.id) && g.linhas.map(l => <tr key={l.id}>
              <td></td><td>{l.chamado ? <Link to={`/manutencoes/${l.chamado}?visao=medicao`}>{l.rotulo}</Link> : l.rotulo}</td><td>{moeda(l.centavos)}</td>
            </tr>)}
          </tbody>)}
          <tfoot><tr><th scope="row" colSpan={detalhe ? 2 : 1}>Total geral</th><td>{moeda(total)}</td></tr></tfoot>
        </table></div>}
    </section>
  </section>;
}
