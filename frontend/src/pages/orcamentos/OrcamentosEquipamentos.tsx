import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { NumeroChamado } from '../../components/NumeroChamado';
import { useCarga } from '../../hooks/useCarga';
import { codigoManutencao, formatarMoeda } from '../../utils/format';
import { correspondeOpcao } from '../../utils/buscaOpcao';
import type { Manutencao } from '../../types';

export function OrcamentosEquipamentos() {
  const prestador = useAuth().usuario?.perfil === 'TERCEIRIZADA';
  const { dados, falha, carregando, recarregar } = useCarga(
    () => api.get<Manutencao[]>(prestador ? '/manutencoes?tipo=EQUIPAMENTO' : '/orcamentos/equipamentos'), true, 'Não foi possível carregar os orçamentos de equipamentos.',
  );
  const [busca, setBusca] = useState('');
  const [chamado, setChamado] = useState<Manutencao>();
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const lista = (dados ?? []).filter(m =>
    (m.status === 'AGUARDANDO_ORCAMENTO' || m.status === 'ORCAMENTO_REGISTRADO' || m.orcamentoValor != null) &&
    correspondeOpcao([codigoManutencao(m.numero), m.titulo, m.unidade.nome, m.contrato?.numero].join(' '), busca));

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!chamado || ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await api.post(`/manutencoes/${chamado.id}/orcamento`, { valor: Number(valor), descricao: descricao.trim() });
      setChamado(undefined);
      setMensagem('Orçamento próprio enviado para análise.');
      recarregar();
    } catch (falha) {
      setErro((falha as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return <main className="gestao-page medicao-prestador-pagina">
    <header className="page-header"><h2>Orçamentos de Equipamentos</h2></header>
    <section className="equipamento-secao">
      {(erro || falha) && <p role="alert">{erro || falha}</p>}
      {mensagem && <p role="status">{mensagem}</p>}
      {chamado ? <form key={chamado.id} onSubmit={enviar}>
        <h3>Orçamento Próprio · {codigoManutencao(chamado.numero)}</h3>
        <p>{chamado.titulo} · {chamado.unidade.nome} · Contrato {chamado.contrato?.numero}</p>
        <label className="field">Serviços e Peças
          <textarea required maxLength={4000} rows={4} value={descricao} onChange={e => setDescricao(e.target.value)}
            placeholder="Informe os códigos, as quantidades e os serviços previstos conforme o contrato." />
        </label>
        <label className="field medicao-numero">Total (R$)
          <input required type="number" min=".01" step=".01" value={valor} onChange={e => setValor(e.target.value)} />
        </label>
        <div className="actions-row">
          <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => setChamado(undefined)}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={ocupado || !descricao.trim()}>Enviar Orçamento</button>
        </div>
      </form> : <>
        <label className="field medicao-item-busca">Buscar chamado
          <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Número, título, unidade ou contrato" />
        </label>
        {carregando ? <p role="status">Carregando orçamentos…</p> : !lista.length ? <p>Nenhum orçamento encontrado.</p> :
          <div className="medicao-prestador-tabela"><table>
            <thead><tr>{['Chamado', 'Unidade', 'Contrato', 'Orçamento', 'Ações'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{lista.map(m => <tr key={m.id}>
              <td><NumeroChamado codigo={codigoManutencao(m.numero)} para={`/manutencoes/${m.id}`} /> {m.titulo}</td>
              <td>{m.unidade.nome}</td><td>{m.contrato?.numero ?? '—'}</td>
              <td>{m.status === 'AGUARDANDO_ORCAMENTO' ? 'Aguardando envio' : <>
                {m.orcamentoValor && formatarMoeda(m.orcamentoValor)}{m.status === 'ORCAMENTO_REGISTRADO' && ' · Em análise'}
              </>}</td>
              <td>{prestador && m.status === 'AGUARDANDO_ORCAMENTO' && m.contrato
                ? <button type="button" className="btn btn-primary" onClick={() => {
                  setDescricao(''); setValor(''); setErro(''); setMensagem(''); setChamado(m);
                }}>Registrar Orçamento Próprio</button>
                : <Link className="btn btn-outline" to={`/manutencoes/${m.id}`}>Abrir Chamado</Link>}</td>
            </tr>)}</tbody>
          </table></div>}
      </>}
    </section>
  </main>;
}
