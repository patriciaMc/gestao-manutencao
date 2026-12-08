import { mesMedicao } from '../utils/periodosMedicao';
import { useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { LinkArquivoProtegido } from './ArquivoProtegido';
import type { DocumentoOS, Manutencao, Usuario } from '../types';
import { podeConsultarMedicao } from '../utils/permissoes';
import { formatarDataHora, formatarMoeda } from '../utils/format';
import { baixarMedicao, origemMedicao, type DocumentoMedicao, type LinhaMedicao } from '../pages/MedicaoPrestadorArquivos';
import { CertificacaoMedicao, type Certificacao } from './CertificacaoMedicao';
import './ConferenciaMedicao.css';

export function emConferenciaMedicao(usuario: Pick<Usuario, 'perfil' | 'permissoes'> | null | undefined, m: Manutencao, search: string) {
  return podeConsultarMedicao(usuario) && (m.tipo === 'CIVIL' && m.status === 'AGUARDANDO_MEDICAO' ||
    new URLSearchParams(search).get('visao') === 'medicao' && ['AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(m.status));
}

type Conferencia = {
  documento: DocumentoMedicao | null; temPdfAssinado: boolean; medicaoId?: string; certificacao?: Certificacao | null;
  revisaoDocumentos?: string; relatorioExecucao?: string | null; osAssinada?: DocumentoOS;
  historico?: { id: string; numero: string; emissao: number | null; emitidaEm: string; linhas: LinhaMedicao[] }[];
};

function ItensMedidos({ linhas }: { linhas: LinhaMedicao[] }) {
  return <div className="medicao-prestador-tabela"><table>
    <thead><tr>{['Origem', 'Código', 'Descrição', 'Quantidade', 'Valor unitário aplicado', 'Total'].map(coluna =>
      <th key={coluna} scope="col">{coluna}</th>)}</tr></thead>
    <tbody>{linhas.map((linha, indice) => <tr key={`${linha.id ?? linha.codigo}-${indice}`}>
      <td>{origemMedicao(linha.origem) || '—'}</td>
      <td>{linha.codigo || '—'}</td><td>{linha.descricao}
        {(linha.vigenciaPreco || linha.referenciaPreco) && <small className="conferencia-linha-referencia">
          {[linha.vigenciaPreco && `Vigência de ${linha.vigenciaPreco.split('-').reverse().join('/')}`, linha.referenciaPreco && `SEI ${linha.referenciaPreco}`].filter(Boolean).join(' · ')}
        </small>}
      </td>
      <td>{linha.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} {linha.unidade}</td>
      <td>{formatarMoeda(linha.unitario)}</td><td>{formatarMoeda(linha.total)}</td>
    </tr>)}</tbody>
    <tfoot><tr><th scope="row" colSpan={5}>Total deste Chamado</th><td>{formatarMoeda(linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0) / 100)}</td></tr></tfoot>
  </table></div>;
}
export function ConferenciaMedicao({ m, children, aoConferir, podeEnviarCopia }: { m: Manutencao; children?: ReactNode; aoConferir?: () => void; podeEnviarCopia?: boolean }) {
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Conferencia>(`/manutencoes/${m.id}/conferencia-medicao`), true, 'Não foi possível consultar os arquivos da medição.');
  const [justificativa, setJustificativa] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erroDecisao, setErroDecisao] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const docs = m.ordemServico?.documentos ?? [];
  const os = dados?.osAssinada;
  const medicaoLegada = docs.find(d => d.tipo === 'RELATORIO' && !d.recusadoEm);
  const documento = dados?.documento;
  const chamadoMedido = documento?.chamados.find(chamado => chamado.id === m.id);
  const relatorioRegistrado = dados?.relatorioExecucao?.trim();
  const relatorio = relatorioRegistrado || chamadoMedido?.relatorioExecucao || m.ordemServico?.observacaoExecucao;
  const centavosMedicao = chamadoMedido?.linhas.length
    ? chamadoMedido.linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0) : null;
  const custoExecucao = m.custoFinal == null ? null : Number(m.custoFinal);
  const diverge = centavosMedicao !== null && (custoExecucao === null || Math.round(custoExecucao * 100) !== centavosMedicao);
  const pendencias = [
    !os && 'OS assinada',
    !dados?.medicaoId && 'medição emitida',
    !relatorioRegistrado && 'relatório de execução preenchido no sistema',
  ].filter(Boolean);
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
  async function confirmar() {
    if (!dados?.medicaoId || !dados.revisaoDocumentos) return;
    setConfirmando(true);
    setErroDecisao('');
    try {
      const acao = m.tipo === 'CIVIL' ? 'autorizar-medicao' : 'conferencia-medicao/confirmar-equipamento';
      await api.post(`/manutencoes/${m.id}/${acao}`, { medicaoId: dados.medicaoId, revisaoDocumentos: dados.revisaoDocumentos, justificativa: justificativa.trim() });
      aoConferir?.();
    } catch (e) { setErroDecisao(e instanceof Error ? e.message : 'Não foi possível confirmar a medição.'); }
    finally { setConfirmando(false); }
  }
  return <section className="equipamento-secao conferencia-medicao" aria-labelledby="conferencia-medicao-titulo">
    <header className="conferencia-cabecalho"><div><h2 id="conferencia-medicao-titulo">Medição do Serviço</h2><p>Confira os documentos, os valores e o serviço executado.</p></div><span className="conferencia-situacao">{m.conferidoMedicaoEm ? 'Conferência concluída' : 'Aguardando conferência'}</span></header>
    <dl className="conferencia-resumo"><div><dt>Medição</dt><dd>{carregando ? 'Consultando…' : dados?.documento ? `Nº ${dados.documento.numero}${dados.documento.periodo ? ` · ${mesMedicao(dados.documento.periodo.competencia)}` : ''}` : 'Ainda não emitida'}</dd></div><div><dt>Valor deste Chamado</dt><dd>{centavosMedicao === null ? '—' : formatarMoeda(centavosMedicao / 100)}</dd></div><div><dt>OS em PDF</dt><dd>{os ? 'Anexada' : 'Pendente'}</dd></div><div><dt>PDF da Medição</dt><dd>{carregando ? 'Consultando…' : dados?.temPdfAssinado || medicaoLegada ? 'Anexado' : 'Pendente de envio'}</dd></div></dl>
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
        {podeEnviarCopia && <button type="button" className="btn btn-primary" disabled={enviando} onClick={() => void enviarCopia()}>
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
      <ItensMedidos linhas={chamadoMedido.linhas} />
    </section>}
    {Boolean(dados?.historico?.length) && <details className="conferencia-itens-internos">
      <summary>Histórico de Medições do Chamado</summary>
      {dados?.historico?.map(emissao => <details key={emissao.id}>
        <summary>Medição {emissao.numero}{emissao.emissao && ` · Emissão ${emissao.emissao}`} · {formatarDataHora(emissao.emitidaEm)}</summary>
        <ItensMedidos linhas={emissao.linhas} />
      </details>)}
    </details>}
    {m.conferidoMedicaoEm && dados?.medicaoId && chamadoMedido && <CertificacaoMedicao key={dados.medicaoId}
      chamadoId={m.id} medicaoId={dados.medicaoId} dados={dados.certificacao} editavel={Boolean(podeEnviarCopia)}
      totalCentavos={chamadoMedido.linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0)} aoSalvar={recarregar} />}
    {m.valorMedicaoAprovado != null && <div className="conferencia-itens-internos">
      <strong>Valor Aprovado · {formatarMoeda(m.valorMedicaoAprovado)}</strong>
    </div>}
    {aoConferir && !m.conferidoMedicaoEm && <form id="decisao-medicao" className="conferencia-itens-internos conferencia-decisao"
      onSubmit={evento => { evento.preventDefault(); void confirmar(); }}>
      <h3 tabIndex={-1} id="decisao-medicao-titulo">Aprovar Medição</h3>
      <dl className="conferencia-resumo">
        <div><dt>Custo da Execução</dt><dd>{custoExecucao === null ? 'Não informado' : formatarMoeda(custoExecucao)}</dd></div>
        <div><dt>Valor a Aprovar</dt><dd>{centavosMedicao === null ? '—' : formatarMoeda(centavosMedicao / 100)}</dd></div>
      </dl>
      {!carregando && pendencias.length > 0 && <p role="status" className="conferencia-pendencias">Pendências para aprovação · {pendencias.join(', ')}.</p>}
      {diverge && <label className="field">
        Justificativa da Diferença
        <textarea rows={3} maxLength={1000} required value={justificativa}
          onChange={evento => setJustificativa(evento.target.value)} />
      </label>}
      {erroDecisao && <div role="alert"><p>{erroDecisao}</p><button type="button" className="btn btn-outline" onClick={() => { setErroDecisao(''); recarregar(); }}>Atualizar Conferência</button></div>}
      <button type="submit" className="btn btn-primary" disabled={confirmando || carregando ||
        !dados?.revisaoDocumentos || pendencias.length > 0 || centavosMedicao === null || diverge && !justificativa.trim()}>
        {confirmando ? 'Aprovando…' : 'Aprovar Medição'}
      </button>
    </form>}
    {children && <div className="conferencia-itens-internos">{children}</div>}
  </section>;
}
