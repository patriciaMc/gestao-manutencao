import { FichaCivil, type DadosFichaCivil } from './gestao-unidade/FichaCivil';
import { BuscaUnidade } from '../components/BuscaUnidade';
import { EmitirVistoria, NormasDaUnidade } from './gestao-unidade/VistoriaUnidade';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useMatch, useNavigate, useParams } from 'react-router-dom';
import { api, baixarArquivoProtegido } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { ROTULO_TIPO_UNIDADE } from '../utils/format';
import './GestaoUnidade.css';
import { useAuth } from '../auth/AuthContext';
import { pode } from '../utils/permissoes';
import { AcoesEdicao } from './gestao-unidade/AcoesEdicao';
import { ImportacaoSCI } from './gestao-unidade/ImportacaoSCI';
import { DadosSimplesUnidade, type DadosSimples } from './gestao-unidade/DadosSimplesUnidade';
import { SegurancaIncendio, type Edificacao } from './gestao-unidade/SegurancaIncendio';
import { SetoresDaUnidade } from './configuracoes/SetoresDaUnidade';
import { SetoresPba } from './projetos/SetoresPba';
import { NOME_GESTAO_UNIDADES, ROTA_GESTAO_UNIDADES, ROTA_PROJETOS_UNIDADES } from '../utils/rotasGestaoUnidades';
import type { TipoUnidade } from '../types';

const TIPOS_RESIDUO = [
  ['COMUM', 'Lixo comum'], ['RECICLAVEL', 'Reciclável'],
  ['PERFUROCORTANTE', 'Perfurocortante'], ['MEDICAMENTOS', 'Resíduos de medicamentos'],
] as const;
const PRESENCA = { DESCONHECIDO: 'Não informado', SIM: 'Sim', NAO: 'Não' } as const;
const CAMPOS_INCENDIO = [
  ['hidrantes', 'Hidrantes'],
  ['bombasIncendio', 'Sistema de bombas de incêndio'],
  ['sprinklers', 'Sprinklers (chuveiros automáticos)'],
] as const;
type Presenca = keyof typeof PRESENCA;
type Reservatorio = { tipo: 'CAIXA_DAGUA' | 'CISTERNA'; quantidade: number; capacidadeLitros: number };
const TIPOS_RESERVATORIO = { CAIXA_DAGUA: 'Caixa-d’água', CISTERNA: 'Cisterna' } as const;

interface Infraestrutura extends DadosSimples {
  edificacoes?: Edificacao[];
  fichaCivil?: DadosFichaCivil;
  localizacao?: { latitude: number; longitude: number } | null;
  hidrantes: Presenca;
  bombasIncendio: Presenca;
  modeloBombas: string;
  sprinklers: Presenca;
  reservatorios: Array<Reservatorio | number>;
  residuos: Array<(typeof TIPOS_RESIDUO)[number][0]>;
}
type Documento = { id: string; tipo: 'PBA' | 'LAUDO'; titulo: string; data: string; formato: string; referencia?: string };
export type Unidade = { id: string; nome: string; tipo: string; endereco?: string | null; emailBase?: string | null; responsavel?: { nome: string } | null; setores: { id: string; nome: string; pbaOficialId?: string | null; nomePbaPendente?: boolean }[]; dadosGestao: Infraestrutura | null; documentosGestao: Documento[] };
const INICIAL: Infraestrutura = {
  hidrantes: 'DESCONHECIDO', bombasIncendio: 'DESCONHECIDO', modeloBombas: '',
  sprinklers: 'DESCONHECIDO', reservatorios: [], residuos: [],
};

