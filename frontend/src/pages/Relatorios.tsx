import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import './Relatorios.css';
import { useAuth } from '../auth/AuthContext';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { setorDaTriagem } from '../utils/perfisTriagem';
import { NavegacaoPatrimonio } from './relatorios/NavegacaoPatrimonio';
import { MapaJoinville } from './relatorios/MapaJoinville';
import { Inventario } from './Inventario';
import { RelatorioCessoes } from './relatorios/Cessoes';
import { RelatorioEmprestimos } from './relatorios/Emprestimos';
import { RelatorioAmpliacao } from './relatorios/Ampliacao';
import { RelatorioManutencoes } from './relatorios/Manutencoes';
import { RelatorioVisaoGeral } from './relatorios/VisaoGeral';
import { caminhoRelatorio, ehRelatorioPatrimonial, RELATORIO_PADRAO, SUBMENUS_RELATORIOS } from '../utils/relatorios';

// Página dos relatórios: cada submenu do menu lateral abre um relatório em pages/relatorios/
export function Relatorios() {
  const [parametros] = useSearchParams();
  const { usuario } = useAuth();
  const setor = setorDaAdministracao(usuario);
  const triagem = setorDaTriagem(usuario);
  const { relatorio } = useParams<{ relatorio: string }>();
  const atual = SUBMENUS_RELATORIOS.find((item) => item.valor === relatorio);
  if (setor && (setor.modalidade ? setor.relatorio !== `/relatorios/${relatorio}`
    : !ehRelatorioPatrimonial(relatorio) || relatorio === 'manutencoes')) return <Navigate to={setor.relatorio} replace />;
  if (!atual) return <Navigate to={caminhoRelatorio(RELATORIO_PADRAO)} replace />;

  const escopoMapa = atual.valor === 'inventario' || atual.valor === 'manutencao-civil' || atual.valor === 'manutencao-equipamentos';
  const mapa = escopoMapa && parametros.get('visao') === 'mapa';
  const modalidade = atual.valor === 'manutencao-civil' ? 'CIVIL' : atual.valor === 'manutencao-equipamentos' ? 'EQUIPAMENTO' : undefined;
  if (triagem && (triagem.modalidade ? modalidade !== triagem.modalidade
    : !ehRelatorioPatrimonial(atual.valor) || atual.valor === 'manutencoes')) {
    return <Navigate to={caminhoRelatorio(!triagem.modalidade ? 'inventario' : triagem.modalidade === 'CIVIL' ? 'manutencao-civil' : 'manutencao-equipamentos')
      + (parametros.get('visao') === 'mapa' ? '?visao=mapa' : '')} replace />;
  }
  if (atual.valor === 'inventario' && !mapa) return <Inventario modoRelatorio />;
  const manterMapa = mapa ? '?' + parametros.toString() : '';

  const patrimonial = ehRelatorioPatrimonial(atual.valor);
  const classeRelatorio = atual.valor.startsWith('manutencao-') ? 'manutencoes' : atual.valor;

  return (
    <section
      className={`gestao-page relatorios-page relatorios-page--${classeRelatorio}${modalidade && !mapa ? ' relatorios-manutencao-dashboard' : ''}`}
      aria-labelledby="relatorios-titulo"
    >
      <div className="page-header">
        <div>
          <h2 id="relatorios-titulo">{mapa ? 'Mapa · ' + (modalidade === 'CIVIL' ? 'Manutenção Civil' : modalidade ? 'Manutenção de Equipamentos' : 'Patrimônio') : atual.valor === 'manutencoes' ? 'Manutenções' : atual.rotulo}</h2>
        </div>
        {atual.valor === 'manutencao-equipamentos' && <Link className="btn btn-outline" to="/solicitacoes?modulo=equipamentos">Voltar aos Equipamentos</Link>}
        {patrimonial && <Link className="btn btn-outline" to="/inventario">Voltar ao Inventário</Link>}
      </div>
      {patrimonial ? <NavegacaoPatrimonio atual={atual.valor} /> : modalidade ? (
        <div className="navegacao-secao relatorios-atalhos-modalidade">
          {!setor && !triagem && <nav className="navegacao-secao-opcoes" aria-label="Modalidade dos Relatórios">
            <Link className={modalidade === 'CIVIL' ? 'btn btn-primary' : 'btn btn-outline'}
              aria-current={modalidade === 'CIVIL' ? 'page' : undefined}
              to={caminhoRelatorio('manutencao-civil') + manterMapa}>Manutenção Civil</Link>
            <Link className={modalidade === 'EQUIPAMENTO' ? 'btn btn-primary' : 'btn btn-outline'}
              aria-current={modalidade === 'EQUIPAMENTO' ? 'page' : undefined}
              to={caminhoRelatorio('manutencao-equipamentos') + manterMapa}>Equipamentos</Link>
          </nav>}
          <nav className="navegacao-secao-opcoes" aria-label="Visões do Relatório">
            <Link className="btn btn-outline" to={caminhoRelatorio(atual.valor)} aria-current={!mapa ? 'page' : undefined}>Dashboard</Link>
            <Link className="btn btn-outline" to={caminhoRelatorio(atual.valor) + '?visao=mapa'} aria-current={mapa ? 'page' : undefined}>Mapa</Link>
          </nav>
        </div>
      ) : <nav className="navegacao-secao" aria-label="Escolher relatório">
        <div className="navegacao-secao-opcoes">
          <Link className="btn btn-outline" to={caminhoRelatorio('quantitativos')} aria-current={atual.valor === 'quantitativos' ? 'page' : undefined}>Quantitativos</Link>
          <Link className="btn btn-outline" to={caminhoRelatorio('qualitativos')} aria-current={atual.valor === 'qualitativos' ? 'page' : undefined}>Qualitativos</Link>
          <Link className="btn btn-outline" to={caminhoRelatorio('manutencao-civil')}>Dashboard Civil</Link>
          <Link className="btn btn-outline" to={caminhoRelatorio('manutencao-equipamentos')}>Dashboard Equipamentos</Link>
          <Link className="btn btn-outline" to={caminhoRelatorio('visao-geral')}>Visão Geral</Link>
          <Link className="btn btn-outline" to={caminhoRelatorio('inventario') + '?visao=dashboard'}>Dashboard Patrimônio</Link>
        </div>
      </nav>}
      {atual.valor === 'visao-geral' && <RelatorioVisaoGeral />}
      {atual.valor === 'manutencoes' && <RelatorioManutencoes key={atual.valor} />}
      {atual.valor === 'quantitativos' && <RelatorioManutencoes key={atual.valor} visao="QUANTITATIVO" />}
      {atual.valor === 'qualitativos' && <RelatorioManutencoes key={atual.valor} visao="QUALITATIVO" />}
      {mapa && <MapaJoinville key={atual.valor} modalidade={modalidade} />}
      {!mapa && modalidade && <RelatorioManutencoes key={atual.valor} modalidade={modalidade} />}
      {atual.valor === 'emprestimos' && <RelatorioEmprestimos />}
      {atual.valor === 'cessoes' && <RelatorioCessoes />}
      {atual.valor === 'ampliacao' && <RelatorioAmpliacao />}
    </section>
  );
}

