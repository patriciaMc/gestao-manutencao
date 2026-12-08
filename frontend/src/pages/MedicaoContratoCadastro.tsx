import { comModalidadeContratual, modalidadeContratual } from '../utils/contratosNavegacao';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { RegimeMedicao } from '../types';
import { formatarMoeda } from '../utils/format';
import './GestaoMedicoes.css';

type ItemLicitado = {
  id: string; codigo: string; descricao: string; unidade: string; quantidadeContratada: string; preco: string;
  tabelaPreco: { dataBase: string; referenciaSei: string };
};
type Configuracao = {
  numero: string; regimeMedicao: RegimeMedicao; prestador: { nome: string };
  itens: { modalidade: string | null }[]; revisoes: ItemLicitado[]; total: number; pagina: number;
};
const regimes: Record<RegimeMedicao, string> = {
  ATUAL: 'SINAPI e Orçamentos no Civil · Catálogo no Equipamento',
  SINAPI_SC_ANUAL: 'Referência Anual do SINAPI de Santa Catarina',
  ITENS_LICITADOS: 'Itens e Preços da Licitação',
  ORCAMENTOS: 'Orçamentos Aprovados ou Catálogo de Equipamentos',
};
const modelo = 'codigo;descricao;unidade;quantidade_contratada;valor_unitario;inicio_vigencia;referencia_sei';
const novo = { codigo: '', descricao: '', unidade: '', quantidadeContratada: '', preco: '', dataBase: '', referenciaSei: '' };

