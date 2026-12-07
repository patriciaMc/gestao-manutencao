import { useState } from 'react';
import { api } from '../../api/client';
import type { RegrasCronograma, Unidade } from '../../types';

export const diasCronograma = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const periodosCronograma = { LIVRE: 'Qualquer horário', MANHA: 'Manhã', TARDE: 'Tarde', INTEGRAL: 'Dia inteiro' };

export function RegrasCronogramaUnidade({ unidade, tipo = 'RESERVATORIOS', titulo = 'Limpeza de Reservatórios de Água', aoSalvar }: {
  unidade: Unidade; tipo?: string; titulo?: string; aoSalvar?: (regras: RegrasCronograma) => void;
}) {
  const reservatorios = tipo === 'RESERVATORIOS';
  const idPeriodo = `regra-periodo-${tipo}`;
  const [regras, setRegras] = useState<RegrasCronograma>(unidade.regrasPorCronograma?.[tipo] ??
    (tipo === 'HIDRANTES' ? unidade.regrasPorCronograma?.TESTE_HIDROSTATICO : undefined) ??
    (reservatorios ? unidade.regrasCronograma : undefined) ?? { dias: [], periodo: 'LIVRE', abastecimento: false });
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  async function salvar() {
    setSalvando(true);
    setMensagem('');
    setErro('');
    try {
      const resposta = await api.patch<{ regrasPorCronograma?: Record<string, RegrasCronograma> }>(
        `/unidades/${unidade.id}/gestao`, { regraCronograma: { tipo, regras } });
      const salva = resposta?.regrasPorCronograma?.[tipo];
      if (!salva) throw new Error('A API não confirmou a gravação das regras.');
      aoSalvar?.(salva);
      setMensagem('Regras salvas.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar as regras.');
    } finally {
      setSalvando(false);
    }
  }

  return <details className="equipamento-secao">
    <summary><strong>{titulo}</strong></summary>
    <fieldset disabled={salvando}>
      <legend>Dias Permitidos</legend>
      <p>Sem seleção, qualquer dia da semana é permitido.</p>
      {diasCronograma.map((nome, dia) => <label key={nome} className="checkbox-linha">
        <input type="checkbox" checked={regras.dias.includes(dia)} onChange={(e) =>
          setRegras({ ...regras, dias: e.target.checked ? [...regras.dias, dia] : regras.dias.filter((item) => item !== dia) })} /> {nome}
      </label>)}
      <div className="field"><label htmlFor={idPeriodo}>Período</label>
        <select id={idPeriodo} value={regras.periodo} onChange={(e) => setRegras({ ...regras, periodo: e.target.value as RegrasCronograma['periodo'] })}>
          {Object.entries(periodosCronograma).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
        </select></div>
      {reservatorios && <label className="checkbox-linha"><input type="checkbox" checked={regras.abastecimento}
        onChange={(e) => setRegras({ ...regras, abastecimento: e.target.checked })} /> Precisa de Abastecimento de Água Durante a Limpeza</label>}
    </fieldset>
    {mensagem && <p role="status">{mensagem}</p>}
    {erro && <p role="alert">{erro}</p>}
    <div className="actions-row"><button type="button" className="btn btn-primary" disabled={salvando} onClick={() => void salvar()}>Salvar Regras</button></div>
  </details>;
}
