import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useCarga } from '../../hooks/useCarga';
import { codigoManutencao, codigoSolicitacao, formatarData, formatarMoeda, ROTULO_STATUS_MANUTENCAO, ROTULO_STATUS_SOLICITACAO } from '../../utils/format';
import { pode } from '../../utils/permissoes';
import { acessosOperacao } from './acesso';
import './Operacao.css';

const AREAS = { CIVIL: 'Manutenção Civil', EQUIPAMENTO: 'Equipamentos', PATRIMONIO: 'Patrimônio', TODOS: 'Todos os Setores' } as const;
const ASSUNTOS = { ACOMPANHAMENTO: 'Acompanhamento', AVALIAR_BAIXA: 'Avaliação de Baixa', INFRAESTRUTURA: 'Infraestrutura' } as const;
type Area = keyof typeof AREAS;
type Assunto = keyof typeof ASSUNTOS;
type Opcao = { id: string; nome: string };
type Bem = { id: string; tombamento: string; descricao: string; unidade: Opcao; setor?: { nome: string };
  valorAquisicao: string | number | null; status: string;
  tipoEquipamento: { requerEletrica: boolean; requerHidraulica: boolean; requerRede: boolean } };
type Registro = { id: string; numero: number; titulo?: string | null; status: string; criadoEm: string; tombamentoReferencia?: string };
type Manutencao = Registro & { tipo: 'CIVIL' | 'EQUIPAMENTO'; unidade: { nome: string };
  valorMedicaoAprovado?: string | number | null; custoFinal?: string | number | null; orcamentoValor?: string | number | null };
type Solicitacao = Registro & { unidadeOrigem: { nome: string } };
type Recado = { id: string; assunto: Assunto; destino: Area; texto: string; criadoEm: string; autor: { nome: string } };
type Ficha = { bem: Bem; manutencoes: Manutencao[]; solicitacoes: Solicitacao[]; recados: Recado[]; setor: Exclude<Area, 'TODOS'> | null };

function valorDoChamado(m: Manutencao) {
  return Number(m.valorMedicaoAprovado ?? m.custoFinal ?? m.orcamentoValor ?? 0);
}

export function HistoricoBem() {
  const { usuario } = useAuth();
  const { id } = useParams();
  if (!acessosOperacao(usuario).historico) return <Navigate to="/" replace />;
  return id ? <FichaBem key={id} id={id} /> : <BuscaBem />;
}

function BuscaBem() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const { dados, carregando, falha } = useCarga(() => api.get<Bem[]>('/bens-integrados?busca=' + encodeURIComponent(termo)),
    true, 'Não foi possível consultar os bens.', termo);
  return <section className="gestao-page operacao-page">
    <header className="page-header bem-historico-cabecalho">
      <div>
        <h2>Ficha do Bem</h2>
        <p>Consulte os chamados e as solicitações de um bem e envie recados internos às equipes de Patrimônio, Manutenção Civil e Equipamentos.</p>
      </div>
    </header>
    <section className="equipamento-secao bem-busca" aria-label="Busca e resultados de bens">
      <form className="operacao-filtros operacao-busca" onSubmit={evento => { evento.preventDefault(); setTermo(busca.trim()); }}>
        <label className="field">Buscar Bem<input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Número do patrimônio, item ou unidade" /></label>
        <button className="btn btn-primary">Buscar</button>
      </form>
      {falha && <p role="alert">{falha}</p>}
      {carregando && <p role="status">Consultando bens…</p>}
      {Boolean(dados?.length) && <ul className="operacao-lista bem-resultados">
        {dados?.map(bem => <li key={bem.id}>
          <Link to={'/historico-do-bem/' + bem.id} className="bem-resultado">
            <span className="bem-resultado-patrimonio">{bem.tombamento}</span>
            <span className="bem-resultado-descricao">
              <strong>{bem.descricao}</strong>
              <small>{bem.unidade.nome}{bem.setor?.nome && ' · ' + bem.setor.nome}</small>
            </span>
          </Link>
        </li>)}
      </ul>}
      {dados?.length === 0 && <p>Nenhum bem encontrado.</p>}
    </section>
  </section>;
}

