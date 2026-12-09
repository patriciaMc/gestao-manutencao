import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { codigoManutencao, formatarMoeda, statusManutencaoExibido } from '../../utils/format';

type Chamado = {
  id: string; numero: number; titulo: string | null; descricaoProblema: string; status: string; abertoPorContestacao?: boolean;
  criadoEm: string; conferidoMedicaoEm: string | null; custoFinal: string | number | null; valorMedicaoAprovado: string | number | null;
  localAfetado: string | null; setores: { setor: { nome: string } }[]; categoriaCivil?: { nome: string } | null;
  equipamento?: { descricao: string; tombamento: string; setor?: { nome: string } | null } | null;
  contratoItem?: { servico: { nome: string } } | null; contrato?: { numero: string; prestador: { nome: string } } | null;
};
type Linha = { descricao: string; codigo: string | null; unidade: string | null; quantidade: number; unitario: number | null; total: number | null };
type Detalhe = { relatorio: string | null; escopo: string | null; fonte: string; linhas: Linha[] };
type Lista = { chamados: Chamado[]; total: number; porPagina: number; simulacao?: boolean };
type Filtros = { area: 'CIVIL' | 'EQUIPAMENTO'; unidadeId: string; fim: string; meses: string };
const data = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' });
const quantidade = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const dinheiro = (valor: number | string | null) => valor == null ? '—' : formatarMoeda(valor);

function ItensChamado({ url }: { url: string }) {
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Detalhe>(url), true, 'Não foi possível consultar os itens.', url);
  if (carregando) return <p role="status">Carregando itens do chamado…</p>;
  if (falha) return <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>;
  if (!dados) return null;
  return <>
    {dados.escopo && <p><strong>Escopo do Atendimento</strong> · {dados.escopo}</p>}
    {dados.relatorio && <p><strong>Execução Registrada</strong> · {dados.relatorio}</p>}
    {dados.linhas.length === 0 ? <p>Nenhum serviço ou material detalhado neste chamado.</p> : <>
      <h4>Serviços e Materiais · {dados.fonte}</h4>
      <div className="executivo-rolagem" tabIndex={0} role="region" aria-label="Serviços e materiais do chamado">
        <table className="executivo-itens-tabela">
          <thead><tr>{['Código', 'Item', 'Quantidade', 'Valor Unitário', 'Total do Item'].map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{dados.linhas.map((item, i) => <tr key={i}>
            <td>{item.codigo ?? '—'}</td><th scope="row">{item.descricao}</th>
            <td>{quantidade.format(item.quantidade)} {item.unidade}</td>
            <td>{dinheiro(item.unitario)}</td><td>{dinheiro(item.total)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </>;
}

export function ChamadosUnidadeExecutivo({ filtros, nome, porAprovacao }: { filtros: Filtros; nome: string; porAprovacao: boolean }) {
  const [historico, definirHistorico] = useState(false);
  const criterio = historico ? 'historico' : porAprovacao ? 'aprovacao' : 'abertura';
  return <section id="executivo-chamados" tabIndex={-1} className="executivo-card executivo-chamados" aria-labelledby="executivo-chamados-titulo">
    <div className="executivo-acoes">
      <div>
        <h3 id="executivo-chamados-titulo">Chamados da Unidade · {nome}</h3>
        <p>{historico ? 'Todo o histórico da modalidade nesta unidade.' : porAprovacao
          ? 'Chamados com valor aprovado no recorte da conferência.' : 'Chamados abertos no período selecionado.'}</p>
      </div>
      <label><input type="checkbox" checked={historico} onChange={e => definirHistorico(e.target.checked)} /> Todo o Histórico</label>
    </div>
    <ListaChamados key={criterio} filtros={filtros} criterio={criterio} />
  </section>;
}

function ListaChamados({ filtros, criterio }: { filtros: Filtros; criterio: string }) {
  const [pagina, definirPagina] = useState(1);
  const [aberto, definirAberto] = useState('');
  const query = new URLSearchParams({ ...filtros, criterio, pagina: String(pagina) }).toString();
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Lista>('/painel-executivo/chamados?' + query), true, 'Não foi possível carregar os chamados.', query);
  if (carregando) return <p role="status">Carregando chamados da unidade…</p>;
  if (falha) return <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>;
  if (!dados?.total) return <p>Nenhum chamado neste recorte.</p>;
  const detalheQuery = new URLSearchParams({ area: filtros.area, unidadeId: filtros.unidadeId });
  return <>
    <p>{dados.total} {dados.total === 1 ? 'chamado' : 'chamados'}{dados.simulacao && ' · Cenário fictício ilustrativo'}</p>
    <ul className="executivo-chamados-lista">
      {dados.chamados.map(chamado => {
        const selecionado = aberto === chamado.id;
        const local = chamado.setores.map(item => item.setor.nome).join(' / ') || chamado.localAfetado || chamado.equipamento?.setor?.nome;
        return <li key={chamado.id}>
          <button className="executivo-chamado-linha" type="button" aria-expanded={selecionado}
            onClick={() => definirAberto(selecionado ? '' : chamado.id)}>
            <span><strong>{codigoManutencao(chamado.numero)} · {chamado.titulo || chamado.categoriaCivil?.nome || 'Manutenção'}</strong>
              <small>{[data.format(new Date(chamado.criadoEm)), local, statusManutencaoExibido(chamado).texto].filter(Boolean).join(' · ')}</small></span>
            <span><small>Custo Registrado</small><strong>{dinheiro(chamado.custoFinal)}</strong></span>
            <span><small>Valor Aprovado</small><strong>{dinheiro(chamado.valorMedicaoAprovado)}</strong></span>
          </button>
          {selecionado && <div className="executivo-chamado-detalhe">
            <p><strong>O Que Foi Solicitado</strong> · {chamado.descricaoProblema}</p>
            {chamado.equipamento && <p><strong>Equipamento</strong> · {chamado.equipamento.descricao} · {chamado.equipamento.tombamento}</p>}
            {chamado.contrato && <p><strong>Contrato</strong> · {chamado.contrato.numero} · {chamado.contrato.prestador.nome}
              {chamado.contratoItem && ' · ' + chamado.contratoItem.servico.nome}</p>}
            {chamado.conferidoMedicaoEm && <p><strong>Conferência da Medição</strong> · {data.format(new Date(chamado.conferidoMedicaoEm))}</p>}
            <ItensChamado url={`/painel-executivo/chamados/${chamado.id}?${detalheQuery}`} />
            {!dados.simulacao && <Link to={`/manutencoes/${chamado.id}`}>Abrir Chamado Completo</Link>}
          </div>}
        </li>;
      })}
    </ul>
    {dados.total > dados.porPagina && <div className="executivo-paginacao">
      <button type="button" className="btn btn-outline" disabled={pagina <= 1} onClick={() => { definirAberto(''); definirPagina(pagina - 1); }}>Anterior</button>
      <span>Página {pagina} de {Math.ceil(dados.total / dados.porPagina)}</span>
      <button type="button" className="btn btn-outline" disabled={pagina * dados.porPagina >= dados.total}
        onClick={() => { definirAberto(''); definirPagina(pagina + 1); }}>Próxima</button>
    </div>}
  </>;
}
