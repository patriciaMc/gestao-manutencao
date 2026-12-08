import { NumeroChamado } from '../components/NumeroChamado';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { ExportarRelatorio } from '../components/ExportarRelatorio';
import { ListaCadastro } from '../components/ListaCadastro';
import { StatusPill } from '../components/StatusPill';
import { useCarga } from '../hooks/useCarga';
import type { Manutencao, TipoManutencao } from '../types';
import { codigoManutencao, formatarMoeda, statusManutencaoExibido } from '../utils/format';
import './MedicaoContratual.css';

export function MedicaoContratual({ modalidade, planilhasPagamento }: {
  modalidade: TipoManutencao; planilhasPagamento?: string;
}) {
  const [params, setParams] = useSearchParams();
  const contratoId = params.get('contratoId') ?? '';
  const civil = modalidade === 'CIVIL';
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Manutencao[]>(`/manutencoes?tipo=${modalidade}`),
    true, 'Não foi possível carregar os chamados para medição.',
  );
  const chamados = (dados ?? []).filter((chamado) => chamado.tipo === modalidade && chamado.contrato &&
    ['CONCLUIDA', 'AGUARDANDO_MEDICAO'].includes(chamado.status));
  const contratos = new Map(chamados.flatMap(({ contrato }) => contrato ? [[contrato.id, contrato] as const] : []));
  const chavePrestador = (contrato: NonNullable<Manutencao['contrato']>) =>
    contrato.prestadorId ?? contrato.prestador.nome;
  const prestadores = new Map([...contratos.values()].map(contrato => [chavePrestador(contrato), contrato.prestador.nome]));
  const contratoSelecionado = contratos.get(contratoId);
  const prestadorId = params.get('prestadorId') ?? (contratoSelecionado ? chavePrestador(contratoSelecionado) : '');
  const opcoesContrato = [...contratos.values()].filter(contrato => !civil || chavePrestador(contrato) === prestadorId);
  const base = chamados.filter(({ contrato }) => contrato && (!civil || chavePrestador(contrato) === prestadorId) &&
    (!contratoId || contrato.id === contratoId));
  const unidadeId = params.get('unidadeId') ?? '';
  const situacao = params.get('situacao') ?? '';
  const unidades = new Map(base.map(({ unidade }) => [unidade.id, unidade.nome]));
  const naUnidade = base.filter(({ unidade }) => !unidadeId || unidade.id === unidadeId);
  const lista = naUnidade.filter(chamado => !situacao || Boolean(chamado.conferidoMedicaoEm) === (situacao === 'conferida'));
  const conferidos = naUnidade.filter(chamado => chamado.conferidoMedicaoEm).length;
  const situacoes = [
    { valor: '', rotulo: 'Todos', total: naUnidade.length },
    { valor: 'pendente', rotulo: 'Aguardando conferência', total: naUnidade.length - conferidos },
    { valor: 'conferida', rotulo: 'Conferidos', total: conferidos },
  ];

  function alterarFiltro(campo: string, valor: string) {
    const proximos = new URLSearchParams(params);
    if (valor) proximos.set(campo, valor);
    else proximos.delete(campo);
    setParams(proximos);
  }

  function substituirFiltros(filtros: Record<string, string>) {
    const proximos = new URLSearchParams(params);
    for (const campo of ['prestadorId', 'contratoId', 'unidadeId', 'situacao']) proximos.delete(campo);
    for (const [campo, valor] of Object.entries(filtros)) proximos.set(campo, valor);
    setParams(proximos);
  }

  const modulo = civil ? 'civil' : 'equipamentos';
  const area = civil ? 'Civil' : 'Equipamentos';

  return <ListaCadastro
    id="medicao-contratual"
    titulo={planilhasPagamento ? `Conferir Medições · ${area}` : civil ? 'Medição Civil' : 'Medição de Equipamentos'}
    nomes={{ singular: 'chamado', plural: 'chamados', nenhum: civil && !prestadorId && prestadores.size > 0 ? 'Selecione o prestador para ver os chamados.' : unidadeId || situacao ? 'Nenhum chamado corresponde aos filtros.' : 'Nenhum chamado disponível para conferência', nenhumEncontrado: 'Nenhum chamado encontrado' }}
    acoes={<>
      <ExportarRelatorio titulo={civil ? 'Fila de Medição Civil' : 'Fila de Medição de Equipamentos'}
        nome={`fila-medicao-${modulo}`} usarCsv desabilitado={!lista.length || carregando || Boolean(falha)}
        colunas={['Chamado', 'Descrição', 'Unidade', 'Contrato', 'Prestador', 'Custo da execução (R$)', 'Valor aprovado (R$)', 'Situação']}
        obterLinhas={() => lista.map((chamado) => [
          codigoManutencao(chamado.numero), chamado.titulo || chamado.descricaoProblema, chamado.unidade.nome,
          chamado.contrato?.numero ?? null, chamado.contrato?.prestador.nome ?? null,
          chamado.custoFinal == null ? null : Number(chamado.custoFinal),
          chamado.valorMedicaoAprovado == null ? null : Number(chamado.valorMedicaoAprovado), statusManutencaoExibido(chamado).texto,
        ])} />
      <Link to={contratoId ? `/contratos/${encodeURIComponent(contratoId)}` : `/contratos?modalidade=${modalidade}`} className="btn btn-outline">
        {contratoId ? 'Voltar ao Contrato' : 'Ver Contratos'}
      </Link>
      <Link to={`/solicitacoes?modulo=${modulo}#buscar-chamados`} className="btn btn-outline">Buscar Chamados</Link>
      {planilhasPagamento && <Link to={planilhasPagamento} className="btn btn-primary">Planilhas para o SEI</Link>}
    </>}
    filtros={<div className="medicao-filtros">
      {civil && <label className="field">Prestador
        <select value={prestadorId} onChange={e => substituirFiltros(e.target.value ? { prestadorId: e.target.value } : {})}>
          <option value="">Selecione o prestador</option>
          {[...prestadores].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([id, nome]) =>
            <option key={id} value={id}>{nome}</option>)}
        </select>
      </label>}
      <label className="field">Contrato
        <select value={contratoId} disabled={civil && !prestadorId}
          onChange={e => substituirFiltros({ ...(civil && prestadorId && { prestadorId }), ...(e.target.value && { contratoId: e.target.value }) })}>
          <option value="">Todos os Contratos</option>
          {contratoId && !contratos.has(contratoId) && <option value={contratoId}>Contrato Selecionado</option>}
          {opcoesContrato.sort((a, b) => a.numero.localeCompare(b.numero, 'pt-BR')).map((contrato) =>
            <option key={contrato.id} value={contrato.id}>{contrato.numero} · {contrato.prestador.nome}</option>)}
        </select>
      </label>
      <label className="field">Unidade
        <select value={unidadeId} disabled={!unidades.size} onChange={e => alterarFiltro('unidadeId', e.target.value)}>
          <option value="">Todas as Unidades</option>
          {[...unidades].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([id, nome]) =>
            <option value={id} key={id}>{nome}</option>)}
        </select>
      </label>
      <div className="medicao-filtros-situacao" role="group" aria-label="Situação da medição">
        {situacoes.map(opcao => <button type="button" key={opcao.valor}
          className={`btn ${situacao === opcao.valor ? 'btn-primary' : 'btn-outline'}`}
          aria-pressed={situacao === opcao.valor} disabled={!base.length}
          onClick={() => alterarFiltro('situacao', opcao.valor)}>
          {opcao.rotulo} <span className="medicao-filtros-contagem">{opcao.total}</span>
        </button>)}
        {(unidadeId || situacao || contratoId) && <button type="button" className="btn btn-outline"
          onClick={() => substituirFiltros(civil && prestadorId ? { prestadorId } : {})}>Limpar Filtros</button>}
      </div>
    </div>}
    itens={lista}
    carregando={carregando}
    erro={falha}
    onRecarregar={recarregar}
    chave={(chamado) => chamado.id}
    textoBusca={(chamado) => [codigoManutencao(chamado.numero), String(chamado.numero), chamado.titulo, chamado.descricaoProblema,
      chamado.unidade.nome, chamado.contrato?.numero, chamado.contrato?.prestador.nome, chamado.equipamento?.tombamento]}
    colunas={[
      { titulo: 'Chamado', larga: true, celula: (chamado) => <Link className="inventario-equipamento-link" to={`/manutencoes/${chamado.id}?visao=medicao`}>
        <span className="req-numero medicao-numero"><NumeroChamado codigo={codigoManutencao(chamado.numero)} /></span>
        {chamado.titulo || chamado.descricaoProblema}
      </Link> },
      { titulo: 'Unidade', celula: (chamado) => chamado.unidade.nome },
      { titulo: 'Contrato / prestador', celula: (chamado) => <>{chamado.contrato?.numero}
        <div className="cadastro-sub">{chamado.contrato?.prestador.nome}</div></> },
      { titulo: 'Custo da execução', celula: (chamado) => formatarMoeda(chamado.custoFinal) },
      { titulo: 'Valor aprovado', celula: (chamado) => formatarMoeda(chamado.valorMedicaoAprovado) },
      { titulo: 'Situação do chamado', celula: (chamado) => {
        const status = statusManutencaoExibido(chamado);
        return <span className={chamado.status === 'AGUARDANDO_MEDICAO' ? 'medicao-aguardando' : undefined}>
          <StatusPill valor={status.valor}>{status.texto}</StatusPill>
        </span>;
      } },
    ]}
  />;
}
