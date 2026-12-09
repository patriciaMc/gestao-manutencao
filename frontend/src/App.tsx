import { PowerBiGerencial } from './pages/operacao/PowerBiGerencial';
import { PainelExecutivo } from './pages/operacao/PainelExecutivo';
import { Governanca } from './pages/operacao/Governanca';
import { HistoricoBem } from './pages/operacao/HistoricoBem';
import { Planejador } from './pages/operacao/Planejador';
import { GestaoBens } from './pages/operacao/GestaoBens';
import { MonitoramentoSla } from './pages/operacao/MonitoramentoSla';
import { Projetos } from './pages/projetos/Projetos';
import { Orcamentos } from './pages/orcamentos/Orcamentos';
import { AdministrarPedidosAcesso, SolicitarPerfil } from './pages/PedidosAcesso';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { BarraCarregamento } from './components/BarraCarregamento';
import { Layout } from './components/Layout';
import { TelaCarregando } from './components/TelaCarregando';
import { Login } from './pages/Login';
import { Inicio } from './pages/Inicio';
import { ImportarInventario } from './pages/ImportarInventario';
import { Inventario } from './pages/Inventario';
import { NovoEquipamento } from './pages/NovoEquipamento';
import { EquipamentoDetalhe } from './pages/EquipamentoDetalhe';
import { ManutencaoDetalhe } from './pages/ManutencaoDetalhe';
import { TriagemPatrimonial } from './pages/TriagemPatrimonial';
import { Solicitacoes } from './pages/Solicitacoes';
import { SolicitacaoDetalhe } from './pages/SolicitacaoDetalhe';
import { NovaSolicitacao } from './pages/NovaSolicitacao';
import { Estoque } from './pages/Estoque';
import { Atas } from './pages/Atas';
import { AtaFormulario } from './pages/AtaFormulario';
import { Contratos } from './pages/Contratos';
import { MonitoramentoDetalhe, MonitoramentoLista } from './pages/monitoramento/Monitoramento';
import { ContratosLayout } from './components/ContratosLayout';
import { PERMISSOES_LISTAR_CONTRATOS, PERMISSOES_MONITORAMENTO } from './utils/contratosNavegacao';
import { ContratoPrecos, PrecosEmConfiguracoes } from './pages/ContratoPrecos';
import { MedicaoContratoCadastro } from './pages/MedicaoContratoCadastro';
import { ContratoFinanceiro } from './pages/ContratoFinanceiro';
import { ContratoFormulario } from './pages/ContratoFormulario';
import { MovimentacaoEstoque } from './pages/MovimentacaoEstoque';
import { Conversas, ConversaPagina } from './pages/conversas/Conversas';
import { Relatorios } from './pages/Relatorios';
import { GestaoUnidade, GestaoUnidadesLayout, GestaoUnidadesManutencao } from './pages/GestaoUnidade';
import { ROTA_GESTAO_UNIDADES, ROTA_PROJETOS_UNIDADES } from './utils/rotasGestaoUnidades';
import { MedicaoPrestador, PerfilEmpresaPrestador } from './pages/MedicaoPrestador';
import { GestaoMedicoes } from './pages/GestaoMedicoes';
import { MedicoesParaPagamento } from './pages/MedicoesParaPagamento';
import { ROTA_MEDICOES_PAGAMENTO } from './utils/rotasMedicao';
import { MedicaoContratual } from './pages/MedicaoContratual';
import { AvaliacaoTecnicaFila } from './pages/AvaliacaoTecnicaFila';
import { CronogramaManutencao, EntradaCronogramas, NovaProgramacaoManutencao } from './pages/CronogramaManutencao';
import { RotaRestrita } from './components/RotaRestrita';
import { pode, podeGerenciarCatalogo, type Permissao } from './utils/permissoes';
import { Usuarios } from './pages/configuracoes/Usuarios';
import { UsuarioFormulario } from './pages/configuracoes/UsuarioFormulario';
import { GerenciarSetores } from './pages/configuracoes/GerenciarSetores';
import { Unidades } from './pages/configuracoes/Unidades';
import { UnidadeFormulario } from './pages/configuracoes/UnidadeFormulario';
import { RegrasCronogramas } from './pages/configuracoes/RegrasCronogramas';
import { Categorias } from './pages/configuracoes/Categorias';
import { CategoriaFormulario } from './pages/configuracoes/CategoriaFormulario';
import { Prestadores } from './pages/configuracoes/Prestadores';
import { PrestadorFormulario } from './pages/configuracoes/PrestadorFormulario';
import { ServicosContrato } from './pages/configuracoes/ServicosContrato';
import { ServicoContratoFormulario } from './pages/configuracoes/ServicoContratoFormulario';
import { ReportarBug } from './pages/ReportarBug';
import { Relatos } from './pages/configuracoes/Relatos';
import { RelatoDetalhe } from './pages/configuracoes/RelatoDetalhe';
import { Atendimento } from './pages/configuracoes/Atendimento';
import { CategoriasCivis } from './pages/configuracoes/CategoriasCivis';
import { CategoriaCivilFormulario } from './pages/configuracoes/CategoriaCivilFormulario';
import { Tipos } from './pages/configuracoes/Tipos';
import { PadraoNomenclatura } from './pages/configuracoes/PadraoNomenclatura';
import { TipoFormulario } from './pages/configuracoes/TipoFormulario';