export function GestaoUnidadesLayout() {
  const { usuario } = useAuth();
  const { search } = useLocation();
  const ficha = useMatch(`${ROTA_GESTAO_UNIDADES}/:id`);
  const emProjetos = Boolean(useMatch(`${ROTA_PROJETOS_UNIDADES}/*`));
  const unidadeId = emProjetos ? new URLSearchParams(search).get('unidade') : ficha?.params.id;
  const caminhoDados = unidadeId ? `${ROTA_GESTAO_UNIDADES}/${encodeURIComponent(unidadeId)}` : ROTA_GESTAO_UNIDADES;
  const caminhoProjetos = unidadeId ? `${ROTA_PROJETOS_UNIDADES}?unidade=${encodeURIComponent(unidadeId)}` : ROTA_PROJETOS_UNIDADES;

  return <section className="gestao-page equipamento-pagina gestao-unidade" aria-labelledby="gestao-unidades-titulo">
    <header className="equipamento-secao unidade-modulo">
      <div className="page-header">
        <h2 id="gestao-unidades-titulo">{NOME_GESTAO_UNIDADES}</h2>
        {!emProjetos && pode(usuario, 'CONFIGURACOES_GERENCIAR') &&
          <div className="actions-row"><Link className="btn btn-primary" to="/configuracoes/unidades/nova">Cadastrar Unidade</Link></div>}
      </div>
      {pode(usuario, 'PROJETOS_GERENCIAR') && <nav className="unidade-navegacao" aria-label="Seções da Gestão de Informações">
        <Link to={caminhoDados} aria-current={!emProjetos ? 'page' : undefined}>Dados das Unidades</Link>
        <Link to={caminhoProjetos} aria-current={emProjetos ? 'page' : undefined}>Projetos</Link>
      </nav>}
    </header>
    <Outlet />
  </section>;
}

export function GestaoUnidadesManutencao() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const unidades = useCarga(() => api.get<(Pick<Unidade, 'id' | 'nome'> & { distrito?: string | null; temDadosGestao?: boolean })[]>('/unidades'), true, 'Não foi possível carregar as unidades.');

  const [situacao, setSituacao] = useState('');
  const cadastradas = unidades.dados ?? [];
  const visiveis = cadastradas.filter(unidade => !situacao || unidade.temDadosGestao === (situacao === 'CADASTRADA'));
  return <>
    <section className="equipamento-secao unidade-busca-gestao" aria-label="Selecionar Unidade">
      <BuscaUnidade id="gestao-unidade-selecao" unidades={cadastradas.filter(unidade => unidade.id === id || visiveis.includes(unidade))} valor={id ?? ''} disabled={unidades.carregando}
        onChange={valor => void navigate(valor ? `${ROTA_GESTAO_UNIDADES}/${encodeURIComponent(valor)}` : ROTA_GESTAO_UNIDADES)} />
      <div className="field">
        <label htmlFor="gestao-unidade-situacao">Ficha de Gestão</label>
        <select id="gestao-unidade-situacao" value={situacao} onChange={e => setSituacao(e.target.value)}>
          <option value="">Todas as Unidades</option>
          <option value="CADASTRADA">Com Dados Cadastrados</option>
          <option value="PENDENTE">Sem Ficha de Gestão</option>
        </select>
      </div>
      {unidades.falha && <p role="alert">{unidades.falha}</p>}
    </section>
    {!id && <>
      {pode(usuario, 'CONFIGURACOES_GERENCIAR') && <section className="equipamento-secao" aria-labelledby="sci-importacao-geral">
        <h3 id="sci-importacao-geral">Importação de Segurança contra Incêndio</h3>
        <p className="unidade-texto-secundario">Importe os registros SCI de várias unidades cadastradas de uma só vez, sem selecionar uma unidade.</p>
        <ImportacaoSCI aoImportar={unidades.recarregar} />
      </section>}
      {cadastradas.length > 0 && <section className="equipamento-secao" aria-labelledby="unidades-cadastradas">
        <h3 id="unidades-cadastradas">Unidades Cadastradas</h3>
        <div className="gestao-tabela-scroll"><table>
          <thead><tr><th scope="col">Unidade</th><th scope="col">Distrito</th><th scope="col">Ficha de Gestão</th></tr></thead>
          <tbody>{visiveis.map(unidade => <tr key={unidade.id}>
            <td><Link to={`${ROTA_GESTAO_UNIDADES}/${encodeURIComponent(unidade.id)}`}>{unidade.nome}</Link></td>
            <td>{unidade.distrito || '—'}</td>
            <td>{unidade.temDadosGestao ? 'Dados cadastrados' : 'Sem ficha de gestão'}</td>
          </tr>)}</tbody>
        </table></div>
        {visiveis.length === 0 && <p>Nenhuma unidade para este filtro.</p>}
      </section>}
    </>}
    {id && <GestaoUnidade key={id} embutida />}
  </>;
}

