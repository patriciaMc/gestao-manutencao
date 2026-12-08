import { intervaloMedicao, mesMedicao, type ReferenciaMedicao } from '../utils/periodosMedicao';
import { CatalogoEquipamentos, rotaCatalogoEquipamentos, type DadosCatalogoEquipamentos } from './CatalogoEquipamentos';
import { setorDoPrestador } from '../utils/perfisPrestador';
import { ROTULO_TIPO_CONTA } from '../utils/permissoes';
import { CadastroSinapiMaisUsados } from './CadastroSinapiMaisUsados';
import { SinapiMaisUsados } from '../components/SinapiMaisUsados';
import { chaveMaisUsados, salvarMaisUsados } from '../utils/sinapiMaisUsados';
import { NumeroChamado } from '../components/NumeroChamado';
import { IconeEditar, IconeFechar } from '../components/icons';
import { SelecaoItem, rotuloSinapi } from '../components/SelecaoItem';
import type { ItemSinapi } from '../types';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { api, baixarArquivoProtegido } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { correspondeOpcao } from '../utils/buscaOpcao';
import { useCarga } from '../hooks/useCarga';
import { codigoManutencao, formatarData } from '../utils/format';
import { baixarMedicao, origemMedicao, type ChamadoMedicao, type DocumentoMedicao, type EmpresaMedicao, type LinhaMedicao } from './MedicaoPrestadorArquivos';
import './MedicaoPrestador.css';
import { MedicaoEmitidaDetalhes } from './MedicaoEmitidaDetalhes';

type ResumoChamado = Pick<ChamadoMedicao, 'id' | 'numero' | 'titulo' | 'unidade'>;
type ResumoMedicao = {
  id: string; numero: string; emitidaEm: string; temPdfAssinado?: boolean; chamados?: ResumoChamado[]; chamadosAtivos?: string[]; periodo?: ReferenciaMedicao | null; emissao?: number | null;
};
type DadosMedicao = { numerosUsados?: string[]; empresa: EmpresaMedicao; chamados: ChamadoMedicao[]; medicoes: ResumoMedicao[] };
const reais = (valor: number | null) => valor === null ? '—' : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function MedicaoPrestador() {
  const { usuario } = useAuth();
  const { key } = useLocation();
  const [params] = useSearchParams();
  const refazerId = params.get('refazer') === '1' ? params.get('chamado') : null;
  const prepararId = params.get('preparar');
  if (usuario?.perfil !== 'TERCEIRIZADA') return <Navigate to="/" replace />;
  const setor = setorDoPrestador(usuario);
  const equipamento = (setor?.modalidade ?? params.get('modalidade')) === 'EQUIPAMENTO';
  if (!equipamento && params.get('codigosSinapi') === '1') return <CadastroSinapiMaisUsados />;
  if (equipamento && params.has('catalogo')) return <main className="gestao-page medicao-prestador-pagina">
    <header className="page-header"><h2>Medição de Equipamentos</h2><Link className="btn btn-outline" to="/medicao/prestador?modalidade=EQUIPAMENTO">Voltar à Medição</Link></header>
    <CatalogoEquipamentos />
  </main>;
  return <FilaMedicaoPrestador key={key} equipamento={equipamento} chamadoId={refazerId ?? prepararId ?? undefined} refazer={Boolean(refazerId)} />;
}

export function PerfilEmpresaPrestador() {
  const { usuario } = useAuth();
  if (usuario?.perfil !== 'TERCEIRIZADA') return <Navigate to="/" replace />;
  return <PaginaPerfilEmpresa />;
}

function PaginaPerfilEmpresa() {
  const { usuario } = useAuth();
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<EmpresaMedicao>('/medicao-prestador/perfil'), true, 'Não foi possível carregar o perfil.');
  return <section className="gestao-page perfil-empresa-pagina" aria-labelledby="perfil-empresa-titulo">
    <header className="page-header">
      <div>
        <h2 id="perfil-empresa-titulo">Perfil da Empresa</h2>
        {dados && <p>{dados.nome}{dados.cnpj && ` · CNPJ ${dados.cnpj}`}</p>}
      </div>
    </header>
    {carregando && <p role="status">Carregando perfil…</p>}
    {falha && <div role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></div>}
    {usuario && <section className="equipamento-secao perfil-pessoa-conectada" aria-labelledby="perfil-pessoa-titulo">
      <h3 id="perfil-pessoa-titulo">Pessoa Conectada</h3>
      <dl>
        <div><dt>Nome</dt><dd>{usuario.nome}</dd></div>
        <div><dt>E-mail</dt><dd>{usuario.email || 'Não informado'}</dd></div>
        <div><dt>Perfil de Acesso</dt><dd>{usuario.tipoConta ? ROTULO_TIPO_CONTA[usuario.tipoConta] : 'Prestador'}</dd></div>
        {usuario.funcao && <div><dt>Função</dt><dd>{usuario.funcao}</dd></div>}
        {(usuario.prestadorNome || dados?.nome) && <div><dt>Empresa Vinculada</dt><dd>{usuario.prestadorNome || dados?.nome}</dd></div>}
      </dl>
    </section>}
    {dados && <PerfilEmissao empresa={dados} />}
  </section>;
}

