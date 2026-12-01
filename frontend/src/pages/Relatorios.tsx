import { Link, Navigate, useParams } from 'react-router-dom';
import './Relatorios.css';
import { Inventario } from './Inventario';
import { RelatorioCessoes } from './relatorios/Cessoes';
import { RelatorioEmprestimos } from './relatorios/Emprestimos';
import { RelatorioAmpliacao } from './relatorios/Ampliacao';
import { RelatorioManutencoes } from './relatorios/Manutencoes';
import { RelatorioVisaoGeral } from './relatorios/VisaoGeral';
import { caminhoRelatorio, RELATORIO_PADRAO, SUBMENUS_RELATORIOS } from '../utils/relatorios';

// Página dos relatórios: cada submenu do menu lateral abre um relatório em pages/relatorios/
export function Relatorios() {
  const { relatorio } = useParams<{ relatorio: string }>();
  const atual = SUBMENUS_RELATORIOS.find((item) => item.valor === relatorio);
  if (!atual) return <Navigate to={caminhoRelatorio(RELATORIO_PADRAO)} replace />;

  if (atual.valor === 'inventario') return <Inventario modoRelatorio />;

  const classeRelatorio = atual.valor.startsWith('manutencao-') ? 'manutencoes' : atual.valor;

  return (
    <section
      className={`gestao-page relatorios-page relatorios-page--${classeRelatorio}`}
      aria-labelledby="relatorios-titulo"
    >
      <div className="page-header">
        <div>
          <h2 id="relatorios-titulo">{atual.rotulo}</h2>
        </div>
      </div>
      <nav className="relatorios-acoes" aria-label="Escolher relatório">
        <Link className="btn btn-outline" to={caminhoRelatorio('visao-geral')}>Visão Geral</Link>
        <Link className="btn btn-outline" to={caminhoRelatorio('manutencao-civil')}>Manutenção Civil</Link>
        <Link className="btn btn-outline" to={caminhoRelatorio('manutencao-equipamentos')}>Manutenção de Equipamentos</Link>
        <Link className="btn btn-outline" to={caminhoRelatorio('inventario')}>Patrimônio</Link>
      </nav>
      {atual.valor === 'visao-geral' && <RelatorioVisaoGeral />}
      {atual.valor === 'manutencoes' && <RelatorioManutencoes key={atual.valor} />}
      {atual.valor === 'manutencao-civil' && <RelatorioManutencoes key={atual.valor} modalidade="CIVIL" />}
      {atual.valor === 'manutencao-equipamentos' && <RelatorioManutencoes key={atual.valor} modalidade="EQUIPAMENTO" />}
      {atual.valor === 'emprestimos' && <RelatorioEmprestimos />}
      {atual.valor === 'cessoes' && <RelatorioCessoes />}
      {atual.valor === 'ampliacao' && <RelatorioAmpliacao />}
    </section>
  );
}

