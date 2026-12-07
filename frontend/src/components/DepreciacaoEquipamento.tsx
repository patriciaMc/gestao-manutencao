import { useState, type FormEvent } from 'react';
import { formatarMoeda } from '../utils/format';

export function DepreciacaoEquipamento({ valorAquisicao }: { valorAquisicao?: string | number | null }) {
  const [resultado, setResultado] = useState<{ mensal: number; acumulada: number; saldo: number }>();
  const [erro, setErro] = useState('');

  function calcular(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const base = Math.round(Number(dados.get('base')) * 100);
    const residual = Math.round(Number(dados.get('residual')) * 100);
    const vidaUtil = Number(dados.get('vidaUtil'));
    const meses = Number(dados.get('meses'));
    if (residual > base) {
      setErro('O valor residual deve ser menor ou igual à base de cálculo.');
      return;
    }
    const mensal = (base - residual) / vidaUtil;
    const acumulada = Math.round(mensal * Math.min(meses, vidaUtil));
    setResultado({ mensal: mensal / 100, acumulada: acumulada / 100, saldo: (base - acumulada) / 100 });
  }

  return (
    <section className="equipamento-secao" aria-labelledby="depreciacao-titulo">
      <h3 id="depreciacao-titulo">Depreciação Patrimonial</h3>
      <details>
        <summary>Simular Depreciação pelo Método Linear</summary>
        <p>Use a base, o valor residual, a vida útil e os meses de depreciação informados pelo setor responsável. O valor de aquisição é sugerido como base inicial.</p>
        <form onSubmit={calcular} onChange={() => { setErro(''); setResultado(undefined); }}>
          <div className="novo-equipamento-grade">
            <label className="field">Base de Cálculo (R$)
              <input name="base" type="number" min="0" max="9999999999.99" step="0.01" defaultValue={valorAquisicao ?? ''} required />
            </label>
            <label className="field">Valor Residual (R$)
              <input name="residual" type="number" min="0" max="9999999999.99" step="0.01" required />
            </label>
            <label className="field">Vida Útil (Meses)
              <input name="vidaUtil" type="number" min="1" step="1" required />
            </label>
            <label className="field">Meses de Depreciação
              <input name="meses" type="number" min="0" step="1" required />
            </label>
          </div>
          <div className="actions-row">
            <button className="btn btn-outline" type="submit">Calcular Estimativa</button>
          </div>
          {erro && <p role="alert">{erro}</p>}
          {resultado && <dl className="equipamento-dados" aria-live="polite">
            <div><dt>Quota Mensal Estimada</dt><dd>{formatarMoeda(resultado.mensal)}</dd></div>
            <div><dt>Depreciação Acumulada Estimada</dt><dd>{formatarMoeda(resultado.acumulada)}</dd></div>
            <div><dt>Valor Líquido Estimado</dt><dd>{formatarMoeda(resultado.saldo)}</dd></div>
          </dl>}
        </form>
        <p>Para deterioração física, a avaliação da condição do bem e eventual redução ao valor recuperável seguem o procedimento patrimonial próprio. A simulação serve para conferência e não gera lançamentos ou baixa.</p>
        <a href="https://www.joinville.sc.gov.br/public/portaladm/pdf/jornal/be09846cbdb6d7f06c88028a1e1611ac.pdf"
          target="_blank" rel="noreferrer">Manual de Controle Patrimonial de Joinville · Decreto nº 21.765/2014</a>
      </details>
    </section>
  );
}
