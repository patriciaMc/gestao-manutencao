import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { ListaCadastro } from '../components/ListaCadastro';
import { StatusPill } from '../components/StatusPill';
import { useCarga } from '../hooks/useCarga';
import type { Manutencao, TipoManutencao } from '../types';
import { codigoManutencao, formatarMoeda, statusManutencaoExibido } from '../utils/format';
import './MedicaoContratual.css';

export function MedicaoContratual({ modalidade }: { modalidade: TipoManutencao }) {
  const [params, setParams] = useSearchParams();
  const contratoId = params.get('contratoId') ?? '';
  const civil = modalidade === 'CIVIL';
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Manutencao[]>(`/manutencoes?tipo=${modalidade}`),
    true, 'Não foi possível carregar os chamados para medição.',
  );
  const chamados = (dados ?? []).filter((chamado) => chamado.tipo === modalidade && chamado.contrato &&
    (chamado.status === 'CONCLUIDA' || (civil && chamado.status === 'AGUARDANDO_MEDICAO')));
  const contratos = new Map(chamados.flatMap(({ contrato }) => contrato ? [[contrato.id, contrato] as const] : []));
  const lista = chamados.filter((chamado) => !contratoId || chamado.contrato?.id === contratoId);
  const modulo = civil ? 'civil' : 'equipamentos';

  return <ListaCadastro
    id="medicao-contratual"
    titulo={civil ? 'Medição civil' : 'Medição de equipamentos'}
    nomes={{ singular: 'chamado', plural: 'chamados', nenhum: 'Nenhum chamado disponível para conferência', nenhumEncontrado: 'Nenhum chamado encontrado' }}
    acoes={<>
      <Link to={contratoId ? `/contratos/${encodeURIComponent(contratoId)}` : `/contratos?modalidade=${modalidade}`} className="btn btn-outline">
        {contratoId ? 'Voltar ao contrato' : 'Ver contratos'}
      </Link>
      <Link to={`/solicitacoes?modulo=${modulo}#buscar-chamados`} className="btn btn-outline">Buscar chamados</Link>
    </>}
    filtros={<div className="medicao-filtros">
      <label className="field">Contrato
        <select value={contratoId} onChange={(e) => setParams(e.target.value ? { contratoId: e.target.value } : {})}>
          <option value="">Todos os contratos</option>
          {contratoId && !contratos.has(contratoId) && <option value={contratoId}>Contrato selecionado</option>}
          {[...contratos.values()].sort((a, b) => a.numero.localeCompare(b.numero, 'pt-BR')).map((contrato) =>
            <option key={contrato.id} value={contrato.id}>{contrato.numero} · {contrato.prestador.nome}</option>)}
        </select>
      </label>
    </div>}
    itens={lista}
    carregando={carregando}
    erro={falha}
    onRecarregar={recarregar}
    chave={(chamado) => chamado.id}
    textoBusca={(chamado) => [codigoManutencao(chamado.numero), String(chamado.numero), chamado.titulo, chamado.descricaoProblema,
      chamado.unidade.nome, chamado.contrato?.numero, chamado.contrato?.prestador.nome, chamado.equipamento?.tombamento]}
    colunas={[
      { titulo: 'Chamado', larga: true, celula: (chamado) => <Link className="inventario-equipamento-link" to={`/manutencoes/${chamado.id}`}>
        <span className="req-numero medicao-numero">{codigoManutencao(chamado.numero)}</span>
        {chamado.titulo || chamado.descricaoProblema}
      </Link> },
      { titulo: 'Unidade', celula: (chamado) => chamado.unidade.nome },
      { titulo: 'Contrato / prestador', celula: (chamado) => <>{chamado.contrato?.numero}
        <div className="cadastro-sub">{chamado.contrato?.prestador.nome}</div></> },
      { titulo: 'Custo final', celula: (chamado) => formatarMoeda(chamado.custoFinal) },
      { titulo: 'Situação do chamado', celula: (chamado) => {
        const status = statusManutencaoExibido(chamado);
        return <StatusPill valor={status.valor}>{status.texto}</StatusPill>;
      } },
    ]}
  />;
}
