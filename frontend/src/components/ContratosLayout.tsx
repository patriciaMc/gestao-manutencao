import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { setorDaTriagem } from '../utils/perfisTriagem';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { useAuth } from '../auth/AuthContext';
import { emAdministracaoPatrimonial, modalidadeContratual, modalidadeContratualAtiva, secaoContratualAtiva, secoesContratuais, secoesPatrimoniais } from '../utils/contratosNavegacao';

export function ContratosLayout() {
  const { usuario } = useAuth();
  const { pathname, search } = useLocation();
  const atual = secaoContratualAtiva(pathname);
  if (!atual || usuario?.perfil !== 'OPERADOR') return <Outlet />;

  const setor = setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
  const secoes = (setor ? setor.modulo === 'patrimonio' : emAdministracaoPatrimonial(pathname, search))
    ? secoesPatrimoniais(usuario) : secoesContratuais(usuario, modalidadeContratualAtiva(pathname, search));
  return <>
    {secoes.length > 0 && <nav className="navegacao-secao" aria-label="Seções de Contratos e Atas">
      <div className="navegacao-secao-opcoes">
        {secoes.map(secao => <Link key={secao.id} className="btn btn-outline" to={secao.para}
          aria-current={secao.id === atual ? 'page' : undefined}>{secao.nome}</Link>)}
      </div>
    </nav>}
    <Outlet />
  </>;
}

export function FiltroModalidadeContratual({ atas = false }: { atas?: boolean }) {
  const [parametros, definirParametros] = useSearchParams();
  const { usuario } = useAuth();
  if (setorDaAdministracao(usuario) || setorDaTriagem(usuario)) return null;
  const valor = modalidadeContratual(parametros.get('modalidade'));
  return <label className="field">
    Modalidade
    <select value={valor ?? ''} onChange={evento => {
      const nova = evento.target.value;
      const proximos = new URLSearchParams(parametros);
      if (nova) proximos.set('modalidade', nova);
      else proximos.delete('modalidade');
      definirParametros(proximos);
    }}>
      <option value="">{atas ? 'Patrimônio' : 'Todas as Modalidades'}</option>
      <option value="CIVIL">Manutenção Civil</option>
      <option value="EQUIPAMENTO">Manutenção de Equipamentos</option>
    </select>
  </label>;
}