function PerfilEmissao({ empresa }: { empresa: EmpresaMedicao }) {
  const [responsavelMedicao, setNome] = useState(empresa.responsavelMedicao ?? '');
  const registroInicial = /^(?:CREA[\s/-]*)?([A-Z]{2})[\s/-]+(.+)$/i.exec(empresa.creaMedicao ?? '');
  const [creaMedicao, setCrea] = useState(registroInicial?.[2] ?? empresa.creaMedicao ?? '');
  const [ufCrea, setUfCrea] = useState(registroInicial?.[1]?.toUpperCase() ?? '');
  const [logoMedicao, setLogo] = useState(empresa.logoMedicao);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);

  const [lendoLogo, setLendoLogo] = useState(false);
  const [nomeArquivo, setNomeArquivo] = useState('');
  const campoLogo = useRef<HTMLInputElement>(null);

  function lerLogo(arquivo: File) {
    setMensagem('');
    if (arquivo.size > 200 * 1024 || !['image/png', 'image/jpeg'].includes(arquivo.type)) {
      setErro('Use uma imagem PNG ou JPEG de até 200 KB.');
      return;
    }
    const leitor = new FileReader();
    setErro('');
    setLendoLogo(true);
    leitor.onload = () => {
      if (typeof leitor.result === 'string') {
        setLogo(leitor.result);
        setNomeArquivo(arquivo.name);
      }
    };
    leitor.onerror = () => setErro('Não foi possível ler a imagem.');
    leitor.onloadend = () => setLendoLogo(false);
    leitor.readAsDataURL(arquivo);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (salvando || lendoLogo) return;
    setSalvando(true);
    setErro('');
    setMensagem('');
    try {
      const salvo = await api.patch<EmpresaMedicao>('/medicao-prestador/perfil', { responsavelMedicao, creaMedicao: `${ufCrea} ${creaMedicao.trim()}`, logoMedicao });
      setNome(salvo.responsavelMedicao ?? '');
      setCrea((salvo.creaMedicao ?? '').replace(/^[A-Z]{2}\s+/, ''));
      setLogo(salvo.logoMedicao);
      setNomeArquivo('');
      setMensagem('Perfil salvo.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSalvando(false);
    }
  }

  return <form className="perfil-empresa-form" onSubmit={(evento) => void salvar(evento)}>
    <div className="perfil-empresa-grade">
      <section className="equipamento-secao" aria-labelledby="perfil-responsavel">
        <h3 id="perfil-responsavel">Responsável Técnico</h3>
        <label className="field">Nome Completo
          <input required minLength={3} maxLength={160} disabled={salvando} value={responsavelMedicao}
            onChange={(evento) => { setNome(evento.target.value); setMensagem(''); }} />
        </label>
        <label className="field perfil-empresa-crea">Número do CREA
          <input required minLength={3} maxLength={37} disabled={salvando} value={creaMedicao}
            onChange={(evento) => { setCrea(evento.target.value); setMensagem(''); }} />
        </label>
        <label className="field">Estado do CREA (UF)
          <select required disabled={salvando} value={ufCrea} onChange={e=>{setUfCrea(e.target.value);setMensagem('')}} style={{width:180,maxWidth:'100%'}}>
            <option value="">Selecione</option>
            {['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(uf=><option key={uf} value={uf}>{uf}</option>)}
          </select>
        </label>
      </section>
      <section className="equipamento-secao" aria-labelledby="perfil-logo">
        <h3 id="perfil-logo">Logo da Empresa</h3>
        <div className="perfil-empresa-logo-area">
          <div className="perfil-empresa-logo-previa">
            {logoMedicao ? <img src={logoMedicao} alt="Logo da empresa" /> : <span>Sem logo</span>}
          </div>
          <div className="perfil-empresa-logo-controles">
            <input ref={campoLogo} hidden type="file" accept="image/png,image/jpeg" aria-label="Arquivo do logo"
              onChange={(evento) => {
                const arquivo = evento.target.files?.[0];
                evento.target.value = '';
                if (arquivo) lerLogo(arquivo);
              }} />
            <p className="perfil-empresa-ajuda" id="perfil-logo-formatos">PNG ou JPEG até 200 KB.</p>
            {nomeArquivo && <p className="perfil-empresa-arquivo">{nomeArquivo}</p>}
            <div className="actions-row">
              <button className="btn btn-outline" type="button" disabled={lendoLogo || salvando}
                aria-describedby="perfil-logo-formatos" onClick={() => campoLogo.current?.click()}>
                {logoMedicao ? 'Trocar Logo' : 'Selecionar Logo'}
              </button>
              {logoMedicao && <button className="btn btn-outline" type="button" disabled={lendoLogo || salvando}
                onClick={() => { setLogo(null); setNomeArquivo(''); setMensagem(''); setErro(''); }}>Remover Logo</button>}
            </div>
          </div>
        </div>
      </section>
    </div>
    {erro && <p className="error-banner" role="alert">{erro}</p>}
    <div className="perfil-empresa-rodape">
      {mensagem && <span role="status">{mensagem}</span>}
      <button type="submit" className="btn btn-primary" disabled={salvando || lendoLogo}>
        {salvando ? 'Salvando…' : 'Salvar Perfil'}
      </button>
    </div>
  </form>;
}

export function FilaMedicaoPrestador({ chamadoId, osAssinada, refazer = false, inline = false, equipamento = false }: { chamadoId?: string; osAssinada?: boolean; refazer?: boolean; inline?: boolean; equipamento?: boolean }) {
  const { dados, carregando, falha, recarregar } = useCarga(async () => {
    const dados = await api.get<DadosMedicao>(equipamento ? '/medicao-prestador?modalidade=EQUIPAMENTO' : '/medicao-prestador');
    if (refazer && chamadoId && !ultimo) {
      const anterior = dados.medicoes.find(m => (m.chamadosAtivos?.includes(chamadoId!) ?? m.chamados?.some(c => c.id === chamadoId)));
      if (!anterior) throw new Error('A medição anterior deste chamado não foi encontrada.');
      const documento = await api.get<DocumentoMedicao>(`/medicao-prestador/${anterior.id}`);
      const salvo = documento.chamados.find(c => c.id === chamadoId);
      if (!salvo) throw new Error('Chamado não encontrado na medição anterior.');
      dados.chamados = dados.chamados.filter(c => c.id === chamadoId).map(c => ({ ...c, linhas: salvo.linhas.map((l, i) => ({ ...l, id: l.id ?? `anterior-${i}` })), relatorioExecucao: salvo.relatorioExecucao }));
    }
    return dados;
  }, true, 'Não foi possível carregar a medição.');
  const [params] = useSearchParams();
  const novaMedicao = !chamadoId && params.get('nova') === '1';
  const emitidas = !chamadoId && params.get('emitidas') === '1';
  const historicoChamado = emitidas ? params.get('chamado') : null;
  const [selecionados, setSelecionados] = useState<string[]>(() => {
    const id = chamadoId ?? (novaMedicao || emitidas ? null : params.get('chamado'));
    return id ? [id] : [];
  });
  const { usuario } = useAuth();
  const [buscaCodigo, setBuscaCodigo] = useState('');
  const [item, setItem] = useState<ItemSinapi>();
  const [catalogo, setCatalogo] = useState<ItemSinapi[]>([]);
  const [quantidade, setQuantidade] = useState('');
  const [rascunho, setRascunho] = useState<LinhaMedicao[]>();
  const [editando, setEditando] = useState<number>();
  const [buscaAlterada, setBuscaAlterada] = useState(false);
  const regimeMedicao = dados?.chamados.find(chamado => chamado.id === chamadoId)?.regimeMedicao;
  const itensLicitados = regimeMedicao === 'ITENS_LICITADOS';
  useEffect(() => {
    if (!chamadoId || !buscaCodigo.trim() || item || (editando !== undefined && !buscaAlterada)) return;
    let ativo = true;
    const busca = encodeURIComponent(buscaCodigo.trim());
    const id = encodeURIComponent(chamadoId);
    const consulta = itensLicitados
      ? api.get<ItemSinapi[]>(`/medicao-prestador/chamado/${id}/itens-licitados?busca=${busca}`)
      : equipamento
      ? api.get<DadosCatalogoEquipamentos>(`${rotaCatalogoEquipamentos}?chamado=${encodeURIComponent(chamadoId)}&busca=${busca}`).then(dados => dados.itens)
      : api.get<ItemSinapi[]>(`/sinapi?manutencaoId=${id}&busca=${busca}&medicao=1`);
    consulta
      .then((resultado) => { if (ativo) setCatalogo(resultado); })
      .catch(falha => { if (ativo) setErro(falha instanceof Error ? falha.message : 'Não foi possível consultar a tabela de preços.'); });
    return () => { ativo = false; };
  }, [chamadoId, buscaCodigo, item, editando, buscaAlterada, equipamento, itensLicitados, regimeMedicao]);

  const [numeroDigitado, setNumero] = useState<string>();
  const [numeroRecusado, setNumeroRecusado] = useState<string>();
  const [buscaDigitada, setBuscaDigitada] = useState('');
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState<ReactNode>('');
  const [anexando, setAnexando] = useState('');
  const [ultimo, setUltimo] = useState<DocumentoMedicao>();
  const numerosUsados = new Set((dados?.numerosUsados ?? dados?.medicoes.map(medicao => medicao.numero))?.map(numero => numero.trim().toUpperCase()));
  if (numeroRecusado) numerosUsados.add(numeroRecusado);
  let proximo = 1;
  while (numerosUsados.has(String(proximo))) proximo++;
  const numeroSugerido = String(proximo);
  const numero = numeroDigitado ?? numeroSugerido;
  const numeroNormalizado = numero.trim().toUpperCase();
  const numeroEmUso = numerosUsados.has(numeroNormalizado);
  const empresa = dados?.empresa;
  const chamados = dados?.chamados ?? [];
  const numeroBusca = /^(?:MAN[ -]*)?0*(\d+)$/i.exec(busca.trim())?.[1];
  function correspondeChamado(item: ResumoChamado) {
    return numeroBusca ? String(item.numero).includes(numeroBusca)
      : correspondeOpcao([codigoManutencao(item.numero), item.titulo, item.unidade].join(' '), busca);
  }
  const candidatos = chamados.filter((item) => !item.medido && !item.aprovada && (!novaMedicao || item.osExecutada !== false));
  const medicoesPorChamado = new Map<string, { chamado: ResumoChamado; medicoes: ResumoMedicao[] }>();
  for (const medicao of dados?.medicoes ?? []) {
    for (const chamado of medicao.chamados ?? []) {
      const registro = medicoesPorChamado.get(chamado.id);
      if (!registro) medicoesPorChamado.set(chamado.id, { chamado, medicoes: [medicao] });
      else if (registro.medicoes.at(-1)?.id !== medicao.id) registro.medicoes.push(medicao);
    }
  }
  const historico = historicoChamado ? medicoesPorChamado.get(historicoChamado) : undefined;
  const chamadosPorId = new Map(chamados.map((item) => [item.id, item]));
  const pendentes = new Map(candidatos.map((item) => [item.id, item]));
  const chamadosDaLista = new Map<string, ResumoChamado>();
  if (!emitidas) for (const chamado of candidatos) chamadosDaLista.set(chamado.id, chamado);
  if (!novaMedicao) {
    for (const { chamado } of medicoesPorChamado.values()) {
      if (!chamadosDaLista.has(chamado.id) && (emitidas || !chamadosPorId.get(chamado.id)?.aprovada)) chamadosDaLista.set(chamado.id, chamadosPorId.get(chamado.id) ?? chamado);
    }
  }
  const visiveis = [...chamadosDaLista.values()].filter(correspondeChamado);
  const rotaMedicao = equipamento ? '/medicao/prestador?modalidade=EQUIPAMENTO' : '/medicao/prestador';
  function rotaHistorico(id: string) {
    return `${rotaMedicao}${equipamento ? '&' : '?'}emitidas=1&chamado=${encodeURIComponent(id)}`;
  }
  const escolhidos = chamados.filter((chamado) => selecionados.includes(chamado.id) && !chamado.aprovada && (!chamado.medido || refazer) && chamado.osExecutada !== false && (Boolean(chamadoId) || (chamado.osAssinada !== false && chamado.linhas.length > 0)));
  useEffect(() => {
    if (refazer && dados && rascunho === undefined && !ultimo) setRascunho(dados.chamados[0]?.linhas);
  }, [refazer, dados, rascunho, ultimo]);
  const assinaturaPendente = (osAssinada ?? dados?.chamados.find(c => c.id === chamadoId)?.osAssinada) === false;
  const contrato = escolhidos[0]?.contrato;
  const contratoId = escolhidos[0]?.contratoId;
  const periodo = escolhidos[0]?.periodo;
  const usaCronograma = escolhidos.some(chamado => chamado.cronogramaConfigurado);
  const semPeriodo = usaCronograma && (!periodo || escolhidos.some(chamado => chamado.periodo?.id !== periodo.id));
  const linhas = rascunho ?? escolhidos[0]?.linhas ?? [];
  const linhasEscolhidas = rascunho ? escolhidos.map((chamado) => ({ ...chamado, linhas })) : escolhidos;
  const total = linhasEscolhidas.reduce((soma, chamado) => soma + chamado.linhas.reduce((parcial, linha) => parcial + linha.total, 0), 0);
  const qtd = Number(quantidade);
  const quantidadeValida = qtd >= 0.001 && qtd <= 1_000_000 && Number(qtd.toFixed(3)) === qtd;

  function limparItem() {
    setItem(undefined);
    setBuscaCodigo('');
    setCatalogo([]);
    setQuantidade('');
    setEditando(undefined);
    setBuscaAlterada(false);
  }

  function editarLinha(indice: number, linha: LinhaMedicao) {
    limparItem();
    setEditando(indice);
    setBuscaCodigo([linha.codigo, linha.descricao].filter(Boolean).join(' · '));
    setQuantidade(String(linha.quantidade));
    document.getElementById('medicao-quantidade')?.focus();
  }

  async function salvarItem() {
    if (!chamadoId || ocupado || !quantidadeValida) return;
    const atual = editando === undefined ? undefined : linhas[editando];
    if (!item && (!atual || buscaAlterada)) return;
    setOcupado(true);
    setErro('');
    try {
      const linha = item ? {
        ...await api.post<LinhaMedicao>(`/medicao-prestador/chamado/${chamadoId}/precificar`, {
          itemSinapiId: item.id, quantidade: qtd,
        }),
        itemSinapiId: item.id,
      } : { ...atual!, quantidade: qtd, total: Math.round(qtd * atual!.unitario * 100) / 100 };
      setRascunho(editando === undefined ? [...linhas, linha] : linhas.map((anterior, indice) => indice === editando ? linha : anterior));
      if (!equipamento && item && (!item.tabelaPreco || item.tabelaPreco.origem === 'SINAPI')) {
        const prestador = usuario?.prestadorId || usuario?.id;
        if (prestador && contrato) {
          try { salvarMaisUsados(chaveMaisUsados(prestador, contrato), item, true); }
          catch { setMensagem('Item adicionado. Não foi possível salvar o atalho neste navegador.'); }
        }
      }
      limparItem();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o item.');
    } finally {
      setOcupado(false);
    }
  }

  async function finalizar(evento: FormEvent) {
    evento.preventDefault();
    if (ocupado || !escolhidos.length || semPeriodo || (!usaCronograma && (!numeroNormalizado || numeroEmUso))) return;
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      const documento = await api.post<DocumentoMedicao>('/medicao-prestador', {
        ...(periodo ? { periodoId: periodo.id } : { numero: numeroNormalizado }), chamadosIds: escolhidos.map((item) => item.id),
        ...(refazer && { medicaoAnteriorId: dados?.medicoes.find(m => (m.chamadosAtivos?.includes(chamadoId!) ?? m.chamados?.some(c => c.id === chamadoId)))?.id }),
        ...(rascunho && { itens: rascunho.map((linha) => linha.itemSinapiId
          ? { itemSinapiId: linha.itemSinapiId, quantidade: linha.quantidade }
          : linha.id?.startsWith('anterior-') ? { linhaAnteriorIndice: Number(linha.id.slice(9)), quantidade: linha.quantidade } : { linhaRelatorioId: linha.id, quantidade: linha.quantidade }) }),
      });
      setUltimo(documento);
      setSelecionados([]);
      setNumero(undefined);
      setNumeroRecusado(undefined);
      setRascunho(undefined);
      recarregar();
      const chamado = documento.chamados.length === 1 ? documento.chamados[0] : null;
      setMensagem(<>Medição {documento.numero} salva{documento.emissao && ` · Emissão ${documento.emissao}`}{chamado && <> · <NumeroChamado codigo={codigoManutencao(chamado.numero)} para={`/manutencoes/${chamado.id}`} /></>}.</>);
      await baixarMedicao(documento, 'ambos');
    } catch (falha) {
      const mensagem = falha instanceof Error ? falha.message : 'Não foi possível concluir a emissão.';
      if (mensagem === 'Este número de medição já foi usado pela empresa.') {
        setNumero(numero);
        setNumeroRecusado(numeroNormalizado);
        recarregar();
      } else {
        setErro(mensagem);
      }
    } finally {
      setOcupado(false);
    }
  }

  async function baixar(id: string | undefined, formato: 'pdf' | 'csv') {
    setErro('');
    try {
      const documento = id ? await api.get<DocumentoMedicao>(`/medicao-prestador/${id}`) : ultimo;
      if (documento) await baixarMedicao(documento, formato);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o arquivo.');
    }
  }

  async function anexarPdf(id: string, arquivo: File) {
    setErro('');
    if (arquivo.size > 8 * 1024 * 1024) { setErro('O PDF deve ter até 8 MB.'); return; }
    setAnexando(id);
    try {
      const corpo = new FormData();
      corpo.append('arquivo', arquivo);
      await api.post(`/medicao-prestador/${id}/pdf-assinado`, corpo);
      recarregar();
      setMensagem('PDF anexado à medição.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível anexar o PDF.');
    } finally {
      setAnexando('');
    }
  }

  async function baixarPdfAnexado(item: ResumoMedicao) {
    setErro('');
    try {
      const url = await baixarArquivoProtegido(`/medicao-prestador/${item.id}/pdf-assinado`);
      const link = document.createElement('a');
      link.href = url;
      link.download = `medicao-${item.numero.replace(/[^\p{L}\p{N}_.-]/gu, '-')}${item.periodo ? `-${item.periodo.competencia}-emissao-${item.emissao}` : ''}-assinada.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o PDF anexado.');
    }
  }

  return <section className={`gestao-page ${!chamadoId ? 'medicao-prestador-pagina' : ''}`} aria-labelledby="medicao-prestador">
    {!chamadoId && <header className="page-header">
      <div><h2 id="medicao-prestador">{historicoChamado ? 'Histórico de Medições do Chamado' : equipamento ? 'Medição de Equipamentos' : 'Medição do Prestador'}</h2>{historico && <><NumeroChamado codigo={codigoManutencao(historico.chamado.numero)} /><p>{[historico.chamado.titulo, historico.chamado.unidade].filter(Boolean).join(' · ')}</p></>}</div>
      {!historicoChamado && <div className="actions-row">
        {equipamento && <Link className="btn btn-outline" to="/medicao/prestador?modalidade=EQUIPAMENTO&catalogo=1">Catálogo de Peças</Link>}
        {!equipamento && <Link className="btn btn-outline" to="/medicao/prestador?codigosSinapi=1">Cadastrar Códigos SINAPI Mais Usados</Link>}
        <Link className="btn btn-outline" to={`${rotaMedicao}${emitidas ? '' : `${equipamento ? '&' : '?'}emitidas=1`}`}>{emitidas ? 'Voltar à Fila' : 'Histórico de Medições'}</Link>
      </div>}
      {historicoChamado && <div className="actions-row">
        <Link className="btn btn-outline" to={rotaMedicao}>Voltar à Medição</Link>
        {historico && <Link className="btn btn-outline" to={`/manutencoes/${historicoChamado}`}>Abrir Chamado</Link>}
      </div>}
    </header>}
    {refazer && !inline && <header className="page-header"><div><h2 id="medicao-prestador">Refazer Medição</h2>{dados?.chamados[0] && <><NumeroChamado codigo={codigoManutencao(dados.chamados[0].numero)} para={`/manutencoes/${dados.chamados[0].id}`} /><p>{dados.chamados[0].titulo} · {dados.chamados[0].unidade}</p></>}</div><Link className="btn btn-outline" to={`/manutencoes/${chamadoId}`}>Voltar ao Chamado</Link></header>}
    {params.get('preparar') && <header className="page-header"><div><h2 id="medicao-prestador">Medição do Serviço</h2>{dados?.chamados.find(c => c.id === chamadoId) && <NumeroChamado codigo={codigoManutencao(dados.chamados.find(c => c.id === chamadoId)!.numero)} para={`/manutencoes/${chamadoId}`} />}</div><Link className="btn btn-outline" to={`/manutencoes/${chamadoId}`}>Abrir Chamado e Documentos</Link></header>}
    {params.get('executado') && dados?.chamados.some(c => c.id === params.get('executado') && c.osExecutada) && <p role="status">Execução registrada. O chamado já está na fila de medição.</p>}
    {carregando && <p role="status">Carregando medições…</p>}
    {falha && <p role="alert">{falha}</p>}
    {erro && <p role="alert">{erro}</p>}
    {mensagem && <p role="status">{mensagem}</p>}
    {ultimo && <div className="actions-row">
      <button type="button" className="btn btn-outline" onClick={() => void baixar(undefined, 'pdf')}>Baixar PDF</button>
      <button type="button" className="btn btn-outline" onClick={() => void baixar(undefined, 'csv')}>Baixar CSV</button>
    </div>}
    {!chamadoId && !novaMedicao && !emitidas && dados && params.has('chamado') && !chamados.some((item) => item.id === params.get('chamado') && !item.medido &&
      item.osExecutada !== false && item.osAssinada !== false && item.linhas.length > 0) && <p role="status">O chamado selecionado já foi medido ou está indisponível para medição.</p>}
    {chamadoId && dados && !escolhidos.length && !ultimo && <p role="status">Chamado indisponível para medição ou já medido.</p>}
    {!chamadoId && !historicoChamado && dados && <section className="equipamento-secao" aria-labelledby="medicao-executados">
      <h3 id="medicao-executados">{novaMedicao ? 'Escolher Chamado' : emitidas ? 'Chamados com Medição Emitida' : 'Buscar Chamados'}</h3>
      <form className="medicao-busca-numero" role="search" onSubmit={(evento) => {
        evento.preventDefault();
        setBusca(buscaDigitada.trim());
      }}>
        <label className="field">Buscar Chamado
          <input type="search" autoFocus={novaMedicao || emitidas} placeholder="Número, título ou unidade" value={buscaDigitada} onChange={(evento) => {
            setBuscaDigitada(evento.target.value);
            if (!evento.target.value.trim()) setBusca('');
          }} />
        </label>
        <button type="submit" className="btn btn-primary">Buscar</button>
      </form>
      {!visiveis.length ? <p role="status">{busca ? 'Nenhum chamado corresponde à busca.'
        : emitidas ? 'Nenhum chamado com medição emitida.' : 'Nenhum chamado disponível.'}</p> :
        <div className="medicao-prestador-tabela"><table>
          <thead><tr>{['Chamado', 'Unidade', 'Contrato', 'Ações'].map((texto) => <th key={texto} scope="col">{texto}</th>)}</tr></thead>
          <tbody>{visiveis.map((chamado) => {
            const item = emitidas ? undefined : pendentes.get(chamado.id);
            const incluido = selecionados.includes(chamado.id);
            const temHistorico = medicoesPorChamado.has(chamado.id);
            return <tr key={chamado.id}>
              <td><NumeroChamado codigo={codigoManutencao(chamado.numero)}
                para={item && equipamento ? `/manutencoes/${item.id}#medicao-prestador-chamado` : item && item.osExecutada !== false ? `${rotaMedicao}?preparar=${encodeURIComponent(item.id)}`
                  : temHistorico && !novaMedicao ? rotaHistorico(chamado.id) : `/manutencoes/${chamado.id}`} />
                {chamado.titulo && ` · ${chamado.titulo}`}</td>
              <td>{chamado.unidade}</td><td>{chamadosPorId.get(chamado.id)?.contrato || '—'}
                {item?.periodo && !incluido && <small className="medicao-competencia-linha">Medição nº {item.periodo.numero} · {mesMedicao(item.periodo.competencia)}</small>}
              </td>
              <td><div className="actions-row">
                {temHistorico && !novaMedicao && <Link className="btn btn-outline" to={rotaHistorico(chamado.id)}>
                  Ver Histórico
                </Link>}
                {item && (equipamento ? <Link className="btn btn-outline" to={`/manutencoes/${item.id}#medicao-prestador-chamado`}>Abrir Chamado</Link> : novaMedicao ? <Link className="btn btn-outline" to={`/manutencoes/${item.id}`}>Abrir Chamado</Link> : item.osExecutada === false ? <span>Sem execução registrada na OS</span> : item.osAssinada === false || !item.linhas.length ? <div><Link className="btn btn-primary" to={`/medicao/prestador?preparar=${encodeURIComponent(item.id)}`}>Preparar Medição</Link>{item.osAssinada === false && <small> OS assinada pendente</small>}</div> : item.linhas.length ? <button type="button" className={`btn ${incluido || escolhidos.length ? 'btn-outline' : 'btn-primary'}`}
                onClick={() => setSelecionados((atuais) => incluido ? atuais.filter((id) => id !== item.id) : [...atuais, item.id])}
                disabled={ocupado || (!incluido && (Boolean(contrato && (contrato !== item.contrato || periodo?.id !== item.periodo?.id)) || escolhidos.length >= 50))}>
                {incluido ? 'Remover da Medição' : escolhidos.length ? 'Incluir na Medição' : 'Iniciar Medição'}
              </button> : <span>Sem itens executados</span>)}</div></td>
            </tr>;
          })}</tbody>
        </table></div>}
    </section>}
    {!!escolhidos.length && <form className="equipamento-secao" onSubmit={(evento) => void finalizar(evento)}>
      <h3 id={chamadoId && !refazer && !params.has('preparar') ? 'medicao-prestador' : undefined}>Medição em Preparação</h3>
      {refazer && <p>Ao finalizar, será emitida uma nova versão para este chamado. A medição anterior e seus arquivos permanecerão disponíveis.</p>}
      {chamadoId && assinaturaPendente && <p>A OS assinada é necessária para finalizar a medição.</p>}
      {empresa && (!empresa.responsavelMedicao || !empresa.creaMedicao) &&
        <p>Para emitir a medição, cadastre o responsável técnico e o CREA em <Link to="/perfil-empresa">Perfil da Empresa</Link>.</p>}
      <fieldset className="medicao-prestador-campos" disabled={ocupado}>
        {usaCronograma ? (
          periodo && !semPeriodo ? <div className="medicao-referencia-contrato">
            <strong>Medição nº {periodo.numero} · {mesMedicao(periodo.competencia)}</strong>
            <span>Período do contrato {contrato} · {intervaloMedicao(periodo)}</span>
          </div> : <p role="alert">A data de execução está fora do cronograma do contrato. Solicite ao setor a inclusão do período para emitir a medição.</p>
        ) : <>
        <label className="field medicao-numero">Número da Medição
          <input autoFocus required maxLength={40} value={numero} aria-invalid={numeroEmUso || undefined}
            aria-describedby={numeroEmUso ? 'medicao-numero-em-uso' : undefined} onChange={(evento) => setNumero(evento.target.value)} />
        </label>
        {numeroEmUso && <div className="actions-row medicao-numero-conflito">
          <span id="medicao-numero-em-uso" role="alert">O número {numeroNormalizado} já foi usado pela empresa.</span>
          <button type="button" className="btn btn-outline" onClick={() => setNumero(numeroSugerido)}>Usar Nº {numeroSugerido}</button>
        </div>}
        </>}
        {chamadoId && itensLicitados && <p>Contrato {contrato} · Itens licitados com preço vigente na data da execução.</p>}
        {chamadoId && equipamento && !itensLicitados && <p>Contrato {contrato} · <Link to="/medicao/prestador?modalidade=EQUIPAMENTO&catalogo=1" target="_blank" rel="noopener">Abrir Catálogo de Peças</Link></p>}
        {chamadoId && !equipamento && regimeMedicao === 'ORCAMENTOS' && <p>Contrato {contrato} · Orçamentos aprovados.</p>}
        {chamadoId && !equipamento && !itensLicitados && regimeMedicao !== 'ORCAMENTOS' && <section className="medicao-regra-contrato"><h3>{regimeMedicao === 'SINAPI_SC_ANUAL' ? 'SINAPI de Santa Catarina · Referência Anual' : 'Regra do Contrato para SINAPI'}</h3>
          <p>{escolhidos[0]?.regraSinapi === 'COMPOSICOES' ? 'Somente Composições' : escolhidos[0]?.regraSinapi === 'ITENS_SEPARADOS' ? 'Somente Itens Separados' : 'Conferir a cláusula do contrato: composição ou itens separados conforme o serviço contratado.'}</p>
          {escolhidos[0]?.orientacaoSinapi && <p>{escolhidos[0].orientacaoSinapi}</p>}
          <p><strong>Instrução:</strong> Confira a regra do contrato antes de medir. Não duplique materiais ou mão de obra já incluídos na composição.</p>
        </section>}
        {chamadoId && <div className="lancar-itens-form medicao-item-form">
          <div className="field medicao-item-busca">
            <label htmlFor="medicao-codigo">Código ou Descrição</label>
            <SelecaoItem id="medicao-codigo" texto={buscaCodigo} itens={catalogo}
              onTexto={(texto) => { setBuscaCodigo(texto); setItem(undefined); setCatalogo([]); setBuscaAlterada(true); }}
              onEscolher={(selecionado) => { setItem(selecionado); setBuscaCodigo(rotuloSinapi(selecionado)); }} />
          </div>
          <label className="field medicao-item-quantidade">Quantidade
            <input id="medicao-quantidade" type="number" step="0.001" min="0.001" max="1000000" value={quantidade} onChange={(evento) => setQuantidade(evento.target.value)} />
          </label>
          <div className="actions-row">
            <button type="button" className="btn btn-outline"
              disabled={!quantidadeValida || (!item && (editando === undefined || buscaAlterada)) || (editando === undefined && linhas.length >= 200)}
              onClick={() => void salvarItem()}>{editando === undefined ? 'Adicionar Item' : 'Salvar Item'}</button>
            {editando !== undefined && <button type="button" className="btn btn-outline" onClick={limparItem}>Cancelar Edição</button>}
          </div>
        </div>}
        {chamadoId && !equipamento && !itensLicitados && regimeMedicao !== 'ORCAMENTOS' && contratoId && contrato && <SinapiMaisUsados chamadoId={chamadoId}
          contratoId={contratoId} contrato={contrato} item={item} selecionar={selecionado => {
            setItem(selecionado);
            setBuscaCodigo(rotuloSinapi(selecionado));
            setBuscaAlterada(true);
            document.getElementById('medicao-quantidade')?.focus();
          }} />}
        <div className="medicao-prestador-tabela"><table>
          <thead><tr>{[...(chamadoId ? [] : ['Chamado', 'Localização']), 'Origem', 'Código', 'Qtd.', 'Descrição', 'Valor de Tabela', 'Valor Aplicado', 'Total'].map((texto) => <th key={texto} scope="col">{texto}</th>)}</tr></thead>
          <tbody>{linhasEscolhidas.flatMap((item) => item.linhas.map((linha, i) => <tr key={`${item.id}-${i}`}>
            {!chamadoId && <><td><NumeroChamado codigo={codigoManutencao(item.numero)} para={`/manutencoes/${item.id}`} /></td><td>{item.unidade}{item.local && ` · ${item.local}`}</td></>}
            <td>{origemMedicao(linha.origem) || '—'}</td><td>{linha.codigo || '—'}</td>
            <td>{linha.quantidade.toLocaleString('pt-BR')} {linha.unidade}</td><td>{linha.descricao}</td>
            <td>{reais(linha.precoBase)}</td><td>{reais(linha.unitario)}</td><td>{reais(linha.total)}
              {chamadoId && <span className="medicao-acoes-item">
                <button className="btn btn-outline" type="button" title="Editar item" aria-label={`Editar item ${i + 1}`}
                  onClick={() => editarLinha(i, linha)}><IconeEditar /></button>
                <button className="btn btn-outline" type="button" title="Remover item" aria-label={`Remover item ${i + 1}`}
                  onClick={() => { setRascunho(linhas.filter((_, indice) => indice !== i)); limparItem(); }}><IconeFechar /></button>
              </span>}
            </td>
          </tr>))}</tbody>
          <tfoot><tr><th scope="row" colSpan={chamadoId ? 6 : 8}>Total da Medição</th><td>{reais(total)}</td></tr></tfoot>
        </table></div>
        <button type="submit" className="btn btn-primary" disabled={semPeriodo || (!usaCronograma && (!numeroNormalizado || numeroEmUso)) || Boolean(item) || editando !== undefined || (chamadoId ? assinaturaPendente : escolhidos.some((item) => item.osAssinada === false)) || linhasEscolhidas.some((item) => !item.linhas.length) || escolhidos.length > 50 || !empresa?.responsavelMedicao || !empresa.creaMedicao}>
          {ocupado ? 'Finalizando…' : 'Finalizar e Baixar PDF e CSV'}
        </button>
      </fieldset>
    </form>}
    {historicoChamado && dados && <section className="equipamento-secao" aria-labelledby="medicao-resultados">
      <div className="medicao-lista-cabecalho"><h3 id="medicao-resultados">Emissões deste Chamado</h3>
        {historico && <span className="cadastro-sub">{historico.medicoes.length} {historico.medicoes.length === 1 ? 'medição' : 'medições'}</span>}
      </div>
      {!historico && <p role="status">Nenhuma medição emitida para este chamado.</p>}
      {historico && <ul className="medicao-prestador-resultados">{historico.medicoes.map((item) => {
        const anterior = item.chamadosAtivos !== undefined && !item.chamadosAtivos.includes(historicoChamado);
        const emLote = (item.chamados?.length ?? 0) > 1;
        return <li key={item.id} className="medicao-emitida">
          <div className="medicao-emitida-cabecalho"><div className="medicao-emitida-identificacao">
            <div className="medicao-emitida-titulo"><strong>Medição {item.numero}</strong><span className="medicao-assinatura-status">{anterior ? 'Emissão anterior' : item.temPdfAssinado ? 'PDF assinado anexado' : 'PDF assinado pendente'}</span></div>
            <p className="cadastro-sub">Emitida em {formatarData(item.emitidaEm)}{item.periodo && ` · Competência ${mesMedicao(item.periodo.competencia)} · Emissão ${item.emissao}`}{emLote && ` · Arquivos do lote com ${item.chamados?.length} chamados`}</p>
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn-outline" onClick={() => void baixar(item.id, 'pdf')}>PDF</button>
            <button type="button" className="btn btn-outline" onClick={() => void baixar(item.id, 'csv')}>CSV</button>
            {item.temPdfAssinado && <button type="button" className="btn btn-outline" onClick={() => void baixarPdfAnexado(item)}>Baixar PDF Anexado</button>}
          </div>
          </div>
          {!item.temPdfAssinado && !anterior && <div className="medicao-envio-assinado">
            <label className="field">
              <strong>{anexando === item.id ? 'Anexando…' : 'Anexar PDF assinado da medição'}</strong>
              <input type="file" accept="application/pdf,.pdf" aria-label={`Anexar PDF assinado da medição ${item.numero}`}
                disabled={Boolean(anexando)} onChange={(evento) => {
                  const arquivo = evento.target.files?.[0];
                  evento.target.value = '';
                  if (arquivo) void anexarPdf(item.id, arquivo);
                }} />
            </label>
            <small>Selecione o PDF assinado para enviar à conferência do setor.</small>
          </div>}
          <MedicaoEmitidaDetalhes id={item.id} numero={item.numero} chamadoId={historicoChamado} />
      </li>;
      })}</ul>}
    </section>}
  </section>;
}
