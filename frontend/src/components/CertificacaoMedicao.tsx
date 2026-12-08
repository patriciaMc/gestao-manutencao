import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { formatarMoeda } from '../utils/format';

type Empenho = { notaEmpenho: string; dotacao: string; fonte: string; centavos: number };
export type Certificacao = {
  tipoDocumentoFiscal: string; documentoFiscal: string; dataEmissao: string; referenciaSei: string; empenhos: Empenho[];
};
const camposEmpenho = { notaEmpenho: 'Nota de Empenho', dotacao: 'Dotação', fonte: 'Fonte' } as const;

export function CertificacaoMedicao({ chamadoId, medicaoId, dados, editavel, totalCentavos, aoSalvar }: {
  chamadoId: string; medicaoId: string; dados?: Certificacao | null; editavel: boolean; totalCentavos: number; aoSalvar: () => void;
}) {
  const [fiscal, setFiscal] = useState(() => ({
    tipoDocumentoFiscal: dados?.tipoDocumentoFiscal ?? '',
    documentoFiscal: dados?.documentoFiscal ?? '', dataEmissao: dados?.dataEmissao ?? '', referenciaSei: dados?.referenciaSei ?? '',
  }));
  const [empenhos, setEmpenhos] = useState(() =>
    (dados?.empenhos ?? [{ notaEmpenho: '', dotacao: '', fonte: '', centavos: totalCentavos }])
      .map(({ centavos, ...item }) => ({ ...item, valor: centavos ? (centavos / 100).toFixed(2) : '' })));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const rateio = empenhos.map(({ valor, ...item }) => ({ ...item, centavos: Math.round(Number(valor) * 100) }));
  const soma = rateio.reduce((total, item) => total + item.centavos, 0);
  const correto = soma === totalCentavos && rateio.every(item => item.centavos > 0);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!correto || ocupado) return;
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      await api.patch(`/manutencoes/${chamadoId}/conferencia-medicao/certificacao`, { medicaoId, ...fiscal, empenhos: rateio });
      setMensagem('Certificação registrada.');
      aoSalvar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar a certificação.');
    } finally {
      setOcupado(false);
    }
  }

  return <details className="conferencia-itens-internos">
    <summary>Dados da Certificação Fiscal</summary>
    {!editavel && !dados ? <p>Certificação fiscal ainda não registrada.</p> : <form onSubmit={salvar}>
      <fieldset className="conferencia-fiscal-grade" disabled={!editavel || ocupado}>
        <legend>Documento Fiscal</legend>
        <label className="field">Tipo de Documento<input required maxLength={160} placeholder="Nota fiscal, por exemplo"
          value={fiscal.tipoDocumentoFiscal} onChange={e => setFiscal({ ...fiscal, tipoDocumentoFiscal: e.target.value })} /></label>
        <label className="field">Número do Documento<input required maxLength={160} value={fiscal.documentoFiscal}
          onChange={e => setFiscal({ ...fiscal, documentoFiscal: e.target.value })} /></label>
        <label className="field">Data de Emissão<input required type="date" value={fiscal.dataEmissao}
          onChange={e => setFiscal({ ...fiscal, dataEmissao: e.target.value })} /></label>
        <label className="field">Referência no SEI<input required maxLength={160} value={fiscal.referenciaSei}
          onChange={e => setFiscal({ ...fiscal, referenciaSei: e.target.value })} /></label>
      </fieldset>
      {empenhos.map((item, i) => <fieldset key={i} className="conferencia-fiscal-grade" disabled={!editavel || ocupado}>
        <legend>Empenho {i + 1}</legend>
        {Object.entries(camposEmpenho).map(([campo, titulo]) => {
          const chave = campo as keyof typeof camposEmpenho;
          return <label className="field" key={chave}>{titulo}<input required maxLength={160} value={item[chave]}
            onChange={e => setEmpenhos(empenhos.map((atual, indice) => indice === i ? { ...atual, [chave]: e.target.value } : atual))} /></label>;
        })}
        <label className="field">Valor (R$)<input type="number" required min="0.01" step="0.01" max="1000000000"
          value={item.valor} onChange={e => setEmpenhos(empenhos.map((atual, indice) =>
            indice === i ? { ...atual, valor: e.target.value } : atual))} /></label>
        {editavel && empenhos.length > 1 && <button type="button" className="btn btn-outline"
          onClick={() => setEmpenhos(empenhos.filter((_, indice) => indice !== i))}>Remover Empenho {i + 1}</button>}
      </fieldset>)}
      <p aria-live="polite">Total dos empenhos <strong>{formatarMoeda(soma / 100)}</strong> · Valor aprovado no chamado <strong>{formatarMoeda(totalCentavos / 100)}</strong></p>
      {editavel && <div className="actions-row">
        <button type="button" className="btn btn-outline" disabled={ocupado || empenhos.length >= 50}
          onClick={() => setEmpenhos([...empenhos, { notaEmpenho: '', dotacao: '', fonte: '', valor: '' }])}>Adicionar Empenho</button>
        <button type="submit" className="btn btn-primary" disabled={!correto || ocupado}>{ocupado ? 'Salvando…' : 'Salvar Certificação'}</button>
      </div>}
      {erro && <p role="alert">{erro}</p>}
      {mensagem && <p role="status">{mensagem}</p>}
    </form>}
  </details>;
}
