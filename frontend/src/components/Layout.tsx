import { acessosOperacao } from '../pages/operacao/acesso';
import { NumeroChamado } from './NumeroChamado';
import { capitalizarPalavras } from '../utils/format';
import { setorDaAdministracao } from '../utils/perfisAdministrativos';
import { setorDoPrestador } from '../utils/perfisPrestador';
import { setorDaTriagem } from '../utils/perfisTriagem';
import { ehRelatorioPatrimonial } from '../utils/relatorios';
import { modalidadeContratualAtiva, secaoContratualAtiva, secoesContratuais } from '../utils/contratosNavegacao';
import { pode, podeConsultarMedicao, podeGerenciarCatalogo, type Permissao } from '../utils/permissoes';
import { Fragment, useEffect, useRef, useState } from 'react';
import './Gestao.css';
import './Polaris.css';
import './Padrao.css';
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useConversas, useNaoLidas } from '../hooks/useConversas';
import { caminhoOrigem, caminhoConversa, codigoConversa, tituloConversa } from '../utils/conversas';
import { EntrarComoMenu } from './EntrarComoMenu';
import { ContagemNaoLidas } from './ContagemNaoLidas';
import { LogoSistema } from './LogoSistema';
import { caminhoRelato } from '../utils/relato';
import { NOME_GESTAO_UNIDADES, ROTA_GESTAO_UNIDADES } from '../utils/rotasGestaoUnidades';
import { NOME_MEDICOES_PAGAMENTO, ROTA_MEDICOES_PAGAMENTO } from '../utils/rotasMedicao';
import {
  IconeBug,
  IconeChevron,
  IconeAtas,
  IconeConfiguracoes,
  IconeConversas,
  IconeSino,
  IconeEstoque,
  IconeFechar,
  IconeInicio,
  IconeInventario,
  IconeLogout,
  IconeRelatorios,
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
}

