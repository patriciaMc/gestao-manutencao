import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, baixarArquivoProtegido } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { ROTULO_TIPO_UNIDADE } from '../utils/format';
import './GestaoUnidade.css';
import { useAuth } from '../auth/AuthContext';
import { pode } from '../utils/permissoes';
import { ImportacaoSCI } from './gestao-unidade/ImportacaoSCI';
import { DadosSimplesUnidade, type DadosSimples } from './gestao-unidade/DadosSimplesUnidade';
import { SegurancaIncendio, type Edificacao } from './gestao-unidade/SegurancaIncendio';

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
  hidrantes: Presenca;
  bombasIncendio: Presenca;
  modeloBombas: string;
  sprinklers: Presenca;
  reservatorios: Array<Reservatorio | number>;
  residuos: Array<(typeof TIPOS_RESIDUO)[number][0]>;
}
type Documento = { id: string; tipo: 'PBA' | 'LAUDO'; titulo: string; data: string; formato: string; referencia?: string };
type Unidade = { id: string; nome: string; tipo: string; endereco?: string | null; emailBase?: string | null; responsavel?: { nome: string } | null; setores: { id: string; nome: string }[]; dadosGestao: Infraestrutura | null; documentosGestao: Documento[] };
const INICIAL: Infraestrutura = {
  hidrantes: 'DESCONHECIDO', bombasIncendio: 'DESCONHECIDO', modeloBombas: '',
  sprinklers: 'DESCONHECIDO', reservatorios: [], residuos: [],
};

export function GestaoUnidadesManutencao() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const unidades = useCarga(() => api.get<Pick<Unidade, 'id' | 'nome'>[]>('/unidades'), true, 'Não foi possível carregar as unidades.');

  return <section className="gestao-page equipamento-pagina gestao-unidade" aria-labelledby="gestao-unidades-titulo">
    <header className="page-header unidade-cabecalho">
      <h2 id="gestao-unidades-titulo">Gestão das unidades</h2>
      <div className="unidade-seletor">
        <label className="field unidade-capacidades">Unidade
          <select value={id ?? ''} disabled={unidades.carregando} onChange={(e) =>
            void navigate(e.target.value ? `/manutencao/unidades/${encodeURIComponent(e.target.value)}` : '/manutencao/unidades')}>
            <option value="">{unidades.carregando ? 'Carregando unidades…' : 'Selecione uma unidade'}</option>
            {unidades.dados?.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
          </select>
        </label>
        {unidades.falha && <p role="alert">{unidades.falha}</p>}
      </div>
    </header>
    {!id && <>
      {pode(usuario, 'CONFIGURACOES_GERENCIAR') && <section className="equipamento-secao" aria-labelledby="sci-importacao-geral">
        <h3 id="sci-importacao-geral">Importação de Segurança Contra Incêndio</h3>
        <p className="unidade-texto-secundario">Importe os registros SCI de várias unidades cadastradas de uma só vez, sem selecionar uma unidade.</p>
        <ImportacaoSCI aoImportar={unidades.recarregar} />
      </section>}
      <section className="equipamento-secao"><h3>Consultar dados da unidade</h3><p>Selecione uma unidade acima para consultar ou editar exclusivamente seu cadastro e suas edificações.</p></section>
    </>}
    {id && <><div className="sci-acoes"><button type="button" className="btn btn-outline" onClick={() => void navigate('/manutencao/unidades')}>Voltar à gestão das unidades</button></div><GestaoUnidade key={id} embutida /></>}
  </section>;
}

export function GestaoUnidade({ minha, embutida }: { minha?: boolean; embutida?: boolean }) {
  const { id } = useParams();
  const rota = `/unidades/${minha ? 'minha' : encodeURIComponent(id ?? '')}/gestao`;
  const carga = useCarga(() => api.get<Unidade>(rota), true, 'Não foi possível carregar os dados da unidade.');
  if (carga.carregando) return <p role="status">Carregando unidade…</p>;
  if (!carga.dados || carga.falha) return <p role="alert">{carga.falha ?? 'Unidade não encontrada.'}</p>;
  const dados = <DadosDaUnidade key={carga.dados.id} unidade={carga.dados} rota={rota} minha={Boolean(minha)} embutida={Boolean(embutida)} />;
  return embutida ? dados : <section className="gestao-page equipamento-pagina gestao-unidade" aria-labelledby="gestao-unidade-titulo">{dados}</section>;
}