function FichaBem({ id }: { id: string }) {
  const { usuario } = useAuth();
  const acesso = acessosOperacao(usuario);
  const caminho = '/bens-integrados/' + id;
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Ficha>(caminho), true, 'Não foi possível consultar o histórico.');
  const [destino, setDestino] = useState<Area>('TODOS');
  const [assunto, setAssunto] = useState<Exclude<Assunto, 'INFRAESTRUTURA'>>('ACOMPANHAMENTO');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState<Area>('TODOS');
  const [infra, mostrarInfra] = useState(false);
  const [referencia, setReferencia] = useState('');
  useEffect(() => {
    const atualizacao = window.setInterval(recarregar, 30000);
    return () => window.clearInterval(atualizacao);
  }, [recarregar]);
  const { dados: opcoes, falha: falhaInfra } = useCarga(async () => {
    const [unidades, categorias] = await Promise.all([
      api.get<Array<Opcao & { ativo?: boolean }>>('/unidades'), api.get<Opcao[]>('/bens-integrados/categorias-civis'),
    ]);
    return { unidades: unidades.filter(u => u.ativo !== false), categorias: categorias.filter(c => c.nome.toLowerCase() !== 'confecção de placas') };
  }, infra, 'Não foi possível consultar unidades e categorias.');

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setErro(''); setMensagem(''); setOcupado(true);
    try { await acao(); setMensagem(sucesso); recarregar(); }
    catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.'); }
    finally { setOcupado(false); }
  }

  if (!dados) return <section className="gestao-page operacao-page">
    <h2>Histórico do Bem</h2>
    {falha && <p role="alert">{falha} <button className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {carregando && <p role="status">Carregando histórico…</p>}
  </section>;
  const { bem, manutencoes, solicitacoes, recados, setor } = dados;
  const aquisicao = Number(bem.valorAquisicao);
  const maiorCusto = manutencoes.reduce<Manutencao | undefined>((maior, m) =>
    ['NEGADA', 'ENCERRADA'].includes(m.status) ? maior : !maior || valorDoChamado(m) > valorDoChamado(maior) ? m : maior, undefined);
  const custo = maiorCusto ? valorDoChamado(maiorCusto) : 0;
  const proporcao = aquisicao > 0 ? custo / aquisicao : 0;
  const eventos = [
    ...manutencoes.map(m => ({ ...m, area: m.tipo, unidade: m.unidade.nome, numeroExibido: codigoManutencao(m.numero),
      destino: '/manutencoes/' + m.id, statusExibido: ROTULO_STATUS_MANUTENCAO[m.status] ?? m.status })),
    ...solicitacoes.map(s => ({ ...s, area: 'PATRIMONIO' as const, unidade: s.unidadeOrigem.nome, numeroExibido: codigoSolicitacao(s.numero),
      destino: '/solicitacoes/' + s.id, statusExibido: ROTULO_STATUS_SOLICITACAO[s.status] ?? s.status })),
  ].filter(e => filtro === 'TODOS' || e.area === filtro).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  function abrirInfra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const entrada = new FormData(evento.currentTarget);
    void executar(async () => { await api.post(caminho + '/infraestrutura', entrada); mostrarInfra(false); },
      'Chamado civil aberto e equipe de Civil avisada.');
  }
  function enviarRecado(evento: FormEvent) {
    evento.preventDefault();
    void executar(async () => {
      await api.post(caminho + '/recados', { destino: assunto === 'AVALIAR_BAIXA' ? 'PATRIMONIO' : destino, assunto, texto });
      setTexto('');
    }, 'Recado enviado à equipe interna.');
  }
  function vincular(evento: FormEvent) {
    evento.preventDefault();
    void executar(async () => {
      await api.patch(caminho + '/vincular-civil', { numero: Number(referencia.trim().replace(/^MAN-?/i, '')) });
      setReferencia('');
    }, 'Chamado civil vinculado.');
  }
  return <section className="gestao-page operacao-page" aria-labelledby="bem-titulo">
    <header className="page-header">
      <div>
        <h2 id="bem-titulo">{bem.tombamento} · {bem.descricao}</h2>
        <p>{bem.unidade.nome}{bem.setor?.nome && ' · ' + bem.setor.nome}
          {bem.valorAquisicao != null && ' · Aquisição ' + formatarMoeda(bem.valorAquisicao)}</p>
      </div>
      <div className="actions-row">
        <Link className="btn btn-outline" to="/historico-do-bem">Buscar Outro Bem</Link>
        {acesso.patrimonio && bem.status !== 'BAIXADO' && <button className="btn btn-primary" type="button"
          aria-expanded={infra} aria-controls={infra ? 'bem-infraestrutura' : undefined} onClick={() => mostrarInfra(!infra)}>
          {infra ? 'Fechar Formulário' : 'Solicitar Infraestrutura'}
        </button>}
      </div>
    </header>
    {(erro || falha) && <p role="alert" className="error-banner">{erro || falha}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {infra && <section className="equipamento-secao" id="bem-infraestrutura">
      <h3>Infraestrutura para Instalação</h3>
      {falhaInfra && <p role="alert">{falhaInfra}</p>}
      <form className="operacao-form" onSubmit={abrirInfra}>
        <div className="operacao-filtros">
          <label className="field">Unidade de Instalação<select name="unidadeId" defaultValue={bem.unidade.id} key={opcoes?.unidades.length} required>
            <option value="">Selecione</option>{opcoes?.unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select></label>
          <label className="field">Categoria Civil<select name="categoriaCivilId" required><option value="">Selecione</option>
            {opcoes?.categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select></label>
          <label className="field">Sala ou Setor<input name="localAfetado" required maxLength={200} defaultValue={bem.setor?.nome} /></label>
        </div>
        <label className="field">Infraestrutura Necessária<textarea name="descricao" required minLength={3} maxLength={3000} rows={3}
          defaultValue={[bem.tipoEquipamento?.requerEletrica && 'Ponto elétrico', bem.tipoEquipamento?.requerHidraulica && 'Ponto hidráulico',
            bem.tipoEquipamento?.requerRede && 'Ponto de rede'].filter(Boolean).join('\n')} /></label>
        <label className="field">Fotos do Local<input type="file" name="fotos" accept="image/jpeg,image/png,image/webp" required multiple /></label>
        <div className="actions-row"><button className="btn btn-primary" disabled={ocupado || !opcoes}>Abrir Chamado Civil</button></div>
      </form>
    </section>}
    {proporcao > .5 && maiorCusto && <aside className="operacao-alerta">
      <strong>Manutenção acima de 50% do Valor de Aquisição</strong>
      <span>{codigoManutencao(maiorCusto.numero)} · {formatarMoeda(custo)} · {(proporcao * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do valor do bem.</span>
      <div><button className="btn btn-outline" type="button" onClick={() => {
        setAssunto('AVALIAR_BAIXA');
        setTexto(`Solicito avaliação de baixa. O chamado ${codigoManutencao(maiorCusto.numero)} tem valor de ${formatarMoeda(custo)}, acima de 50% do valor de aquisição de ${formatarMoeda(aquisicao)}.`);
      }}>Preparar Pedido de Avaliação de Baixa</button></div>
    </aside>}
    <div className="operacao-grade">
      <section className="equipamento-secao bem-painel" aria-labelledby="chamados-bem-titulo">
        <h3 id="chamados-bem-titulo">Histórico de Chamados</h3>
        <label className="field">Setor<select value={filtro} onChange={e => setFiltro(e.target.value as Area)}>
          {Object.entries(AREAS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select></label>
        {eventos.length === 0 ? <p>Nenhum chamado vinculado neste setor.</p>
        : <ul className="operacao-lista">{eventos.map(e => <li key={e.destino}>
          <strong>{!setor || setor === e.area ? <Link to={e.destino}>{e.numeroExibido}</Link> : e.numeroExibido} · {e.titulo || AREAS[e.area]}</strong>
          <small>{AREAS[e.area]} · {e.unidade} · {e.statusExibido} · {formatarData(e.criadoEm)}</small>
          {e.tombamentoReferencia && e.tombamentoReferencia !== bem.tombamento && <small>Patrimônio no registro {e.tombamentoReferencia}</small>}
        </li>)}</ul>}
        {acesso.civil && pode(usuario, 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR') &&
        <form className="operacao-filtros operacao-busca bem-vinculo" onSubmit={vincular}>
          <label className="field">Vincular Chamado Civil da Unidade<input value={referencia} required placeholder="MAN-0001" pattern="(MAN-?)?[0-9]+" onChange={e => setReferencia(e.target.value)} /></label>
          <button className="btn btn-outline" disabled={ocupado}>Vincular Chamado</button>
        </form>}
      </section>
      <section className="equipamento-secao bem-painel" aria-labelledby="conversa-bem-titulo">
        <h3 id="conversa-bem-titulo">Recados Internos</h3>
        <p>O setor escolhido recebe o alerta no sino e consulta o recado na Central de Comunicação.</p>
        <form className="operacao-form" onSubmit={enviarRecado}>
          <div className="operacao-filtros">
            <label className="field">Assunto<select value={assunto} onChange={e => setAssunto(e.target.value as typeof assunto)}>
              <option value="ACOMPANHAMENTO">Acompanhamento</option><option value="AVALIAR_BAIXA">Avaliação de Baixa</option>
            </select></label>
            <label className="field">Setor Destinatário<select value={assunto === 'AVALIAR_BAIXA' ? 'PATRIMONIO' : destino}
              disabled={assunto === 'AVALIAR_BAIXA'} onChange={e => setDestino(e.target.value as Area)}>
              {Object.entries(AREAS).map(([id, nome]) => <option value={id} key={id}>{nome}</option>)}
            </select></label>
          </div>
          <label className="field">Recado<textarea required minLength={3} maxLength={3000} rows={3} value={texto} onChange={e => setTexto(e.target.value)} /></label>
          <div className="actions-row">
            <button className="btn btn-outline" type="button" onClick={recarregar}>Atualizar</button>
            <button className="btn btn-primary" disabled={ocupado || texto.trim().length < 3}>Enviar Recado</button>
          </div>
        </form>
        {recados.length === 0 ? <p className="bem-recados">Nenhum recado registrado.</p>
        : <ul className="operacao-lista bem-recados">{recados.map(recado => <li key={recado.id}>
          <strong>{ASSUNTOS[recado.assunto]} · {AREAS[recado.destino]}</strong>
          <small>{recado.autor.nome} · {formatarData(recado.criadoEm)}</small>
          <p className="operacao-recado">{recado.texto}</p>
        </li>)}</ul>}
      </section>
    </div>
  </section>;
}
