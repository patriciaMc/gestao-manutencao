import { Link, useLocation } from 'react-router-dom';
import { setorDaAdministracao } from '../../utils/perfisAdministrativos';
import { setorDaTriagem } from '../../utils/perfisTriagem';
import { useAuth } from '../../auth/AuthContext';
import { IconeRelatorios } from '../../components/icons';
import { caminhoRelatorio, RELATORIOS_PATRIMONIAIS, SUBMENUS_RELATORIOS, type OpcaoRelatorio } from '../../utils/relatorios';

export function NavegacaoPatrimonio({ atual }: { atual: OpcaoRelatorio }) {
  const { usuario } = useAuth();
  const setor = setorDaAdministracao(usuario) ?? setorDaTriagem(usuario);
  const { search } = useLocation();
  const visao = new URLSearchParams(search).get('visao');
  const dashboard = atual === 'inventario' && visao === 'dashboard';
  const mapa = atual === 'inventario' && visao === 'mapa';
  const opcoes = [
    { caminho: caminhoRelatorio('inventario'), rotulo: 'Inventário', ativo: atual === 'inventario' && !dashboard && !mapa },
    { caminho: caminhoRelatorio('inventario') + '?visao=dashboard', rotulo: 'Dashboard', ativo: dashboard },
    { caminho: caminhoRelatorio('inventario') + '?visao=mapa', rotulo: 'Mapa', ativo: mapa },
    ...RELATORIOS_PATRIMONIAIS.filter(valor => !setor || valor !== 'manutencoes').map((valor) => ({
      caminho: caminhoRelatorio(valor),
      rotulo: valor === 'manutencoes' ? 'Manutenções' : SUBMENUS_RELATORIOS.find((item) => item.valor === valor)?.rotulo ?? valor,
      ativo: atual === valor,
    })),
  ];

  return <nav className="navegacao-secao" aria-label="Relatórios de Patrimônio">
    <div className="navegacao-secao-opcoes">
      {opcoes.map(({ caminho, rotulo, ativo }) => <Link key={caminho} to={caminho}
        aria-current={ativo ? 'page' : undefined} className="btn btn-outline">
        {rotulo === 'Dashboard' && <IconeRelatorios />}
        {rotulo}
      </Link>)}
    </div>
  </nav>;
}