function DadosDaUnidade({ unidade, rota, minha, embutida }: { unidade: Unidade; rota: string; minha: boolean; embutida: boolean }) {
  const [infra, setInfra] = useState({ ...INICIAL, ...unidade.dadosGestao });
  const [reservatorios, setReservatorios] = useState<Reservatorio[]>(() =>
    (unidade.dadosGestao?.reservatorios ?? []).map((item) => typeof item === 'number'
      ? { tipo: 'CAIXA_DAGUA', quantidade: 1, capacidadeLitros: item } : item),
  );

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
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      const salvo = await api.patch<Infraestrutura>(rota, { hidrantes: infra.hidrantes, bombasIncendio: infra.bombasIncendio, sprinklers: infra.sprinklers,
        modeloBombas: infra.bombasIncendio === 'SIM' ? infra.modeloBombas : '',
        reservatorios,
      });
      setInfra(salvo);
      setMensagem('Dados da unidade salvos.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar os dados.');
    } finally {
      setSalvando(false);
    }
  }

  async function salvarResiduos(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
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
    {embutida ? <header className="unidade-cabecalho unidade-cabecalho--embutido">
      <div><h2 id="gestao-unidade-titulo">{unidade.nome}</h2><p className="unidade-identificacao"><strong>{ROTULO_TIPO_UNIDADE[unidade.tipo] ?? unidade.tipo}</strong></p></div>
    </header> : <header className="page-header">
      <div>
        <h2 id="gestao-unidade-titulo">{minha ? 'Minha unidade' : 'Gestão da unidade'}</h2>
        <p className="unidade-identificacao"><strong>{unidade.nome}</strong> · {ROTULO_TIPO_UNIDADE[unidade.tipo] ?? unidade.tipo}</p>
      </div>
    </header>}
    {mensagem && <p role="status">{mensagem}</p>}
    {erro && <p role="alert" className="error-banner">{erro}</p>}
    <details className="equipamento-secao unidade-detalhe" open>
      <summary className="unidade-secao-topo" id="unidade-setores">
        <h3>Salas e setores</h3>
        <span>{termo ? `${setoresVisiveis.length} de ${unidade.setores.length}` : unidade.setores.length} {unidade.setores.length === 1 ? 'local' : 'locais'}</span>
      </summary>
      {unidade.setores.length > 0 && <label className="field unidade-busca">Buscar sala ou setor
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>}
      {setoresVisiveis.length > 0 ? <ul className="unidade-setores-lista">
        {setoresVisiveis.map(({ id, nome }) => <li key={id}>{nome}</li>)}
      </ul> : <p className="unidade-texto-secundario">{unidade.setores.length
        ? 'Nenhuma sala ou setor encontrado para essa busca.'
        : 'Nenhuma sala ou setor cadastrado no Inventário.'}</p>}
    </details>
    <DadosSimplesUnidade unidade={unidade} rota={rota} inicial={unidade.dadosGestao ?? {}} />
    {!minha && <details className="equipamento-secao unidade-detalhe" open><summary><h3>Infraestrutura</h3></summary><form onSubmit={salvarInfra}>
      <fieldset className="unidade-grupo">
        <legend>Proteção contra incêndio</legend>
        <div className="unidade-campos">
        {CAMPOS_INCENDIO.map(([campo, rotulo]) => <label key={campo} className="field">{rotulo}
          <select value={infra[campo]} onChange={(e) => setInfra({ ...infra, [campo]: e.target.value })}>
            {Object.entries(PRESENCA).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select></label>)}
        {infra.bombasIncendio === 'SIM' && <label className="field">Modelos das bombas de incêndio
          <input value={infra.modeloBombas} maxLength={240} onChange={(e) => setInfra({ ...infra, modeloBombas: e.target.value })} /></label>}
        </div>
      </fieldset>
      <fieldset className="unidade-grupo unidade-predio">
        <legend>Informações do prédio</legend>
        <fieldset className="unidade-grupo unidade-abastecimento">
        <legend>Abastecimento de água</legend>
        <p className="unidade-texto-secundario">Agrupe os reservatórios de mesmo tipo e capacidade em uma linha.</p>
        {!reservatorios.length && <p>Nenhum reservatório registrado.</p>}
        {reservatorios.map((item, indice) => <div key={indice} className="unidade-reservatorio" role="group" aria-label={`Reservatório ${indice + 1}`}>
          <label className="field">Tipo de reservatório
            <select value={item.tipo} onChange={(e) => editarReservatorio(indice, { tipo: e.target.value === 'CISTERNA' ? 'CISTERNA' : 'CAIXA_DAGUA' })}>
              {Object.entries(TIPOS_RESERVATORIO).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </label>
          <label className="field">Quantidade
            <input type="number" required min={1} max={1000} value={item.quantidade || ''}
              onChange={(e) => editarReservatorio(indice, { quantidade: Number(e.target.value) })} />
          </label>
          <label className="field">Capacidade de cada reservatório (L)
            <input type="number" step="any" required min={0.01} max={10_000_000} value={item.capacidadeLitros || ''}
              onChange={(e) => editarReservatorio(indice, { capacidadeLitros: Number(e.target.value) })} />
          </label>
          <button className="btn btn-outline" type="button" aria-label={`Remover reservatório ${indice + 1}`}
            onClick={() => setReservatorios((atuais) => atuais.filter((_, i) => i !== indice))}>Remover</button>
        </div>)}
        <button className="btn btn-outline" type="button" disabled={reservatorios.length >= 30} onClick={() =>
          setReservatorios((atuais) => [...atuais, { tipo: 'CAIXA_DAGUA', quantidade: 1, capacidadeLitros: 0 }])}>
          Adicionar reservatório
        </button>
        </fieldset>
      </fieldset>
      <button type="submit" className="btn btn-primary" disabled={salvando}>Salvar infraestrutura</button>
    </form></details>}
    <details className="equipamento-secao unidade-detalhe" open><summary className="unidade-secao-topo">
        <h3>Resíduos gerados na unidade</h3>
        {!editandoResiduos && <button type="button" className="btn btn-outline" disabled={salvando} onClick={() => {
          setResiduos(infra.residuos);
          setEditandoResiduos(true);
        }}>Editar resíduos</button>}
      </summary><form onSubmit={salvarResiduos}>
      <fieldset className="unidade-grupo" disabled={!editandoResiduos || salvando}>
        <legend className="gestao-sr-only">Tipos de resíduos</legend>
        <div className="unidade-campos">
          {TIPOS_RESIDUO.map(([tipo, rotulo]) => <label className="checkbox-linha" key={tipo}>
            <input type="checkbox" checked={residuos.includes(tipo)} onChange={(e) => setResiduos((anteriores) =>
              e.target.checked ? [...anteriores, tipo] : anteriores.filter((item) => item !== tipo))} />
            {rotulo}
          </label>)}
        </div>
      </fieldset>
      {editandoResiduos && <div className="actions-row">
        <button type="button" className="btn btn-outline" disabled={salvando} onClick={() => {
          setResiduos(infra.residuos);
          setEditandoResiduos(false);
        }}>Cancelar</button>
        <button type="submit" className="btn btn-primary" disabled={salvando}>Salvar resíduos</button>
      </div>}
    </form></details>
    {!minha && <SegurancaIncendio rota={rota} inicial={unidade.dadosGestao?.edificacoes ?? []} />}
    {(['PBA', 'LAUDO'] as const).map((tipo) => {
      const pba = tipo === 'PBA';
      const registrados = documentos.filter((item) => item.tipo === tipo);
      return <details key={tipo} className="equipamento-secao unidade-documentos unidade-detalhe" open>
        <summary><h3 id={`unidade-documento-${tipo}`}>{pba ? 'PBA aprovado pela Vigilância Sanitária' : 'Laudos da unidade'}</h3></summary>
        {registrados.length > 0 ? <ul>{registrados.map((item) =>
          <li key={item.id}><button type="button" className="btn btn-outline" onClick={() => void baixar(item)}>{item.titulo}</button>
            {' · '}{item.data.slice(0, 10).split('-').reverse().join('/')}{item.referencia && ` · ${item.referencia}`}</li>)}</ul>
          : <p>{pba ? 'Nenhuma planta aprovada anexada.' : 'Nenhum laudo anexado.'}</p>}
        <form className="unidade-anexo" onSubmit={(evento) => void anexar(evento, tipo)}>
          <div className="unidade-campos">
            <label className="field">{pba ? 'Título da planta' : 'Título do laudo'}<input name="titulo" required minLength={2} maxLength={160} /></label>
            <label className="field">{pba ? 'Data da aprovação' : 'Data do laudo'}<input name="data" type="date" required /></label>
            <label className="field">{pba ? 'Referência da aprovação' : 'Referência (opcional)'}<input name="referencia" required={pba} maxLength={100} /></label>
            <label className="field">{pba ? 'Arquivo da planta aprovada' : 'Arquivo do laudo'}
              <input name="arquivo" required type="file" accept=".pdf,.jpeg,.jpg,.png,.webp" />
              <small>PDF, JPEG, PNG ou WebP de até 2 MB.</small>
            </label>
          </div>
          <button type="submit" className="btn btn-primary" disabled={salvando}>{pba ? 'Anexar PBA aprovado' : 'Anexar laudo'}</button>
        </form>
      </details>;
    })}
  </>;
}
