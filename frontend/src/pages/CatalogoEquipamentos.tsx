import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { formatarMoeda } from '../utils/format';
import type { ItemSinapi } from '../types';

export type DadosCatalogoEquipamentos = {
  contratos: { id: string; numero: string }[];
  itens: ItemSinapi[];
};
export const rotaCatalogoEquipamentos = '/medicao-prestador/catalogo/equipamentos';

export function CatalogoEquipamentos() {
  const [contratoId, setContratoId] = useState('');
  const [codigo, setCodigo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [unidade, setUnidade] = useState('');
  const [valor, setValor] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const { dados, falha, recarregar, carregando } = useCarga(
    () => api.get<DadosCatalogoEquipamentos>(`${rotaCatalogoEquipamentos}?contratoId=${encodeURIComponent(contratoId)}`),
    true, 'Não foi possível carregar o catálogo.',
  );

  useEffect(() => { recarregar(); }, [contratoId, recarregar]);

  async function salvar(arquivo?: File) {
    if (!contratoId || ocupado) return;
    setOcupado(true);
    setMensagem('');
    setErro('');
    try {
      if (arquivo && arquivo.size > 600000) throw new Error('Envie um CSV de até 600 KB.');
      const resposta = await api.post<{ quantidade: number }>(rotaCatalogoEquipamentos, {
        contratoId, ...(arquivo ? { csv: await arquivo.text() } : { item: { codigo, descricao, unidade, preco: Number(valor) } }),
      });
      if (!arquivo) {
        setCodigo('');
        setDescricao('');
        setUnidade('');
        setValor('');
      }
      setMensagem(resposta.quantidade === 1 ? 'Peça salva.' : `${resposta.quantidade} peças salvas.`);
      recarregar();
    } catch (falha) {
      setErro((falha as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void salvar();
  }

  return <section className="equipamento-secao">
    <h3>Catálogo de Peças por Contrato</h3>
    <label className="field medicao-item-busca">Contrato
      <select value={contratoId} disabled={ocupado} onChange={e => { setContratoId(e.target.value); setErro(''); setMensagem(''); }}>
        <option value="">Selecione o contrato</option>
        {dados?.contratos.map(contrato => <option key={contrato.id} value={contrato.id}>{contrato.numero}</option>)}
      </select>
    </label>
    {(erro || falha) && <p role="alert">{erro || falha}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {contratoId && <>
      <form onSubmit={enviar}>
        <fieldset className="equip-catalogo-form" disabled={ocupado}>
          <label className="field">Código<input required maxLength={20} value={codigo} onChange={e => setCodigo(e.target.value)} /></label>
          <label className="field">Descrição<input required maxLength={500} value={descricao} onChange={e => setDescricao(e.target.value)} /></label>
          <label className="field">Unidade de Medida<input required maxLength={20} placeholder="un" value={unidade} onChange={e => setUnidade(e.target.value)} /></label>
          <label className="field">Valor Unitário (R$)<input required type="number" min=".01" step=".01" value={valor} onChange={e => setValor(e.target.value)} /></label>
          <button type="submit" className="btn btn-primary">Salvar Peça</button>
        </fieldset>
      </form>
      <div className="actions-row">
        <label className="btn btn-outline medicao-prestador-anexo">Importar planilha CSV
          <input type="file" accept=".csv,text/csv" aria-label="Importar planilha CSV" disabled={ocupado}
            onChange={e => { const arquivo = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (arquivo) void salvar(arquivo); }} />
        </label>
        <a className="btn btn-outline" download="modelo-pecas.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent('\uFEFFCódigo;Descrição;Unidade;Valor\r\nPEC-FILTRO;Filtro de ar;un;85,00\r\n')}`}>Baixar modelo CSV</a>
      </div>
      <p className="cadastro-sub">Use os códigos e valores acordados para este contrato. Salvar um código existente atualiza seu cadastro.</p>
      <div className="medicao-prestador-tabela"><table>
        <thead><tr>{['Código', 'Descrição', 'Unidade de Medida', 'Valor unitário'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{(!carregando && dados ? dados.itens : []).map(item => <tr key={item.id}><td>{item.codigo}</td><td>{item.descricao}</td><td>{item.unidade}</td><td>{formatarMoeda(item.preco)}</td></tr>)}</tbody>
      </table></div>
    </>}
  </section>;
}
