import { useState } from 'react';
import { mesMedicao } from '../utils/periodosMedicao';
import { formatarMoeda } from '../utils/format';
import type { RegistroMedicao } from './GestaoMedicoes';

const agrupar = {
  unidade: 'Unidade', setor: 'Setor', categoria: 'Categoria', item: 'Item do Contrato', problema: 'Problema',
} as const;
const dinheiro = (centavos: number) => formatarMoeda(centavos / 100);
export const competenciaMedida = (r: RegistroMedicao) => r.medicao?.periodo?.competencia ?? r.conferidoMedicaoEm.slice(0, 7);
const quantidade = (valor: number | undefined) => valor === undefined ? '—' : valor.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const chaveItem = (r: RegistroMedicao, codigo: string, unidade: string | null) => JSON.stringify([r.contrato?.id, codigo, unidade]);

type ChamadoConciliado = RegistroMedicao & { centavos: number };

export function GestaoMedicoesAnalise({ selecao, registros }: { selecao: ChamadoConciliado[]; registros: ChamadoConciliado[] }) {
  const [dimensao, setDimensao] = useState<keyof typeof agrupar>('unidade');
  const ranking = new Map<string, { chamados: number; centavos: number }>();
  const meses = new Map<string, { chamados: number; centavos: number }>();
  const itens = new Map<string, {
    codigo: string; descricao: string; contrato: string; unidade: string | null;
    medido: number; centavos: number; acumulado: number; anterior: number; contratado?: number; vigencia?: string | null;
  }>();
  for (const chamado of selecao) {
    const nome = {
      unidade: chamado.unidade.nome,
      setor: chamado.setor ? `${chamado.unidade.nome} · ${chamado.setor}` : 'Setor não informado',
      categoria: chamado.categoria ?? 'Categoria não informada',
      item: [chamado.contrato?.numero, chamado.itemContrato].filter(Boolean).join(' · ') || 'Item não informado',
      problema: chamado.titulo || chamado.descricaoProblema || 'Problema sem título',
    }[dimensao];
    const competencia = competenciaMedida(chamado);
    for (const [mapa, chave] of [[ranking, nome], [meses, competencia]] as const) {
      const atual = mapa.get(chave) ?? { chamados: 0, centavos: 0 };
      mapa.set(chave, { chamados: atual.chamados + 1, centavos: atual.centavos + chamado.centavos });
    }
    for (const linha of chamado.linhas ?? []) {
      if (linha.origem !== 'LICITACAO' || !linha.codigo) continue;
      const chave = chaveItem(chamado, linha.codigo, linha.unidade);
      const item = itens.get(chave) ?? { codigo: linha.codigo, descricao: linha.descricao, contrato: chamado.contrato?.numero ?? '',
        unidade: linha.unidade, medido: 0, anterior: 0, acumulado: 0, centavos: 0 };
      item.medido += linha.quantidade;
      item.centavos += Math.round(linha.total * 100);
      itens.set(chave, item);
    }
  }
  const ordemMeses = [...meses].sort(([a], [b]) => a.localeCompare(b));
  const primeiraCompetencia = ordemMeses[0]?.[0];
  const ultimaCompetencia = ordemMeses.at(-1)?.[0];
  for (const chamado of registros) {
    const competencia = competenciaMedida(chamado);
    if (!ultimaCompetencia || competencia > ultimaCompetencia) continue;
    for (const linha of chamado.linhas ?? []) {
      if (linha.origem !== 'LICITACAO' || !linha.codigo) continue;
      const item = itens.get(chaveItem(chamado, linha.codigo, linha.unidade));
      if (!item) continue;
      item.acumulado += linha.quantidade;
      if (competencia < primeiraCompetencia) item.anterior += linha.quantidade;
      if ((linha.vigenciaPreco ?? '') >= (item.vigencia ?? '')) {
        item.vigencia = linha.vigenciaPreco;
        item.contratado = linha.quantidadeContratada ?? undefined;
      }
    }
  }
  const recentes = ordemMeses.slice(-3);
  const media = recentes.length < 2 ? null : Math.round(recentes.reduce((soma, [, mes]) => soma + mes.centavos, 0) / recentes.length);
  if (!selecao.length) return <p className="gestao-medicoes-vazio">Nenhuma medição conferida para os filtros selecionados.</p>;
  return <div className="gestao-medicoes-analise">
    <label className="field">Analisar por
      <select value={dimensao} onChange={e => setDimensao(e.target.value as keyof typeof agrupar)}>
        {Object.entries(agrupar).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select>
    </label>
    <div className="medicao-prestador-tabela"><table aria-label="Consumo e Recorrência">
      <thead><tr><th scope="col">{agrupar[dimensao]}</th><th scope="col">Chamados Conferidos</th><th scope="col">Consumo Conferido</th></tr></thead>
      <tbody>{[...ranking].sort((a, b) => b[1].centavos - a[1].centavos || a[0].localeCompare(b[0], 'pt-BR')).map(([nome, total]) =>
        <tr key={nome}><th scope="row">{nome}</th><td>{total.chamados}</td><td>{dinheiro(total.centavos)}</td></tr>)}</tbody>
    </table></div>
    <h3>Histórico por Competência</h3>
    <div className="medicao-prestador-tabela"><table>
      <thead><tr><th scope="col">Competência</th><th scope="col">Chamados Conferidos</th><th scope="col">Consumo Conferido</th></tr></thead>
      <tbody>{ordemMeses.map(([mes, total]) => <tr key={mes}><th scope="row">{mesMedicao(mes)}</th><td>{total.chamados}</td><td>{dinheiro(total.centavos)}</td></tr>)}</tbody>
    </table></div>
    {media !== null && <p>Referência mensal para planejamento <strong>{dinheiro(media)}</strong>, média das últimas {recentes.length} competências com medição na seleção.</p>}
    {itens.size > 0 && <>
      <h3>Quantidades dos Itens Licitados</h3>
      <p>O saldo considera todos os chamados conferidos do contrato até a última competência da seleção, com a quantidade contratada da última vigência medida.</p>
      <div className="medicao-prestador-tabela"><table>
        <thead><tr>{['Contrato', 'Item', 'Unidade de Medida', 'Contratado', 'Medido Anterior', 'Medido na Seleção', 'Saldo do Contrato', 'Valor na Seleção'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{[...itens].map(([chave, item]) => <tr key={chave}><td>{item.contrato}</td><th scope="row">{item.codigo} · {item.descricao}</th>
          <td>{item.unidade}</td><td>{quantidade(item.contratado)}</td><td>{quantidade(item.anterior)}</td><td>{quantidade(item.medido)}</td>
          <td>{quantidade(item.contratado === undefined ? undefined : item.contratado - item.acumulado)}</td><td>{dinheiro(item.centavos)}</td></tr>)}</tbody>
      </table></div>
    </>}
  </div>;
}
