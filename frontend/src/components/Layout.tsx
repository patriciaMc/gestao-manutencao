import { NumeroChamado } from './NumeroChamado';
import { capitalizarPalavras } from '../utils/format';
import { ehRelatorioPatrimonial } from '../utils/relatorios';
import { pode, podeConsultarMedicao, type Permissao } from '../utils/permissoes';
import { Fragment, useEffect, useRef, useState } from 'react';
import './Gestao.css';
import './Polaris.css';
import './Padrao.css';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useConversas, useNaoLidas } from '../hooks/useConversas';
import { caminhoOrigem, caminhoConversa, codigoConversa, tituloConversa } from '../utils/conversas';
import { EntrarComoMenu } from './EntrarComoMenu';
import { ContagemNaoLidas } from './ContagemNaoLidas';
import { LogoSistema } from './LogoSistema';
import { caminhoRelato } from '../utils/relato';
import {
  IconeBug,
  IconeChevron,
  IconeAtas,
  IconeConfiguracoes,
  IconeConversas,
  IconeSino,
  IconeContratos,
  IconeEstoque,
  IconeFechar,
  IconeInicio,
  IconeInventario,
  IconeLogout,
  IconeMenu,
  IconeUnidades,
  IconeUsuarios,
  IconeSolicitacoes, IconeManutencoes } from './icons';

interface TabDef {
  para: string;
  rotulo: string;
  icone: ReactNode;
  perfis: string[];
  // O Operador só vê o item com pelo menos uma destas permissões
  permissoes?: Permissao[];
  // Submenus exibidos sob o item enquanto a seção está aberta
  sub?: Array<{ para: string; rotulo: string }>;
}

