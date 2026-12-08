import { Link } from 'react-router-dom';
import { ATENDIMENTOS_CIVIS, ATENDIMENTOS_EQUIPAMENTOS, COMUNICADO_LAYOUT, GRUPOS_EQUIPAMENTOS } from '../utils/aberturaManutencao';
import { LocalizarEquipamentoChamado } from './LocalizarEquipamentoChamado';
import './EscolhaAberturaManutencao.css';

export function EscolhaAberturaManutencao({ civil, parametros, podeProgramar, perfilUnidade }: {
  civil: boolean; parametros: URLSearchParams; podeProgramar: boolean; perfilUnidade?: boolean;
}) {
  const atendimento = ATENDIMENTOS_EQUIPAMENTOS.find(({ id }) => id === parametros.get('atendimento'));
  const localizarEquipamento = !civil && atendimento && atendimento.id !== 'PREVENTIVA';
  const modulo = civil ? 'civil' : 'equipamentos';
  function destino(id?: string) {
    const consulta = new URLSearchParams(parametros);
    consulta.set('modulo', modulo);
    consulta.set('natureza', civil ? 'CIVIL' : 'EQUIPAMENTO');
    consulta.set('tipo', 'MANUTENCAO');
    if (id) consulta.set('atendimento', id);
    else consulta.delete('atendimento');
    consulta.delete('grupo');
    return `/solicitacoes/nova?${consulta}`;
  }
  const comunicadoLayout = '/solicitacoes/nova?modulo=civil&tipo=MANUTENCAO&natureza=CIVIL&atendimento=' + COMUNICADO_LAYOUT.id;
  return <section className={`gestao-page abertura-manutencao${localizarEquipamento ? ' inventario-page' : ''}`} aria-labelledby="abertura-titulo">
    <header className="page-header inventario-cabecalho">
      <h2 id="abertura-titulo">{civil ? 'Abrir Chamado Civil' : 'Abrir Chamado de Equipamentos'}</h2>
      <Link className="btn btn-outline" to={!civil && atendimento ? destino() : `/solicitacoes?modulo=${modulo}`}>
        {!civil && atendimento ? 'Trocar Atendimento' : 'Voltar aos Chamados'}
      </Link>
    </header>
    {localizarEquipamento ? <LocalizarEquipamentoChamado key={atendimento.id} atendimento={atendimento} parametros={parametros} /> : (
    <section className="equipamento-secao">
      <h3>{!civil && atendimento ? `${atendimento.nome} · Qual É o Equipamento?` : 'Qual Atendimento Você Precisa Abrir?'}</h3>
      <div className="cronograma-tipos-grid abertura-manutencao-opcoes">
        {civil ? <>
          {ATENDIMENTOS_CIVIS.filter(({ id }) => !perfilUnidade || id === 'CORRETIVA').map(({ id, nome, ajuda }) => <Link key={id} className="cronograma-tipo-card" to={destino(id)}><strong>{nome}</strong><span>{ajuda}</span></Link>)}
          {podeProgramar && <>
            <Link className="cronograma-tipo-card" to="/programacoes/preventivas/nova?modalidade=CIVIL"><strong>Manutenção Preventiva</strong><span>Programar uma inspeção ou revisão predial.</span></Link>
            <Link className="cronograma-tipo-card" to="/programacoes/layout/nova?modalidade=CIVIL"><strong>Alteração de Layout</strong><span>Alterar salas ou circulação com o número SEI e a planta.</span></Link>
            <Link className="cronograma-tipo-card" to="/programacoes/preventivas?modalidade=CIVIL"><strong>Cronogramas</strong><span>Reservatórios, calhas, hidrantes, dedetização e roçada.</span></Link>
          </>}
        </> : atendimento ? GRUPOS_EQUIPAMENTOS.map(({ id, nome }) => <Link key={id} className="cronograma-tipo-card"
          to={`/programacoes/preventivas/nova?modalidade=EQUIPAMENTO&grupo=${id}`}><strong>{nome}</strong></Link>)
          : <>
            {ATENDIMENTOS_EQUIPAMENTOS.filter(({ id }) => id !== 'PREVENTIVA' || podeProgramar).map(({ id, nome, ajuda }) =>
              <Link key={id} className="cronograma-tipo-card" to={destino(id)}><strong>{nome}</strong><span>{ajuda}</span></Link>)}
            {podeProgramar && <Link className="cronograma-tipo-card" to="/programacoes/layout/nova?modalidade=EQUIPAMENTO">
              <strong>Alteração de Layout</strong><span>Incluir um equipamento novo naquele ambiente e planejar a preparação do local, como espaço, energia, água ou rede.</span>
            </Link>}
          </>}
        {perfilUnidade && (civil || !atendimento) && <Link className="cronograma-tipo-card" to={comunicadoLayout}>
          <strong>{COMUNICADO_LAYOUT.nome}</strong><span>{COMUNICADO_LAYOUT.ajuda}</span>
        </Link>}
      </div>
    </section>)}
  </section>;
}