// Links antigos de "nova manutenção" (inclusive com o equipamento escolhido) abrem o formulário de solicitação já no tipo Manutenção
function NovaManutencaoRedireciona() {
  const { search } = useLocation();
  const equipamento = new URLSearchParams(search).get('equipamento');
  return <Navigate to={`/solicitacoes/nova?tipo=MANUTENCAO${equipamento ? `&equipamento=${encodeURIComponent(equipamento)}` : ''}`} replace />;
}

function RedirecionarPrestadores() {
  const { pathname, search, hash } = useLocation();
  const sufixo = pathname.replace(/^\/configuracoes\/servicos(?:\/prestadores)?\/?/, '');
  return <Navigate to={`/contratos/prestadores${sufixo ? `/${sufixo}` : ''}${search}${hash}`} replace />;
}

function RedirecionarProjetos() {
  const { pathname, search, hash } = useLocation();
  const sufixo = pathname.slice('/projetos'.length);
  return <Navigate to={`${ROTA_PROJETOS_UNIDADES}${sufixo}${search}${hash}`} replace />;
}

function Restrita({ children, permissoes }: { children: ReactNode; permissoes: Permissao[] }) {
  return (
    <RotaRestrita perfis={['OPERADOR']} permissoes={permissoes}>
      {children}
    </RotaRestrita>
  );
}

function RotaCatalogo({ children, exclusiva = false }: { children: ReactNode; exclusiva?: boolean }) {
  const { usuario } = useAuth();
  if (podeGerenciarCatalogo(usuario) || (!exclusiva && pode(usuario, 'CONFIGURACOES_GERENCIAR'))) return children;
  return <Navigate to={exclusiva ? '/configuracoes/itens/tipos' : '/'} replace />;
}

// /configuracoes abre na primeira área que o Operador pode acessar
function ConfiguracoesInicio() {
  const { usuario } = useAuth();
  const destino = pode(usuario, 'USUARIOS_ADMINISTRAR')
    ? 'usuarios'
    : pode(usuario, 'CONFIGURACOES_GERENCIAR')
      ? 'unidades'
      : pode(usuario, 'CONTRATOS_GERENCIAR')
        ? 'servicos/prestadores'
        : podeGerenciarCatalogo(usuario) ? 'itens/tipos' : null;
  return <Navigate to={destino ? `/configuracoes/${destino}` : '/'} replace />;
}

