import { FilaMedicaoPrestador } from '../pages/MedicaoPrestador';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { DocumentoOS, Manutencao } from '../types';
import { OsImpressao } from './OsImpressao';
import { formatarData, formatarDataHora } from '../utils/format';
import { LinkArquivoProtegido } from './ArquivoProtegido';

type Executar = (operacao: () => Promise<unknown>) => Promise<void>;

const ROTULO_DOC: Record<DocumentoOS['tipo'], string> = {
  OS_ASSINADA: 'OS assinada', RELATORIO: 'Medição assinada pelo prestador', LAUDO_LIMPEZA: 'Laudo da limpeza', MEDICAO_LIMPEZA: 'Medição da limpeza',
};
const TIPOS: DocumentoOS['tipo'][] = ['OS_ASSINADA'];
const TIPOS_LIMPEZA: DocumentoOS['tipo'][] = [...TIPOS, 'LAUDO_LIMPEZA', 'MEDICAO_LIMPEZA'];
// Enquanto o chamado não foi aprovado de vez, o fiscal pode recusar um documento
export const STATUS_COM_DOCUMENTOS = ['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'];

// "2026-11-05T09:30" (campo datetime-local, horário do navegador) para o instante em ISO
const paraIso = (local: string) => new Date(local).toISOString();

