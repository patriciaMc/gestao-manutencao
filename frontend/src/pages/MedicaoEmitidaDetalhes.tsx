import { useState } from 'react';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { codigoManutencao, formatarData } from '../utils/format';
import type { DocumentoMedicao } from './MedicaoPrestadorArquivos';

const moeda = (valor: number | null | undefined) => valor == null ? 'Não informado' : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** O documento é consultado somente ao expandir; downloads continuam protegidos pela API. */
export function MedicaoEmitidaDetalhes({ id, numero, chamadoId }: { id: string; numero: string; chamadoId: string }) {
  const [aberto, setAberto] = useState(false);
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<DocumentoMedicao>(`/medicao-prestador/${encodeURIComponent(id)}`),
    aberto, 'Não foi possível carregar os detalhes da medição.',
  );
  return <details className="medicao-emitida-detalhes" onToggle={(evento) => setAberto(evento.currentTarget.open)}>
    <summary>Mais Detalhes<span className="gestao-sr-only"> da medição {numero}</span></summary>
    {aberto && <div className="medicao-emitida-conteudo">
      {carregando && <p role="status">Carregando detalhes…</p>}
      {falha && <div role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></div>}
      {!carregando && !falha && dados && <>
        <dl className="medicao-emitida-dados">
          <div><dt>Empresa</dt><dd>{dados.empresa.nome}</dd></div>
          <div><dt>Emitida por</dt><dd>{dados.emitidoPor || 'Não informado'}</dd></div>
          <div><dt>Data de Emissão</dt><dd>{formatarData(dados.emitidaEm)}</dd></div>
          <div><dt>Total da Medição</dt><dd>{moeda(dados.total)}</dd></div>
        </dl>
        {dados.chamados.filter((chamado) => chamado.id === chamadoId).map((chamado) => <section key={chamado.id} className="medicao-emitida-chamado" aria-label={`Detalhes do chamado ${codigoManutencao(chamado.numero)}`}>
          <dl className="medicao-emitida-dados">
            <div><dt>Unidade / Local</dt><dd>{[chamado.unidade, chamado.local].filter(Boolean).join(' · ')}</dd></div>
            <div><dt>Contrato</dt><dd>{chamado.contrato || 'Não informado'}</dd></div>
            <div><dt>Ordem de Serviço</dt><dd>{chamado.os == null ? 'Não informada' : `OS-${String(chamado.os).padStart(4, '0')}`}</dd></div>
            <div><dt>Conclusão do Serviço</dt><dd>{chamado.encerradoEm ? formatarData(chamado.encerradoEm) : 'Não informada'}</dd></div>
          </dl>
          {chamado.relatorioExecucao && <div className="medicao-emitida-relatorio"><h5>Relatório de Execução</h5><p>{chamado.relatorioExecucao}</p></div>}
          {chamado.linhas.length ? <div className="medicao-prestador-tabela"><table aria-label={`Itens da medição ${numero} do chamado ${codigoManutencao(chamado.numero)}`}>
            <thead><tr>{['Origem', 'Código', 'Descrição', 'Quantidade', 'Valor aplicado', 'Total'].map((coluna) => <th scope="col" key={coluna}>{coluna}</th>)}</tr></thead>
            <tbody>{chamado.linhas.map((linha, i) => <tr key={linha.id ?? i}>
              <td>{linha.origem === 'ORCAMENTO' ? 'Orçamento' : linha.origem || 'Não informada'}</td><td>{linha.codigo || 'Não informado'}</td><td>{linha.descricao}</td>
              <td>{linha.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}{linha.unidade && ` ${linha.unidade}`}</td><td>{moeda(linha.unitario)}</td><td>{moeda(linha.total)}</td>
            </tr>)}</tbody>
          </table></div> : <p>Nenhum item registrado neste documento.</p>}
        </section>)}
      </>}
    </div>}
  </details>;
}