// Abas conforme o header do frame "Gestor" do Figma (6 abas; Atas é
// acessada pelo card "Controle de Atas" do painel e pelo menu do usuário)
const TABS: TabDef[] = [
  { para: '/', rotulo: 'Início', icone: <IconeInicio />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO', 'TERCEIRIZADA', 'SEM_ACESSO'] },
  { para: '/inventario', rotulo: 'Inventário', icone: <IconeInventario />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO'] },
  { para: '/solicitacoes', rotulo: 'Solicitações patrimoniais', icone: <IconeSolicitacoes />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO'], permissoes: ['SOLICITACOES_GERENCIAR', 'MANUTENCAO_ESCREVER'] },
  { para: '/estoque', rotulo: 'Estoque', icone: <IconeEstoque />, perfis: ['OPERADOR', 'GALPAO'], permissoes: ['ESTOQUE_GERENCIAR'] },
  { para: '/atas', rotulo: 'Atas', icone: <IconeAtas />, perfis: ['OPERADOR'], permissoes: ['ATAS_GERENCIAR'] },
  { para: '/contratos', rotulo: 'Contratos', icone: <IconeContratos />, perfis: ['OPERADOR', 'TERCEIRIZADA'], permissoes: ['CONTRATOS_GERENCIAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR'] },
];

// Navegação própria da página de Configurações; grupos abrem seus submenus enquanto a seção está ativa
interface SecaoConfiguracoes {
  para: string;
  rotulo: string;
  icone: ReactNode;
  prefixo?: string;
  permissoes: Permissao[];
  sub?: Array<{ para: string; rotulo: string }>;
}

const SECOES_CONFIGURACOES: SecaoConfiguracoes[] = [
  { para: '/configuracoes/usuarios', rotulo: 'Usuários', icone: <IconeUsuarios />, permissoes: ['USUARIOS_ADMINISTRAR'] },
  { para: '/configuracoes/unidades', rotulo: 'Unidades', icone: <IconeUnidades />, permissoes: ['CONFIGURACOES_GERENCIAR'] },
  {
    para: '/configuracoes/itens',
    prefixo: '/configuracoes/itens',
    rotulo: 'Catálogo patrimonial',
    icone: <IconeInventario />,
    permissoes: ['CONFIGURACOES_GERENCIAR'],
    sub: [
      { para: '/configuracoes/itens/categorias', rotulo: 'Categorias' },
      { para: '/configuracoes/itens/tipos', rotulo: 'Tipos de item' },
    ],
  },
  {
    para: '/configuracoes/chamados',
    prefixo: '/configuracoes/chamados',
    rotulo: 'Chamados',
    icone: <IconeManutencoes />,
    permissoes: ['CONFIGURACOES_GERENCIAR'],
    sub: [
      { para: '/configuracoes/chamados/categorias-civis', rotulo: 'Civil' },
      { para: '/configuracoes/chamados/categorias-equipamentos', rotulo: 'Equipamentos' },
    ],
  },
  { para: '/configuracoes/regras-cronogramas', rotulo: 'Regras para Cronogramas', icone: <IconeUnidades />, permissoes: ['CONFIGURACOES_GERENCIAR'] },
  { para: '/configuracoes/atendimento', rotulo: 'Atendimento', icone: <IconeConversas />, permissoes: ['CONFIGURACOES_GERENCIAR'] },
  { para: '/configuracoes/relatos', rotulo: 'Bugs reportados', icone: <IconeSolicitacoes />, permissoes: ['USUARIOS_ADMINISTRAR'] },
];

function AlternarOpcoes({ id, nome, aberto, alternar }: { id: string; nome: string; aberto: boolean; alternar: () => void }) {
  return <button className="sidebar-alternar-opcoes" type="button" aria-expanded={aberto} aria-controls={id}
    aria-label={`${aberto ? 'Recolher' : 'Expandir'} opções de ${nome}`} onClick={alternar}>
    <IconeChevron />
  </button>;
}

export function Layout() {
  const { usuario, sair: encerrarSessao, impersonando, podeTrocarUsuario } = useAuth();
  const donoMenuUsuario = useRef<HTMLDivElement>(null);
  const botaoMenuUsuario = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const [sinoAberto, setSinoAberto] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [sidebarAberta, setSidebarAberta] = useState(false);
  const [sidebarRecolhida, setSidebarRecolhida] = useState(() => localStorage.getItem('sgp_sidebar_recolhida') === 'true');
  const [saindo, setSaindo] = useState(false);

  const [gruposMenu, setGruposMenu] = useState<Record<string, boolean>>({});
  const [submenusVisitados, setSubmenusVisitados] = useState<string[]>([]);
  const grupoAberto = (grupo: string, padrao: boolean) => gruposMenu[grupo] ?? padrao;
  function alternarGrupo(grupo: string, aberto: boolean) {
    setGruposMenu((anterior) => ({ ...anterior, [grupo]: !aberto }));
  }

  useEffect(() => {
    const menu = document.getElementById('menu-lateral');
    const expandidos = Array.from(menu?.querySelectorAll<HTMLButtonElement>('button[aria-expanded="true"][aria-controls]') ?? [])
      .map((botao) => botao.getAttribute('aria-controls')!);
    setSubmenusVisitados((anteriores) => {
      const novos = expandidos.filter((id) => !anteriores.includes(id));
      return novos.length ? [...anteriores, ...novos] : anteriores;
    });
  }, [location.pathname, location.search]);

  if (!usuario) return null;

  const tabs = TABS.filter((t) => t.perfis.includes(usuario.perfil) && (!t.permissoes || usuario.perfil !== 'OPERADOR' || pode(usuario, ...t.permissoes)));
  const secoesConfiguracoes = SECOES_CONFIGURACOES.filter((item) => pode(usuario, ...item.permissoes));
  const emConfiguracoes = location.pathname.startsWith('/configuracoes');
  const emConversas = location.pathname.startsWith('/conversas');
  const { conversas, erro: erroConversas } = useConversas(emConversas || sinoAberto);
  const naoLidas = useNaoLidas(usuario.perfil !== 'SEM_ACESSO');
  const conversasNaoLidas = conversas?.filter((conversa) => conversa.naoLidas > 0);
  const rotuloSino = naoLidas > 0 ? `Notificações do chat (${naoLidas} não lidas)` : 'Notificações do chat';

  const tituloGestao =
    location.pathname === '/'
      ? 'Início'
      : location.pathname.startsWith('/inventario')
      ? 'Inventário'
      : location.pathname === '/projetos' || location.pathname.startsWith('/projetos/')
        ? 'Projetos'
      : location.pathname.startsWith('/solicitacoes') || location.pathname.startsWith('/manutencoes')
        ? 'Solicitações'
        : location.pathname.startsWith('/avaliacao-tecnica')
          ? 'Avaliação Técnica'
        : location.pathname.startsWith('/orcamentos')
          ? 'Orçamentos'
        : location.pathname.startsWith('/gestao-medicoes/')
          ? 'Gestão de Medição'
        : location.pathname.startsWith('/medicao/')
          ? (location.pathname === '/medicao/civil' ? 'Medição Civil' : 'Medição de Equipamentos')
        : location.pathname.startsWith('/programacoes')
          ? 'Preventivas e layout'
        : location.pathname.startsWith('/manutencao/unidades')
          ? 'Gestão das unidades'
        : location.pathname === '/minha-unidade'
          ? 'Minha unidade'
        : location.pathname.startsWith('/estoque')
          ? 'Estoque'
        : location.pathname.startsWith('/atas')
          ? 'Atas'
        : location.pathname.startsWith('/contratos')
          ? 'Contratos'
        : location.pathname.startsWith('/relatorios')
          ? 'Relatórios'
        : location.pathname.startsWith('/configuracoes')
          ? 'Configurações'
        : location.pathname.startsWith('/conversas')
          ? 'Conversas'
        : location.pathname === '/solicitar-perfil'
          ? 'Solicitar perfil de acesso'
        : location.pathname === '/perfil-empresa'
          ? 'Perfil da empresa'
        : location.pathname.startsWith('/reportar-bug')
          ? 'Reportar bug'
        : null;

  const fecharSidebar = () => setSidebarAberta(false);

  // Mensagens não lidas no título da aba, para quem está em outra janela
  useEffect(() => {
    document.title = naoLidas > 0 ? `(${naoLidas > 99 ? '99+' : naoLidas}) Gestão Patrimonial` : 'Gestão Patrimonial';
    return () => {
      document.title = 'Gestão Patrimonial';
    };
  }, [naoLidas]);

  // O menu do usuário fecha ao clicar fora ou com Escape (devolvendo o foco ao botão); não fecha ao passar o mouse
  useEffect(() => {
    if (!menuAberto) return;
    const aoClicar = (e: MouseEvent) => {
      if (!donoMenuUsuario.current?.contains(e.target as Node)) setMenuAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuAberto(false);
        botaoMenuUsuario.current?.focus();
      }
    };
    document.addEventListener('mousedown', aoClicar);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicar);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [menuAberto]);

  useEffect(() => {
    if (!sidebarAberta) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarAberta(false);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [sidebarAberta]);

  // Sair com um fade-out do app antes de voltar ao login, em vez de trocar a tela de uma vez
  function sair() {
    if (saindo) return;
    setMenuAberto(false);
    setSaindo(true);
    const semMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setTimeout(encerrarSessao, semMovimento ? 0 : 350);
  }

  return (
    <div className={`app-shell${impersonando ? ' app-shell--impersonando' : ''}${tituloGestao ? ' app-shell--gestao' : ''}${saindo ? ' app-shell--saindo' : ''}${sidebarRecolhida ? ' app-shell--sidebar-recolhida' : ''}`}>
      {sidebarAberta && <button type="button" className="sidebar-backdrop" aria-label="Fechar menu" tabIndex={-1} onClick={fecharSidebar} />}
      <aside id="menu-lateral" className={`sidebar${sidebarAberta ? ' aberta' : ''}`}>
        {emConversas ? (
        <nav className="sidebar-nav" aria-label="Conversas">
          {conversas === null && <span className="sidebar-vazio" role="status">Carregando…</span>}
          {conversas?.length === 0 && <span className="sidebar-vazio" role="status">Nenhuma conversa ainda</span>}
          {conversas?.map((c) => (
            <div className="sidebar-conversa-item" key={`${c.contexto}-${c.id}-${Boolean(c.canalPrestador)}`}>
            <NumeroChamado codigo={codigoConversa(c)} para={caminhoOrigem(c.contexto, c.id)} onClick={fecharSidebar} />
            <NavLink
              to={caminhoConversa(c.contexto, c.id, c.canalPrestador)}
              aria-label={`Abrir conversa do chamado ${codigoConversa(c)}`}
              onClick={fecharSidebar}
              title={tituloConversa(c)}
              className={({ isActive }) =>
                `sidebar-link sidebar-conversa${isActive ? ' active' : ''}${c.naoLidas > 0 ? ' sidebar-conversa--nao-lida' : ''}`
              }
            >
              <span>Abrir conversa{c.canalPrestador && usuario?.perfil !== 'TERCEIRIZADA' ? ' · Prestador' : ''}</span>
              {c.naoLidas > 0 && <ContagemNaoLidas total={c.naoLidas} />}
            </NavLink>
            </div>
          ))}
        </nav>
        ) : emConfiguracoes ? (
        <nav className="sidebar-nav" aria-label="Navegação de configurações">
          {secoesConfiguracoes.map((item) => (
            <Fragment key={item.para}>
              <NavLink
                to={item.sub ? item.sub[0].para : item.para}
                // Grupos com submenu não ficam marcados: quem fica ativo é o submenu
                className={({ isActive }) => `sidebar-link${isActive && !item.sub ? ' active' : ''}`}
                onClick={fecharSidebar}
              >
                {item.icone} {capitalizarPalavras(item.rotulo)}
              </NavLink>
              {item.sub && item.prefixo && location.pathname.startsWith(item.prefixo) && (
                <div className="sidebar-submenu" role="group" aria-label={`Submenus de ${item.rotulo}`}>
                  {item.sub.map((sub) => (
                    <NavLink
                      key={sub.para}
                      to={sub.para}
                      onClick={fecharSidebar}
                      className={({ isActive }) => `sidebar-sublink${isActive ? ' active' : ''}`}
                    >
                      {capitalizarPalavras(sub.rotulo)}
                    </NavLink>
                  ))}
                </div>
              )}
            </Fragment>
          ))}
        </nav>
        ) : (
        <nav className="sidebar-nav" aria-label="Navegação principal">
          {tabs.filter((tab) => tab.para === '/').map((tab) => (
            <NavLink key={tab.para} to={tab.para} end onClick={fecharSidebar}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>{tab.icone} {capitalizarPalavras(tab.rotulo)}</NavLink>
          ))}
          {usuario.perfil === 'TERCEIRIZADA' && <NavLink to="/perfil-empresa" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /> Perfil da Empresa
          </NavLink>}
          {pode(usuario, 'MANUTENCAO_TRIAR', 'CONFIGURACOES_GERENCIAR') && <NavLink to="/manutencao/unidades" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /> Gestão das Unidades
          </NavLink>}
          {usuario.perfil === 'UNIDADE' && <NavLink to="/minha-unidade" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /> Minha Unidade
          </NavLink>}
          {pode(usuario, 'PROJETOS_GERENCIAR') && <NavLink to="/projetos" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeContratos /> Projetos
          </NavLink>}
          {[
            { nome: 'Patrimônio', rotas: ['/inventario', '/solicitacoes', '/estoque', '/atas'] },
            { nome: 'Manutenção', rotas: [] },
          ].map((modulo) => {
            const itens = modulo.rotas.flatMap((rota) => tabs.filter((tab) => tab.para === rota));
            const veFilas = modulo.nome === 'Manutenção' && (pode(usuario, 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR') ||
              usuario.perfil === 'UNIDADE' || usuario.perfil === 'TERCEIRIZADA');
            if (!itens.length && !veFilas) return null;
            const busca = new URLSearchParams(location.search);
            const contratosAbertos = grupoAberto('contratos', location.pathname.startsWith('/contratos') || submenusVisitados.includes('sidebar-opcoes-contratos'));
            const podeAbrirPatrimonial = usuario.perfil === 'UNIDADE' || pode(usuario, 'SOLICITACOES_GERENCIAR', 'MANUTENCAO_ESCREVER');
            const podeListarPatrimoniais = usuario.perfil !== 'OPERADOR' || pode(usuario, 'SOLICITACOES_GERENCIAR');
            const rotaAberturaPatrimonial = '/solicitacoes/nova?modulo=patrimonio';
            const abrindoPatrimonial = location.pathname === '/solicitacoes/nova' &&
              (busca.get('modulo') === 'patrimonio' || busca.get('origem') === 'patrimonio');
            const triagemPatrimonialAtiva = location.pathname === '/solicitacoes/triagem';
            const solicitacoesAbertas = grupoAberto('sidebar-solicitacoes-patrimoniais', triagemPatrimonialAtiva || busca.get('modulo') === 'patrimonio' || abrindoPatrimonial || submenusVisitados.includes('sidebar-solicitacoes-patrimoniais'));
            const inventarioComSubmenu = usuario.perfil !== 'UNIDADE';
            const inventarioAberto = grupoAberto('sidebar-inventario', location.pathname.startsWith('/inventario') || submenusVisitados.includes('sidebar-inventario'));
            const listaSolicitacoes = location.pathname.replace(/\/$/, '') === '/solicitacoes';
            const moduloId = modulo.nome === 'Patrimônio' ? 'sidebar-opcoes-patrimonio' : 'sidebar-opcoes-manutencao';
            const moduloAberto = grupoAberto(moduloId, true);
            return <div key={modulo.nome} className="sidebar-modulo" role="group" aria-label={modulo.nome}>
              <button className="sidebar-modulo-titulo sidebar-modulo-toggle" type="button" aria-expanded={moduloAberto}
                aria-controls={moduloId} onClick={() => alternarGrupo(moduloId, moduloAberto)}>
                {modulo.nome}<IconeChevron />
              </button>
              <div id={moduloId} className="sidebar-modulo-opcoes" hidden={!moduloAberto}>
              {veFilas && (
                <div className="sidebar-submenu" role="group" aria-label="Submódulos de Manutenção">
                  {([['civil', 'Civil', 'TRIAGEM_CIVIL'], ['equipamentos', 'Equipamentos', 'TRIAGEM_EQUIPAMENTOS']] as const).map(([chave, nome, fila]) => {
                    const ativo = listaSolicitacoes && busca.get('modulo') === chave;
                    const triagemAtiva = listaSolicitacoes && busca.get('tipo') === fila;
                    const devolutivasAtivas = triagemAtiva && busca.get('status') === 'DEVOLUTIVAS';
                    const modalidadeAvaliacao = chave === 'civil' ? 'CIVIL' : 'EQUIPAMENTO';
                    const aberturaAtiva = location.pathname === '/solicitacoes/nova' &&
                      (busca.get('modulo') === chave || busca.get('natureza') === modalidadeAvaliacao);
                    const buscaAtiva = ativo && location.hash === '#buscar-chamados';
                    const atasAtivas = location.pathname.startsWith('/atas') && busca.get('modalidade') === modalidadeAvaliacao;
                    const podeAvaliar = usuario.perfil === 'OPERADOR' && pode(usuario, 'MANUTENCAO_CONSULTAR') &&
                      pode(usuario, 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR');
                    const submenuId = `sidebar-opcoes-${chave}`;
                    const modalidadePrestador = busca.get('modalidade') === 'EQUIPAMENTO' ? 'EQUIPAMENTO' : 'CIVIL';
                    const sufixoEquipamentos = chave === 'civil' ? '' : '?modalidade=EQUIPAMENTO';
                    const medicaoPrestadorAtiva = modalidadePrestador === modalidadeAvaliacao && (location.pathname === '/medicao/prestador' || location.pathname.startsWith('/orcamentos'));
                    const rotaAtiva = medicaoPrestadorAtiva || ativo || aberturaAtiva || triagemAtiva || atasAtivas || (location.pathname === `/medicao/${chave}` || location.pathname === `/gestao-medicoes/${chave}`) ||
                      (location.pathname.startsWith('/avaliacao-tecnica') && busca.get('tipo') === modalidadeAvaliacao) ||
                      (location.pathname.startsWith('/programacoes') && busca.get('modalidade') === modalidadeAvaliacao);
                    const aberto = grupoAberto(chave, rotaAtiva || submenusVisitados.includes(submenuId));
                    return <Fragment key={chave}>
                      <div className="sidebar-grupo-cabecalho">
                      <Link to={`/solicitacoes?modulo=${chave}`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-sublink--com-icone${ativo && !buscaAtiva ? ' active' : ''}`}
                        aria-current={ativo && !buscaAtiva ? 'page' : undefined}>
                        {chave === 'civil' ? <IconeUnidades /> : <IconeInventario />}
                        {nome}
                      </Link>
                      <AlternarOpcoes id={submenuId} nome={nome} aberto={aberto} alternar={() => alternarGrupo(chave, aberto)} />
                      </div>
                      <div id={submenuId} className="sidebar-grupo-opcoes" hidden={!aberto}>
                      {usuario.perfil !== 'TERCEIRIZADA' && <Link to={chave === 'civil' ? '/solicitacoes/nova?tipo=MANUTENCAO&natureza=CIVIL' : '/solicitacoes/nova?modulo=equipamentos&tipo=MANUTENCAO&natureza=EQUIPAMENTO'} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${aberturaAtiva ? ' active' : ''}`}
                        aria-current={aberturaAtiva ? 'page' : undefined}>
                        Abrir Chamado
                      </Link>}
                      <Link to={`/solicitacoes?modulo=${chave}#buscar-chamados`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${buscaAtiva ? ' active' : ''}`}
                        aria-current={buscaAtiva ? 'page' : undefined}
                        aria-label={chave === 'civil' ? 'Buscar chamados civis' : 'Buscar chamados de equipamentos'}>
                        {usuario.perfil === 'UNIDADE' ? 'Chamados da Unidade' : 'Buscar Chamados'}
                      </Link>
                      {pode(usuario, 'MANUTENCAO_TRIAR') && <Link to={`/solicitacoes?tipo=${fila}`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${triagemAtiva && !devolutivasAtivas ? ' active' : ''}`}
                        aria-current={triagemAtiva && !devolutivasAtivas ? 'page' : undefined}>Triagem</Link>}
                      {pode(usuario, 'MANUTENCAO_TRIAR') && <Link to={`/solicitacoes?tipo=${fila}&status=DEVOLUTIVAS`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${devolutivasAtivas ? ' active' : ''}`}
                        aria-current={devolutivasAtivas ? 'page' : undefined}>
                        Devolutivas
                      </Link>}
                      {podeAvaliar && [
                        ['/avaliacao-tecnica', 'Avaliação Técnica'],
                        ['/avaliacao-tecnica/agenda', 'Agenda de Visitas'],
                      ].map(([rota, rotulo]) => {
                        const selecionada = location.pathname === rota && busca.get('tipo') === modalidadeAvaliacao;
                        return <Link key={rota} to={`${rota}?tipo=${modalidadeAvaliacao}`} onClick={fecharSidebar}
                          aria-current={selecionada ? 'page' : undefined}
                          className={`sidebar-sublink sidebar-triagem${selecionada ? ' active' : ''}`}>
                          {rotulo}
                        </Link>;
                      })}
                      {pode(usuario, 'MANUTENCAO_TRIAR') && (
                        <Link to={`/programacoes?modalidade=${modalidadeAvaliacao}`} onClick={fecharSidebar}
                          className={`sidebar-sublink sidebar-triagem${location.pathname.startsWith('/programacoes') && busca.get('modalidade') === modalidadeAvaliacao ? ' active' : ''}`}>
                          Cronogramas
                        </Link>
                      )}
                      {usuario.perfil === 'TERCEIRIZADA' &&
                        <Link to={`/medicao/prestador${sufixoEquipamentos}`} onClick={fecharSidebar}
                          className={`sidebar-sublink sidebar-triagem${medicaoPrestadorAtiva && location.pathname === '/medicao/prestador' ? ' active' : ''}`}>Medição</Link>}
                      {(usuario.perfil === 'TERCEIRIZADA' || pode(usuario, 'MANUTENCAO_CONSULTAR')) &&
                        <Link to={`/orcamentos${sufixoEquipamentos}`} onClick={fecharSidebar}
                          className={`sidebar-sublink sidebar-triagem${medicaoPrestadorAtiva && location.pathname === '/orcamentos' ? ' active' : ''}`}>Orçamentos</Link>}
                      {podeConsultarMedicao(usuario) && <>
                        <NavLink to={`/medicao/${chave}`} onClick={fecharSidebar}
                          className={({ isActive }) => `sidebar-sublink sidebar-triagem${isActive ? ' active' : ''}`}>
                          Medição
                        </NavLink>
                        <NavLink to={`/gestao-medicoes/${chave}`} onClick={fecharSidebar}
                          className={({ isActive }) => `sidebar-sublink sidebar-triagem${isActive ? ' active' : ''}`}>
                          Gestão de Medição
                        </NavLink>
                      </>}
                      {usuario.perfil !== 'UNIDADE' && <>
                      <Link to={`/contratos?modalidade=${modalidadeAvaliacao}`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${location.pathname.startsWith('/contratos') && busca.get('modalidade') === modalidadeAvaliacao ? ' active' : ''}`}>
                        Contratos
                      </Link>
                      {pode(usuario, 'ATAS_GERENCIAR') && <Link to={`/atas?modalidade=${modalidadeAvaliacao}`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${atasAtivas ? ' active' : ''}`}
                        aria-current={atasAtivas ? 'page' : undefined}>
                        Atas
                      </Link>}
                      <Link to={`/relatorios/${chave === 'civil' ? 'manutencao-civil' : 'manutencao-equipamentos'}`} onClick={fecharSidebar}
                        className={`sidebar-sublink sidebar-triagem${location.pathname === `/relatorios/${chave === 'civil' ? 'manutencao-civil' : 'manutencao-equipamentos'}` ? ' active' : ''}`}>
                        Relatórios
                      </Link>
                      </>}
                      </div>
                    </Fragment>;
                  })}
                </div>
              )}
              {modulo.nome === 'Patrimônio' && (
                <div className="sidebar-submenu" role="group" aria-label="Opções de Patrimônio">
                  {itens.map((tab) => tab.para === '/solicitacoes' ? (
                    <Fragment key={tab.para}>
                      <div className="sidebar-grupo-cabecalho">
                        <Link to={podeListarPatrimoniais ? '/solicitacoes?modulo=patrimonio' : rotaAberturaPatrimonial}
                          onClick={fecharSidebar} className={`sidebar-sublink sidebar-sublink--com-icone${listaSolicitacoes && busca.get('modulo') === 'patrimonio' ? ' active' : ''}`}>
                          {tab.icone} {capitalizarPalavras(tab.rotulo)}
                        </Link>
                        <AlternarOpcoes id="sidebar-solicitacoes-patrimoniais" nome="Solicitações Patrimoniais"
                          aberto={solicitacoesAbertas} alternar={() => alternarGrupo('sidebar-solicitacoes-patrimoniais', solicitacoesAbertas)} />
                      </div>
                      <div id="sidebar-solicitacoes-patrimoniais" className="sidebar-grupo-opcoes"
                        role="group" aria-label="Ações de solicitações patrimoniais" hidden={!solicitacoesAbertas}>
                        {podeAbrirPatrimonial && <Link to={rotaAberturaPatrimonial} onClick={fecharSidebar}
                          aria-current={abrindoPatrimonial ? 'page' : undefined}
                          className={`sidebar-sublink sidebar-triagem${abrindoPatrimonial ? ' active' : ''}`}>Abrir Chamado</Link>}
                        {pode(usuario, 'SOLICITACOES_GERENCIAR') && <Link to="/solicitacoes/triagem" onClick={fecharSidebar}
                          aria-current={triagemPatrimonialAtiva ? 'page' : undefined}
                          className={`sidebar-sublink sidebar-triagem${triagemPatrimonialAtiva ? ' active' : ''}`}>Triagem</Link>}
                        {podeListarPatrimoniais && <Link to="/solicitacoes?modulo=patrimonio#buscar-chamados" onClick={fecharSidebar}
                          aria-label={usuario.perfil === 'UNIDADE' ? 'Chamados patrimoniais da unidade' : 'Buscar chamados do patrimônio'}
                          className="sidebar-sublink sidebar-triagem">{usuario.perfil === 'UNIDADE' ? 'Chamados da Unidade' : 'Buscar Chamados'}</Link>}
                      </div>
                    </Fragment>
                  ) : tab.para === '/atas' ? (
                    <Link key={tab.para} to="/atas" onClick={fecharSidebar}
                      className={`sidebar-sublink sidebar-sublink--com-icone${location.pathname.startsWith('/atas') && !busca.has('modalidade') ? ' active' : ''}`}>
                      {tab.icone} Atas
                    </Link>
                  ) : (
                    <Fragment key={tab.para}>
                      <div className={tab.para === '/contratos' || tab.sub || (tab.para === '/inventario' && inventarioComSubmenu) ? 'sidebar-grupo-cabecalho' : undefined}>
                      <NavLink to={tab.para} end={Boolean(tab.sub)} onClick={fecharSidebar}
                        className={({ isActive }) => `sidebar-sublink sidebar-sublink--com-icone${isActive ? ' active' : ''}`}>
                        {tab.icone} {capitalizarPalavras(tab.rotulo)}
                      </NavLink>
                      {tab.para === '/inventario' && inventarioComSubmenu && <AlternarOpcoes id="sidebar-inventario" nome="Inventário"
                        aberto={inventarioAberto} alternar={() => alternarGrupo('sidebar-inventario', inventarioAberto)} />}
                      {tab.para === '/contratos' && <AlternarOpcoes id="sidebar-opcoes-contratos" nome="Contratos"
                        aberto={contratosAbertos} alternar={() => alternarGrupo('contratos', contratosAbertos)} />}
                      </div>
                      {tab.para === '/contratos' && (
                        <div id="sidebar-opcoes-contratos" className="sidebar-grupo-opcoes"
                          role="group" aria-label="Modalidades de contrato" hidden={!contratosAbertos}>
                          {([['CIVIL', 'Contratos Civil'], ['EQUIPAMENTO', 'Contratos de Equipamentos']] as const).map(([modalidade, rotulo]) => {
                            const ativo = location.pathname.startsWith('/contratos') && busca.get('modalidade') === modalidade;
                            return <Link key={modalidade} to={`/contratos?modalidade=${modalidade}`} onClick={fecharSidebar}
                              className={`sidebar-sublink sidebar-sublink--com-icone${ativo ? ' active' : ''}`} aria-current={ativo ? 'page' : undefined}>
                              {modalidade === 'CIVIL' ? <IconeUnidades /> : <IconeInventario />} {rotulo}
                            </Link>;
                          })}
                        </div>
                      )}
                      {tab.para === '/inventario' && inventarioComSubmenu && (
                        <div id="sidebar-inventario" className="sidebar-grupo-opcoes" role="group" aria-label="Ações do inventário" hidden={!inventarioAberto}>
                          {usuario.perfil === 'OPERADOR' &&
                            <Link to="/inventario#tabela-equipamentos" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Abrir Lista de Equipamentos</Link>}
                          {pode(usuario, 'INVENTARIO_GERENCIAR') && (
                            <NavLink to="/inventario/padronizacao" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Padronização por unidade</NavLink>
                          )}
                          {pode(usuario, 'CONFIGURACOES_GERENCIAR') && <>
                            <Link to="/configuracoes/unidades/nova" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Cadastrar Unidade</Link>
                            <Link to="/configuracoes/itens/categorias/nova" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Cadastrar Categoria</Link>
                            <Link to="/configuracoes/itens/tipos/novo" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Cadastrar Tipo de Item</Link>
                          </>}
                          {(usuario.perfil === 'GALPAO' || pode(usuario, 'INVENTARIO_GERENCIAR')) && <>
                            {pode(usuario, 'INVENTARIO_GERENCIAR') ? (
                              <NavLink to="/inventario/importar" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Importar Patrimônio</NavLink>
                            ) : (<button type="button" className="sidebar-sublink sidebar-triagem" aria-label="Importar arquivo CSV" onClick={() => {
                              document.getElementById('inventario-arquivo-csv')?.click();
                              fecharSidebar();
                            }} disabled={!/^\/inventario\/?$/.test(location.pathname)}>Importar CSV EPública</button>)}
                            <Link to="/inventario/novo" className="sidebar-sublink sidebar-triagem" onClick={fecharSidebar}>Novo Equipamento</Link>
                          </>}
                        </div>
                      )}
                      {tab.sub && location.pathname.startsWith(tab.para) && (
                        <div className="sidebar-submenu" role="group" aria-label={`Submenus de ${tab.rotulo}`}>
                          {tab.sub.map((item) => (
                            <NavLink key={item.para} to={item.para} onClick={fecharSidebar}
                              className={({ isActive }) => `sidebar-sublink${isActive ? ' active' : ''}`}>{capitalizarPalavras(item.rotulo)}</NavLink>
                          ))}
                        </div>
                      )}
                    </Fragment>
                  ))}
                  {usuario.perfil !== 'UNIDADE' && pode(usuario, 'RELATORIOS_VISUALIZAR') && (
                    <Link to="/relatorios/inventario" onClick={fecharSidebar}
                      className={`sidebar-sublink sidebar-sublink--com-icone${ehRelatorioPatrimonial(location.pathname.split('/relatorios/')[1]) ? ' active' : ''}`}>
                      <IconeInventario /> Relatórios
                    </Link>
                  )}
                </div>
              )}
              </div>
            </div>;
          })}
        </nav>
        )}
        {!emConfiguracoes && usuario.perfil !== 'SEM_ACESSO' && (
          <div className="sidebar-footer">
            <NavLink
              to="/conversas"
              onClick={fecharSidebar}
              className={({ isActive }) => `sidebar-link sidebar-conversas${isActive ? ' active' : ''}`}
            >
              <IconeConversas /> Conversas
              {naoLidas > 0 && <ContagemNaoLidas total={naoLidas} />}
            </NavLink>
            {secoesConfiguracoes.length > 0 && (
              <NavLink to="/configuracoes" onClick={fecharSidebar} className="sidebar-link sidebar-configuracoes">
                <IconeConfiguracoes /> Configurações
              </NavLink>
            )}
          </div>
        )}
      </aside>
      <div className={`app-content${emConversas ? ' app-content--branco' : ''}`}>
        <header className="app-topbar">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarAberta(!sidebarAberta)}
            aria-label={sidebarAberta ? 'Fechar menu lateral' : 'Abrir menu'}
            aria-expanded={sidebarAberta}
            aria-controls="menu-lateral"
          >
            <IconeMenu />
          </button>
          <button type="button" className="sidebar-toggle-desktop"
            title={sidebarRecolhida ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            aria-label={sidebarRecolhida ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            aria-expanded={!sidebarRecolhida}
            aria-controls="menu-lateral"
            onClick={() => {
              const recolhida = !sidebarRecolhida;
              setSidebarRecolhida(recolhida);
              localStorage.setItem('sgp_sidebar_recolhida', String(recolhida));
            }}
          >
            <IconeMenu />
          </button>
          <Link to="/" className="app-topbar-wordmark" aria-label="Gestão Patrimonial — ir para o Início">
            <LogoSistema />
            <strong>Gestão Patrimonial</strong>
          </Link>
          <div className="topbar-actions">
            {usuario.perfil !== 'SEM_ACESSO' && (
              <NavLink to="/conversas" onClick={fecharSidebar} className="topbar-conversas"
                aria-label={naoLidas ? `Abrir conversas, ${naoLidas} mensagens não lidas` : 'Abrir conversas'}>
                <IconeConversas /><span className="topbar-conversas-rotulo">Conversas</span>
                {naoLidas > 0 && <ContagemNaoLidas total={naoLidas} />}
              </NavLink>
            )}
            {usuario.perfil !== 'SEM_ACESSO' && (
              <details className="topbar-notificacoes" onToggle={(e) => setSinoAberto(e.currentTarget.open)}
                onKeyDown={(e) => {
                  if (e.key !== 'Escape') return;
                  e.currentTarget.open = false;
                  e.currentTarget.querySelector('summary')?.focus();
                }}>
                <summary aria-label={rotuloSino} title={rotuloSino}>
                  <IconeSino />
                  {naoLidas > 0 && <ContagemNaoLidas total={naoLidas} />}
                </summary>
                {sinoAberto && <div className="topbar-notificacoes-painel">
                  <strong>Mensagens não lidas</strong>
                  {erroConversas ? <p role="status">Não foi possível carregar as mensagens.</p>
                    : !conversasNaoLidas ? <p role="status">Carregando mensagens…</p>
                    : conversasNaoLidas.length === 0 ? <p role="status">Nenhuma mensagem não lida.</p>
                    : <ul>{conversasNaoLidas.map((c) => (
                      <li key={`${c.contexto}-${c.id}-${Boolean(c.canalPrestador)}`}>
                        <NumeroChamado codigo={codigoConversa(c)} para={caminhoOrigem(c.contexto, c.id)} onClick={evento => evento.currentTarget.closest('details')?.removeAttribute('open')} />
                        <Link to={caminhoConversa(c.contexto, c.id, c.canalPrestador)} onClick={(e) => {
                          const menu = e.currentTarget.closest('details');
                          if (menu) menu.open = false;
                        }}>
                          <span>Conversa · {tituloConversa(c)}</span>
                          <ContagemNaoLidas total={c.naoLidas} />
                          <small>{c.ultimoAutor} · {c.ultimoTexto}</small>
                        </Link>
                      </li>
                    ))}</ul>}
                  <Link to="/conversas" onClick={(e) => {
                    const menu = e.currentTarget.closest('details');
                    if (menu) menu.open = false;
                  }}>Ver Todas as Conversas</Link>
                </div>}
              </details>
            )}
            <div className="topbar-user" ref={donoMenuUsuario}>
              <button
                type="button"
                className="user-button"
                ref={botaoMenuUsuario}
                onClick={() => setMenuAberto((v) => !v)}
                aria-label="Menu do usuário"
                aria-expanded={menuAberto}
              >
                <span className="avatar">{usuario.nome.charAt(0).toUpperCase()}</span>
                <div className="user-meta">
                  <div className="email">{usuario.nome}</div>
                </div>
                <span className="chevron">
                  <IconeChevron />
                </span>
              </button>
              {menuAberto && (
                <div className={`user-menu${podeTrocarUsuario ? ' user-menu--larga' : ''}`}>
                  {podeTrocarUsuario && <EntrarComoMenu aoEntrar={() => setMenuAberto(false)} />}
                  <Link to="/solicitar-perfil" onClick={() => setMenuAberto(false)}><IconeUsuarios /> Solicitar Perfil de Acesso</Link>
                  {/* Já na própria página do bug, o link mantém a tela de origem em vez de apontar para si mesmo */}
                  <Link to={caminhoRelato(location.pathname, location.search)} onClick={() => setMenuAberto(false)}>
                    <IconeBug /> Reportar Bug
                  </Link>
                  <button type="button" onClick={sair}><IconeLogout /> Sair</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className={`page${emConfiguracoes || emConversas ? ' page--secao' : ''}`}>
          {(emConfiguracoes || emConversas) && (
            <Link to="/" className="fechar-secao" aria-label={emConversas ? 'Fechar conversas' : 'Fechar configurações'}>
              <IconeFechar />
            </Link>
          )}
          {/* A chave remonta o conteúdo a cada rota para reiniciar a animação de entrada */}
          <div key={location.pathname} className="pagina-transicao">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