// Formulários abertos pelo menu "Ações" do prestador: gerar a OS e marcar o serviço como executado
export function PaineisOS({
  m,
  painel,
  fechar,
  executar,
  ocupado,
  solicitarReencaminhamento,
}: {
  m: Manutencao;
  painel: string | null;
  fechar: () => void;
  executar: Executar;
  ocupado: boolean;
  solicitarReencaminhamento?: () => void;
}) {
  const [equipe, setEquipe] = useState(m.ordemServico?.equipe ?? '');
  const [dia, setDia] = useState(m.ordemServico?.dataPrevista?.slice(0, 10) ?? '');
  const [anotacaoEquipe, setAnotacaoEquipe] = useState(m.ordemServico?.anotacaoEquipe ?? '');
  const navegar = useNavigate();
  const [dataEntrada, setDataEntrada] = useState('');
  const [horaEntrada, setHoraEntrada] = useState('');
  const [dataSaida, setDataSaida] = useState('');
  const [horaSaida, setHoraSaida] = useState('');
  const entrada = dataEntrada && horaEntrada ? `${dataEntrada}T${horaEntrada}` : '';
  const saida = dataSaida && horaSaida ? `${dataSaida}T${horaSaida}` : '';
  const [resultado, setResultado] = useState('');
  const [observacao, setObservacao] = useState('');

  if (painel === 'gerar-os' || painel === 'preparar-os') {
    const existente = painel === 'preparar-os';
    const valido = equipe.trim().length >= 2 && (existente || dia !== '');
    return (
      <div className="actions-box">
        <div className="actions-title">Gerar ordem de serviço</div>
        <p className="itens-aviso">Informe a equipe e a observação antes de gerar o PDF. A OS tem frente com os dados do chamado e verso para preenchimento manual em campo.</p>
        <div className="os-equipe-data">
        <div className="field">
          <label htmlFor="os-equipe">Identificação da Equipe *</label>
          <input id="os-equipe" autoFocus maxLength={200} placeholder="Ex.: João e Pedro" value={equipe} onChange={(e) => setEquipe(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="os-dia">Dia da Visita *</label>
          <input id="os-dia" type="date" disabled={existente} value={dia} onChange={(e) => setDia(e.target.value)} />
        </div>
        </div>
        <div className="field">
          <label htmlFor="os-anotacao-equipe">Observação (Opcional)</label>
          <textarea id="os-anotacao-equipe" rows={3} maxLength={1000} value={anotacaoEquipe}
            placeholder="Ex.: entrar pelo portão lateral e procurar o responsável da unidade."
            onChange={(evento) => setAnotacaoEquipe(evento.target.value)} />
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-outline" onClick={fechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={ocupado || !valido}
            onClick={() => executar(async () => {
              const dados = { equipe: equipe.trim(), anotacaoEquipe: anotacaoEquipe.trim() };
              const atualizado = existente
                ? await api.post<Manutencao>(`/manutencoes/${m.id}/preparar-os`, dados)
                : await api.post<Manutencao>(`/manutencoes/${m.id}/gerar-os`, { ...dados, dataPrevista: dia,
                  escopo: (m.descricaoProblema || 'Atendimento conforme o chamado.').slice(0, 2000) });
              const { abrirImpressaoOrdemServico } = await import('./OrdemServicoPdf');
              await abrirImpressaoOrdemServico(atualizado);
              fechar();
            })}
          >
            Gerar Ordem de Serviço
          </button>
        </div>
      </div>
    );
  }

  if (painel === 'executado') {
    const valido = entrada !== '' && saida !== '' && new Date(saida) > new Date(entrada) && resultado !== '' && observacao.trim().length >= 3;
    return (
      <div className="actions-box">
        <div className="actions-title">Marcar como executado</div>
        <div className="os-data-hora">
          <div className="field"><label htmlFor="os-data-entrada">Data de Entrada *</label>
            <input id="os-data-entrada" type="date" autoFocus value={dataEntrada} onChange={e => setDataEntrada(e.target.value)} /></div>
          <div className="field"><label htmlFor="os-hora-entrada">Hora de Entrada *</label>
            <input id="os-hora-entrada" type="time" value={horaEntrada} onChange={e => setHoraEntrada(e.target.value)} /></div>
        </div>
        <div className="os-data-hora">
          <div className="field"><label htmlFor="os-data-saida">Data de Saída *</label>
            <input id="os-data-saida" type="date" value={dataSaida} onChange={e => setDataSaida(e.target.value)} /></div>
          <div className="field"><label htmlFor="os-hora-saida">Hora de Saída *</label>
            <input id="os-hora-saida" type="time" value={horaSaida} onChange={e => setHoraSaida(e.target.value)} /></div>
        </div>
        {entrada && saida && new Date(saida) <= new Date(entrada) && <p role="alert">A saída precisa ser depois da entrada.</p>}
        <div className="field">
          <label htmlFor="os-resultado">Resultado *</label>
          <select id="os-resultado" value={resultado} onChange={(e) => setResultado(e.target.value)}>
            <option value="">Selecione...</option>
            <option value="TOTAL">Total: o Problema Foi Resolvido</option>
            <option value="PARCIAL">Parcial: Ficou Pendência</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="os-observacao">O Que Foi Resolvido ou Ficou Pendente? *</label>
          <textarea id="os-observacao" placeholder="Descreva o serviço realizado e as pendências encontradas." rows={3} maxLength={1000} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
        </div>
        {solicitarReencaminhamento && <div className="navegacao-secao">
          <p>Se o diagnóstico indicar outro setor ou prestador, envie o motivo para a triagem decidir o encaminhamento.</p>
          <button className="btn btn-outline" type="button" disabled={ocupado} onClick={solicitarReencaminhamento}>
            Solicitar Reencaminhamento
          </button>
        </div>}
        <div className="actions-row">
          <button type="button" className="btn btn-outline" onClick={fechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={ocupado || !valido}
            onClick={() =>
              executar(async () => {
                await api.post(`/manutencoes/${m.id}/registrar-retorno`, {
                  entradaEm: paraIso(entrada),
                  saidaEm: paraIso(saida),
                  resultado,
                  ...(observacao.trim() ? { observacao: observacao.trim() } : {}),
                });
                navegar(`/medicao/prestador?executado=${encodeURIComponent(m.id)}`);
              })
            }
          >
            Marcar Como Executado
          </button>
        </div>
      </div>
    );
  }
  return null;
}

// Uma linha por tipo de documento: o válido (último não recusado), a pendência e o histórico de recusas
function LinhaDocumento({
  m,
  tipo,
  documentos,
  podeEnviar,
  executar,
  ocupado,
  campoVisivel = false,
  podeRemover = false,
}: {
  m: Manutencao;
  tipo: DocumentoOS['tipo'];
  documentos: DocumentoOS[];
  podeEnviar: boolean;
  executar: Executar;
  ocupado: boolean;
  campoVisivel?: boolean;
  podeRemover?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const doTipo = documentos.filter((d) => d.tipo === tipo);
  const valido = doTipo.filter((d) => !d.recusadoEm).at(-1);
  const recusados = doTipo.filter((d) => d.recusadoEm);

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return;
    const dados = new FormData();
    dados.append('tipo', tipo);
    dados.append('arquivo', arquivo);
    await executar(() => api.post(`/manutencoes/${m.id}/documentos`, dados));
    if (input.current) input.current.value = '';
  }

  const nome = ROTULO_DOC[tipo];
  return (
    <div className="os-documento" role="group" aria-label={nome}>
      <dt>{nome}</dt>
      <dd>
        {valido ? (
          <>
            Enviado em {formatarData(valido.enviadoEm)} · <LinkArquivoProtegido caminho={valido.arquivo}>Ver PDF</LinkArquivoProtegido>
            {podeRemover && <> · <button type="button" className="btn btn-outline btn-sm" disabled={ocupado}
              onClick={() => {
                if (window.confirm('Remover o PDF da medição assinada? Você poderá anexar outro arquivo.')) {
                  void executar(() => api.delete(`/manutencoes/${m.id}/documentos/${valido.id}/medicao-assinada`));
                }
              }}>Remover</button></>}
          </>
        ) : (
          campoVisivel ? 'Anexe o PDF assinado para finalizar a medição.' : 'Pendente'
        )}
        {recusados.map((d) => (
          <span key={d.id} className="dado-apoio" role="status">
            Recusado em {formatarData(d.recusadoEm as string)}: {d.motivoRecusa}
          </span>
        ))}
      </dd>
      {!valido && podeEnviar && (
        <dd className="os-documento-acoes">
          <input
            ref={input}
            type="file"
            accept="application/pdf"
            hidden={!campoVisivel}
            disabled={ocupado}
            tabIndex={campoVisivel ? undefined : -1}
            aria-label={`Arquivo da ${nome}`}
            onChange={(e) => void enviar(e.target.files?.[0])}
          />
          {!campoVisivel && <button
            type="button"
            className="btn btn-outline"
            aria-label={`Enviar ${nome.toLowerCase()} (PDF)`}
            disabled={ocupado}
            onClick={() => input.current?.click()}
          >
            Enviar PDF
          </button>}
        </dd>
      )}
    </div>
  );
}

// OS do chamado civil: o que foi planejado, o que aconteceu, a documentação e a versão para imprimir e assinar em papel
export function OrdemServicoCivil({
  m,
  ehTerceirizada,
  executar,
  ocupado,
  dadosChamado,
}: {
  m: Manutencao;
  ehTerceirizada: boolean;
  executar: Executar;
  ocupado: boolean;
  dadosChamado?: ReactNode;
}) {
  const [medicaoAberta, setMedicaoAberta] = useState(false);
  const [refazerMedicao, setRefazerMedicao] = useState(false);
  async function removerMedicao() {
    if (!window.confirm('Remover a medição deste chamado? A emissão ficará no histórico.')) return;
    await executar(async () => {
      await api.delete(`/medicao-prestador/chamado/${m.id}`);
      setRefazerMedicao(false);
      setMedicaoAberta(false);
      setDadosAbertos(true);
    });
  }
  const [dadosAbertos, setDadosAbertos] = useState(true);
  const [arquivos, setArquivos] = useState<Partial<Record<DocumentoOS['tipo'], File>>>({});
  const os = m.ordemServico;
  const [relatorioDigitado, setRelatorioDigitado] = useState<string>();
  const [relatorioSalvo, setRelatorioSalvo] = useState(false);
  useEffect(() => {
    if (ehTerceirizada && os && window.location.hash === '#medicao-prestador-chamado') {
      document.getElementById('medicao-prestador-chamado')?.scrollIntoView({ block: 'start' });
    }
  }, [ehTerceirizada, os?.id]);
  if (m.tipo !== 'CIVIL' || !os) return null;
  const codigo = `OS-${String(os.numero).padStart(4, '0')}`;
  const mostraDocumentos = STATUS_COM_DOCUMENTOS.includes(m.status) || m.status === 'CONCLUIDA';
  const pendentes = m.status === 'EXECUTADO';
  const limpeza = m.titulo === 'Limpeza de Reservatórios de Água' && Boolean(m.programacoesPreventivas?.length);
  const tipos = limpeza ? TIPOS_LIMPEZA : TIPOS;
  const osAssinada = os.documentos.some((documento) => documento.tipo === 'OS_ASSINADA' && !documento.recusadoEm);
  const textoSalvo = os.relatorioExecucao ?? os.observacaoExecucao ?? '';
  const textoRelatorio = relatorioDigitado ?? textoSalvo;
  const relatorioAlterado = textoRelatorio.trim() !== textoSalvo.trim();
  const documentosRecolhiveis = ehTerceirizada && Boolean(os.executadaEm);
  const podeIniciar = ehTerceirizada && Boolean(os.executadaEm) && !m.medicaoPrestadorEmitida;
  const faltantes = tipos.filter((tipo) => !os.documentos.some((documento) => documento.tipo === tipo && !documento.recusadoEm));

  async function enviarSelecionados() {
    await executar(async () => {
      for (const tipo of faltantes) {
        const arquivo = arquivos[tipo];
        if (!arquivo) continue;
        const corpo = new FormData();
        corpo.set('tipo', tipo);
        corpo.set('arquivo', arquivo);
        await api.post(`/manutencoes/${m.id}/documentos`, corpo);
        setArquivos((atuais) => ({ ...atuais, [tipo]: undefined }));
      }
    });
  }

  const documentosOS = <>
          <dl className="equipamento-dados equipamento-dados--lateral">
          {tipos.map((tipo) => (
            <LinhaDocumento
              key={tipo}
              m={m}
              tipo={tipo}
              documentos={os.documentos}
              campoVisivel={documentosRecolhiveis && !osAssinada && tipo === 'OS_ASSINADA'}
              podeEnviar={ehTerceirizada && ((pendentes && !limpeza) ||
                (tipo === 'OS_ASSINADA' && Boolean(os.executadaEm) && ['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'].includes(m.status)))}
              executar={executar}
              ocupado={ocupado}
            />
          ))}
          </dl>
          {limpeza && ehTerceirizada && pendentes && faltantes.length > 0 && <fieldset disabled={ocupado}>
            <legend>Anexar Documentos em PDF</legend>
            {faltantes.map((tipo) => <div className="field" key={tipo}>
              <label htmlFor={`limpeza-doc-${tipo}`}>{ROTULO_DOC[tipo]}</label>
              <input id={`limpeza-doc-${tipo}`} type="file" accept="application/pdf,.pdf"
                onChange={(evento) => setArquivos((atuais) => ({ ...atuais, [tipo]: evento.target.files?.[0] }))} />
            </div>)}
            <div className="actions-row"><button type="button" className="btn btn-primary"
              disabled={!faltantes.some((tipo) => arquivos[tipo])} onClick={() => void enviarSelecionados()}>Enviar Documentos Selecionados</button></div>
          </fieldset>}
  </>;

  return (
    <>
      {mostraDocumentos && (dadosAbertos || (documentosRecolhiveis && !osAssinada)) && (documentosRecolhiveis && !osAssinada ?
        <section className="equipamento-secao medicao-documentos-os medicao-os-pendente" aria-labelledby="os-documentos-titulo">
          <h3 id="os-documentos-titulo">OS Assinada Pendente</h3>
          {documentosOS}
        </section> : documentosRecolhiveis ?
        <details className="equipamento-secao medicao-documentos-os">
          <summary id="os-documentos-titulo">OS Assinada · {osAssinada ? 'Anexada' : 'Pendente'}</summary>
          {documentosOS}
        </details> :
        <section className="equipamento-secao medicao-documentos-os" aria-labelledby="os-documentos-titulo">
          <h3 id="os-documentos-titulo">Documentos da OS</h3>
          {documentosOS}
        </section>
      )}

      {mostraDocumentos && (ehTerceirizada || os.documentos.some((doc) => doc.tipo === 'RELATORIO')) &&
        <section id="medicao-prestador-chamado" className="equipamento-secao">
          {!ehTerceirizada && <h3>Medição do Prestador</h3>}
          {medicaoAberta && <button className="btn btn-outline" type="button" aria-expanded={dadosAbertos}
            aria-controls="medicao-dados-chamado" onClick={() => setDadosAbertos(!dadosAbertos)}>
            {dadosAbertos ? 'Ocultar Dados do Chamado' : 'Ver Dados do Chamado'}
          </button>}
          <div id="medicao-dados-chamado" hidden={!dadosAbertos}>
          {ehTerceirizada && <section aria-labelledby="medicao-resumo-chamado">
            <h3 id="medicao-resumo-chamado">Resumo do Chamado</h3>
            <dl className="medicao-resumo-grade">
              <div><dt>Ordem de Serviço</dt><dd>{codigo}</dd></div>
              <div><dt>Local do Atendimento</dt><dd>{[m.unidade.nome, m.localAfetado].filter(Boolean).join(' · ')}</dd></div>
              <div><dt>Execução</dt><dd>{os.entradaEm && os.saidaEm && os.entradaEm !== os.saidaEm
                ? `${formatarDataHora(os.entradaEm)} a ${formatarDataHora(os.saidaEm)}`
                : formatarDataHora(os.executadaEm)}</dd></div>
              <div><dt>Resultado</dt><dd>{os.resultado === 'TOTAL' ? 'Resolvido' : os.resultado === 'PARCIAL' ? 'Parcial' : 'Não informado'}
                </dd></div>
            </dl>
          </section>}
          {dadosChamado}
          {ehTerceirizada && os.executadaEm && <div className="medicao-relatorio-execucao">
            <div className="field">
              <label htmlFor="medicao-texto-execucao">Relatório de Execução do Serviço</label>
              <span id="medicao-orientacao-execucao" className="medicao-orientacao-execucao">
                Descreva o serviço e o resultado. Se a mesma categoria foi atendida em mais de um local, indique cada local e o que foi feito em cada um. Registre as intercorrências e as pendências, se houver.
              </span>
              <textarea id="medicao-texto-execucao" aria-describedby="medicao-orientacao-execucao" rows={4} maxLength={4000}
                readOnly={m.medicaoPrestadorEmitida} disabled={ocupado} value={textoRelatorio}
                placeholder={'Serviço realizado e resultado\nLocais atendidos e serviço em cada local\nIntercorrências e pendências'}
                onChange={(evento) => { setRelatorioDigitado(evento.target.value); setRelatorioSalvo(false); }} />
            </div>
            {!m.medicaoPrestadorEmitida && <div className="actions-row">
              <button type="button" className="btn btn-outline" disabled={ocupado || !relatorioAlterado || textoRelatorio.trim().length < 3}
                onClick={() => void executar(async () => {
                  await api.patch(`/medicao-prestador/chamado/${m.id}/relatorio`, { texto: textoRelatorio.trim() });
                  setRelatorioDigitado(undefined);
                  setRelatorioSalvo(true);
                })}>Salvar Relatório</button>
              {relatorioSalvo && <span role="status">Relatório salvo.</span>}
            </div>}
          </div>}
          {ehTerceirizada && m.medicaoPrestadorEmitida && <div className="actions-row">
            {STATUS_COM_DOCUMENTOS.includes(m.status) && !m.conferidoMedicaoEm && <>
              <button type="button" className="btn btn-primary" disabled={ocupado}
                onClick={() => { setRefazerMedicao(true); setDadosAbertos(false); setMedicaoAberta(true); }}>Refazer medição</button>
              <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => void removerMedicao()}>Remover medição</button>
            </>}
            <Link className="btn btn-outline" to={`/medicao/prestador?emitidas=1&chamado=${encodeURIComponent(m.id)}`}>Ver histórico de medições</Link>
          </div>}
          {(osAssinada || os.documentos.some((doc) => doc.tipo === 'RELATORIO')) &&
            <dl className="equipamento-dados equipamento-dados--lateral">
              <LinhaDocumento m={m} tipo="RELATORIO" documentos={os.documentos}
                podeEnviar={ehTerceirizada && osAssinada && STATUS_COM_DOCUMENTOS.includes(m.status)}
                podeRemover={ehTerceirizada && STATUS_COM_DOCUMENTOS.includes(m.status)}
                executar={executar} ocupado={ocupado} />
            </dl>}
          </div>
          {ehTerceirizada && !m.medicaoPrestadorEmitida && !medicaoAberta && <div className="actions-row medicao-resumo-acao">
            <button type="button" className="btn btn-primary" disabled={!podeIniciar || relatorioAlterado}
              onClick={() => { setDadosAbertos(false); setMedicaoAberta(true); }}>Iniciar Medição</button>
            {relatorioAlterado && <p>Salve o relatório antes de iniciar a medição.</p>}
          </div>}
          {medicaoAberta && <FilaMedicaoPrestador chamadoId={m.id} osAssinada={osAssinada} inline refazer={refazerMedicao} aoRemover={removerMedicao} />}
        </section>}

      {/* Versão de papel: só aparece ao imprimir; a assinatura é física */}
      <OsImpressao m={m} os={os} codigo={codigo} />
    </>
  );
}