const TABS: TabDef[] = [
  { para: '/', rotulo: 'Início', icone: <IconeInicio />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO', 'TERCEIRIZADA', 'SEM_ACESSO'] },
  { para: '/inventario', rotulo: 'Inventário', icone: <IconeInventario />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO'] },
  { para: '/solicitacoes', rotulo: 'Solicitações patrimoniais', icone: <IconeSolicitacoes />, perfis: ['OPERADOR', 'UNIDADE', 'GALPAO'], permissoes: ['SOLICITACOES_GERENCIAR', 'MANUTENCAO_ESCREVER'] },
  { para: '/estoque', rotulo: 'Estoque', icone: <IconeEstoque />, perfis: ['OPERADOR', 'GALPAO'], permissoes: ['ESTOQUE_GERENCIAR'] },
  { para: '/atas', rotulo: 'Atas', icone: <IconeAtas />, perfis: ['OPERADOR'], permissoes: ['ATAS_GERENCIAR'] },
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
    rotulo: 'Catálogo Patrimonial',
    icone: <IconeInventario />,
    permissoes: ['CONFIGURACOES_GERENCIAR'],
    sub: [
      { para: '/configuracoes/itens/categorias', rotulo: 'Categorias' },
      { para: '/configuracoes/itens/tipos', rotulo: 'Tipos de Itens' },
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

function GrupoPatrimonio({ id, nome, icone, aberto, ativo, alternar, children }: {
  id: string;
  nome: string;
  icone: ReactNode;
  aberto: boolean;
  ativo?: boolean;
  alternar: () => void;
  children: ReactNode;
}) {
  return <div>
    <button type="button" className={`sidebar-sublink sidebar-sublink--com-icone sidebar-patrimonio-toggle${ativo ? ' sidebar-patrimonio-secao-atual' : ''}`}
      id={`${id}-titulo`} aria-expanded={aberto} aria-controls={id} onClick={alternar}>
      {icone}<span className="sidebar-rotulo">{nome}</span><IconeChevron />
    </button>
    <div id={id} className="sidebar-grupo-opcoes sidebar-patrimonio-itens" role="group"
      aria-labelledby={`${id}-titulo`} hidden={!aberto}>
      {children}
    </div>
  </div>;
}

function OpcoesManutencao({ id, nome, aberto, ativo, alternar, children }: {
  id: string;
  nome: string;
  aberto: boolean;
  ativo: boolean;
  alternar: () => void;
  children: ReactNode;
}) {
  return <div className="sidebar-manutencao-grupo">
    <button type="button" className={`sidebar-sublink sidebar-manutencao-toggle${ativo ? ' sidebar-manutencao-toggle--atual' : ''}`}
      id={`${id}-titulo`} aria-expanded={aberto} aria-controls={id} onClick={alternar}>
      <span className="sidebar-rotulo">{nome}</span><IconeChevron />
    </button>
    <div id={id} className="sidebar-grupo-opcoes sidebar-manutencao-itens" role="group"
      aria-labelledby={`${id}-titulo`} hidden={!aberto}>
      {children}
    </div>
  </div>;
}

export function Layout() {
  const { usuario, sair: encerrarSessao, impersonando, podeTrocarUsuario } = useAuth();
  const donoMenuUsuario = useRef<HTMLDivElement>(null);
  const botaoMenuUsuario = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const emMedicoesPagamento = Boolean(useMatch(ROTA_MEDICOES_PAGAMENTO));
  const [sinoAberto, setSinoAberto] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [sidebarAberta, setSidebarAberta] = useState(false);
  const menuLateral = useRef<HTMLElement>(null);
  const botaoMenuLateral = useRef<HTMLButtonElement>(null);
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

  const operacao = acessosOperacao(usuario);
  const setorTriagem = setorDaTriagem(usuario);
  const setorPrestador = setorDoPrestador(usuario);
  const setorAdministracao = setorDaAdministracao(usuario);
  const moduloDaConta = setorTriagem?.modulo ?? setorPrestador?.modulo ?? setorAdministracao?.modulo;
  const veSolicitacoesPatrimoniais = !moduloDaConta || moduloDaConta === 'patrimonio';
  const tabs = TABS.filter((t) => (t.para !== '/solicitacoes' || veSolicitacoesPatrimoniais) && (t.para !== '/atas' || !setorAdministracao) && t.perfis.includes(usuario.perfil) && (!t.permissoes || usuario.perfil !== 'OPERADOR' || pode(usuario, ...t.permissoes)));
  const gerenciaCatalogo = podeGerenciarCatalogo(usuario);
  const secoesConfiguracoes = SECOES_CONFIGURACOES
    .filter((item) => pode(usuario, ...item.permissoes) || (item.prefixo === '/configuracoes/itens' && gerenciaCatalogo))
    .map((item) => item.prefixo === '/configuracoes/itens' && gerenciaCatalogo ? {
      ...item, sub: [...(item.sub ?? []), { para: '/configuracoes/itens/padrao', rotulo: 'Padrão de Nomenclatura' }],
    } : item);
  const secaoContratual = secaoContratualAtiva(location.pathname);
  const modalidadeDaSecao = modalidadeContratualAtiva(location.pathname, location.search);
  const secoesAdministracao = secoesContratuais(usuario);
  const veSecaoContratual = secoesAdministracao.length > 0;
  const caminhoPagamento = setorAdministracao?.modalidade ? `${ROTA_MEDICOES_PAGAMENTO}?modalidade=${setorAdministracao.modalidade}` : ROTA_MEDICOES_PAGAMENTO;
  const veMedicoesPagamento = setorAdministracao?.modulo !== 'patrimonio' && podeConsultarMedicao(usuario);
  const emAdministracao = emMedicoesPagamento || Boolean(secaoContratual && (!modalidadeDaSecao || setorAdministracao)) ||
    location.pathname === '/relatorios/visao-geral';
  const administracaoId = 'sidebar-opcoes-administracao';
  const administracaoAberta = grupoAberto(administracaoId, true);
  const emConfiguracoes = location.pathname.startsWith('/configuracoes');
  const emConversas = location.pathname.startsWith('/conversas');
  const { conversas, erro: erroConversas } = useConversas(emConversas || sinoAberto);
  const naoLidas = useNaoLidas(usuario.perfil !== 'SEM_ACESSO');
  const conversasNaoLidas = conversas?.filter((conversa) => conversa.naoLidas > 0);
  const rotuloSino = naoLidas > 0 ? `Notificações do chat (${naoLidas} não lidas)` : 'Notificações do chat';

  const tituloGestao =
    location.pathname === '/'
      ? 'Início'
      : location.pathname.startsWith('/historico-do-bem')
      ? 'Histórico e Comunicação dos Bens'
      : location.pathname === '/planejador'
      ? 'Meu Planejador'
      : location.pathname.startsWith('/sla/')
      ? 'Monitoramento de SLA'
      : location.pathname.startsWith('/patrimonio/')
      ? 'Gestão Patrimonial'
      : location.pathname.startsWith('/inventario')
      ? 'Inventário'
      : location.pathname.startsWith('/solicitacoes') || location.pathname.startsWith('/manutencoes')
        ? 'Solicitações'
        : location.pathname.startsWith('/avaliacao-tecnica')
          ? 'Avaliação Técnica'
        : location.pathname.startsWith('/orcamentos')
          ? 'Orçamentos'
        : emMedicoesPagamento
          ? NOME_MEDICOES_PAGAMENTO
        : location.pathname.startsWith('/gestao-medicoes/')
          ? 'Gestão de Medição'
        : location.pathname.startsWith('/medicao/')
          ? (location.pathname === '/medicao/civil' ? 'Medição Civil' : 'Medição de Equipamentos')
        : location.pathname.startsWith('/programacoes')
          ? 'Preventivas e Layout'
        : location.pathname.startsWith(ROTA_GESTAO_UNIDADES)
          ? NOME_GESTAO_UNIDADES
        : location.pathname === '/minha-unidade'
          ? 'Minha Unidade'
        : location.pathname.startsWith('/estoque')
          ? 'Estoque'
        : secaoContratual && usuario.perfil === 'OPERADOR'
          ? 'Contratos e Atas'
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
          ? 'Solicitar Perfil de Acesso'
        : location.pathname === '/perfil-empresa'
          ? 'Perfil da Empresa'
        : location.pathname.startsWith('/reportar-bug')
          ? 'Reportar Bug'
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
    menuLateral.current?.focus({ preventScroll: true });
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarAberta(false);
        botaoMenuLateral.current?.focus({ preventScroll: true });
      }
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
      <aside id="menu-lateral" ref={menuLateral} tabIndex={-1} className={`sidebar${sidebarAberta ? ' aberta' : ''}`}>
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
                {item.icone}<span className="sidebar-rotulo">{capitalizarPalavras(item.rotulo)}</span>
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
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>{tab.icone}<span className="sidebar-rotulo">{capitalizarPalavras(tab.rotulo)}</span></NavLink>
          ))}
          {usuario.perfil !== 'SEM_ACESSO' && !impersonando && <NavLink to="/planejador" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={fecharSidebar}>
            <IconeAtas /><span className="sidebar-rotulo">Meu Planejador</span>
          </NavLink>}
          {operacao.historico && <NavLink to="/historico-do-bem" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={fecharSidebar}>
            <IconeInventario /><span className="sidebar-rotulo">Histórico e Comunicação dos Bens</span>
          </NavLink>}
          {usuario.perfil === 'TERCEIRIZADA' && <NavLink to="/perfil-empresa" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /><span className="sidebar-rotulo">Perfil da Empresa</span>
          </NavLink>}
          {pode(usuario, 'MANUTENCAO_TRIAR', 'CONFIGURACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PROJETOS_GERENCIAR', 'PADRONIZACAO_GERENCIAR') && <NavLink to={ROTA_GESTAO_UNIDADES} onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /><span className="sidebar-rotulo">{NOME_GESTAO_UNIDADES}</span>
          </NavLink>}
          {usuario.perfil === 'UNIDADE' && <NavLink to="/minha-unidade" onClick={fecharSidebar}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
            <IconeUnidades /><span className="sidebar-rotulo">Minha Unidade</span>
          </NavLink>}
          {(veSecaoContratual || veMedicoesPagamento) && (
            <div className="sidebar-modulo" role="group" aria-label="Administração">
              <button className="sidebar-modulo-titulo sidebar-modulo-toggle" type="button" aria-expanded={administracaoAberta}
                aria-controls={administracaoId} onClick={() => alternarGrupo(administracaoId, administracaoAberta)}>
                <span className="sidebar-rotulo">Administração{setorAdministracao && ` · ${setorAdministracao.nome}`}</span><IconeChevron />
              </button>
              <div id={administracaoId} className="sidebar-modulo-opcoes" hidden={!administracaoAberta}>
                <div className="sidebar-submenu">
                  {['atas', 'contratos', 'monitoramento', 'relatorios'].flatMap(id => secoesAdministracao.filter(secao => secao.id === id))
                    .map(secao => {
                      const relatorios = secao.id === 'relatorios';
                      const destino = relatorios && !setorAdministracao ? '/relatorios/visao-geral' : secao.para;
                      const ativo = emAdministracao && (relatorios ? location.pathname === destino : secao.id === secaoContratual);
                      return <Link key={secao.id} to={destino} onClick={fecharSidebar}
                        className={`sidebar-sublink${ativo ? ' active' : ''}`} aria-current={ativo ? 'page' : undefined}>
                        <span className="sidebar-rotulo">{secao.nome}</span>
                      </Link>;
                    })}
                  {veMedicoesPagamento && <Link to={caminhoPagamento} onClick={fecharSidebar}
                    className={`sidebar-sublink${emMedicoesPagamento ? ' active' : ''}`}
                    aria-current={emMedicoesPagamento ? 'page' : undefined}>
                    <span className="sidebar-rotulo">{NOME_MEDICOES_PAGAMENTO}</span>
                  </Link>}
                </div>
              </div>
            </div>
          )}
          {[
            { nome: 'Patrimônio', rotas: ['/inventario', '/solicitacoes', '/estoque', '/atas'] },
            { nome: 'Manutenção', rotas: [] },
          ].filter(modulo => modulo.nome !== 'Patrimônio' || !setorAdministracao?.modalidade).map((modulo) => {
            const itens = modulo.rotas.flatMap((rota) => tabs.filter((tab) => tab.para === rota));
            const veChamados = pode(usuario, 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_TRIAR') ||
              usuario.perfil === 'UNIDADE' || usuario.perfil === 'TERCEIRIZADA';
            const veManutencao = modulo.nome === 'Manutenção' && moduloDaConta !== 'patrimonio' && (veChamados || (!setorAdministracao && veSecaoContratual));
            if (!itens.length && !veManutencao) return null;
            const busca = new URLSearchParams(location.search);
            const podeAbrirPatrimonial = usuario.perfil === 'UNIDADE' || pode(usuario, 'SOLICITACOES_GERENCIAR', 'MANUTENCAO_ESCREVER');
            const podeListarPatrimoniais = usuario.perfil !== 'OPERADOR' || pode(usuario, 'SOLICITACOES_GERENCIAR');
            const rotaAberturaPatrimonial = '/solicitacoes/nova?modulo=patrimonio';
            const abrindoPatrimonial = location.pathname === '/solicitacoes/nova' &&
              (busca.get('modulo') === 'patrimonio' || busca.get('origem') === 'patrimonio');
            const listaSolicitacoes = location.pathname.replace(/\/$/, '') === '/solicitacoes';
            const listaPatrimonialAtiva = listaSolicitacoes && busca.get('modulo') === 'patrimonio';
            const solicitacoesAtivas = listaPatrimonialAtiva || abrindoPatrimonial ||
              (location.pathname.startsWith('/solicitacoes/') && location.pathname !== '/solicitacoes/nova');
            const solicitacoesAbertas = grupoAberto('sidebar-solicitacoes-patrimoniais', solicitacoesAtivas || setorTriagem?.modulo === 'patrimonio');
            const inventarioAtivo = location.pathname.startsWith('/inventario');
            const inventarioAberto = grupoAberto('sidebar-inventario', inventarioAtivo);
            const cadastrosAbertos = grupoAberto('sidebar-cadastros-patrimonio', false);
            const moduloId = modulo.nome === 'Patrimônio' ? 'sidebar-opcoes-patrimonio' : 'sidebar-opcoes-manutencao';
            const moduloAberto = grupoAberto(moduloId, true);
            return <div key={modulo.nome} className="sidebar-modulo" role="group" aria-label={modulo.nome}>
              <button className="sidebar-modulo-titulo sidebar-modulo-toggle" type="button" aria-expanded={moduloAberto}
                aria-controls={moduloId} onClick={() => alternarGrupo(moduloId, moduloAberto)}>
                <span className="sidebar-rotulo">{modulo.nome}</span><IconeChevron />
              </button>
              <div id={moduloId} className="sidebar-modulo-opcoes" hidden={!moduloAberto}>
              {veManutencao && (
                <div className="sidebar-submenu" role="group" aria-label="Submódulos de Manutenção">
                  {([['civil', 'Civil', 'TRIAGEM_CIVIL'], ['equipamentos', 'Equipamentos', 'TRIAGEM_EQUIPAMENTOS']] as const)
                    .filter(([chave]) => !moduloDaConta || chave === moduloDaConta)
                    .map(([chave, nome, fila]) => {
                    const ativo = listaSolicitacoes && busca.get('modulo') === chave;
                    const triagemAtiva = listaSolicitacoes && busca.get('tipo') === fila;
                    const devolutivasAtivas = triagemAtiva && busca.get('status') === 'DEVOLUTIVAS';
                    const modalidadeAvaliacao = chave === 'civil' ? 'CIVIL' : 'EQUIPAMENTO';
                    const aberturaAtiva = location.pathname === '/solicitacoes/nova' &&
                      (busca.get('modulo') === chave || busca.get('natureza') === modalidadeAvaliacao);
                    const buscaAtiva = ativo && location.hash === '#buscar-chamados';
                    const podeAvaliar = usuario.perfil === 'OPERADOR' && pode(usuario, 'MANUTENCAO_CONSULTAR') &&
                      pode(usuario, 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR');
                    const submenuId = `sidebar-opcoes-${chave}`;
                    const modalidadePrestador = setorPrestador?.modalidade ?? (busca.get('modalidade') === 'EQUIPAMENTO' ? 'EQUIPAMENTO' : 'CIVIL');
                    const sufixoEquipamentos = chave === 'civil' ? '' : '?modalidade=EQUIPAMENTO';
                    const ehPrestador = usuario.perfil === 'TERCEIRIZADA';
                    const podeTriar = pode(usuario, 'MANUTENCAO_TRIAR');
                    const podeMedir = !setorAdministracao && podeConsultarMedicao(usuario);
                    const podeConsultarOrcamentos = ehPrestador || pode(usuario, 'MANUTENCAO_CONSULTAR');
                    const medicaoPrestadorAtiva = modalidadePrestador === modalidadeAvaliacao && location.pathname === '/medicao/prestador';
                    const orcamentosAtivos = modalidadePrestador === modalidadeAvaliacao && location.pathname.startsWith('/orcamentos');
                    const medicaoAtiva = location.pathname === `/medicao/${chave}`;
                    const gestaoAtiva = location.pathname === `/gestao-medicoes/${chave}`;
                    const avaliacaoAtiva = location.pathname === '/avaliacao-tecnica' && busca.get('tipo') === modalidadeAvaliacao;
                    const agendaAtiva = location.pathname === '/avaliacao-tecnica/agenda' && busca.get('tipo') === modalidadeAvaliacao;
                    const cronogramasAtivos = location.pathname.startsWith('/programacoes') && busca.get('modalidade') === modalidadeAvaliacao;
                    const contratosAtivos = location.pathname.startsWith('/contratos') && (setorPrestador?.modalidade ?? busca.get('modalidade')) === modalidadeAvaliacao;
                    const rotas = [
                      { id: 'chamados', rotulo: 'Chamados', links: [
                        { exibir: usuario.perfil === 'UNIDADE' || pode(usuario, 'MANUTENCAO_ESCREVER'),
                          para: chave === 'civil' ? '/solicitacoes/nova?tipo=MANUTENCAO&natureza=CIVIL' :
                          '/solicitacoes/nova?modulo=equipamentos&tipo=MANUTENCAO&natureza=EQUIPAMENTO',
                          rotulo: 'Abrir Chamado', ativo: aberturaAtiva },
                        { exibir: veChamados, para: `/solicitacoes?modulo=${chave}#buscar-chamados`,
                          rotulo: usuario.perfil === 'UNIDADE' ? 'Chamados da Unidade' : 'Buscar Chamados', ativo: buscaAtiva,
                          acessivel: chave === 'civil' ? 'Buscar chamados civis' : 'Buscar chamados de equipamentos' },
                        { exibir: chave === 'civil' ? operacao.civil : operacao.equipamentos,
                          para: `/sla/${chave}`, rotulo: 'Monitoramento de SLA', ativo: location.pathname === `/sla/${chave}` },
                        { exibir: podeTriar, para: `/solicitacoes?tipo=${fila}`, rotulo: 'Triagem', ativo: triagemAtiva && !devolutivasAtivas },
                        { exibir: podeTriar, para: `/solicitacoes?tipo=${fila}&status=DEVOLUTIVAS`, rotulo: 'Devolutivas', ativo: devolutivasAtivas },
                      ] },
                      { id: 'planejamento', rotulo: 'Planejamento', links: [
                        { exibir: podeAvaliar, para: `/avaliacao-tecnica?tipo=${modalidadeAvaliacao}`, rotulo: 'Avaliação Técnica', ativo: avaliacaoAtiva },
                        { exibir: podeAvaliar, para: `/avaliacao-tecnica/agenda?tipo=${modalidadeAvaliacao}`, rotulo: 'Agenda de Visitas', ativo: agendaAtiva },
                        { exibir: podeTriar, para: `/programacoes?modalidade=${modalidadeAvaliacao}`, rotulo: 'Cronogramas', ativo: cronogramasAtivos },
                      ] },
                      { id: 'medicao', rotulo: 'Orçamentos e Medição', links: [
                        { exibir: podeConsultarOrcamentos, para: `/orcamentos${sufixoEquipamentos}`, rotulo: 'Orçamentos', ativo: orcamentosAtivos },
                        { exibir: ehPrestador, para: `/medicao/prestador${sufixoEquipamentos}`, rotulo: 'Medição', ativo: medicaoPrestadorAtiva && !busca.has('catalogo') && !busca.has('codigosSinapi') },
                        { exibir: ehPrestador && chave === 'civil', para: '/medicao/prestador?codigosSinapi=1',
                          rotulo: 'Códigos SINAPI Mais Usados', ativo: medicaoPrestadorAtiva && busca.has('codigosSinapi') },
                        { exibir: ehPrestador && chave === 'equipamentos', para: '/medicao/prestador?modalidade=EQUIPAMENTO&catalogo=1',
                          rotulo: 'Catálogo de Peças', ativo: medicaoPrestadorAtiva && busca.has('catalogo') },
                        { exibir: podeMedir, para: `/medicao/${chave}`, rotulo: 'Medição', ativo: medicaoAtiva },
                        { exibir: podeMedir, para: `/gestao-medicoes/${chave}`, rotulo: 'Gestão de Medição', ativo: gestaoAtiva },
                      ] },
                      { id: 'contratos', rotulo: ehPrestador ? 'Contratos' : 'Contratos e Atas', links: ehPrestador ? [
                        { exibir: true, para: `/contratos?modalidade=${modalidadeAvaliacao}`, rotulo: 'Contratos', ativo: contratosAtivos },
                      ] : (setorAdministracao ? [] : secoesContratuais(usuario, modalidadeAvaliacao)).map(secao => ({
                        exibir: true, para: secao.para, rotulo: secao.nome,
                        ativo: secaoContratual === secao.id && modalidadeDaSecao === modalidadeAvaliacao,
                      })) },
                    ];
                    const rotaAtiva = ativo || rotas.some(({ links }) => links.some(link => link.exibir && link.ativo));
                    const chaveAbertura = rotaAtiva ? `${chave}:${location.key}` : chave;
                    const aberto = grupoAberto(chaveAbertura, rotaAtiva || moduloDaConta === chave || submenusVisitados.includes(submenuId));
                    return <Fragment key={chave}>
                      <div className="sidebar-grupo-cabecalho">
                        {veChamados ? <Link to={`/solicitacoes?modulo=${chave}`} onClick={fecharSidebar}
                          className={`sidebar-sublink sidebar-sublink--com-icone${ativo && !buscaAtiva ? ' active' : ''}`}
                          aria-current={ativo && !buscaAtiva ? 'page' : undefined}>
                          {chave === 'civil' ? <IconeUnidades /> : <IconeInventario />}
                          <span className="sidebar-rotulo">{nome}</span>
                        </Link> : <span className="sidebar-sublink sidebar-sublink--com-icone">
                          {chave === 'civil' ? <IconeUnidades /> : <IconeInventario />}
                          <span className="sidebar-rotulo">{nome}</span>
                        </span>}
                        <AlternarOpcoes id={submenuId} nome={nome} aberto={aberto} alternar={() => alternarGrupo(chaveAbertura, aberto)} />
                      </div>
                      <div id={submenuId} className="sidebar-grupo-opcoes sidebar-manutencao-grupos" role="group" aria-label={nome} hidden={!aberto}>
                        {rotas.map(({ id, rotulo, links }) => {
                          const linksVisiveis = links.filter(link => link.exibir);
                          if (!linksVisiveis.length) return null;
                          const grupoId = `${submenuId}-${id}`;
                          const grupoAtivo = linksVisiveis.some(link => link.ativo);
                          const chaveGrupo = grupoAtivo ? `${grupoId}:${location.key}` : grupoId;
                          const grupoExpandido = grupoAberto(chaveGrupo, grupoAtivo || id === 'chamados');
                          return <OpcoesManutencao key={id} id={grupoId} nome={rotulo} aberto={grupoExpandido}
                            ativo={grupoAtivo} alternar={() => alternarGrupo(chaveGrupo, grupoExpandido)}>
                            {linksVisiveis.map(link => (
                              <Link key={link.para} to={link.para} onClick={fecharSidebar}
                                className={`sidebar-sublink${link.ativo ? ' active' : ''}`}
                                aria-current={link.ativo ? 'page' : undefined} aria-label={'acessivel' in link ? link.acessivel : undefined}>
                                {link.rotulo}
                              </Link>
                            ))}
                          </OpcoesManutencao>;
                        })}
                      </div>
                    </Fragment>;
                  })}
                </div>
              )}
              {modulo.nome === 'Patrimônio' && operacao.gestaoBens && <div className="sidebar-submenu">
                <NavLink className={({ isActive }) => `sidebar-sublink${isActive ? ' active' : ''}`} to="/patrimonio/depreciacao" onClick={fecharSidebar}>Depreciação</NavLink>
                <NavLink className={({ isActive }) => `sidebar-sublink${isActive ? ' active' : ''}`} to="/patrimonio/emendas" onClick={fecharSidebar}>Emendas Parlamentares</NavLink>
              </div>}
              {modulo.nome === 'Patrimônio' && (
                <div className="sidebar-submenu sidebar-patrimonio" role="group" aria-label="Opções de Patrimônio">
                  {itens.filter(tab => tab.para === '/inventario').map(tab => usuario.perfil === 'UNIDADE' ? (
                    <NavLink key={tab.para} to={tab.para} onClick={fecharSidebar} className="sidebar-sublink sidebar-sublink--com-icone">
                      {tab.icone} Inventário
                    </NavLink>
                  ) : (
                    <GrupoPatrimonio key={tab.para} id="sidebar-inventario" nome="Inventário" icone={tab.icone}
                      aberto={inventarioAberto} ativo={inventarioAtivo}
                      alternar={() => alternarGrupo('sidebar-inventario', inventarioAberto)}>
                      <NavLink to="/inventario#tabela-equipamentos" end onClick={fecharSidebar} className="sidebar-sublink">
                        Equipamentos
                      </NavLink>
                      {(usuario.perfil === 'GALPAO' || pode(usuario, 'INVENTARIO_GERENCIAR')) &&
                        <NavLink to="/inventario/novo" end onClick={fecharSidebar} className="sidebar-sublink">Novo Equipamento</NavLink>}
                      {pode(usuario, 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR') &&
                        <NavLink to="/inventario/padronizacao" end onClick={fecharSidebar} className="sidebar-sublink">Padronização</NavLink>}
                      {pode(usuario, 'INVENTARIO_GERENCIAR') &&
                        <NavLink to="/inventario/importar" end onClick={fecharSidebar} className="sidebar-sublink">Importar em Lote</NavLink>}
                    </GrupoPatrimonio>
                  ))}
                  {itens.filter(tab => tab.para === '/solicitacoes').map(tab => (
                    <GrupoPatrimonio key={tab.para} id="sidebar-solicitacoes-patrimoniais" nome="Solicitações" icone={tab.icone}
                      aberto={solicitacoesAbertas} ativo={solicitacoesAtivas}
                      alternar={() => alternarGrupo('sidebar-solicitacoes-patrimoniais', solicitacoesAbertas)}>
                      {podeAbrirPatrimonial && <Link to={rotaAberturaPatrimonial} onClick={fecharSidebar}
                        aria-current={abrindoPatrimonial ? 'page' : undefined}
                        className={`sidebar-sublink${abrindoPatrimonial ? ' active' : ''}`}>Nova Solicitação</Link>}
                      {pode(usuario, 'SOLICITACOES_GERENCIAR') &&
                        <NavLink to="/solicitacoes/triagem" end onClick={fecharSidebar} className="sidebar-sublink">Triagem</NavLink>}
                      {podeListarPatrimoniais && <Link to="/solicitacoes?modulo=patrimonio#buscar-chamados" onClick={fecharSidebar}
                        aria-current={listaPatrimonialAtiva ? 'page' : undefined}
                        className={`sidebar-sublink${listaPatrimonialAtiva ? ' active' : ''}`}>
                        {usuario.perfil === 'UNIDADE' ? 'Solicitações da Unidade' : 'Consultar Solicitações'}
                      </Link>}
                    </GrupoPatrimonio>
                  ))}
                  {(gerenciaCatalogo || pode(usuario, 'CONFIGURACOES_GERENCIAR')) &&
                    <GrupoPatrimonio id="sidebar-cadastros-patrimonio" nome="Cadastros" icone={<IconeConfiguracoes />}
                      aberto={cadastrosAbertos} alternar={() => alternarGrupo('sidebar-cadastros-patrimonio', cadastrosAbertos)}>
                      {pode(usuario, 'CONFIGURACOES_GERENCIAR') &&
                        <Link to="/configuracoes/unidades" onClick={fecharSidebar} className="sidebar-sublink">Unidades</Link>}
                      <Link to="/configuracoes/itens" onClick={fecharSidebar} className="sidebar-sublink">Catálogo Patrimonial</Link>
                    </GrupoPatrimonio>}
                  {itens.filter(tab => tab.para === '/estoque').map(tab => (
                    <NavLink key={tab.para} to={tab.para} onClick={fecharSidebar} className="sidebar-sublink sidebar-sublink--com-icone">
                      {tab.icone} Estoque
                    </NavLink>
                  ))}
                  {itens.filter(tab => tab.para === '/atas').map(tab => {
                    const atual = location.pathname.startsWith('/atas') && !modalidadeDaSecao;
                    return <Link key={tab.para} to={tab.para} onClick={fecharSidebar} aria-current={atual ? 'page' : undefined}
                      className={`sidebar-sublink sidebar-sublink--com-icone${atual ? ' active' : ''}`}>
                      {tab.icone} Atas
                    </Link>;
                  })}
                  {pode(usuario, 'RELATORIOS_VISUALIZAR') && (
                    <Link to="/relatorios/inventario" onClick={fecharSidebar}
                      aria-current={ehRelatorioPatrimonial(location.pathname.split('/relatorios/')[1]) ? 'page' : undefined}
                      className={`sidebar-sublink sidebar-sublink--com-icone${ehRelatorioPatrimonial(location.pathname.split('/relatorios/')[1]) ? ' active' : ''}`}>
                      <IconeRelatorios /> Relatórios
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
              <IconeConversas /><span className="sidebar-rotulo">Conversas</span>
              {naoLidas > 0 && <ContagemNaoLidas total={naoLidas} />}
            </NavLink>
            {secoesConfiguracoes.length > 0 && (
              <NavLink to="/configuracoes" onClick={fecharSidebar} className="sidebar-link sidebar-configuracoes">
                <IconeConfiguracoes /><span className="sidebar-rotulo">Configurações</span>
              </NavLink>
            )}
          </div>
        )}
      </aside>
      <div className={`app-content${emConversas ? ' app-content--branco' : ''}`}>
        <header className="app-topbar">
          <button
            type="button"
            ref={botaoMenuLateral}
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
                  <strong>Mensagens Não Lidas</strong>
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
