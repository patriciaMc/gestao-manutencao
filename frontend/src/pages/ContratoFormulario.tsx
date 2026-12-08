import { comModalidadeContratual, modalidadeContratual } from '../utils/contratosNavegacao';
import { CronogramaDeMedicao } from '../components/CronogramaDeMedicao';
import { ContratoConsultaPrestador } from './ContratoConsultaPrestador';
import './ContratoCadastro.css';
import { acoesContrato } from './configuracoes/fluxoPrestador';
import { pode, podeConsultarMedicao } from '../utils/permissoes';
import { CSSProperties, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useMensagemTemporaria } from '../hooks/useMensagemTemporaria';
import type { Categoria, Contrato, PrestadorServico, ServicoContrato } from '../types';
import { ROTULO_STATUS_CONTRATO } from '../utils/cadastros';
import { formatarMoeda } from '../utils/format';
import { semAlteracoes } from '../utils/form';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { IconeFechar } from '../components/icons';

interface ItemForm {
  id?: string;
  tipoEquipamentoId?: string;
  nomeTipo?: string;
  preventiva?: boolean;
  corretiva?: boolean;
  forneceMateriais?: boolean;
  servicoId: string;
  manual?: boolean;
  somenteCobertura?: boolean;
  herdadaDoPrestador?: boolean;
  nomeServicoManual?: string;
  categoriaManual?: string;
  tipoEquipamentoManual?: string;
  valor: string;
  descontoPercentual: string;
  // Só para itens já gravados: valor menos o já comprometido pelas manutenções
  saldo?: number | null;
  modalidade?: 'CIVIL' | 'EQUIPAMENTO' | '';
  categoriaId?: string;
  nomeCategoria?: string;
}

const ESCOPO_SERVICOS = [
  ['CORRETIVA', 'Manutenção corretiva'],
  ['PREVENTIVA', 'Manutenção preventiva'],
  ['INSUMOS', 'Fornecimento de insumos'],
  ['PECAS', 'Fornecimento de peças'],
  ['MAO_DE_OBRA', 'Fornecimento de mão de obra'],
];
const ITEM_VAZIO: ItemForm = { servicoId: '', manual: true, valor: '', descontoPercentual: '0' };

const VAZIO = {
  numero: '',
  prestadorId: '',
  objeto: '',
  regraSinapi: 'CONFORME_CONTRATO',
  orientacaoSinapi: '',
  escopoServicos: [] as string[],
  processoSei: '',
  vigenciaInicio: '',
  vigenciaFim: '',
  status: 'ATIVO',
  ativo: true,
  saldoGlobal: false,
  valorGlobal: '',
  itens: [{ ...ITEM_VAZIO }] as ItemForm[],
};

type CategoriaDoPrestador = { id: string; modalidade: 'CIVIL' | 'EQUIPAMENTO' };

function itemPreenchido(item: ItemForm) {
  return Boolean(item.id || item.categoriaId || item.categoriaManual || item.servicoId || item.nomeServicoManual || item.valor);
}

function aproveitarCategorias(form: typeof VAZIO, categorias: CategoriaDoPrestador[], modalidade?: ItemForm['modalidade']) {
  const existentes = form.itens.filter(itemPreenchido);
  const novas = categorias
    .filter((categoria) => (!modalidade || categoria.modalidade === modalidade) &&
      !existentes.some((item) => item.modalidade === categoria.modalidade && item.categoriaId === categoria.id && !item.tipoEquipamentoId))
    .map((categoria) => ({
      ...ITEM_VAZIO, manual: false, somenteCobertura: true, herdadaDoPrestador: true,
      modalidade: categoria.modalidade, categoriaId: categoria.id,
      preventiva: form.escopoServicos.includes('PREVENTIVA'),
      corretiva: !form.escopoServicos.length || form.escopoServicos.includes('CORRETIVA'),
      forneceMateriais: form.escopoServicos.includes('INSUMOS') || form.escopoServicos.includes('PECAS'),
    }));
  return novas.length ? { ...form, itens: [...existentes, ...novas] } : form;
}

// Soma em centavos, igual ao servidor, para o total mostrado ser o que será gravado.
function somarValores(itens: ItemForm[]) {
  return itens.reduce((total, i) => total + Math.round((Number(i.valor) || 0) * 100), 0) / 100;
}

