import { NavLink, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { PlacasProjeto } from './PlacasProjeto';
import { AlteracoesLayoutProjeto, PbasDaUnidade } from './ProjetosUnidade';
import { QuantitativosPba } from './QuantitativosPba';
import type { UnidadeProjeto } from './dados';
import './Projetos.css';

const abas = [
  { rota: '/projetos', titulo: 'Quantitativos da PBA' },
  { rota: '/projetos/pbas', titulo: 'PBAs da Unidade' },
  { rota: '/projetos/layout', titulo: 'Alterações de Layout' },
  { rota: '/projetos/placas', titulo: 'Placas e Manuais' },
] as const;

export function Projetos({ patrimonio = false, tela = 'quantitativos' }: {
  patrimonio?: boolean; tela?: 'quantitativos' | 'pbas' | 'layout' | 'placas';
}) {
  const [params, setParams] = useSearchParams();
  const unidadeId = params.get('unidade') ?? '';
  const usaUnidade = tela !== 'placas';
  const unidades = useCarga(
    () => api.get<{ id: string; nome: string }[]>('/unidades'), usaUnidade, 'Não foi possível carregar as unidades.',
  );

  return <section className="gestao-page projetos-pagina" aria-labelledby="titulo-projetos">
    <header className="page-header"><h2 id="titulo-projetos">{patrimonio ? 'Padronização por Unidade' : 'Projetos'}</h2></header>
    {!patrimonio && <nav className="projeto-navegacao" aria-label="Registros de Projetos">
      {abas.map(({ rota, titulo }) => <NavLink key={rota} end to={`${rota}${unidadeId ? `?unidade=${encodeURIComponent(unidadeId)}` : ''}`}
        className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-outline'}`}>{titulo}</NavLink>)}
    </nav>}
    {usaUnidade ? <>
      <div className="equipamento-secao projeto-unidade">
        <div className="field">
          <label htmlFor="projeto-unidade">Unidade</label>
          <select id="projeto-unidade" value={unidadeId} disabled={unidades.carregando || Boolean(unidades.falha)}
            onChange={e => setParams(e.target.value ? { unidade: e.target.value } : {})}>
            <option value="">Selecione a unidade</option>
            {unidades.dados?.map(unidade => <option value={unidade.id} key={unidade.id}>{unidade.nome}</option>)}
          </select>
        </div>
        {unidades.falha && <p role="alert">{unidades.falha}</p>}
        {!unidadeId && !unidades.falha && <p>Selecione uma unidade para consultar o cadastro.</p>}
      </div>
      {unidadeId && <RegistroDaUnidade key={unidadeId} unidadeId={unidadeId} patrimonio={patrimonio} tela={tela} />}
    </> : <PlacasProjeto />}
  </section>;
}

function RegistroDaUnidade({ unidadeId, patrimonio, tela }: {
  unidadeId: string; patrimonio: boolean; tela: 'quantitativos' | 'pbas' | 'layout';
}) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<UnidadeProjeto>(`/projetos/unidades/${encodeURIComponent(unidadeId)}`), true, 'Não foi possível consultar a unidade.',
  );
  return <>
    {carregando && <p role="status">Carregando registros da unidade…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {dados && tela === 'quantitativos' && <QuantitativosPba unidade={dados} atualizar={recarregar} editavel={!patrimonio} />}
    {dados && tela === 'pbas' && <PbasDaUnidade unidade={dados} atualizar={recarregar} />}
    {dados && tela === 'layout' && <AlteracoesLayoutProjeto unidade={dados} atualizar={recarregar} />}
  </>;
}
