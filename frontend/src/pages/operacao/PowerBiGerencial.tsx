import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { areasExecutivas, type AreaExecutiva } from './acesso';
import { urlRelatorioInstitucional } from './powerBi';
import './PainelExecutivo.css';

const PAINEIS: Record<AreaExecutiva, { nome: string; descricao: string; url?: string }> = {
  PATRIMONIO: { nome: 'Patrimônio', descricao: 'Inventário, solicitações, movimentações e valor patrimonial.', url: import.meta.env.VITE_POWERBI_PATRIMONIO_URL },
  CIVIL: { nome: 'Manutenção Civil', descricao: 'Chamados, unidades, execução, medições e valores aprovados.', url: import.meta.env.VITE_POWERBI_CIVIL_URL },
  EQUIPAMENTO: { nome: 'Manutenção de Equipamentos', descricao: 'Chamados de equipamentos, unidades e valores aprovados.', url: import.meta.env.VITE_POWERBI_EQUIPAMENTOS_URL },
};

export function PowerBiGerencial() {
  const { usuario } = useAuth();
  const areas = areasExecutivas(usuario);
  if (!areas.length) return <Navigate to="/" replace />;
  return <section className="gestao-page executivo" aria-labelledby="powerbi-titulo">
    <header className="executivo-capa">
      <div><p>Gerência · Inteligência de dados</p><h2 id="powerbi-titulo">Power BI e Dashboards</h2>
        <span>Indicadores por área e acesso aos relatórios institucionais</span></div>
    </header>
    <section className="executivo-card">
      <h3>Fonte dos indicadores</h3>
      <p>Consulte o painel nativo do SGP e exporte o recorte autorizado em CSV ou PDF. Os relatórios externos dependem de publicação e concessão de acesso pela TI no Power BI.</p>
      <p>Não utilize publicação pública. O Power BI exige autenticação e autorização próprias; este menu não concede acesso aos dados externos.</p>
    </section>
    <div className="executivo-graficos">
      {areas.map(area => {
        const painel = PAINEIS[area];
        const url = urlRelatorioInstitucional(painel.url);
        return <article className="executivo-card" key={area}>
          <h3>{painel.nome}</h3><p>{painel.descricao}</p>
          <p><Link className="btn btn-primary" to={'/painel-executivo?area=' + area}>Abrir dashboard SGP</Link></p>
          {url ? <p><a className="btn btn-outline" href={url} target="_blank" rel="noopener noreferrer">Abrir Power BI institucional (nova aba)</a></p>
            : <p role="status">Power BI ainda não configurado pela TI. O dashboard nativo continua disponível.</p>}
        </article>;
      })}
    </div>
  </section>;
}