export function MedicaoContratoCadastro() {
  const { id = '' } = useParams();
  const [parametros] = useSearchParams();
  const modalidade = modalidadeContratual(parametros.get('modalidade'));
  const rota = `/contratos/${encodeURIComponent(id)}/configuracao-medicao`;
  const [filtro, setFiltro] = useState({ busca: '', pagina: 1 });
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Configuracao>(`${rota}?${new URLSearchParams({ busca: filtro.busca, pagina: String(filtro.pagina) })}`),
    true, 'Não foi possível carregar a configuração da medição.', `${filtro.pagina}:${filtro.busca}`,
  );
  const [regime, setRegime] = useState<RegimeMedicao>();
  const [item, setItem] = useState({ ...novo });
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const arquivoItens = useRef<HTMLInputElement>(null);
  const temCivil = dados?.itens.some(cobertura => cobertura.modalidade === 'CIVIL');

  async function salvar(operacao: () => Promise<unknown>, confirmacao: string) {
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      await operacao();
      setMensagem(confirmacao);
      recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
    } finally {
      setOcupado(false);
    }
  }

  function salvarItem(e: FormEvent) {
    e.preventDefault();
    void salvar(async () => {
      await api.post(`${rota}/itens`, { itens: [{ ...item, quantidadeContratada: Number(item.quantidadeContratada), preco: Number(item.preco) }] });
      setEditando(false);
      setItem({ ...novo });
    }, 'Preço registrado no histórico do contrato.');
  }

  return <section className="gestao-page gestao-medicoes medicao-configuracao">
    <header className="page-header">
      <div><h2>Configuração da Medição do Contrato</h2>{dados && <p>{dados.numero} · {dados.prestador.nome}</p>}</div>
      <div className="actions-row">
        {temCivil && <Link className="btn btn-outline" to={comModalidadeContratual(`/contratos/${id}/precos`, modalidade)}>Tabelas SINAPI e Orçamentos</Link>}
        <Link className="btn btn-outline" to={comModalidadeContratual(`/contratos/${id}`, modalidade)}>Voltar ao Contrato</Link>
      </div>
    </header>
    {(falha || erro) && <p role="alert">{falha || erro}{falha && <> <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></>}</p>}
    {carregando && <p role="status">Carregando contrato…</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {dados && <>
      <section className="equipamento-secao">
        <h3>Fonte dos Preços</h3>
        <form className="projeto-campos" onSubmit={e => {
          e.preventDefault();
          void salvar(() => api.patch(rota, { regimeMedicao: regime ?? dados.regimeMedicao }), 'Configuração da medição salva.');
        }}>
          <label className="field">Forma de Medição<select value={regime ?? dados.regimeMedicao} onChange={e => setRegime(e.target.value as RegimeMedicao)}>
            {Object.entries(regimes).map(([chave, nome]) => <option key={chave} value={chave}
              disabled={chave === 'SINAPI_SC_ANUAL' && !temCivil}>{nome}</option>)}
          </select></label>
          <button type="submit" className="btn btn-primary" disabled={ocupado || !regime || regime === dados.regimeMedicao}>Salvar Configuração</button>
        </form>
        {(regime ?? dados.regimeMedicao) === 'SINAPI_SC_ANUAL' && <p>Importe a referência anual de Santa Catarina com a localidade, a competência e a validade do contrato. O sistema consulta a vigência na data da execução.</p>}
        {(regime ?? dados.regimeMedicao) === 'ITENS_LICITADOS' && <p>O prestador consulta os itens e valores desta lista. Cada reajuste ou renovação deve ter uma nova vigência e a referência do documento no SEI.</p>}
      </section>
      <section className="equipamento-secao">
        <div className="projeto-secao-topo"><h3>Itens Licitados e Histórico de Preços</h3>
          <div className="actions-row">
            <a className="btn btn-outline" download="modelo-itens-licitados.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(modelo + '\r\n')}`}>Baixar Modelo CSV</a>
            <button type="button" className="btn btn-primary" onClick={() => { setEditando(true); setItem({ ...novo }); }}>Cadastrar Item</button>
          </div>
        </div>
        <div className="actions-row medicao-importacao-itens">
          <button className="btn btn-outline" type="button" disabled={ocupado} onClick={() => arquivoItens.current?.click()}>Importar Planilha</button>
          <small>CSV ou TSV · Até 200 itens por arquivo</small>
          <input ref={arquivoItens} type="file" hidden accept=".csv,.tsv,text/csv,text/tab-separated-values" disabled={ocupado} onChange={e => {
            const arquivo = e.target.files?.[0];
            e.target.value = '';
            if (!arquivo) return;
            void salvar(async () => {
              if (arquivo.size > 150000) throw new Error('A planilha deve ter até 150 KB e 200 itens.');
              await api.post(`${rota}/itens`, { csv: await arquivo.text() });
            }, 'Itens importados no histórico do contrato.');
          }} />
        </div>
        {editando && <form className="projeto-formulario" onSubmit={salvarItem}>
          <div className="projeto-campos">
            <label className="field">Código do Item<input required maxLength={20} value={item.codigo} onChange={e => setItem({ ...item, codigo: e.target.value })} /></label>
            <label className="field">Unidade de Medida<input required maxLength={20} value={item.unidade} onChange={e => setItem({ ...item, unidade: e.target.value })} /></label>
            <label className="field">Quantidade Contratada<input required type="number" min="0.001" step="0.001" value={item.quantidadeContratada} onChange={e => setItem({ ...item, quantidadeContratada: e.target.value })} /></label>
            <label className="field">Valor Unitário (R$)<input required type="number" min="0" step="0.01" value={item.preco} onChange={e => setItem({ ...item, preco: e.target.value })} /></label>
            <label className="field">Início da Vigência<input required type="date" value={item.dataBase} onChange={e => setItem({ ...item, dataBase: e.target.value })} /></label>
            <label className="field">Referência do Documento no SEI<input required maxLength={160} value={item.referenciaSei} onChange={e => setItem({ ...item, referenciaSei: e.target.value })} /></label>
          </div>
          <label className="field">Descrição Publicada<textarea required maxLength={3000} value={item.descricao} onChange={e => setItem({ ...item, descricao: e.target.value })} /></label>
          <div className="actions-row"><button type="button" className="btn btn-outline" onClick={() => setEditando(false)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={ocupado}>Salvar Vigência</button></div>
        </form>}
        <label className="field projeto-filtro-manual">Buscar Item
          <input type="search" maxLength={100} value={filtro.busca} onChange={e => setFiltro({ busca: e.target.value, pagina: 1 })} />
        </label>
        {dados.revisoes.length ? <div className="medicao-prestador-tabela gestao-medicoes-tabela"><table>
          <thead><tr>{['Código', 'Descrição', 'Unidade', 'Contratado', 'Valor Unitário', 'Início da Vigência', 'Documento SEI', 'Ação'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{dados.revisoes.map(linha => <tr key={linha.id}><th scope="row">{linha.codigo}</th><td>{linha.descricao}</td><td>{linha.unidade}</td>
            <td>{Number(linha.quantidadeContratada).toLocaleString('pt-BR')}</td><td>{formatarMoeda(Number(linha.preco))}</td>
            <td>{linha.tabelaPreco.dataBase.slice(0, 10).split('-').reverse().join('/')}</td><td>{linha.tabelaPreco.referenciaSei}</td>
            <td><button className="btn btn-outline" type="button" onClick={() => {
              setItem({ codigo: linha.codigo, descricao: linha.descricao, unidade: linha.unidade, quantidadeContratada: linha.quantidadeContratada,
                preco: linha.preco, dataBase: '', referenciaSei: '' });
              setEditando(true);
            }}>Registrar Reajuste</button></td></tr>)}</tbody>
        </table></div> : <p>Nenhum item licitado para esta busca.</p>}
        {dados.total > 30 && <div className="actions-row">
          <button className="btn btn-outline" type="button" disabled={filtro.pagina === 1 || carregando} onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina - 1 })}>Anterior</button>
          <span>Página {filtro.pagina} de {Math.ceil(dados.total / 30)}</span>
          <button className="btn btn-outline" type="button" disabled={filtro.pagina * 30 >= dados.total || carregando} onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina + 1 })}>Próxima</button>
        </div>}
      </section>
    </>}
  </section>;
}