function RotasProtegidas() {
  const { usuario, carregando, falhaSessao } = useAuth();
  if (carregando) {
    return <TelaCarregando />;
  }
  if (!usuario) {
    return <Login falha={falhaSessao} />;
  }
  // Sem perfil ainda: só a tela inicial; qualquer outro endereço volta a ela
  if (usuario.perfil === 'SEM_ACESSO') {
    return (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="/solicitar-perfil" element={<SolicitarPerfil />} />
          <Route path="/reportar-bug" element={<ReportarBug />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="/inventario" element={<Inventario />} />
          <Route path="/inventario/importar" element={<ImportarInventario />} />
          <Route path="/inventario/novo" element={<NovoEquipamento />} />
          <Route path="/inventario/:id" element={<EquipamentoDetalhe />} />
          {/* A manutenção virou um tipo de solicitação: a lista e o formulário são os de Solicitações */}
          <Route path="/manutencoes" element={<Navigate to="/solicitacoes?tipo=MANUTENCAO" replace />} />
          <Route path="/orcamentos" element={<Orcamentos />} />
          <Route path="/medicao/prestador" element={<MedicaoPrestador />} />
          <Route path={ROTA_MEDICOES_PAGAMENTO} element={<MedicoesParaPagamento />} />
          <Route path="/perfil-empresa" element={<PerfilEmpresaPrestador />} />
          <Route path="/medicao/civil" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']}><MedicaoContratual key="civil" modalidade="CIVIL" /></Restrita></Restrita>} />
          <Route path="/gestao-medicoes/civil" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']}><GestaoMedicoes key="civil" modalidade="CIVIL" /></Restrita></Restrita>} />
          <Route path="/gestao-medicoes/equipamentos" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']}><GestaoMedicoes key="equipamentos" modalidade="EQUIPAMENTO" /></Restrita></Restrita>} />
          <Route path="/medicao/equipamentos" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR']}><MedicaoContratual key="equipamentos" modalidade="EQUIPAMENTO" /></Restrita></Restrita>} />
          <Route path="/avaliacao-tecnica" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR']}><AvaliacaoTecnicaFila key="fila" visao="fila" /></Restrita></Restrita>} />
          <Route path="/avaliacao-tecnica/agenda" element={<Restrita permissoes={['MANUTENCAO_CONSULTAR']}><Restrita permissoes={['MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR']}><AvaliacaoTecnicaFila key="agenda" visao="agenda" /></Restrita></Restrita>} />
          <Route path="/avaliacao-tecnica/pareceres" element={<Navigate to="/avaliacao-tecnica" replace />} />
          <Route path="/programacoes" element={<Restrita permissoes={['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR']}><EntradaCronogramas /></Restrita>} />
          <Route path="/programacoes/preventivas" element={<Restrita permissoes={['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR']}><CronogramaManutencao key="preventiva" tipo="PREVENTIVA" /></Restrita>} />
          <Route path="/programacoes/preventivas/nova" element={<Restrita permissoes={['PLANEJAMENTO_EDITAR']}><NovaProgramacaoManutencao key="preventiva" tipo="PREVENTIVA" /></Restrita>} />
          <Route path="/programacoes/layout" element={<Restrita permissoes={['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR']}><CronogramaManutencao key="layout" tipo="ALTERACAO_LAYOUT" /></Restrita>} />
          <Route path="/programacoes/layout/nova" element={<Restrita permissoes={['PLANEJAMENTO_EDITAR']}><NovaProgramacaoManutencao key="layout" tipo="ALTERACAO_LAYOUT" /></Restrita>} />
          <Route path="/manutencoes/nova" element={<NovaManutencaoRedireciona />} />
          <Route path="/manutencoes/:id" element={<ManutencaoDetalhe />} />
          <Route path="/solicitacoes" element={<Solicitacoes />} />
          <Route path="/solicitacoes/triagem" element={<TriagemPatrimonial />} />
          <Route path="/solicitacoes/nova" element={<NovaSolicitacao />} />
          <Route path="/solicitacoes/:id" element={<SolicitacaoDetalhe />} />
          <Route path="/inventario/padronizacao" element={<Restrita permissoes={['INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR']}>
            <Projetos patrimonio podeAcessarProjetos={pode(usuario, 'PROJETOS_GERENCIAR')}
              editaPadrao={pode(usuario, 'PADRONIZACAO_GERENCIAR')} />
          </Restrita>} />
          <Route path="/projetos/*" element={<RedirecionarProjetos />} />
          <Route path="/estoque" element={<RotaRestrita perfis={['OPERADOR', 'GALPAO']} permissoes={['ESTOQUE_GERENCIAR']}><Estoque /></RotaRestrita>} />
          <Route path="/estoque/movimentar" element={<RotaRestrita perfis={['OPERADOR', 'GALPAO']} permissoes={['ESTOQUE_GERENCIAR']}><MovimentacaoEstoque /></RotaRestrita>} />
          <Route path="/relatorios" element={<Navigate to="/relatorios/visao-geral" replace />} />
          <Route path="/configuracoes" element={<ConfiguracoesInicio />} />
          <Route path="/configuracoes/usuarios/pedidos-acesso" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><AdministrarPedidosAcesso /></Restrita>} />
          <Route path="/configuracoes/usuarios" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><Usuarios /></Restrita>} />
          <Route path="/configuracoes/usuarios/novo" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><UsuarioFormulario /></Restrita>} />
          <Route path="/configuracoes/usuarios/:id" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><UsuarioFormulario /></Restrita>} />
          <Route path="/configuracoes/regras-cronogramas" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><RegrasCronogramas /></Restrita>} />
          <Route path="/configuracoes/unidades" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><Unidades /></Restrita>} />
          <Route path={ROTA_GESTAO_UNIDADES} element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR', 'INVENTARIO_GERENCIAR', 'PROJETOS_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'PBA_CONFERIR_ITENS']}><GestaoUnidadesLayout /></Restrita>}>
            <Route index element={<GestaoUnidadesManutencao />} />
            <Route path=":id" element={<GestaoUnidadesManutencao />} />
            <Route path="projetos" element={<Restrita permissoes={['PROJETOS_GERENCIAR']}><Outlet /></Restrita>}>
              <Route index element={<Projetos />} />
              <Route path="pbas" element={<Projetos tela="pbas" />} />
              <Route path="layout" element={<Projetos tela="layout" />} />
              <Route path="placas" element={<Projetos tela="placas" />} />
            </Route>
          </Route>
          <Route path="/minha-unidade" element={<RotaRestrita perfis={['UNIDADE']}><GestaoUnidade minha /></RotaRestrita>} />
          <Route path="/configuracoes/unidades/:id/gestao" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR']}><GestaoUnidade /></Restrita>} />
          <Route path="/configuracoes/unidades/nova" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><UnidadeFormulario /></Restrita>} />
          <Route path="/configuracoes/unidades/:id/setores" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><GerenciarSetores /></Restrita>} />
          <Route path="/configuracoes/unidades/:id" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><UnidadeFormulario /></Restrita>} />
          <Route path="/configuracoes/itens" element={<Navigate to="/configuracoes/itens/categorias" replace />} />
          <Route path="/configuracoes/chamados" element={<Navigate to="/configuracoes/chamados/categorias-civis" replace />} />
          <Route path="/configuracoes/servicos" element={<RedirecionarPrestadores />} />
          <Route path="/configuracoes/servicos/prestadores/*" element={<RedirecionarPrestadores />} />
          <Route path="/configuracoes/itens/categorias" element={<RotaCatalogo><Categorias /></RotaCatalogo>} />
          <Route path="/configuracoes/itens/categorias/nova" element={<RotaCatalogo exclusiva><CategoriaFormulario /></RotaCatalogo>} />
          <Route path="/configuracoes/itens/categorias/:id" element={<RotaCatalogo><CategoriaFormulario /></RotaCatalogo>} />
          <Route path="/configuracoes/servicos/precos" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><PrecosEmConfiguracoes /></Restrita>} />
          <Route path="/configuracoes/servicos/precos/:id" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ContratoPrecos /></Restrita>} />
          <Route path="/configuracoes/servicos/tipos" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicosContrato /></Restrita>} />
          <Route path="/configuracoes/servicos/tipos/novo" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicoContratoFormulario /></Restrita>} />
          <Route path="/configuracoes/servicos/tipos/:id" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicoContratoFormulario /></Restrita>} />
          <Route path="/configuracoes/chamados/categorias-civis" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriasCivis /></Restrita>} />
          <Route path="/configuracoes/chamados/categorias-civis/nova" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriaCivilFormulario /></Restrita>} />
          <Route path="/configuracoes/chamados/categorias-civis/:id" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriaCivilFormulario /></Restrita>} />
          <Route path="/configuracoes/chamados/tipos-civis" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriasCivis /></Restrita>} />
          <Route path="/configuracoes/chamados/tipos-civis/nova" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriaCivilFormulario /></Restrita>} />
          <Route path="/configuracoes/chamados/tipos-civis/:id" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriaCivilFormulario /></Restrita>} />
          <Route path="/configuracoes/chamados/categorias-equipamentos" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><Categorias /></Restrita>} />
          <Route path="/configuracoes/chamados/categorias-equipamentos/nova" element={<RotaCatalogo exclusiva><CategoriaFormulario /></RotaCatalogo>} />
          <Route path="/configuracoes/chamados/categorias-equipamentos/:id" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><CategoriaFormulario /></Restrita>} />
          <Route path="/configuracoes/atendimento" element={<Restrita permissoes={['CONFIGURACOES_GERENCIAR']}><Atendimento /></Restrita>} />
          <Route path="/configuracoes/itens/padrao" element={<RotaCatalogo exclusiva><PadraoNomenclatura /></RotaCatalogo>} />
          <Route path="/configuracoes/itens/tipos" element={<RotaCatalogo><Tipos /></RotaCatalogo>} />
          <Route path="/configuracoes/itens/tipos/novo" element={<RotaCatalogo exclusiva><TipoFormulario /></RotaCatalogo>} />
          <Route path="/configuracoes/itens/tipos/:id" element={<RotaCatalogo><TipoFormulario /></RotaCatalogo>} />
          <Route path="/solicitar-perfil" element={<SolicitarPerfil />} />
          <Route path="/reportar-bug" element={<ReportarBug />} />
          <Route path="/configuracoes/relatos" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><Relatos /></Restrita>} />
          <Route path="/configuracoes/relatos/:id" element={<Restrita permissoes={['USUARIOS_ADMINISTRAR']}><RelatoDetalhe /></Restrita>} />
          <Route path="/historico-do-bem/:id?" element={<HistoricoBem />} />
          <Route path="/painel-executivo" element={<PainelExecutivo />} />
          <Route path="/gerencia/power-bi" element={<PowerBiGerencial />} />
          <Route path="/gestao-pdca" element={<Governanca />} />
          <Route path="/planejador" element={<Planejador />} />
          <Route path="/patrimonio/depreciacao" element={<GestaoBens modulo="depreciacao" />} />
          <Route path="/patrimonio/emendas" element={<GestaoBens modulo="emendas" />} />
          <Route path="/sla/civil" element={<MonitoramentoSla tipo="CIVIL" />} />
          <Route path="/sla/equipamentos" element={<MonitoramentoSla tipo="EQUIPAMENTO" />} />
          <Route path="/conversas" element={<Conversas />} />
          <Route path="/conversas/:contexto/:id" element={<ConversaPagina />} />
          <Route element={<ContratosLayout />}>
            <Route path="/relatorios/:relatorio" element={<RotaRestrita perfis={['OPERADOR']} permissoes={['RELATORIOS_VISUALIZAR']}><Relatorios /></RotaRestrita>} />
            <Route path="/atas" element={<RotaRestrita perfis={['OPERADOR']} permissoes={['ATAS_CONSULTAR', 'ATAS_GERENCIAR']}><Atas /></RotaRestrita>} />
            <Route path="/atas/nova" element={<RotaRestrita perfis={['OPERADOR']} permissoes={['ATAS_GERENCIAR']}><AtaFormulario /></RotaRestrita>} />
            <Route path="/atas/:id" element={<RotaRestrita perfis={['OPERADOR']} permissoes={['ATAS_GERENCIAR']}><AtaFormulario /></RotaRestrita>} />
            <Route path="/monitoramento" element={<Restrita permissoes={PERMISSOES_MONITORAMENTO}><MonitoramentoLista /></Restrita>} />
            <Route path="/monitoramento/:tipo/:id" element={<Restrita permissoes={PERMISSOES_MONITORAMENTO}><MonitoramentoDetalhe /></Restrita>} />
            <Route path="/contratos" element={<RotaRestrita perfis={['OPERADOR', 'TERCEIRIZADA']} permissoes={PERMISSOES_LISTAR_CONTRATOS}><Contratos /></RotaRestrita>} />
            <Route path="/contratos/prestadores" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><Prestadores /></Restrita>} />
            <Route path="/contratos/prestadores/novo" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><PrestadorFormulario /></Restrita>} />
            <Route path="/contratos/prestadores/:id" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><PrestadorFormulario /></Restrita>} />
            <Route path="/contratos/prestadores/tipos" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicosContrato /></Restrita>} />
            <Route path="/contratos/prestadores/tipos/novo" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicoContratoFormulario /></Restrita>} />
            <Route path="/contratos/prestadores/tipos/:id" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ServicoContratoFormulario /></Restrita>} />
            <Route path="/contratos/novo" element={<RotaRestrita perfis={['OPERADOR', 'TERCEIRIZADA']} permissoes={PERMISSOES_LISTAR_CONTRATOS}><ContratoFormulario /></RotaRestrita>} />
            <Route path="/contratos/:id/precos" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><ContratoPrecos /></Restrita>} />
            <Route path="/contratos/:id/configuracao-medicao" element={<Restrita permissoes={['CONTRATOS_GERENCIAR']}><MedicaoContratoCadastro /></Restrita>} />
            <Route path="/contratos/:id/financeiro" element={<Restrita permissoes={['CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR']}><ContratoFinanceiro /></Restrita>} />
            <Route path="/contratos/:id" element={<RotaRestrita perfis={['OPERADOR', 'TERCEIRIZADA']} permissoes={PERMISSOES_LISTAR_CONTRATOS}><ContratoFormulario /></RotaRestrita>} />
          </Route>
          <Route path="/usuarios" element={<Navigate to="/configuracoes/usuarios" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <BarraCarregamento />
        <RotasProtegidas />
      </BrowserRouter>
    </AuthProvider>
  );
}