// Cadastro e edição de contrato em página própria (mesmo padrão dos demais cadastros).
export function ContratoFormulario() {
  const { id } = useParams();
  const editando = Boolean(id);
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const parametros = new URLSearchParams(location.search);
  const prestadorInicial = editando ? '' : parametros.get('prestadorId') ?? '';
  const modalidadeContexto = modalidadeContratual(parametros.get('modalidade'));
  const modalidade: ItemForm['modalidade'] = editando ? undefined : modalidadeContexto ?? undefined;
  const precos = modalidade === 'CIVIL' ? parametros.get('precos') : null;
  const destino = comModalidadeContratual(prestadorInicial ? `/contratos/prestadores/${encodeURIComponent(prestadorInicial)}` : '/contratos', modalidadeContexto);
  // A terceirizada vê o contrato do próprio prestador exatamente como o gestor, com tudo bloqueado
  const podeGerenciar = pode(usuario, 'CONTRATOS_GERENCIAR');
  const somenteLeitura = usuario?.perfil === 'TERCEIRIZADA' || (usuario?.perfil === 'OPERADOR' && !podeGerenciar);
  const permitido =
    pode(usuario, 'CONTRATOS_GERENCIAR', 'CONTRATOS_CONSULTAR') || usuario?.perfil === 'TERCEIRIZADA';
  const podeExcluir = podeGerenciar;
  const [contrato, setContrato] = useState<Contrato | null>(null);
  const [carregando, setCarregando] = useState(editando);
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  useAlertaNativo(erro, () => setErro(null));
  const iniciarPorCategoria = !editando && location.hash === '#ct-categorias';
  const iniciarGlobal = iniciarPorCategoria || (!editando && precos === 'SINAPI');
  const [inicial, setInicial] = useState<typeof VAZIO>(() => ({
    ...VAZIO, prestadorId: prestadorInicial, saldoGlobal: iniciarGlobal,
    itens: [{ ...ITEM_VAZIO, modalidade, ...(iniciarPorCategoria && { manual: false, somenteCobertura: true }) }],
  }));
  const [form, setForm] = useState<typeof VAZIO>(inicial);
  const [prestadores, setPrestadores] = useState<PrestadorServico[]>([]);
  const [servicos, setServicos] = useState<ServicoContrato[] | null>(null);
  const [categorias, setCategorias] = useState<{ CIVIL: Array<{ id: string; nome: string }>; EQUIPAMENTO: Categoria[] } | null>(null);
  const prestadorDoContrato = prestadores.find((p) => p.id === form.prestadorId);
  const prestadorTemCategorias = Boolean(prestadorDoContrato?.categoriasCivisIds?.length ||
    prestadorDoContrato?.categoriasEquipamentosIds?.length);
  const precisaServicos = form.itens.some((item) => !item.manual && !item.somenteCobertura && !item.id);
  const precisaCategorias = form.saldoGlobal || prestadorTemCategorias || form.itens.some((item) => item.modalidade && !item.manual);
  useEffect(() => {
    if (!podeGerenciar || !precisaCategorias || categorias) return;
    let ativo = true;
    Promise.all([api.get<Array<{ id: string; nome: string }>>('/categorias-civis'), api.get<Categoria[]>('/categorias')])
      .then(([CIVIL, EQUIPAMENTO]) => { if (ativo) setCategorias({ CIVIL, EQUIPAMENTO }); })
      .catch(() => { if (ativo) setCatalogosFalha(true); });
    return () => { ativo = false; };
  }, [podeGerenciar, precisaCategorias, categorias]);
  const [catalogosFalha, setCatalogosFalha] = useState(false);

  const [prestadoresFalha, setPrestadoresFalha] = useState(false);
  useEffect(() => {
    if (!podeGerenciar) return;
    let ativo = true;
    api.get<PrestadorServico[]>('/prestadores')
      .then((lista) => { if (ativo) setPrestadores(lista); })
      .catch(() => { if (ativo) setPrestadoresFalha(true); });
    return () => { ativo = false; };
  }, [podeGerenciar]);

  useEffect(() => {
    if (!podeGerenciar || !precisaServicos || servicos) return;
    let ativo = true;
    api.get<ServicoContrato[]>('/servicos-contrato')
      .then((lista) => { if (ativo) setServicos(lista); })
      .catch(() => { if (ativo) setCatalogosFalha(true); });
    return () => { ativo = false; };
  }, [podeGerenciar, precisaServicos, servicos]);

  useEffect(() => {
    if (!permitido || !editando) return;
    let ativo = true;
    api
      .get<Contrato[]>('/contratos')
      .then((lista) => {
        if (!ativo) return;
        const c = lista.find((item) => item.id === id);
        if (!c) {
          setFalha('Contrato não encontrado.');
          return;
        }
        const valores: typeof VAZIO = {
          numero: c.numero,
          prestadorId: c.prestadorId,
          objeto: c.objeto,
          regraSinapi: c.regraSinapi || 'CONFORME_CONTRATO',
          orientacaoSinapi: c.orientacaoSinapi || '',
          escopoServicos: c.escopoServicos ?? [],
          processoSei: c.processoSei ?? '',
          vigenciaInicio: c.vigenciaInicio.slice(0, 10),
          vigenciaFim: c.vigenciaFim.slice(0, 10),
          status: c.status,
          ativo: c.ativo !== false,
          saldoGlobal: c.saldoGlobal === true,
          valorGlobal: c.valorTotal ?? '',
          // Contrato antigo, sem itens, abre sem linhas até que o gestor os informe
          itens: c.itens.map((i) => ({
            id: i.id,
            tipoEquipamentoId: i.tipoEquipamentoId ?? '',
            nomeTipo: i.tipoEquipamento?.nome,
            preventiva: i.preventiva ?? undefined,
            corretiva: i.corretiva ?? undefined,
            forneceMateriais: i.forneceMateriais ?? undefined,
            servicoId: i.servicoId,
            somenteCobertura: i.somenteCobertura,
            manual: !i.somenteCobertura && !i.categoriaCivilId && !i.categoriaEquipamentoId &&
              Boolean(i.servico.escopo && i.servico.escopo !== 'CATALOGO'),
            nomeServicoManual: i.servico.nome,
            categoriaManual: i.categoriaManual ?? '',
            tipoEquipamentoManual: i.tipoEquipamentoManual ?? '',
            valor: String(i.valor),
            descontoPercentual: String(Number(i.descontoPercentual ?? 0)),
            saldo: i.saldo,
            modalidade: i.modalidade ?? '',
            categoriaId: i.categoriaCivilId ?? i.categoriaEquipamentoId ?? '',
            nomeCategoria: i.categoriaCivil?.nome ?? i.categoriaEquipamento?.nome,
          })),
        };
        setContrato(c);
        setInicial(valores);
        setForm(valores);
      })
      .catch(() => {
        if (ativo) setFalha('Não foi possível carregar o contrato. Recarregue a página para tentar novamente.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [permitido, editando, id]);

  useEffect(() => {
    if (!carregando && (!editando || contrato) &&
        ['#ct-itens-titulo', '#ct-categorias'].includes(location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView?.({ block: 'start' });
    }
  }, [carregando, contrato, editando, location.hash]);

  const { saldoGlobal } = form;
  const modalidadesNosItens = [...new Set(form.itens.flatMap((item) => item.modalidade ? [item.modalidade] : []))];
  const modalidadeDoContrato = modalidade || (modalidadesNosItens.length === 1 ? modalidadesNosItens[0] : undefined);
  const temCategoriaDefinida = form.itens.some((item) => item.categoriaId || item.categoriaManual?.trim());
  const categoriasDoPrestador = useMemo(() => [
    ...(prestadorDoContrato?.categoriasCivisIds ?? []).map((id) => ({ id, modalidade: 'CIVIL' as const })),
    ...(prestadorDoContrato?.categoriasEquipamentosIds ?? []).map((id) => ({ id, modalidade: 'EQUIPAMENTO' as const })),
  ].filter(({ id, modalidade }) => categorias?.[modalidade].some((categoria) => categoria.id === id)), [categorias, prestadorDoContrato]);
  const prestadorComCategoriasAplicadas = useRef<string>();
  const coberturaCivilEditada = useRef(false);
  const predialCivilGlobal = saldoGlobal && prestadorDoContrato?.manutencaoPredial === true &&
    (modalidadeDoContrato === 'CIVIL' || (!modalidadeDoContrato && modalidadesNosItens.length === 0));
  const areaGlobal = predialCivilGlobal ? 'CIVIL' : modalidadeDoContrato;
  const categoriasParaValorGlobal = categoriasDoPrestador.filter(({ modalidade }) => !areaGlobal || modalidade === areaGlobal);
  const temCoberturaCivil = form.itens.some((item) => item.modalidade === 'CIVIL' && (item.categoriaId || item.categoriaManual?.trim()));
  const coberturaCivilDisponivel = temCoberturaCivil || categoriasParaValorGlobal.some((categoria) => categoria.modalidade === 'CIVIL');
  const precisaConfigurarCobertura = saldoGlobal && !!form.prestadorId && !editando &&
    !form.itens.some(itemPreenchido) && categoriasParaValorGlobal.length === 0;

  useEffect(() => {
    if (editando || !podeGerenciar || !saldoGlobal || !categoriasDoPrestador.length ||
        prestadorComCategoriasAplicadas.current === form.prestadorId || form.itens.some(itemPreenchido)) return;
    const comCobertura = aproveitarCategorias(form, categoriasDoPrestador, areaGlobal);
    if (comCobertura === form) return;
    prestadorComCategoriasAplicadas.current = form.prestadorId;
    setForm(comCobertura);
  }, [areaGlobal, categoriasDoPrestador, editando, form, podeGerenciar, saldoGlobal]);

  if (!permitido) return <Navigate to="/" replace />;
  if (somenteLeitura && !editando) return <Navigate to="/contratos" replace />;

  // Em leitura, as opções dos selects são só o que o contrato já usa
  const opcoesPrestadores = somenteLeitura && contrato ? [contrato.prestador as PrestadorServico] : prestadores;

  const total = saldoGlobal ? Number(form.valorGlobal) : (
    form.itens.length > 0 ? somarValores(form.itens) : Number(contrato?.valorTotal ?? 0)
  );
  const contratoAntigoSemItens = editando && contrato !== null && contrato.itens.length === 0;

  function editarItem(indice: number, parcial: Partial<ItemForm>) {
    setForm((atual) => ({
      ...atual,
      itens: atual.itens.map((item, j) => (j === indice ? { ...item, ...parcial } : item)),
    }));
  }

  function alterarCategoria(id: string, marcada: boolean, area: CategoriaDoPrestador['modalidade']) {
    coberturaCivilEditada.current = true;
    prestadorComCategoriasAplicadas.current = form.prestadorId;
    setForm((atual) => {
      if (!marcada) {
        return { ...atual, itens: atual.itens.filter((item) =>
          !(item.somenteCobertura && item.modalidade === area && item.categoriaId === id)) };
      }
      const original = inicial.itens.find((item) => item.somenteCobertura && item.modalidade === area && item.categoriaId === id);
      return original
        ? { ...atual, itens: [...atual.itens.filter(itemPreenchido), original] }
        : aproveitarCategorias(atual, [{ id, modalidade: area }]);
    });
  }

  function adicionarItem() {
    setForm((atual) => ({ ...atual, itens: [...atual.itens, { ...ITEM_VAZIO, modalidade: atual.saldoGlobal ? modalidadeDoContrato : modalidade }] }));
  }

  function alterarFormaDoValor(global: boolean) {
    if (!global) {
      prestadorComCategoriasAplicadas.current = undefined;
      coberturaCivilEditada.current = false;
    }
    setForm((atual) => {
      const itens = atual.itens.filter((item) => global || !item.somenteCobertura || item.id).map((item) => {
        if (global && inicial.itens.some((original) => original.id === item.id && original.somenteCobertura)) {
          return { ...item, somenteCobertura: true };
        }
        if (!global && item.somenteCobertura) {
          return { ...item, somenteCobertura: false, valor: item.valor === '0' ? '' : item.valor };
        }
        return item;
      });
      return { ...atual, saldoGlobal: global, itens: itens.length ? itens : [{ ...ITEM_VAZIO, modalidade }] };
    });
  }

  function trocarPrestador(prestadorId: string) {
    coberturaCivilEditada.current = false;
    if (!editando) prestadorComCategoriasAplicadas.current = undefined;
    setForm((atual) => {
      const itens = editando ? atual.itens : atual.itens.filter((item) => !item.herdadaDoPrestador);
      return { ...atual, prestadorId, itens: itens.length ? itens : [{ ...ITEM_VAZIO, modalidade }] };
    });
  }

  function removerItem(indice: number) {
    setForm((atual) => ({ ...atual, itens: atual.itens.filter((_, j) => j !== indice) }));
  }

  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate(destino);
  }

  function concluir() {
    void navigate(destino, { replace: true });
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const etapa = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') || precos;
    const cadastrarPrecos = etapa === 'SINAPI' || etapa === 'ORCAMENTO';
    const dadosContrato = saldoGlobal && !coberturaCivilEditada.current &&
      (!temCategoriaDefinida || (cadastrarPrecos && !temCoberturaCivil))
      ? aproveitarCategorias(form, categoriasDoPrestador, cadastrarPrecos ? 'CIVIL' : areaGlobal)
      : form;
    if (precisaConfigurarCobertura || (saldoGlobal && cadastrarPrecos && !dadosContrato.itens.some((item) => item.modalidade === 'CIVIL' && (item.categoriaId || item.categoriaManual?.trim())))) {
      setErro('Selecione as categorias de atendimento do contrato antes de continuar.');
      return;
    }
    const semMudancas = semAlteracoes(inicial, dadosContrato);
    if (cadastrarPrecos && contrato && semMudancas) {
      void navigate(comModalidadeContratual(`/contratos/${contrato.id}/precos?origem=${etapa}`, modalidadeContexto));
      return;
    }
    setErro(null);
    setEnviando(true);
    const payload = {
      numero: form.numero,
      prestadorId: form.prestadorId,
      objeto: form.objeto,
      regraSinapi: form.regraSinapi,
      orientacaoSinapi: form.orientacaoSinapi.trim() || null,
      escopoServicos: form.escopoServicos,
      ...(form.processoSei.trim() !== inicial.processoSei && { processoSei: form.processoSei.trim() || null }),
      vigenciaInicio: form.vigenciaInicio,
      vigenciaFim: form.vigenciaFim,
      status: form.status,
      ...(saldoGlobal || inicial.saldoGlobal ? { valorGlobal: saldoGlobal ? Number(form.valorGlobal) : null } : {}),
      ...(editando && form.ativo !== inicial.ativo && { ativo: form.ativo }),
      itens: (saldoGlobal
        ? dadosContrato.itens.filter(itemPreenchido).map((item) => item.modalidade &&
          !item.categoriaId && !item.categoriaManual?.trim() ? { ...item, modalidade: '' as const } : item)
        : dadosContrato.itens).map((i) => ({
        ...(i.id && { id: i.id, somenteCobertura: i.somenteCobertura }),
        ...(i.tipoEquipamentoId && { tipoEquipamentoId: i.tipoEquipamentoId }),
        ...(i.modalidade && { preventiva: i.preventiva ?? false, corretiva: i.corretiva ?? true, forneceMateriais: i.forneceMateriais ?? false }),
        ...(i.somenteCobertura ? { somenteCobertura: true, ...(i.id && { servicoId: i.servicoId }) } :
          i.manual && !i.id ? { nomeServicoManual: i.nomeServicoManual?.trim() } : { servicoId: i.servicoId }),
        ...(i.manual && i.modalidade ? {
          categoriaManual: i.categoriaManual?.trim(),
          tipoEquipamentoManual: i.tipoEquipamentoManual?.trim() || null,
        } : {}),
        valor: saldoGlobal ? 0 : Number(i.valor),
        descontoPercentual: i.somenteCobertura ? 0 : Number(i.descontoPercentual) || 0,
        ...((i.modalidade || inicial.itens.some((item) => item.servicoId === i.servicoId && item.modalidade))
          && { modalidade: i.modalidade || null, categoriaId: i.manual ? null : i.categoriaId || null }),
      })),
    };
    if (modalidade && !payload.itens.some((item) => item.modalidade === modalidade)) {
      setErro('Cadastre ao menos uma categoria ou um item da modalidade deste contrato.');
      setEnviando(false);
      return;
    }
    try {
      if (contrato) await api.patch(`/contratos/${contrato.id}`, payload);
      const salvo = contrato ?? await api.post<Contrato>('/contratos', payload);
      if (salvo?.id && cadastrarPrecos && payload.itens.some((item) => item.modalidade === 'CIVIL')) {
        void navigate(comModalidadeContratual(`/contratos/${salvo.id}/precos?origem=${etapa}`, modalidadeContexto), { replace: !contrato });
        return;
      }
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar o contrato.');
      setEnviando(false);
    }
  }

  async function excluir() {
    if (!contrato || enviando) return;
    if (!window.confirm(`Excluir o contrato ${contrato.numero}?`)) return;
    setErro(null);
    setEnviando(true);
    try {
      await api.delete(`/contratos/${contrato.id}`);
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir o contrato.');
      setEnviando(false);
    }
  }

  const bloqueado = carregando || Boolean(falha) || somenteLeitura;
  const temItemCivil = modalidadesNosItens.includes('CIVIL') || (saldoGlobal && (predialCivilGlobal || coberturaCivilDisponivel));
  const permiteSinapi = prestadorDoContrato?.manutencaoPredial !== false;
  const acoesDePrecos = acoesContrato(temItemCivil, permiteSinapi).filter(({ id }) => id === 'SINAPI' || id === 'ORCAMENTO');
  const botoesDePrecos = acoesDePrecos.map(({ id, rotulo }) => (
    <button key={id} type="submit" form="form-contrato" name="etapa" value={id}
      className="btn btn-outline" formNoValidate={Boolean(contrato) && semAlteracoes(inicial, form)}
      disabled={enviando || (saldoGlobal && !coberturaCivilDisponivel)}>{rotulo}</button>
  ));

  if (usuario?.perfil === 'TERCEIRIZADA' && contrato) return <ContratoConsultaPrestador contrato={contrato} voltar={voltar}/>;

  return (
    <section className="gestao-page equipamento-pagina novo-equipamento contrato-pagina" aria-labelledby="contrato-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div className="equipamento-titulo-linha">
          <div>
            <h2 id="contrato-titulo">{editando ? `Contrato ${contrato?.numero ?? ''}`.trim() : modalidade === 'CIVIL' ? 'Novo Contrato Civil' : modalidade === 'EQUIPAMENTO' ? 'Novo Contrato de Equipamentos' : 'Novo Contrato'}</h2>
            {(prestadorDoContrato?.nome ?? contrato?.prestador.nome) &&
              <strong>{prestadorDoContrato?.nome ?? contrato?.prestador.nome}</strong>}
          </div>
        </div>
        <div className="novo-equipamento-acoes">
          {contrato && pode(usuario, 'MONITORAMENTO_CONTRATUAL_EDITAR', 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR') &&
            <Link className="btn btn-outline" to={comModalidadeContratual(`/monitoramento/contratos/${contrato.id}`, modalidadeContexto)}>Monitoramento</Link>}
          {contrato && pode(usuario, 'CONTRATOS_GERENCIAR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_FINANCEIRO_CONSULTAR') && (
            <Link className="btn contrato-financeiro-destaque" to={comModalidadeContratual(`/contratos/${contrato.id}/financeiro`, modalidadeContexto)}>Empenhos e Aditivos</Link>
          )}
          {contrato && podeConsultarMedicao(usuario) && (['CIVIL', 'EQUIPAMENTO'] as const)
            .filter((tipo) => contrato.itens.some((item) => item.modalidade === tipo))
            .map((tipo) => <Link key={tipo} className="btn btn-outline"
              to={`/medicao/${tipo === 'CIVIL' ? 'civil' : 'equipamentos'}?contratoId=${contrato.id}`}>
              {tipo === 'CIVIL' ? 'Medição Civil' : 'Medição de Equipamentos'}
            </Link>)}
          {contrato && pode(usuario, 'CONTRATOS_GERENCIAR') &&
            <Link className="btn btn-outline" to={comModalidadeContratual(`/contratos/${contrato.id}/configuracao-medicao`, modalidadeContexto)}>Configurar Medição</Link>}
          {contrato && <a className="btn btn-outline" href="#cronograma-medicao">Cronograma de medição</a>}
          {editando && podeExcluir && contrato && (
            <button type="button" className="btn btn-outline" disabled={enviando} onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={voltar}>
            {somenteLeitura ? 'Voltar' : 'Cancelar'}
          </button>
          {!somenteLeitura && (
            <button
              type="submit"
              form="form-contrato"
              className="btn btn-primary"
              disabled={enviando || bloqueado || semAlteracoes(inicial, form)}
            >
              {enviando ? 'Salvando…' : 'Salvar'}
            </button>
          )}
        </div>
      </div>

      {carregando && <p className="novo-equipamento-estado" role="status">Carregando…</p>}
      {falha && <div className="error-banner" role="alert">{falha}</div>}

      {podeGerenciar && !bloqueado && (
        <section className="equipamento-secao contrato-atalhos" aria-labelledby="cadastros-contrato">
          <h3 id="cadastros-contrato">Cadastros Vinculados ao Contrato</h3>
          <div className="inventario-lista-acoes prestador-acoes-civil">
            {saldoGlobal ? (
              <a className="btn btn-outline" href={areaGlobal === 'EQUIPAMENTO' && !temCoberturaCivil ? '#ct-categorias' : '#ct-cobertura-civil'}>{areaGlobal === 'EQUIPAMENTO' && !temCoberturaCivil ? 'Valor Global do Contrato' : 'Categorias de Atendimento'}</a>
            ) : <>
              <a className="btn btn-outline" href="#ct-itens-titulo">Cadastrar Itens do Contrato</a>
              <a className="btn btn-outline" href="#ct-categorias">Cadastrar Categorias</a>
            </>}
            {!saldoGlobal && botoesDePrecos}
          </div>
          {temItemCivil && !saldoGlobal && <p>Ao abrir SINAPI ou orçamento, o sistema salva as alterações do contrato.</p>}
        </section>
      )}

      <form id="form-contrato" onSubmit={aoEnviar}>
        <section className="equipamento-secao">
          <h3>Dados do Contrato</h3>
          <div className="novo-equipamento-grade">
            <div className="field">
              <label htmlFor="ct-numero">Número do Contrato</label>
              <input
                id="ct-numero"
                placeholder="Ex.: CONT-2026-001"
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
                disabled={editando || bloqueado}
                required
              />
            </div>
            {usuario?.perfil !== 'TERCEIRIZADA' && <div className="field">
              <label htmlFor="ct-processo-sei">Processo SEI</label>
              <input id="ct-processo-sei" value={form.processoSei} maxLength={80} disabled={bloqueado}
                onChange={(e) => setForm({ ...form, processoSei: e.target.value })} />
            </div>}
            <div className="field">
              <label htmlFor="ct-prestador">Prestador de Serviço</label>
              <select
                id="ct-prestador"
                value={form.prestadorId}
                onChange={(e) => trocarPrestador(e.target.value)}
                disabled={bloqueado || Boolean(prestadorInicial)}
                required
              >
                <option value="">Selecione...</option>
                {opcoesPrestadores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ct-status">Status</label>
              <select
                id="ct-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                disabled={bloqueado}
              >
                {Object.entries(ROTULO_STATUS_CONTRATO).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </div>
            {editando && <label className="checkbox-linha">
              <input type="checkbox" checked={form.ativo} disabled={bloqueado}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })} /> Contrato Habilitado para Uso
            </label>}
            <div className="field novo-equipamento-largura-total">
              <label htmlFor="ct-objeto">Descrição</label>
              <textarea
                id="ct-objeto"
                rows={2}
                placeholder="Descreva o objeto do contrato..."
                value={form.objeto}
                onChange={(e) => setForm({ ...form, objeto: e.target.value })}
                disabled={bloqueado}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="ct-inicio">Início da Vigência</label>
              <input
                id="ct-inicio"
                type="date"
                value={form.vigenciaInicio}
                onChange={(e) => setForm({ ...form, vigenciaInicio: e.target.value })}
                disabled={bloqueado}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="ct-fim">Término da Vigência</label>
              <input
                id="ct-fim"
                type="date"
                value={form.vigenciaFim}
                onChange={(e) => setForm({ ...form, vigenciaFim: e.target.value })}
                disabled={bloqueado}
                required
              />
            </div>
          </div>
        </section>

        <section className="equipamento-secao" aria-labelledby="ct-objeto-titulo">
          <h3 id="ct-objeto-titulo">Objeto do Contrato</h3>
          <label className="field">Regra SINAPI do Contrato<select disabled={bloqueado} value={form.regraSinapi} onChange={e=>setForm({...form,regraSinapi:e.target.value})}>
            <option value="CONFORME_CONTRATO">Conferir Conforme o Contrato</option><option value="COMPOSICOES">Somente Composições</option><option value="ITENS_SEPARADOS">Somente Itens Separados</option>
          </select></label><label className="field">Cláusula e Orientação para a Medição<textarea disabled={bloqueado} maxLength={2000} value={form.orientacaoSinapi} onChange={e=>setForm({...form,orientacaoSinapi:e.target.value})}/></label>
          <p>Transcreva a regra aplicável do contrato. Não cobre novamente materiais ou mão de obra já incluídos na composição.</p>
          <div className="actions-row">
            {ESCOPO_SERVICOS.map(([id, rotulo]) => <label className="checkbox-linha" key={id}>
              <input type="checkbox" disabled={bloqueado} checked={form.escopoServicos.includes(id)}
                onChange={(e) => setForm({ ...form, escopoServicos: e.target.checked
                  ? [...form.escopoServicos, id] : form.escopoServicos.filter((opcao) => opcao !== id) })} />
              {rotulo}
            </label>)}
          </div>
        </section>

        <section className="equipamento-secao" aria-labelledby="ct-itens-titulo">
          <h3 id="ct-itens-titulo">{saldoGlobal ? 'Valor Global e Referências de Preço' : 'Categorias e Itens do Contrato'}</h3>
          <div id="ct-categorias" className="novo-equipamento-grade">
            <label className="field">Como o Valor Está Definido no Contrato?
              <select value={saldoGlobal ? 'GLOBAL' : 'POR_ITEM'} disabled={bloqueado}
                onChange={(e) => alterarFormaDoValor(e.target.value === 'GLOBAL')}>
                <option value="POR_ITEM">Valor por Item</option>
                <option value="GLOBAL">Valor Global do Contrato</option>
              </select>
            </label>
            {saldoGlobal && <label className="field">Valor Global do Contrato (R$)
              <input type="number" step="0.01" min="0" max="999999999999.99"
                value={form.valorGlobal} onChange={(e) => setForm({ ...form, valorGlobal: e.target.value })}
                disabled={bloqueado} required />
            </label>}
          </div>
          {saldoGlobal && !predialCivilGlobal && !modalidade && modalidadesNosItens.length <= 1 && !temCategoriaDefinida &&
            <label className="field">Área do Contrato
              <select value={modalidadeDoContrato ?? ''} disabled={bloqueado}
                onChange={(e) => {
                  const area = e.target.value as ItemForm['modalidade'];
                  setForm({ ...form, itens: form.itens.map((item) => ({ ...item, modalidade: area })) });
                }}>
                <option value="">Selecione a Área</option>
                <option value="CIVIL">Civil</option>
                <option value="EQUIPAMENTO">Equipamentos</option>
              </select>
            </label>}
          {saldoGlobal && (areaGlobal !== 'EQUIPAMENTO' || temCoberturaCivil) && (
            <section id="ct-cobertura-civil" className="precos-bloco" aria-labelledby="ct-cobertura-civil-titulo">
              <h4 id="ct-cobertura-civil-titulo">Categorias de Atendimento Civil</h4>
              <p className="dado-apoio">Selecione as categorias cobertas por este contrato. Todas compartilham o valor global.</p>
              {podeGerenciar && !categorias && !catalogosFalha && <p role="status">Carregando categorias…</p>}
              <details open>
                <summary>{form.itens.filter((item) => item.modalidade === 'CIVIL' && (item.categoriaId || item.categoriaManual)).length} Categorias Vinculadas · Consultar Categorias</summary>
                <div className="prestador-categorias-grade">
                  {(categorias?.CIVIL ?? []).map((categoria) => {
                    const vinculadas = form.itens.filter((item) => item.modalidade === 'CIVIL' && item.categoriaId === categoria.id);
                    return <label key={categoria.id} className="checkbox-linha">
                      <input type="checkbox" checked={vinculadas.length > 0}
                        disabled={bloqueado || vinculadas.some((item) => !item.somenteCobertura)}
                        onChange={(e) => alterarCategoria(categoria.id, e.target.checked, 'CIVIL')} />
                      {categoria.nome}
                    </label>;
                  })}
                  {form.itens.filter((item) => item.modalidade === 'CIVIL' &&
                    (item.categoriaManual || (item.categoriaId && !categorias?.CIVIL.some(({ id }) => id === item.categoriaId))))
                    .map((item) => <span key={item.id ?? item.categoriaId ?? item.categoriaManual}>{item.nomeCategoria ?? item.categoriaManual}</span>)}
                </div>
              </details>
            </section>
          )}
          {saldoGlobal && areaGlobal === 'EQUIPAMENTO' && (
            <section className="precos-bloco" aria-labelledby="ct-cobertura-equipamentos-titulo">
              <h4 id="ct-cobertura-equipamentos-titulo">Categorias de Atendimento de Equipamentos</h4>
              {podeGerenciar && !categorias && !catalogosFalha && <p role="status">Carregando categorias…</p>}
              <div className="prestador-categorias-grade">
                {(categorias?.EQUIPAMENTO ?? []).map((categoria) => {
                  const vinculadas = form.itens.filter((item) => item.modalidade === 'EQUIPAMENTO' && item.categoriaId === categoria.id);
                  return <label key={categoria.id} className="checkbox-linha">
                    <input type="checkbox" checked={vinculadas.length > 0}
                      disabled={bloqueado || vinculadas.some((item) => !item.somenteCobertura)}
                      onChange={(e) => alterarCategoria(categoria.id, e.target.checked, 'EQUIPAMENTO')} />
                    {categoria.nome}
                  </label>;
                })}
              </div>
            </section>
          )}
          {saldoGlobal && podeGerenciar && !bloqueado && temItemCivil &&
            <div className="inventario-lista-acoes">{botoesDePrecos}</div>}
          {form.itens.some((item) => item.herdadaDoPrestador) && <p className="dado-apoio">Categorias preenchidas com o cadastro do prestador.</p>}
          {saldoGlobal && <p>Todos os itens compartilham o saldo do contrato. O valor é lançado uma única vez.</p>}
          {saldoGlobal && contrato?.saldoDisponivelGlobal != null &&
            <p>Saldo global disponível <strong>{formatarMoeda(contrato.saldoDisponivelGlobal)}</strong></p>}
          {!saldoGlobal && inicial.saldoGlobal && (
            <p className="contrato-orientacao">Informe o valor de cada item antes de salvar. O valor global anterior era <strong>{formatarMoeda(Number(inicial.valorGlobal))}</strong>.</p>
          )}
          {precos && !saldoGlobal && <p>Salve ao menos um item Civil para cadastrar os preços.</p>}
          {((catalogosFalha && form.itens.some((item) => !item.manual)) || prestadoresFalha) && (
            <div className="error-banner" role="alert">
              Não foi possível carregar prestadores e serviços. Recarregue a página para tentar novamente.
            </div>
          )}
          {(precisaConfigurarCobertura || (predialCivilGlobal && !coberturaCivilDisponivel)) && (
            <p>Selecione as categorias neste contrato ou revise a cobertura padrão na <Link to={`/contratos/prestadores/${encodeURIComponent(form.prestadorId)}${areaGlobal ? `?modalidade=${areaGlobal}` : ''}`}>Ficha do Prestador</Link>.</p>
          )}
          {!saldoGlobal && <>
          <div
            className="itens-lista"
            style={{ '--colunas': `minmax(0,1fr) ${saldoGlobal ? '' : '140px '}130px ${editando && !saldoGlobal ? '140px ' : ''}34px` } as CSSProperties}
          >
            {form.itens.length > 0 && (
              <div className="itens-cabecalho" aria-hidden>
                <span>Tipo de serviço</span>
                {!saldoGlobal && <span>Valor (R$)</span>}
                <span>Desconto SINAPI (%)</span>
                {editando && !saldoGlobal && <span>Saldo (R$)</span>}
                <span />
              </div>
            )}
            {form.itens.map((item, i) => (
              <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                {!item.id && !item.somenteCobertura && !somenteLeitura && <label className="field" style={{ gridColumn: '1 / -1' }}>Origem dos Dados do Item
                  <select value={item.manual ? 'MANUAL' : 'CATALOGO'} disabled={bloqueado}
                    onChange={(e) => editarItem(i, { manual: e.target.value === 'MANUAL', servicoId: '', nomeServicoManual: '',
                      categoriaId: '', categoriaManual: '', tipoEquipamentoId: '', tipoEquipamentoManual: '' })}>
                    <option value="MANUAL">Preencher Conforme o Contrato</option>
                    <option value="CATALOGO">Usar Cadastros de Configurações</option>
                  </select>
                </label>}
                <div className="itens-celula" data-rotulo="Tipo de serviço">
                  {item.somenteCobertura ? <strong>Cobertura por Categoria</strong> : item.manual ? <input aria-label="Tipo de serviço" placeholder="Nome do serviço no contrato"
                    value={item.nomeServicoManual ?? ''} onChange={(e) => editarItem(i, { nomeServicoManual: e.target.value })}
                    disabled={bloqueado || Boolean(item.id)} required minLength={2} maxLength={160} /> : <select
                    aria-label="Tipo de serviço"
                    value={item.servicoId}
                    onChange={(e) => editarItem(i, { servicoId: e.target.value })}
                    disabled={bloqueado || Boolean(item.id)}
                    required
                  >
                    <option value="">Selecione...</option>
                    {(item.id ? [{ id: item.servicoId, nome: item.nomeServicoManual }] : servicos ?? [])
                      .map((sv) => (
                        <option key={sv.id} value={sv.id}>
                          {sv.nome}
                        </option>
                      ))}
                  </select>}
                </div>
                {!saldoGlobal && <div className="itens-celula" data-rotulo="Valor (R$)">
                  <input
                    aria-label="Valor do item (R$)"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={item.valor}
                    onChange={(e) => editarItem(i, { valor: e.target.value })}
                    disabled={bloqueado}
                    required
                  />
                </div>}
                <div className="itens-celula" data-rotulo="Desconto SINAPI (%)">
                  {item.somenteCobertura ? <span>—</span> : <input
                    aria-label="Desconto sobre a tabela SINAPI (%)"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    inputMode="decimal"
                    value={item.descontoPercentual}
                    onChange={(e) => editarItem(i, { descontoPercentual: e.target.value })}
                    disabled={bloqueado}
                  />}
                </div>
                {editando && !saldoGlobal && (
                  <div className="itens-celula" data-rotulo="Saldo (R$)">
                    <input
                      aria-label="Saldo do item (R$)"
                      value={item.saldo == null ? '—' : formatarMoeda(item.saldo)}
                      readOnly
                      disabled
                    />
                  </div>
                )}
                <div className="itens-celula itens-celula-remover">
                  {!somenteLeitura && (form.itens.length > 1 || contratoAntigoSemItens) ? (
                    <button
                      type="button"
                      className="itens-remover"
                      aria-label={`Remover item ${i + 1}`}
                      title="Remover item"
                      disabled={bloqueado}
                      onClick={() => removerItem(i)}
                    >
                      <IconeFechar />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
                {(!somenteLeitura || item.modalidade) && <div className="actions-row" style={{ gridColumn: '1 / -1', justifyContent: 'flex-start' }}>
                  {!saldoGlobal && <label className="field">Modalidade
                    <select value={item.modalidade ?? ''} required={Boolean(modalidade || prestadorInicial) || item.somenteCobertura} disabled={bloqueado || Boolean(modalidade)}
                      onChange={(e) => editarItem(i, { modalidade: e.target.value as ItemForm['modalidade'], categoriaId: '', categoriaManual: '', nomeCategoria: undefined, tipoEquipamentoId: '', tipoEquipamentoManual: '', nomeTipo: undefined, preventiva: undefined, corretiva: undefined, forneceMateriais: undefined })}>
                      <option value="">Sem Classificação</option>
                      <option value="CIVIL">Civil</option>
                      <option value="EQUIPAMENTO">Equipamentos</option>
                    </select>
                  </label>}
                  {item.modalidade && <label className="field">Categoria do Item
                    {item.manual ? <input value={item.categoriaManual ?? ''} disabled={bloqueado}
                      onChange={(e) => editarItem(i, { categoriaManual: e.target.value })} required minLength={2} maxLength={160} />
                    : <select value={item.categoriaId ?? ''} required disabled={bloqueado}
                      onChange={(e) => editarItem(i, { categoriaId: e.target.value, tipoEquipamentoId: '', nomeTipo: undefined })}>
                      <option value="">Selecione</option>
                      {item.categoriaId && !categorias?.[item.modalidade].some((categoria) => categoria.id === item.categoriaId) &&
                        <option value={item.categoriaId}>{item.nomeCategoria ?? 'Categoria vinculada'}</option>}
                      {categorias?.[item.modalidade].map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}
                    </select>}
                  </label>}
                  {item.modalidade === 'EQUIPAMENTO' && item.manual && <label className="field">Tipo de Equipamento
                    <input value={item.tipoEquipamentoManual ?? ''} disabled={bloqueado}
                      onChange={(e) => editarItem(i, { tipoEquipamentoManual: e.target.value })} minLength={2} maxLength={160} />
                  </label>}
                  {item.modalidade === 'EQUIPAMENTO' && !item.manual && item.categoriaId && <label className="field">Tipo de Equipamento
                    <select value={item.tipoEquipamentoId ?? ''} disabled={bloqueado}
                      onChange={(e) => editarItem(i, { tipoEquipamentoId: e.target.value })}>
                      <option value="">Toda a Categoria</option>
                      {item.tipoEquipamentoId && !categorias?.EQUIPAMENTO.find((c) => c.id === item.categoriaId)?.tipos?.some((t) => t.id === item.tipoEquipamentoId) &&
                        <option value={item.tipoEquipamentoId}>{item.nomeTipo ?? 'Tipo vinculado'}</option>}
                      {categorias?.EQUIPAMENTO.find((c) => c.id === item.categoriaId)?.tipos?.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
                    </select>
                  </label>}
                  {item.modalidade && <fieldset disabled={bloqueado}>
                    <legend>Cobertura do Item</legend>
                    {([['preventiva', 'Preventiva'], ['corretiva', 'Corretiva'],
                      ['forneceMateriais', 'Fornecimento de insumos']] as
                      Array<['preventiva' | 'corretiva' | 'forneceMateriais', string]>).map(([campo, nome]) => (
                      <label key={campo} className="checkbox-linha">
                        <input type="checkbox" checked={item[campo] ?? (campo === 'corretiva')}
                          onChange={(e) => editarItem(i, { preventiva: item.preventiva ?? false, corretiva: item.corretiva ?? true,
                            forneceMateriais: item.forneceMateriais ?? false, [campo]: e.target.checked })} /> {nome}
                      </label>
                    ))}
                  </fieldset>}
                </div>}
              </div>
            ))}
          </div>
          {!somenteLeitura && <div className="inventario-lista-acoes">
            <button type="button" className="btn btn-outline itens-adicionar" disabled={bloqueado} onClick={adicionarItem}>
              + Adicionar Item
            </button>
          </div>}
          </>}
          {!saldoGlobal && !somenteLeitura && <p>Selecione valor global para cadastrar categorias sem valores individuais.</p>}
          <p className="itens-total" role="status" aria-live="polite">
            Valor total do contrato: <span>{formatarMoeda(total)}</span>
          </p>
        </section>
      </form>
      {contrato && <CronogramaDeMedicao key={contrato.id} contratoId={contrato.id} podeEditar={podeGerenciar} />}
    </section>
  );
}