export function GestaoUnidade({ minha, embutida }: { minha?: boolean; embutida?: boolean }) {
  const { id } = useParams();
  const rota = `/unidades/${minha ? 'minha' : encodeURIComponent(id ?? '')}/gestao`;
  const carga = useCarga(() => api.get<Unidade>(rota), true, 'Não foi possível carregar os dados da unidade.');
  if (carga.carregando && !carga.dados) return <p role="status">Carregando unidade…</p>;
  if (!carga.dados || carga.falha) return <p role="alert">{carga.falha ?? 'Unidade não encontrada.'}</p>;
  const dados = <DadosDaUnidade key={carga.dados.id} unidade={carga.dados} rota={rota} minha={Boolean(minha)} embutida={Boolean(embutida)}
    aoAtualizarSetores={carga.recarregar} />;
  return embutida ? dados : <section className="gestao-page equipamento-pagina gestao-unidade" aria-labelledby="gestao-unidade-titulo">{dados}</section>;
}

function DadosDaUnidade({ unidade, rota, minha, embutida, aoAtualizarSetores }: {
  unidade: Unidade; rota: string; minha: boolean; embutida: boolean; aoAtualizarSetores: () => void;
}) {
  const { usuario } = useAuth();
  const { hash } = useLocation();
  const podeEditar = usuario?.perfil === 'OPERADOR' && pode(usuario, 'CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR');
  const consultaPadronizacao = pode(usuario, 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR');
  const editaPba = pode(usuario, 'PROJETOS_GERENCIAR');
  const editaItensPba = pode(usuario, 'PBA_CONFERIR_ITENS');
  const consultaFichaCivil = consultaPadronizacao || editaPba || podeEditar;
  const confereSetores = consultaFichaCivil || editaItensPba;
  const podeLevantarSetores = consultaPadronizacao || pode(usuario, 'CONFIGURACOES_GERENCIAR');
  const [cadastroSetores, setCadastroSetores] = useState(false);
  useEffect(() => {
    if (hash === '#conferencia-pba' && confereSetores) document.getElementById('conferencia-pba')?.scrollIntoView();
  }, [hash, confereSetores]);
  const caminhoPadronizacao = consultaPadronizacao ? '/inventario/padronizacao' : ROTA_PROJETOS_UNIDADES;
  const [editandoInfra, setEditandoInfra] = useState(false);
  const [editandoDocumento, setEditandoDocumento] = useState<Partial<Record<Documento['tipo'], boolean>>>({});
  const [infra, setInfra] = useState({ ...INICIAL, ...unidade.dadosGestao });
  const [reservatorios, setReservatorios] = useState<Reservatorio[]>(() =>
    (unidade.dadosGestao?.reservatorios ?? []).map((item) => typeof item === 'number'
      ? { tipo: 'CAIXA_DAGUA', quantidade: 1, capacidadeLitros: item } : item),
  );

  const [latitude, setLatitude] = useState(String(infra.localizacao?.latitude ?? ''));
  const [longitude, setLongitude] = useState(String(infra.localizacao?.longitude ?? ''));
  const [infraSalva, setInfraSalva] = useState(infra);
  const [reservatoriosSalvos, setReservatoriosSalvos] = useState(reservatorios);

  function editarReservatorio(indice: number, campos: Partial<Reservatorio>) {
    setReservatorios((atuais) => atuais.map((item, i) => i === indice ? { ...item, ...campos } : item));
  }
  const [editandoResiduos, setEditandoResiduos] = useState(false);
  const [residuos, setResiduos] = useState(infra.residuos);
  const [documentos, setDocumentos] = useState(unidade.documentosGestao);
  const [busca, setBusca] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvarInfra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!podeEditar || !editandoInfra || salvando) return;
    setErro('');
    setMensagem('');
    if (Boolean(latitude) !== Boolean(longitude)) {
      setErro('Preencha latitude e longitude juntas.');
      return;
    }
    setSalvando(true);
    try {
      const salvo = await api.patch<Infraestrutura>(rota, { hidrantes: infra.hidrantes, bombasIncendio: infra.bombasIncendio, sprinklers: infra.sprinklers,
        modeloBombas: infra.bombasIncendio === 'SIM' ? infra.modeloBombas : '',
        reservatorios,
        ...((latitude !== String(infraSalva.localizacao?.latitude ?? '') || longitude !== String(infraSalva.localizacao?.longitude ?? '')) && {
          localizacao: latitude && longitude ? { latitude: Number(latitude), longitude: Number(longitude) } : null,
        }),
      });
      const atualizada = { ...infra, ...salvo };
      setInfra(atualizada);
      setInfraSalva(atualizada);
      setReservatoriosSalvos(reservatorios);
      setEditandoInfra(false);
      setMensagem('Dados da unidade salvos.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar os dados.');
    } finally {
      setSalvando(false);
    }
  }

  async function salvarResiduos(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!podeEditar || !editandoResiduos || salvando) return;
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      const salvo = await api.patch<Pick<Infraestrutura, 'residuos'>>(rota, { residuos });
      setInfra((anterior) => ({ ...anterior, residuos: salvo.residuos }));
      setEditandoResiduos(false);
      setMensagem('Resíduos da unidade salvos.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar os resíduos.');
    } finally {
      setSalvando(false);
    }
  }

  async function anexar(evento: FormEvent<HTMLFormElement>, tipo: Documento['tipo']) {
    evento.preventDefault();
    if (!(tipo === 'PBA' ? editaPba : podeEditar) || !editandoDocumento[tipo] || salvando) return;
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    dados.set('tipo', tipo);
    const arquivo = dados.get('arquivo');
    setErro('');
    setMensagem('');
    if (!(arquivo instanceof File) || arquivo.size > 2 * 1024 * 1024) { setErro('Selecione um arquivo de até 2 MB.'); return; }
    setSalvando(true);
    try {
      const salvo = await api.post<Documento>(rota + '/documentos', dados);
      setDocumentos((lista) => [salvo, ...lista].sort((a, b) => b.data.localeCompare(a.data)));
      formulario.reset();
      setEditandoDocumento((atual) => ({ ...atual, [tipo]: false }));
      setMensagem(tipo === 'PBA' ? 'PBA aprovado anexado.' : 'Laudo anexado.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível anexar o documento.');
    } finally {
      setSalvando(false);
    }
  }

  async function baixar(documento: Documento) {
    setErro('');
    try {
      const url = await baixarArquivoProtegido(`${rota}/documentos/${documento.id}`);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${documento.titulo}.${documento.formato}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o documento.');
    }
  }

  const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const termo = normalizar(busca.trim());
  const setoresVisiveis = unidade.setores.filter(({ nome }) => normalizar(nome).includes(termo));

  return <>
    <header className={embutida ? "unidade-cabecalho--embutido" : "page-header"}>
      {embutida ? <>
        <h3 id="gestao-unidade-titulo">{unidade.nome}</h3>
        <span className="unidade-tipo">{ROTULO_TIPO_UNIDADE[unidade.tipo] ?? unidade.tipo}</span>
      </> :
      <div>
        <h2 id="gestao-unidade-titulo">{minha ? 'Minha Unidade' : 'Gestão de Informações da Unidade'}</h2>
        <p className="unidade-identificacao"><strong>{unidade.nome}</strong> · {ROTULO_TIPO_UNIDADE[unidade.tipo] ?? unidade.tipo}</p>
      </div>
      }
      {(podeEditar || consultaPadronizacao || editaPba) && <div className="unidade-acao-vistoria">
        {(consultaPadronizacao || editaPba) && <Link className="btn btn-outline"
          to={`${caminhoPadronizacao}?unidade=${encodeURIComponent(unidade.id)}`}>{consultaPadronizacao ? 'Ver Padronização da Unidade' : 'Conferir Itens da PBA'}</Link>}
        {podeEditar && <EmitirVistoria rota={rota} contexto={NOME_GESTAO_UNIDADES} />}
      </div>}
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {erro && <p role="alert" className="error-banner">{erro}</p>}
    <details className="equipamento-secao unidade-detalhe" open>
      <summary className="unidade-secao-topo" id="unidade-setores">
        <h3>Salas e Setores</h3>
        <span>{termo ? `${setoresVisiveis.length} de ${unidade.setores.length}` : unidade.setores.length} {unidade.setores.length === 1 ? 'local' : 'locais'}</span>
      </summary>
      {unidade.setores.length > 0 && <label className="field unidade-busca">Buscar Sala ou Setor
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>}
      <p className="unidade-texto-secundario">Use os nomes oficiais da PBA. Solicite adequação de placa para mudanças e aguarde a autorização do setor responsável.</p>
      {setoresVisiveis.length > 0 ? <ul className="unidade-setores-lista">
        {setoresVisiveis.map(({ id, nome, pbaOficialId, nomePbaPendente }) => <li key={id}>
          {nome}{pbaOficialId && <small className="unidade-setor-oficial">{nomePbaPendente ? 'Nome Pendente de Validação' : 'Oficial da PBA'}</small>}
        </li>)}
      </ul> : <p className="unidade-texto-secundario">{unidade.setores.length
        ? 'Nenhuma sala ou setor encontrado para essa busca.'
        : 'Nenhuma sala ou setor cadastrado no Inventário.'}</p>}
      {(podeLevantarSetores || editaPba) && <div className="unidade-setores-cadastro">
        <button className="btn btn-outline" type="button" aria-expanded={cadastroSetores}
          aria-controls="levantamento-setores-unidade" onClick={() => setCadastroSetores(aberto => !aberto)}>
          {cadastroSetores ? 'Fechar Cadastro de Setores' : 'Cadastrar e Conferir Levantamento'}
        </button>
        <div id="levantamento-setores-unidade" hidden={!cadastroSetores}>
          {cadastroSetores && <SetoresDaUnidade unidadeId={unidade.id} tipoUnidade={unidade.tipo as TipoUnidade}
            onErro={setErro} podeRenomear={podeLevantarSetores} aoAlterar={aoAtualizarSetores} />}
        </div>
      </div>}
      {(minha || pode(usuario, 'MANUTENCAO_ESCREVER')) && <p>
        <Link to={`/solicitacoes/nova?tipo=MANUTENCAO&natureza=CIVIL&modulo=civil&atendimento=PLACAS&unidade=${encodeURIComponent(unidade.id)}`}>
          Solicitar Adequação de Placa
        </Link>
      </p>}
    </details>
    {!minha && consultaFichaCivil && <FichaCivil rota={rota} inicial={unidade.dadosGestao?.fichaCivil}
      setores={unidade.setores} edificacoes={unidade.dadosGestao?.edificacoes ?? []} podeEditar={podeEditar} />}
    {confereSetores && <SetoresPba unidadeId={unidade.id} edita={editaPba} editaItens={editaItensPba}
      aoAtualizar={aoAtualizarSetores} revisaoSetores={unidade.setores.map(setor => `${setor.id}:${setor.nome}`).join('|')} />}
    <DadosSimplesUnidade unidade={unidade} rota={rota} inicial={unidade.dadosGestao ?? {}} podeEditar={podeEditar} />
    <NormasDaUnidade unidade={unidade} />
    {!minha && <details className="equipamento-secao unidade-detalhe" open><summary><h3>Infraestrutura</h3></summary><form onSubmit={salvarInfra}>
      <fieldset className="unidade-grupo" disabled={!podeEditar || !editandoInfra || salvando}>
      <fieldset className="unidade-grupo">
        <legend>Proteção contra Incêndio</legend>
        <div className="unidade-campos">
        {CAMPOS_INCENDIO.map(([campo, rotulo]) => <label key={campo} className="field">{rotulo}
          <select value={infra[campo]} onChange={(e) => setInfra({ ...infra, [campo]: e.target.value })}>
            {Object.entries(PRESENCA).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select></label>)}
        {infra.bombasIncendio === 'SIM' && <label className="field">Modelos das Bombas de Incêndio
          <input value={infra.modeloBombas} maxLength={240} onChange={(e) => setInfra({ ...infra, modeloBombas: e.target.value })} /></label>}
        </div>
      </fieldset>
      <fieldset className="unidade-grupo unidade-predio">
        <legend>Informações do Prédio</legend>
        <fieldset className="unidade-grupo unidade-abastecimento">
        <legend>Abastecimento de Água</legend>
        <p className="unidade-texto-secundario">Agrupe os reservatórios de mesmo tipo e capacidade em uma linha.</p>
        {!reservatorios.length && <p>Nenhum reservatório registrado.</p>}
        {reservatorios.map((item, indice) => <div key={indice} className="unidade-reservatorio" role="group" aria-label={`Reservatório ${indice + 1}`}>
          <label className="field">Tipo de Reservatório
            <select value={item.tipo} onChange={(e) => editarReservatorio(indice, { tipo: e.target.value === 'CISTERNA' ? 'CISTERNA' : 'CAIXA_DAGUA' })}>
              {Object.entries(TIPOS_RESERVATORIO).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </label>
          <label className="field">Quantidade
            <input type="number" required min={1} max={1000} value={item.quantidade || ''}
              onChange={(e) => editarReservatorio(indice, { quantidade: Number(e.target.value) })} />
          </label>
          <label className="field">Capacidade de Cada Reservatório (L)
            <input type="number" step="any" required min={0.01} max={10_000_000} value={item.capacidadeLitros || ''}
              onChange={(e) => editarReservatorio(indice, { capacidadeLitros: Number(e.target.value) })} />
          </label>
          <button className="btn btn-outline" type="button" aria-label={`Remover reservatório ${indice + 1}`}
            onClick={() => setReservatorios((atuais) => atuais.filter((_, i) => i !== indice))}>Remover</button>
        </div>)}
        <button className="btn btn-outline" type="button" disabled={reservatorios.length >= 30} onClick={() =>
          setReservatorios((atuais) => [...atuais, { tipo: 'CAIXA_DAGUA', quantidade: 1, capacidadeLitros: 0 }])}>
          Adicionar Reservatório
        </button>
        </fieldset>
      </fieldset>
      <fieldset className="unidade-grupo">
        <legend>Localização no Mapa</legend>
        <div className="unidade-campos">
          <label className="field">Latitude<input type="number" min="-90" max="90" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} /></label>
          <label className="field">Longitude<input type="number" min="-180" max="180" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} /></label>
        </div>
      </fieldset>
      </fieldset>
      {podeEditar && <AcoesEdicao editando={editandoInfra} salvando={salvando} editar={() => setEditandoInfra(true)}
        cancelar={() => { setInfra((atual) => ({ ...infraSalva, residuos: atual.residuos })); setReservatorios(reservatoriosSalvos);
          setLatitude(String(infraSalva.localizacao?.latitude ?? ''));
          setLongitude(String(infraSalva.localizacao?.longitude ?? ''));
          setEditandoInfra(false); }} />}
    </form></details>}
    <details className="equipamento-secao unidade-detalhe"><summary className="unidade-secao-topo">
        <h3>Resíduos Gerados na Unidade</h3>
      </summary><form onSubmit={salvarResiduos}>
      <fieldset className="unidade-grupo" disabled={!podeEditar || !editandoResiduos || salvando}>
        <legend className="gestao-sr-only">Tipos de Resíduos</legend>
        <div className="unidade-campos">
          {TIPOS_RESIDUO.map(([tipo, rotulo]) => <label className="checkbox-linha" key={tipo}>
            <input type="checkbox" checked={residuos.includes(tipo)} onChange={(e) => setResiduos((anteriores) =>
              e.target.checked ? [...anteriores, tipo] : anteriores.filter((item) => item !== tipo))} />
            {rotulo}
          </label>)}
        </div>
      </fieldset>
      {podeEditar && <AcoesEdicao editando={editandoResiduos} salvando={salvando} editar={() => setEditandoResiduos(true)}
        cancelar={() => { setResiduos(infra.residuos); setEditandoResiduos(false); }} />}
    </form></details>
    {!minha && <SegurancaIncendio rota={rota} inicial={unidade.dadosGestao?.edificacoes ?? []} podeEditar={podeEditar} aoSalvar={aoAtualizarSetores} />}
    {(['PBA', 'LAUDO'] as const).map((tipo) => {
      const pba = tipo === 'PBA';
      const registrados = documentos.filter((item) => item.tipo === tipo);
      return <details key={tipo} className="equipamento-secao unidade-documentos unidade-detalhe" open>
        <summary><h3 id={`unidade-documento-${tipo}`}>{pba ? 'PBA Aprovado pela Vigilância Sanitária' : 'Laudos da Unidade'}</h3></summary>
        {registrados.length > 0 ? <ul>{registrados.map((item) =>
          <li key={item.id}><button type="button" className="btn btn-outline" onClick={() => void baixar(item)}>{item.titulo}</button>
            {' · '}{item.data.slice(0, 10).split('-').reverse().join('/')}{item.referencia && ` · ${item.referencia}`}</li>)}</ul>
          : <p>{pba ? 'Nenhuma planta aprovada anexada.' : 'Nenhum laudo anexado.'}</p>}
        {!pba && podeEditar && <form className="unidade-anexo" onSubmit={(evento) => void anexar(evento, tipo)}>
          {editandoDocumento[tipo] && <fieldset className="unidade-grupo unidade-campos" disabled={salvando}>
            <label className="field">{pba ? 'Título da Planta' : 'Título do Laudo'}<input name="titulo" required minLength={2} maxLength={160} /></label>
            <label className="field">{pba ? 'Data da Aprovação' : 'Data do Laudo'}<input name="data" type="date" required /></label>
            <label className="field">{pba ? 'Referência da Aprovação' : 'Referência (Opcional)'}<input name="referencia" required={pba} maxLength={100} /></label>
            <label className="field">{pba ? 'Arquivo da Planta Aprovada' : 'Arquivo do Laudo'}
              <input name="arquivo" required type="file" accept=".pdf,.jpeg,.jpg,.png,.webp" />
              <small>PDF, JPEG, PNG ou WebP de até 2 MB.</small>
            </label>
          </fieldset>}
          <AcoesEdicao editando={Boolean(editandoDocumento[tipo])} salvando={salvando} rotuloSalvar="Salvar anexo"
            editar={() => setEditandoDocumento((atual) => ({ ...atual, [tipo]: true }))}
            cancelar={() => setEditandoDocumento((atual) => ({ ...atual, [tipo]: false }))} />
        </form>}
      </details>;
    })}
  </>;
}
