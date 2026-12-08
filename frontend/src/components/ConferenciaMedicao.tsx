import { mesMedicao } from '../utils/periodosMedicao';
import { useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { LinkArquivoProtegido } from './ArquivoProtegido';
import type { Manutencao, Usuario } from '../types';
import { podeConsultarMedicao } from '../utils/permissoes';
import { formatarDataHora, formatarMoeda } from '../utils/format';
import { baixarMedicao, type DocumentoMedicao } from '../pages/MedicaoPrestadorArquivos';
import './ConferenciaMedicao.css';

export function emConferenciaMedicao(usuario: Pick<Usuario, 'perfil' | 'permissoes'> | null | undefined, m: Manutencao, search: string) {
  return podeConsultarMedicao(usuario) && (m.tipo === 'CIVIL' && m.status === 'AGUARDANDO_MEDICAO' ||
    new URLSearchParams(search).get('visao') === 'medicao' && ['AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(m.status));
}

type Conferencia = { documento: DocumentoMedicao | null; temPdfAssinado: boolean };
export function ConferenciaMedicao({ m, children, aoConferir }: { m: Manutencao; children?: ReactNode; aoConferir?: () => void }) {
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Conferencia>(`/manutencoes/${m.id}/conferencia-medicao`), true, 'Não foi possível consultar os arquivos da medição.');
  const [confirmando, setConfirmando] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const docs = m.ordemServico?.documentos ?? [];
  const os = docs.find(d => d.tipo === 'OS_ASSINADA' && !d.recusadoEm);
  const medicaoLegada = docs.find(d => d.tipo === 'RELATORIO' && !d.recusadoEm);
  const documento = dados?.documento;
  const chamadoMedido = documento?.chamados.find(chamado => chamado.id === m.id);
  const relatorio = chamadoMedido?.relatorioExecucao || m.ordemServico?.relatorioExecucao || m.ordemServico?.observacaoExecucao;
  async function baixar(formato: 'pdf' | 'csv') {
    if (!dados?.documento || baixando) return;
    setBaixando(true);setErro('');
    try { await baixarMedicao(dados.documento, formato); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível baixar o arquivo.'); }
    finally { setBaixando(false); }
  }
  async function abrirRelatorio() {
    if (!documento || !chamadoMedido) return;
    setErro('');
    const aba = window.open('about:blank', '_blank');
    if (!aba) { setErro('Permita a abertura de uma nova aba para visualizar o PDF.'); return; }
    aba.opener = null;
    try {
      const { gerarPdfMedicao } = await import('../pages/MedicaoPdf');
      const total = chamadoMedido.linhas.reduce((soma, linha) => soma + linha.total, 0);
      const bytes = await gerarPdfMedicao({ ...documento, total, chamados: [{ ...chamadoMedido, relatorioExecucao: relatorio }] });
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
      aba.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      aba.close();
      setErro(e instanceof Error ? e.message : 'Não foi possível abrir o relatório.');
    }
  }

  async function enviarCopia() {
    setEnviando(true);
    setErro('');
    setMensagem('');
    try {
      const resposta = await api.post<{ setor: string; prestador: string }>(`/manutencoes/${m.id}/conferencia-medicao/enviar-copia`, {});
      const situacoes = [['Setor', resposta.setor], ['Prestador', resposta.prestador]];
      const resultado = situacoes.map(([nome, status]) =>
        `${nome} — ${status === 'ENVIADA' ? 'enviado' : status === 'SIMULADA' ? 'envio simulado' : 'falha no envio'}`).join(' · ');
      if (situacoes.some(([, status]) => status === 'FALHA')) setErro(resultado);
      else setMensagem(resultado);
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível enviar a cópia da medição.'); }
    finally { setEnviando(false); }
  }
  async function confirmarEquipamento() {
    setConfirmando(true);
    setErro('');
    try {
      await api.post(`/manutencoes/${m.id}/conferencia-medicao/confirmar-equipamento`, {});
      aoConferir?.();
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível confirmar a medição.'); }
    finally { setConfirmando(false); }
  }
  return <section className="equipamento-secao conferencia-medicao" aria-labelledby="conferencia-medicao-titulo">
    <header className="conferencia-cabecalho"><div><span className="conferencia-sobrancelha">Conferência do setor</span><h2 id="conferencia-medicao-titulo">Medição do Serviço</h2><p>Confira os documentos, os valores e o serviço executado.</p></div><span className="conferencia-situacao">{m.conferidoMedicaoEm ? 'Conferência concluída' : 'Aguardando conferência'}</span></header>
    <dl className="conferencia-resumo"><div><dt>Medição</dt><dd>{carregando ? 'Consultando…' : dados?.documento ? `Nº ${dados.documento.numero}${dados.documento.periodo ? ` · ${mesMedicao(dados.documento.periodo.competencia)}` : ''}` : 'Ainda não emitida'}</dd></div><div><dt>Valor da Medição</dt><dd>{dados?.documento ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(dados.documento.total) : '—'}</dd></div><div><dt>OS em PDF</dt><dd>{m.tipo === 'EQUIPAMENTO' && !os ? '—' : os ? 'Anexada' : 'Pendente'}</dd></div><div><dt>PDF da Medição</dt><dd>{carregando ? 'Consultando…' : dados?.temPdfAssinado || medicaoLegada ? 'Anexado' : 'Pendente de envio'}</dd></div></dl>
    <h3 className="conferencia-subtitulo">Documentos para Conferência da Medição</h3>
    <p className="conferencia-medicao-ajuda">Abra o PDF anexado original para conferir a assinatura digital. O recebimento do arquivo não valida a assinatura. O CSV permite conferir os itens e valores e não comprova assinatura.</p>
    <div className="conferencia-documentos-grade"><div className="conferencia-documento">
      <div><h4>OS Assinada em PDF</h4><p>{os ? `Anexada em ${formatarDataHora(os.enviadoEm)}` : 'OS assinada ainda não anexada ou recusada.'}</p></div>
      {os && <LinkArquivoProtegido caminho={os.arquivo}>Abrir PDF da OS assinada</LinkArquivoProtegido>}
    </div>
    <div className="conferencia-documento">
      <div><h4>PDF da Medição Anexado pelo Prestador</h4><p>{dados?.temPdfAssinado || medicaoLegada ? 'Arquivo original disponível para conferência da assinatura.' : 'Aguardando PDF da medição assinado.'}</p></div>
      {dados?.temPdfAssinado ? <LinkArquivoProtegido caminho={`/manutencoes/${m.id}/conferencia-medicao/pdf-assinado`}>Abrir PDF da medição anexado</LinkArquivoProtegido> : medicaoLegada && <LinkArquivoProtegido caminho={medicaoLegada.arquivo}>Abrir PDF da medição anexado</LinkArquivoProtegido>}
    </div>
    </div>
    {carregando && <p role="status">Consultando medição emitida…</p>}
    {falha && <div role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></div>}
    {erro && <p role="alert">{erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {dados?.documento ? <div className="conferencia-documento conferencia-arquivos">
      <div><h4>Medição {dados.documento.numero} · Arquivos de Conferência</h4><p>Emitida em {formatarDataHora(dados.documento.emitidaEm)}. O PDF gerado abaixo é uma cópia de conferência, sem a assinatura do arquivo anexado.</p></div>
      <div className="actions-row"><button type="button" className="btn btn-outline" disabled={baixando} onClick={() => void baixar('pdf')}>Baixar PDF de Conferência</button><button type="button" className="btn btn-outline" disabled={baixando} onClick={() => void baixar('csv')}>Baixar CSV da Medição</button>
        {aoConferir && <button type="button" className="btn btn-primary" disabled={enviando} onClick={() => void enviarCopia()}>
          {enviando ? 'Enviando…' : 'Enviar PDF e CSV por e-mail'}
        </button>}
      </div>
    </div> : !carregando && !falha && <p role="status">O prestador ainda não emitiu uma medição para este chamado.</p>}
    <section className="conferencia-relatorio">
      <h3>Descrição do Chamado</h3>
      <p className="conferencia-descricao">{m.descricaoProblema || 'Descrição não informada.'}</p>
      <div className="conferencia-titulo-execucao conferencia-cabecalho-relatorio">
        <h3>Relatório de Execução do Serviço</h3>
        {chamadoMedido && <button type="button" className="btn btn-outline" onClick={() => void abrirRelatorio()}>Abrir PDF do relatório de execução</button>}
      </div>
      <p>{relatorio || 'Relatório de execução ainda não preenchido.'}</p>
    </section>
    {chamadoMedido && chamadoMedido.linhas.length > 0 && <section className="conferencia-itens-internos">
      <h3>Itens Lançados pelo Prestador</h3>
      <p className="cadastro-sub">Dados registrados no sistema por {documento?.emitidoPor || documento?.empresa.nome} para conferência do relatório de execução.</p>
      <div className="medicao-prestador-tabela"><table>
        <thead><tr>{['Origem', 'Código', 'Descrição', 'Quantidade', 'Valor unitário aplicado', 'Total'].map(coluna =>
          <th key={coluna} scope="col">{coluna}</th>)}</tr></thead>
        <tbody>{chamadoMedido.linhas.map((linha, indice) => <tr key={`${linha.id ?? linha.codigo}-${indice}`}>
          <td>{linha.origem === 'ORCAMENTO' ? 'Orçamento' : linha.origem || '—'}</td>
          <td>{linha.codigo || '—'}</td><td>{linha.descricao}</td>
          <td>{linha.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} {linha.unidade}</td>
          <td>{formatarMoeda(linha.unitario)}</td><td>{formatarMoeda(linha.total)}</td>
        </tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={5}>Total deste chamado</th><td>{formatarMoeda(chamadoMedido.linhas.reduce((soma, linha) => soma + linha.total, 0))}</td></tr></tfoot>
      </table></div>
    </section>}
    {m.tipo === 'EQUIPAMENTO' && chamadoMedido && !m.conferidoMedicaoEm && aoConferir &&
      <div className="conferencia-itens-internos">
        <button type="button" className="btn btn-primary" disabled={confirmando} onClick={() => void confirmarEquipamento()}>
          {confirmando ? 'Confirmando…' : 'Confirmar medição'}
        </button>
      </div>}
    {children && <div className="conferencia-itens-internos">{children}</div>}
  </section>;
}
