import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { BuscaUnidade } from '../../components/BuscaUnidade';
import { useCarga } from '../../hooks/useCarga';
import { ConferenciaPadronizacao } from './ConferenciaPadronizacao';
import { PlacasProjeto } from './PlacasProjeto';
import { AlteracoesLayoutProjeto, PbasDaUnidade } from './ProjetosUnidade';
import { QuantitativosPba } from './QuantitativosPba';
import { ReferenciaPorAmbiente } from './ReferenciaPorAmbiente';
import { FilaConferenciaPba } from './SetoresPba';
import { ROTA_GESTAO_UNIDADES, ROTA_PROJETOS_UNIDADES } from '../../utils/rotasGestaoUnidades';
import type { UnidadeProjeto } from './dados';
import './Projetos.css';

const abas = [
  { rota: ROTA_PROJETOS_UNIDADES, titulo: 'Quantitativos da PBA' },
  { rota: `${ROTA_PROJETOS_UNIDADES}/pbas`, titulo: 'PBAs da Unidade' },
  { rota: `${ROTA_PROJETOS_UNIDADES}/layout`, titulo: 'Alterações de Layout' },
  { rota: `${ROTA_PROJETOS_UNIDADES}/placas`, titulo: 'Placas e Manuais' },
] as const;

export function Projetos({ patrimonio = false, tela = 'quantitativos', podeAcessarProjetos = false }: {
  patrimonio?: boolean;
  tela?: 'quantitativos' | 'pbas' | 'layout' | 'placas';
  podeAcessarProjetos?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const unidadeId = params.get('unidade') ?? '';
  const quantitativos = tela === 'quantitativos';
  const visao = quantitativos ? params.get('visao') : null;
  const referencia = visao === 'referencia';
  const conferencia = visao === 'conferencia';
  const usaUnidade = tela !== 'placas' && !referencia;
  const paramsUnidade: Record<string, string> = unidadeId ? { unidade: unidadeId } : {};
  const unidades = useCarga(
    () => api.get<{ id: string; nome: string; distrito?: string | null }[]>('/unidades'),
    usaUnidade, 'Não foi possível carregar as unidades.',
  );

  return <section className={patrimonio ? 'gestao-page projetos-pagina' : 'projetos-pagina'}
    aria-label={patrimonio ? undefined : 'Projetos'} aria-labelledby={patrimonio ? 'titulo-projetos' : undefined}>
    {patrimonio && <header className="page-header projeto-cabecalho">
      <h2 id="titulo-projetos">Padronização por Unidade</h2>
      <p>Compare os bens da unidade com os quantitativos registrados na PBA aprovada.</p>
    </header>}
    {!patrimonio && <nav className="projeto-navegacao" aria-label="Registros de Projetos">
      {abas.map(({ rota, titulo }) => <NavLink key={rota} end to={`${rota}${unidadeId ? `?unidade=${encodeURIComponent(unidadeId)}` : ''}`}
        className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-outline'}`}>{titulo}</NavLink>)}
    </nav>}
    {quantitativos && <nav className="projeto-navegacao" aria-label="Visões da Padronização">
      <Link to={{ search: new URLSearchParams(paramsUnidade).toString() }} aria-current={!referencia && !conferencia ? 'page' : undefined}
        className={`btn ${referencia || conferencia ? 'btn-outline' : 'btn-primary'}`}>Comparar com o Inventário</Link>
      <Link to={{ search: new URLSearchParams({ ...paramsUnidade, visao: 'conferencia' }).toString() }}
        aria-current={conferencia ? 'page' : undefined} className={`btn ${conferencia ? 'btn-primary' : 'btn-outline'}`}>
        Conferência e Excedentes
      </Link>
      <Link to={{ search: new URLSearchParams({ ...paramsUnidade, visao: 'referencia' }).toString() }}
        aria-current={referencia ? 'page' : undefined} className={`btn ${referencia ? 'btn-primary' : 'btn-outline'}`}>
        Referência da Proposta
      </Link>
    </nav>}
    {referencia ? <ReferenciaPorAmbiente /> : usaUnidade ? <>
      <section className="equipamento-secao projeto-unidade" aria-label="Selecionar Unidade">
        <BuscaUnidade id="projeto-unidade" valor={unidadeId} unidades={unidades.dados ?? []}
          disabled={unidades.carregando || Boolean(unidades.falha)}
          onChange={unidade => setParams({ ...(unidade ? { unidade } : {}), ...(conferencia ? { visao: 'conferencia' } : {}) })} />
        {unidades.falha && <p role="alert">{unidades.falha}</p>}
        {conferencia && !unidadeId && !unidades.falha && <p>Selecione uma unidade para ver os setores conferidos, as pendências e os excedentes.</p>}
        {!quantitativos && !unidadeId && !unidades.falha && <p>Selecione uma unidade para consultar os registros.</p>}
      </section>
      {!patrimonio && quantitativos && !conferencia && !unidadeId && <FilaConferenciaPba />}
      {patrimonio && quantitativos && !conferencia && !unidadeId && !unidades.falha && <section className="equipamento-secao projeto-exemplo">
        <div>
          <h3>Como a Comparação Funciona</h3>
          <p>Projetos registra o mínimo e a quantidade aprovada por tipo de item. O inventário informa quantos bens daquele tipo estão na unidade.</p>
        </div>
        <div className="projeto-exemplo-dados">
          <h4>Exemplo com Cadeira Odontológica</h4>
          <p>Mínimo <strong>1</strong> · Aprovado <strong>2</strong> · Inventário <strong>3</strong></p>
          <span className="projeto-situacao projeto-situacao--excesso">1 acima do aprovado</span>
        </div>
      </section>}
      {quantitativos && !conferencia && unidadeId && <div className="actions-row">
        <Link className="btn btn-outline" to={`${ROTA_GESTAO_UNIDADES}/${encodeURIComponent(unidadeId)}#conferencia-pba`}>
          Abrir Conferência por Setor
        </Link>
      </div>}
      {unidadeId && (conferencia ? <ConferenciaPadronizacao key={unidadeId} unidadeId={unidadeId} />
        : <RegistroDaUnidade key={unidadeId} unidadeId={unidadeId} patrimonio={patrimonio}
          podeAcessarProjetos={podeAcessarProjetos} tela={tela} />)}
    </> : <PlacasProjeto />}
  </section>;
}

function RegistroDaUnidade({ unidadeId, patrimonio, podeAcessarProjetos, tela }: {
  unidadeId: string; patrimonio: boolean; podeAcessarProjetos: boolean; tela: 'quantitativos' | 'pbas' | 'layout';
}) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<UnidadeProjeto>(`/projetos/unidades/${encodeURIComponent(unidadeId)}`), true, 'Não foi possível consultar a unidade.',
  );
  return <>
    {carregando && <p role="status">Carregando registros da unidade…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {dados && tela === 'quantitativos' && <QuantitativosPba unidade={dados} atualizar={recarregar}
      editavel={!patrimonio} podeAcessarProjetos={podeAcessarProjetos} />}
    {dados && tela === 'pbas' && <PbasDaUnidade unidade={dados} atualizar={recarregar} />}
    {dados && tela === 'layout' && <AlteracoesLayoutProjeto unidade={dados} atualizar={recarregar} />}
  </>;
}
