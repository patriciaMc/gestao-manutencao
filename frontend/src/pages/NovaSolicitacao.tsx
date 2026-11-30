import { pode } from '../utils/permissoes';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useMensagemTemporaria } from '../hooks/useMensagemTemporaria';
import { semAlteracoes } from '../utils/form';
import type { Categoria, ChamadoAberto, Equipamento, Setor, TipoSolicitacao as TipoSolicitacaoValor, Unidade } from '../types';
import { caminhoConversa } from '../utils/conversas';
import { codigoManutencao, ROTULO_ESTADO, ROTULO_TIPO_SOLICITACAO } from '../utils/format';
import { CampoAnexo } from '../components/CampoAnexo';
import { IconeFechar } from '../components/icons';
import { SelectEquipamento, SelectTipoEquipamento } from '../components/SelectItem';
import { ItemAusente } from '../components/ItemAusente';
import { CamposManutencaoCivil, civilIncompleto, type DadosCivil } from '../components/CamposManutencaoCivil';
import { useAlertaNativo } from '../hooks/useAlertaNativo';
import { HistoricoTriagem } from '../components/HistoricoTriagem';
import { useCarga } from '../hooks/useCarga';
import { useCategoriasCivis } from '../hooks/useCategoriasCivis';

const JUSTIFICATIVA_MAX = 500;
const SEM_CATEGORIA = 'sem-categoria';

// Manutenção é mais um tipo na tela, mas vira uma manutenção (MAN-0001), não uma solicitação (SOL-0001)
type TipoNovo = TipoSolicitacaoValor | 'MANUTENCAO' | 'MANUTENCAO_CIVIL';


// Tipos de solicitação disponíveis, com a descrição mostrada sob o seletor.
const CATALOGO_TIPOS: Array<{
  tipo: TipoNovo;
  descricao: string;
}> = [
  { tipo: 'SUBSTITUICAO', descricao: 'Trocar um item com defeito por um novo' },
  { tipo: 'AMPLIACAO', descricao: 'Adquirir um item novo, sem remover outro' },
  { tipo: 'CESSAO_USO', descricao: 'Ceder um item a uma entidade externa' },
  { tipo: 'EMPRESTIMO', descricao: 'Movimentar um item entre unidades da SES' },
  { tipo: 'RECOLHA', descricao: 'Processo para recolha de itens na unidade' },
  { tipo: 'MANUTENCAO', descricao: 'Reparo de um item ou área da unidade pela empresa contratada' },
];

export function NovaSolicitacao() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Vindo do detalhe do equipamento (ou do QR), o item já chega escolhido nos tipos que usam um equipamento existente
  const [params] = useSearchParams();
  const equipamentoInicial = params.get('equipamento') ?? '';
  const naturezaInicial = params.get('natureza');
  const operadorAbreManutencao = (naturezaInicial === 'CIVIL' || naturezaInicial === 'EQUIPAMENTO') && pode(usuario, 'MANUTENCAO_ESCREVER');
  const modulo = params.get('modulo');
  const noPatrimonio = modulo === 'patrimonio';
  const noModuloManutencao = modulo === 'civil' || modulo === 'equipamentos';
  const aberturaCivilDireta = modulo === 'civil' || (params.get('tipo') === 'MANUTENCAO' && naturezaInicial === 'CIVIL');
  const tipoPredefinido = noModuloManutencao || aberturaCivilDireta;
  const dialogoCategorias = useRef<HTMLDialogElement>(null);
  const podeAbrirManutencao = !noPatrimonio && (operadorAbreManutencao || usuario?.perfil === 'UNIDADE');
  const listaDestino = noPatrimonio || noModuloManutencao ? `/solicitacoes?modulo=${modulo}` : '/solicitacoes';
  const [unidadeTriagem, setUnidadeTriagem] = useState('');
  const unidadeManutencao = operadorAbreManutencao ? unidadeTriagem : usuario?.unidadeId;
  // Vindo do inventário ("Abrir manutenção"), o tipo já chega escolhido
  // Manutenção é um só tipo na tela; "civil" ou "patrimonial" se escolhe logo abaixo
  const [tipoBase, setTipo] = useState<TipoNovo | null>(
    (params.get('tipo') === 'MANUTENCAO' || noModuloManutencao) && podeAbrirManutencao ? 'MANUTENCAO' : null,
  );
  const [manutencaoCivil, setManutencaoCivil] = useState(modulo === 'civil' || (modulo !== 'equipamentos' && naturezaInicial === 'CIVIL'));
  const tipo: TipoNovo | null = tipoBase === 'MANUTENCAO' && manutencaoCivil ? 'MANUTENCAO_CIVIL' : tipoBase;
  const consultaPreventiva = usuario?.perfil === 'UNIDADE' && tipo === 'MANUTENCAO_CIVIL';
  const { dados: preventiva, carregando: verificandoPreventiva, falha: falhaPreventiva, recarregar: reverPreventiva } = useCarga(
    () => api.get<{ titulo: string; chamadoPreventiva: { id: string; numero: number } | null } | null>('/programacoes-manutencao/preventiva-ativa'),
    consultaPreventiva, 'Não foi possível consultar a preventiva da unidade.',
  );
  const bloqueioPreventiva = consultaPreventiva && Boolean(preventiva);
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [respostasPorEquipamento, setRespostasPorEquipamento] = useState<Record<string, Record<string, string>>>({});
  const [anexo, setAnexo] = useState<File | null>(null);
  const [fotosCivil, setFotosCivil] = useState<File[]>([]);
  // Setores ativos do cadastro compartilhado com Patrimônio.
  const [setoresDaUnidade, setSetoresDaUnidade] = useState<Setor[]>([]);
  // Tipos de problema cadastrados (com perguntas) e chamados já abertos do tipo escolhido
  const { categorias: categoriasCivis, falha: falhaCategoriasCivis } = useCategoriasCivis(tipo === 'MANUTENCAO_CIVIL');
  const [abertos, setAbertos] = useState<ChamadoAberto[]>([]);
  const [acrescentarEm, setAcrescentarEm] = useState<ChamadoAberto | null>(null);
  // Manutenção de equipamento: o solicitante confirma que o item está mesmo na unidade antes de abrir
  const [itemNaUnidade, setItemNaUnidade] = useState(true);
  const [previewAnexo, setPreviewAnexo] = useState<string | null>(null);
  const [erro, setErro] = useMensagemTemporaria();
  useAlertaNativo(erro, () => setErro(null));
  const inicial = {
    unidadeDestinoId: '',
    tipoEquipamentoId: '',
    quantidade: 1,
    // Ampliação: seleção de múltiplos itens numa única tela — vira uma
    // solicitação por item internamente (feedback do cliente 17/08)
    itensAmpliacao: [{ tipoEquipamentoId: '', quantidade: 1 }],
    // Substituição: mesmo padrão de lista repetível da Ampliação, mas cada
    // linha também escolhe o equipamento existente a ser substituído
    // (feedback do cliente 25/08 — formulário ficou inconsistente com o de
    // Ampliação e não permitia substituir vários equipamentos de uma vez).
    // Justificativa e anexo são por item — cada equipamento pode ter um
    // defeito/motivo diferente (feedback do cliente 25/08).
    itensSubstituicao: [
      {
        equipamentoId: equipamentoInicial,
        tipoEquipamentoId: '',
        quantidade: 1,
        justificativa: '',
        anexo: null as File | null,
        anexoPreview: null as string | null,
      },
    ],
    // Recolha: lista repetível de equipamentos existentes a recolher — sem
    // escolher o galpão de destino, que agora é o Gestor quem define ao
    // aprovar (feedback do cliente 26/08).
    itensRecolha: [{ equipamentoId: equipamentoInicial }],
    // Empréstimo: mesmo padrão de lista repetível da Recolha — a unidade
    // escolhe um ou mais equipamentos próprios para emprestar de uma vez à
    // mesma unidade de destino.
    itensEmprestimo: [{ equipamentoId: equipamentoInicial }],
    // Cessão de Uso: mesmo padrão de lista repetível da Ampliação — o Gestor
    // escolhe um ou mais tipos de equipamento e a quantidade, reservando do
    // estoque de galpão (não escolhe um equipamento específico de uma
    // unidade).
    itensCessao: [{ tipoEquipamentoId: '', numeroPatrimonio: '' }],
    dataRetornoPrevista: '',
    titulo: '',
    justificativa: '',
    entidadeExternaNome: '',
    // Manutenção: o equipamento da própria unidade e o que está acontecendo com ele
    equipamentoManutencaoId: equipamentoInicial,
    buscaTombamento: '',
    categoriaEquipamentoId: '',
    tipoEquipamentoManutencaoId: '',
    setorEquipamentoId: '',
    descricaoProblema: '',
    // Manutenção civil: local e tipo do problema (a descrição é a mesma de cima)
    setorIds: [] as string[],
    localAfetado: '',
    categoriaCivilId: '',
    respostas: {} as DadosCivil['respostas'],
    extras: [] as DadosCivil['extras'],
  };
  const [form, setForm] = useState(inicial);

  useEffect(() => {
    if ((tipo !== 'MANUTENCAO_CIVIL' && tipo !== 'MANUTENCAO') || (operadorAbreManutencao && !unidadeTriagem)) return;
    let ativo = true;
    const rota = operadorAbreManutencao ? `/setores?unidadeId=${encodeURIComponent(unidadeTriagem)}` : '/setores';
    api.get<Setor[]>(rota)
      .then((lista) => { if (ativo) setSetoresDaUnidade(Array.isArray(lista) ? lista.filter((setor) => setor.ativo !== false) : []); })
      .catch(() => { if (ativo) setSetoresDaUnidade([]); });
    return () => { ativo = false; };
  }, [tipo, operadorAbreManutencao, unidadeTriagem]);

  useEffect(() => {
    if (falhaCategoriasCivis) setErro(falhaCategoriasCivis);
  }, [falhaCategoriasCivis, setErro]);

  useEffect(() => {
    setAcrescentarEm(null);
    if (tipo !== 'MANUTENCAO_CIVIL' || !form.categoriaCivilId || (operadorAbreManutencao && !unidadeTriagem)) {
      setAbertos([]);
      return;
    }
    let atual = true;
    const filtros = new URLSearchParams({ categoriaCivilId: form.categoriaCivilId });
    if (operadorAbreManutencao) filtros.set('unidadeId', unidadeTriagem);
    api
      .get<ChamadoAberto[]>(`/manutencoes/civil/abertos?${filtros}`)
      .then((l) => atual && setAbertos(Array.isArray(l) ? l : []))
      .catch(() => atual && setAbertos([])); // é só um aviso: falhar não impede a abertura
    return () => {
      atual = false;
    };
  }, [tipo, form.categoriaCivilId, operadorAbreManutencao, unidadeTriagem]);

  useEffect(() => {
    const falhou = (e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os dados do formulário.');
    api.get<Equipamento[]>('/equipamentos?status=ATIVO').then(setEquipamentos).catch(falhou);
    api.get<Unidade[]>('/unidades').then(setUnidades).catch(falhou);
    api.get<Categoria[]>('/categorias').then(setCategorias).catch(falhou);
  }, []);

  // Sempre volta pra página em que o usuário estava antes; se a tela foi
  // aberta direto (sem histórico de navegação no app), cai na lista.
  function voltar() {
    if (location.key !== 'default') {
      void navigate(-1);
    } else {
      void navigate(listaDestino);
    }
  }

  type ChaveItens =
    | 'itensAmpliacao'
    | 'itensSubstituicao'
    | 'itensRecolha'
    | 'itensEmprestimo'
    | 'itensCessao';

  function editarItem(chave: ChaveItens, indice: number, parcial: Record<string, unknown>) {
    setForm((atual) => ({
      ...atual,
      [chave]: (atual[chave] as Array<Record<string, unknown>>).map((item, j) =>
        j === indice ? { ...item, ...parcial } : item,
      ),
    }) as typeof atual);
  }

  function removerItem(chave: ChaveItens, indice: number) {
    setForm((atual) => ({
      ...atual,
      [chave]: (atual[chave] as unknown[]).filter((_, j) => j !== indice),
    }) as typeof atual);
  }

  function adicionarItem(chave: ChaveItens, vazio: Record<string, unknown>) {
    setForm((atual) => ({ ...atual, [chave]: [...(atual[chave] as unknown[]), vazio] }) as typeof atual);
  }

  // Ids já escolhidos nas outras linhas — não aparecem de novo nas opções.
  function idsEmUso(chave: ChaveItens, campo: string, indice: number) {
    return (form[chave] as Array<Record<string, unknown>>)
      .filter((_, j) => j !== indice)
      .map((item) => String(item[campo] ?? ''))
      .filter(Boolean);
  }

  const botaoRemover = (chave: ChaveItens, indice: number) =>
    form[chave].length > 1 ? (
      <button
        type="button"
        className="itens-remover"
        aria-label={`Remover item ${indice + 1}`}
        title="Remover item"
        onClick={() => removerItem(chave, indice)}
      >
        <IconeFechar />
      </button>
    ) : (
      <span />
    );

  const botaoAdicionar = (chave: ChaveItens, vazio: Record<string, unknown>) => (
    <button type="button" className="btn btn-outline itens-adicionar" onClick={() => adicionarItem(chave, vazio)}>
      + Adicionar item
    </button>
  );

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (!tipo || bloqueioPreventiva || (consultaPreventiva && verificandoPreventiva) || (tipo === 'MANUTENCAO' && !equipamentoSelecionado)) return;
    setErro(null);
    try {
      if (tipo === 'MANUTENCAO_CIVIL') {
        // Envia um problema (descrição e fotos) a um chamado que já existe
        const enviarProblema = (chamadoId: string, descricao: string, fotos: File[]) => {
          const p = new FormData();
          p.append('descricao', descricao.trim());
          fotos.forEach((foto) => p.append('fotos', foto));
          return api.post(`/manutencoes/${chamadoId}/problemas`, p);
        };
        const problemas = [{ descricao: form.descricaoProblema, fotos: fotosCivil }, ...form.extras];
        if (acrescentarEm) {
          for (const p of problemas) await enviarProblema(acrescentarEm.id, p.descricao, p.fotos);
          void navigate(`/manutencoes/${acrescentarEm.id}`);
          return;
        }
        const dados = new FormData();
        const categoria = categoriasCivis.find((item) => item.id === form.categoriaCivilId);
        if (!categoria) return;
        dados.append('titulo', categoria.nome.trim().slice(0, 80).trimEnd());
        dados.append('descricaoProblema', form.descricaoProblema);
        if (setoresDaUnidade.length > 0) form.setorIds.forEach((setorId) => dados.append('setorIds', setorId));
        else dados.append('localAfetado', form.localAfetado.trim());
        dados.append('categoriaCivilId', form.categoriaCivilId);
        if (operadorAbreManutencao) dados.append('unidadeId', unidadeTriagem);
        dados.append('respostas', JSON.stringify(form.respostas));
        fotosCivil.forEach((foto) => dados.append('fotos', foto));
        const criado = await api.post<{ id: string }>('/manutencoes/civil', dados);
        // Os outros problemas vão depois do chamado criado; se algum falhar, o chamado já existe e o usuário é avisado
        try {
          for (const p of form.extras) await enviarProblema(criado.id, p.descricao, p.fotos);
        } catch (falha) {
          window.alert(
            `O chamado foi aberto, mas nem todos os outros problemas foram enviados: ${falha instanceof Error ? falha.message : 'erro'}. Acrescente-os no chamado.`,
          );
          void navigate(`/manutencoes/${criado.id}`);
          return;
        }
        void navigate(listaDestino);
        return;
      }
      if (tipo === 'MANUTENCAO') {
        await api.post('/manutencoes', {
          equipamentoId: equipamentoSelecionado!.id,
          titulo: `${equipamentoSelecionado!.tipoEquipamento.nome} — ${form.descricaoProblema.trim().replace(/\s+/g, ' ')}`.slice(0, 80).trimEnd(),
          descricaoProblema: form.descricaoProblema,
          ...(perguntasEquipamento.length > 0 && {
            respostasEquipamento: perguntasEquipamento.flatMap((pergunta) => {
              const resposta = Object.hasOwn(respostasEquipamento, pergunta) ? respostasEquipamento[pergunta].trim() : undefined;
              return resposta ? [{ pergunta, resposta }] : [];
            }),
          }),
        });
        void navigate(listaDestino);
        return;
      }
      const { ids } = await api.post<{ ids: string[] }>('/solicitacoes', {
        tipo,
        titulo: form.titulo.trim(),
        // Substituição carrega justificativa por item, não aqui (feedback do
        // cliente 25/08) — os demais tipos continuam com uma só, global.
        ...(tipo !== 'SUBSTITUICAO' ? { justificativa: form.justificativa } : {}),
        ...(tipo === 'AMPLIACAO'
          ? {
              itens: form.itensAmpliacao.map((item) => ({
                tipoEquipamentoId: item.tipoEquipamentoId,
                quantidade: Number(item.quantidade),
              })),
            }
          : {}),
        ...(tipo === 'SUBSTITUICAO'
          ? {
              itens: form.itensSubstituicao.map((item) => ({
                equipamentoId: item.equipamentoId,
                tipoEquipamentoId: item.tipoEquipamentoId,
                quantidade: Number(item.quantidade),
                justificativa: item.justificativa,
              })),
            }
          : {}),
        ...(tipo === 'RECOLHA'
          ? {
              itens: form.itensRecolha.map((item) => ({
                equipamentoId: item.equipamentoId,
              })),
            }
          : {}),
        ...(tipo === 'EMPRESTIMO'
          ? {
              unidadeDestinoId: form.unidadeDestinoId,
              dataRetornoPrevista: form.dataRetornoPrevista,
              itens: form.itensEmprestimo.map((item) => ({
                equipamentoId: item.equipamentoId,
              })),
            }
          : {}),
        ...(tipo === 'CESSAO_USO'
          ? {
              entidadeExternaNome: form.entidadeExternaNome,
              // Reserva 1 unidade do estoque de galpão por item — a origem
              // vem do galpão que tinha saldo, não de uma unidade escolhida.
              itens: form.itensCessao.map((item) => ({
                tipoEquipamentoId: item.tipoEquipamentoId,
                numerosPatrimonio: [item.numeroPatrimonio],
              })),
            }
          : {}),
      });
      if (tipo === 'SUBSTITUICAO') {
        // Anexo por item — cada id criado corresponde, na mesma ordem, ao
        // item da lista que o gerou (ver solicitacoes.service.ts)
        await Promise.all(
          form.itensSubstituicao.map((item, i) => {
            if (!item.anexo) return null;
            const dados = new FormData();
            dados.append('anexo', item.anexo);
            return api.post(`/solicitacoes/${ids[i]}/anexo`, dados);
          }),
        );
      } else if (anexo) {
        await Promise.all(
          ids.map((id) => {
            const dados = new FormData();
            dados.append('anexo', anexo);
            return api.post(`/solicitacoes/${id}/anexo`, dados);
          }),
        );
      }
      void navigate(listaDestino);
    } catch (err) {
      if (consultaPreventiva && err instanceof ApiError && err.status === 409) reverPreventiva();
      setErro(err instanceof Error ? err.message : 'Erro');
    }
  }

  const tiposDisponiveis = CATALOGO_TIPOS
    // Cessão de Uso envolve entidade externa à secretaria — só o Gestor
    // de Patrimônio pode abrir.
    .filter((item) => item.tipo !== 'CESSAO_USO' || pode(usuario, 'SOLICITACOES_GERENCIAR'))
    // O operador autorizado pode abrir manutenção para a unidade selecionada.
    .filter((item) => item.tipo !== 'MANUTENCAO' || podeAbrirManutencao)
    .filter((item) => !noModuloManutencao || item.tipo === 'MANUTENCAO');
  // Itens emprestados à unidade aparecem no inventário, mas só a unidade dona abre manutenção
  const equipamentosDaUnidade = equipamentos.filter((eq) => eq.unidade.id === unidadeManutencao);
  const equipamentosDoSetor = equipamentosDaUnidade.filter((eq) => !form.setorEquipamentoId || eq.setor?.id === form.setorEquipamentoId);
  const eManutencao = tipo === 'MANUTENCAO' || tipo === 'MANUTENCAO_CIVIL';
  const codigoCategoria = (item: Equipamento) => item.tipoEquipamento.categoriaId || SEM_CATEGORIA;
  const categoriasDaUnidade = [...new Map(equipamentosDoSetor.map((item) => {
    const id = codigoCategoria(item);
    const nome = item.tipoEquipamento.categoria?.nome ?? categorias.find((categoria) => categoria.id === id)?.nome
      ?? 'Equipamentos sem categoria';
    return [id, nome] as const;
  })).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const explicacoesCategorias = categoriasDaUnidade.map(([id, nome]) => {
    const cadastro = categorias.find((categoria) => categoria.id === id);
    const exemplos = [...new Set(equipamentosDoSetor.filter((item) => codigoCategoria(item) === id)
      .map((item) => item.tipoEquipamento.nome))].slice(0, 3);
    return { id, nome, descricao: cadastro?.descricao?.trim(), exemplos: exemplos.join(', ') };
  });
  const categoriaEscolhida = explicacoesCategorias.find((categoria) => categoria.id === form.categoriaEquipamentoId);
  const [consultaEquipamentos, setConsultaEquipamentos] = useState<{ chave: string; itens?: Equipamento[]; falha?: boolean }>();
  const categoriaId = form.categoriaEquipamentoId;
  const chaveConsulta = tipo === 'MANUTENCAO' && unidadeManutencao && categoriaId ? `${unidadeManutencao}:${categoriaId}` : '';
  useEffect(() => {
    if (!chaveConsulta || !unidadeManutencao) return;
    let ativa = true;
    setConsultaEquipamentos(undefined);
    const filtros = new URLSearchParams({ status: 'ATIVO', unidadeId: unidadeManutencao });
    if (categoriaId !== SEM_CATEGORIA) filtros.set('categoriaId', categoriaId);
    api.get<Equipamento[]>(`/equipamentos?${filtros}`)
      .then((itens) => {
        if (ativa) setConsultaEquipamentos({ chave: chaveConsulta, itens: itens.filter((item) =>
          item.unidade.id === unidadeManutencao && (item.tipoEquipamento.categoriaId || SEM_CATEGORIA) === categoriaId) });
      })
      .catch(() => { if (ativa) setConsultaEquipamentos({ chave: chaveConsulta, falha: true }); });
    return () => { ativa = false; };
  }, [chaveConsulta, unidadeManutencao, categoriaId]);

  const resultadoCategoria = consultaEquipamentos?.chave === chaveConsulta ? consultaEquipamentos : undefined;
  const itemVindoDaFicha = !categoriaId && form.equipamentoManutencaoId === equipamentoInicial
    ? equipamentosDaUnidade.find((item) => item.id === equipamentoInicial) : undefined;
  const equipamentosDaCategoria = (resultadoCategoria?.itens ?? (itemVindoDaFicha ? [itemVindoDaFicha] : []))
    .filter((item) => !form.setorEquipamentoId || item.setor?.id === form.setorEquipamentoId);
  const numeroPatrimonio = form.buscaTombamento.trim();
  const chavePatrimonio = tipo === 'MANUTENCAO' && unidadeManutencao && numeroPatrimonio
    ? JSON.stringify([unidadeManutencao, numeroPatrimonio]) : '';
  const [buscaManual, setBuscaManual] = useState(false);
  const [consultaPatrimonio, setConsultaPatrimonio] = useState<{ chave: string; item?: Equipamento | null; falha?: boolean }>();
  useEffect(() => {
    if (!chavePatrimonio || !unidadeManutencao) return;
    let ativa = true;
    setConsultaPatrimonio(undefined);
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ numero: numeroPatrimonio, unidadeId: unidadeManutencao });
      api.get<Equipamento | null>(`/equipamentos/por-patrimonio?${params}`)
        .then((item) => { if (ativa) setConsultaPatrimonio({ chave: chavePatrimonio, item }); })
        .catch(() => { if (ativa) setConsultaPatrimonio({ chave: chavePatrimonio, falha: true }); });
    }, 250);
    return () => { ativa = false; window.clearTimeout(timer); };
  }, [chavePatrimonio, numeroPatrimonio, unidadeManutencao]);

  const resultadoPatrimonio = consultaPatrimonio?.chave === chavePatrimonio ? consultaPatrimonio : undefined;
  const itemPorPatrimonio = resultadoPatrimonio?.item;
  const equipamentoSelecionado = numeroPatrimonio ? itemPorPatrimonio
    : equipamentosDaCategoria.find((eq) => eq.id === form.equipamentoManutencaoId);
  const categoriaEquipamento = categorias.find((categoria) => categoria.id === equipamentoSelecionado?.tipoEquipamento.categoriaId);
  const perguntasEquipamento = categoriaEquipamento?.perguntasChamado ?? [];
  const idEquipamentoSelecionado = equipamentoSelecionado?.id ?? '';
  const respostasEquipamento = respostasPorEquipamento[idEquipamentoSelecionado] ?? Object.create(null) as Record<string, string>;
  const subtituloEquipamento = equipamentoSelecionado?.tipoEquipamento.grupoChamado === 'PERIFERICO' ? 'Periférico' : 'Equipamento';
  const tiposDaCategoria = [...new Map(equipamentosDaCategoria.map(({ tipoEquipamento }) =>
    [tipoEquipamento.id, tipoEquipamento] as const)).values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const equipamentosParaManutencao = equipamentosDaCategoria.filter((item) => !form.tipoEquipamentoManutencaoId || item.tipoEquipamento.id === form.tipoEquipamentoManutencaoId);
  const filtrarEquipamentos = (filtros: Partial<typeof form>) => {
    setForm((atual) => ({ ...atual, buscaTombamento: '', ...filtros, equipamentoManutencaoId: '' }));
  };
  const categoriaHistorico = tipo === 'MANUTENCAO_CIVIL'
    ? categoriasCivis.find((item) => item.id === form.categoriaCivilId)
    : categorias.find((item) => item.id === equipamentoSelecionado?.tipoEquipamento.categoriaId);
  const unidadeHistorico = unidades.find((item) => item.id === unidadeManutencao)?.nome
    ?? (operadorAbreManutencao ? undefined : usuario?.unidadeNome ?? undefined);
  const paramsHistorico = new URLSearchParams({ tipo: tipo === 'MANUTENCAO_CIVIL' ? 'CIVIL' : 'EQUIPAMENTO' });
  if (unidadeManutencao) paramsHistorico.set('unidadeId', unidadeManutencao);
  if (categoriaHistorico) paramsHistorico.set('categoriaId', categoriaHistorico.id);
  const caminhoHistorico = unidadeManutencao ? `/manutencoes/historico-triagem?${paramsHistorico}` : undefined;
  const manutencaoIncompleta =
    (eManutencao && operadorAbreManutencao && !unidadeTriagem) ||
    (tipo === 'MANUTENCAO' && (!equipamentoSelecionado || form.descricaoProblema.trim().length < 5 || !itemNaUnidade)) ||
    (tipo === 'MANUTENCAO_CIVIL' && civilIncompleto(form, setoresDaUnidade.length > 0, categoriasCivis, acrescentarEm !== null));

  const infoTipo = CATALOGO_TIPOS.find((item) => item.tipo === tipoBase);

  return (
    <section className={`gestao-page equipamento-pagina nova-solicitacao${eManutencao ? ' nova-solicitacao--manutencao' : ''}`} aria-labelledby="nova-solicitacao-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div className="equipamento-titulo-linha">
          <h2 id="nova-solicitacao-titulo">
            {tipo === 'MANUTENCAO_CIVIL' ? 'Abrir chamado civil'
              : tipo === 'MANUTENCAO' ? 'Abrir chamado de equipamentos' : 'Nova solicitação'}
          </h2>
        </div>
        <div className="nova-solicitacao-acoes">
          <button type="button" className="btn btn-outline" onClick={voltar}>
            Cancelar
          </button>
          <button
            type="submit"
            form="form-nova-solicitacao"
            className="btn btn-primary"
            disabled={!tipo || bloqueioPreventiva || (consultaPreventiva && verificandoPreventiva) || (!eManutencao && !form.titulo.trim()) || manutencaoIncompleta || semAlteracoes(inicial, form)}
          >
            Enviar
          </button>
        </div>
      </div>


      {bloqueioPreventiva && preventiva && <div className="error-banner" role="alert">
        <p><strong>Sua unidade está em preventiva civil.</strong> Comunique o que precisa pelo chat do chamado da preventiva.</p>
        {preventiva.chamadoPreventiva && <Link className="btn btn-outline"
          to={caminhoConversa('manutencao', preventiva.chamadoPreventiva.id)}>
          Conversar no chamado {codigoManutencao(preventiva.chamadoPreventiva.numero)}
        </Link>}
      </div>}
      {consultaPreventiva && falhaPreventiva && <p role="status">
        {falhaPreventiva} <button type="button" className="btn btn-outline" onClick={reverPreventiva}>Consultar novamente</button>
      </p>}

      <div className={eManutencao ? 'manutencao-com-historico' : undefined}>
      {eManutencao && <HistoricoTriagem key={caminhoHistorico ?? tipo ?? ''} caminho={caminhoHistorico} unidade={unidadeHistorico} categoria={categoriaHistorico?.nome} />}
      <form id="form-nova-solicitacao" onSubmit={aoEnviar}>
        {(tipo !== 'MANUTENCAO' || !noModuloManutencao || operadorAbreManutencao) && <section className="equipamento-secao">
          <h3>{tipoPredefinido ? 'Dados do chamado' : 'Tipo de solicitação'}</h3>
          {!tipoPredefinido && <div className="field nova-solicitacao-campo-tipo">
            <label htmlFor="nova-solicitacao-tipo">Tipo</label>
            <select
              id="nova-solicitacao-tipo"
              value={tipoBase ?? ''}
              disabled={noModuloManutencao}
              onChange={(e) => setTipo((e.target.value || null) as TipoNovo | null)}
              required
            >
              <option value="">Selecione...</option>
              {tiposDisponiveis.map(({ tipo: valor }) => (
                <option key={valor} value={valor}>
                  {ROTULO_TIPO_SOLICITACAO[valor as keyof typeof ROTULO_TIPO_SOLICITACAO]}
                </option>
              ))}
            </select>
            {infoTipo?.descricao && <p className="nova-solicitacao-descricao">{infoTipo.descricao}</p>}
          </div>}
          {!tipoPredefinido && tipoBase === 'MANUTENCAO' && (
            <div className="field nova-solicitacao-campo-tipo">
              <label htmlFor="nova-solicitacao-manutencao">Natureza</label>
              <select
                id="nova-solicitacao-manutencao"
                value={manutencaoCivil ? 'CIVIL' : 'PATRIMONIAL'}
                disabled={noModuloManutencao}
                onChange={(e) => setManutencaoCivil(e.target.value === 'CIVIL')}
              >
                <option value="PATRIMONIAL">Equipamentos</option>
                <option value="CIVIL">Civil</option>
              </select>
            </div>
          )}
          {eManutencao && operadorAbreManutencao && (
            <div className="field nova-solicitacao-campo-tipo">
              <label htmlFor="manutencao-unidade">Unidade</label>
              <select id="manutencao-unidade" value={unidadeTriagem} required onChange={(evento) => {
                setUnidadeTriagem(evento.target.value);
                setBuscaManual(false);
                setSetoresDaUnidade([]);
                setAbertos([]);
                setAcrescentarEm(null);
                setForm({ ...form, setorIds: [], setorEquipamentoId: '', localAfetado: '', equipamentoManutencaoId: '', buscaTombamento: '', categoriaEquipamentoId: '', tipoEquipamentoManutencaoId: '' });
              }}>
                <option value="">Selecione...</option>
                {unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
              </select>
            </div>
          )}
          {tipo === 'MANUTENCAO_CIVIL' && <div className="field nova-solicitacao-campo-tipo">
            <label htmlFor="civil-tipo-manutencao">Tipo de manutenção</label>
            <input id="civil-tipo-manutencao" value="Corretiva" readOnly />
          </div>}
          {!eManutencao && (
          <div className="field nova-solicitacao-campo-titulo">
            <label htmlFor="nova-solicitacao-titulo-campo">Título</label>
            <input
              id="nova-solicitacao-titulo-campo"
              placeholder="Ex.: Consultório novo da UBS Norte"
              maxLength={80}
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              required
            />
          </div>
          )}
        </section>}

        {tipo && (
          <>
          <div className={`form-colunas${tipo === 'SUBSTITUICAO' || tipo === 'MANUTENCAO' || tipo === 'MANUTENCAO_CIVIL' ? ' form-colunas-unica' : ''}`}>
          <div className="form-coluna">
          {tipo === 'SUBSTITUICAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Substituir</div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr) 112px 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item a substituir</span>
                  <span>Item para reposição</span>
                  <span>Justificativa</span>
                  <span>Anexo</span>
                  <span />
                </div>
                {form.itensSubstituicao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item a substituir">
                      <SelectEquipamento
                        label="Item a substituir"
                        equipamentos={equipamentos}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensSubstituicao', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensSubstituicao', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Item para reposição">
                      <SelectTipoEquipamento
                        label="Item para reposição"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        onChange={(id) => editarItem('itensSubstituicao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Justificativa">
                      <input
                        aria-label="Justificativa"
                        maxLength={JUSTIFICATIVA_MAX}
                        placeholder="Motivo da substituição"
                        value={item.justificativa}
                        onChange={(e) => editarItem('itensSubstituicao', i, { justificativa: e.target.value })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Anexo">
                      <CampoAnexo
                        compacto
                        arquivo={item.anexo}
                        preview={item.anexoPreview}
                        onSelecionar={(arquivo) =>
                          editarItem('itensSubstituicao', i, {
                            anexo: arquivo,
                            anexoPreview:
                              arquivo.type === 'application/pdf' ? null : URL.createObjectURL(arquivo),
                          })
                        }
                        onRemover={() => editarItem('itensSubstituicao', i, { anexo: null, anexoPreview: null })}
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensSubstituicao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensSubstituicao', {
                equipamentoId: '',
                tipoEquipamentoId: '',
                quantidade: 1,
                justificativa: '',
                anexo: null,
                anexoPreview: null,
              })}
            </div>
          )}

          {tipo === 'AMPLIACAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens Solicitados</div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 96px 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Tipo de item</span>
                  <span>Quantidade</span>
                  <span />
                </div>
                {form.itensAmpliacao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Tipo de item">
                      <SelectTipoEquipamento
                        label="Tipo de Item"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        idsExcluidos={idsEmUso('itensAmpliacao', 'tipoEquipamentoId', i)}
                        onChange={(id) => editarItem('itensAmpliacao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Quantidade">
                      <input
                        type="number"
                        min="1"
                        aria-label="Quantidade"
                        value={item.quantidade}
                        onChange={(e) => editarItem('itensAmpliacao', i, { quantidade: Number(e.target.value) })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensAmpliacao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensAmpliacao', { tipoEquipamentoId: '', quantidade: 1 })}
            </div>
          )}

          {tipo === 'RECOLHA' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Recolher</div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span />
                </div>
                {form.itensRecolha.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectEquipamento
                        label="Item"
                        equipamentos={equipamentos}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensRecolha', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensRecolha', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensRecolha', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensRecolha', { equipamentoId: '' })}
            </div>
          )}

          {tipo === 'EMPRESTIMO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Emprestar</div>
              <div className="info-grid itens-alinhado">
                <div className="field">
                  <label htmlFor="emprestimo-unidade">Unidade de destino *</label>
                  <select
                    id="emprestimo-unidade"
                    value={form.unidadeDestinoId}
                    onChange={(e) => setForm({ ...form, unidadeDestinoId: e.target.value })}
                    required
                  >
                    <option value="">Selecione...</option>
                    {unidades.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="emprestimo-data">Data final do empréstimo *</label>
                  <input
                    id="emprestimo-data"
                    type="date"
                    value={form.dataRetornoPrevista}
                    onChange={(e) => setForm({ ...form, dataRetornoPrevista: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span />
                </div>
                {form.itensEmprestimo.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectEquipamento
                        label="Item"
                        equipamentos={equipamentos}
                        value={item.equipamentoId}
                        idsExcluidos={idsEmUso('itensEmprestimo', 'equipamentoId', i)}
                        onChange={(id) => editarItem('itensEmprestimo', i, { equipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensEmprestimo', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensEmprestimo', { equipamentoId: '' })}
            </div>
          )}

          {tipo === 'MANUTENCAO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Identificar equipamento</div>
              <div className="field">
                <label htmlFor="manutencao-busca-tombamento">Número de patrimônio</label>
                <input id="manutencao-busca-tombamento" placeholder="Digite o número completo da etiqueta" maxLength={200} value={form.buscaTombamento}
                  onChange={(e) => { setBuscaManual(false); filtrarEquipamentos({ buscaTombamento: e.target.value }); }} />
              </div>
              {chavePatrimonio && !resultadoPatrimonio && <p role="status">Buscando patrimônio na unidade…</p>}
              {resultadoPatrimonio?.falha && <p role="alert">Não foi possível consultar o patrimônio.</p>}
              {resultadoPatrimonio?.item === null && <p role="status">Nenhum equipamento ativo com esse patrimônio na unidade.</p>}
              {!itemPorPatrimonio && <button className="btn btn-outline" type="button"
                aria-expanded={buscaManual} aria-controls="manutencao-busca-manual" onClick={() => {
                  if (!buscaManual && numeroPatrimonio) filtrarEquipamentos({ buscaTombamento: '' });
                  setBuscaManual(!buscaManual);
                }}>
                {buscaManual ? 'Recolher busca por setor e categoria' : 'Buscar por setor e categoria'}
              </button>}
              <div id="manutencao-busca-manual" hidden={!buscaManual}>
                {buscaManual && <>
                  {setoresDaUnidade.length > 0 && <div className="field">
                    <label htmlFor="manutencao-setor-equipamento">Setor do equipamento</label>
                    <select id="manutencao-setor-equipamento" value={form.setorEquipamentoId}
                      onChange={(e) => filtrarEquipamentos({ setorEquipamentoId: e.target.value, categoriaEquipamentoId: '', tipoEquipamentoManutencaoId: '' })}>
                      <option value="">Todos os setores da unidade</option>
                      {setoresDaUnidade.map((setor) => <option key={setor.id} value={setor.id}>{setor.nome}</option>)}
                    </select>
                    {form.setorEquipamentoId && !equipamentosDoSetor.length &&
                      <small role="status">Nenhum equipamento ativo cadastrado neste setor.</small>}
                  </div>}
                  {!numeroPatrimonio && categoriasDaUnidade.length > 0 && <div className="field manutencao-categoria-campo">
                    <label htmlFor="manutencao-categoria">Categoria do equipamento</label>
                    <select id="manutencao-categoria" value={form.categoriaEquipamentoId}
                      onChange={(e) => filtrarEquipamentos({ categoriaEquipamentoId: e.target.value, tipoEquipamentoManutencaoId: '' })}>
                      <option value="">Selecione a categoria</option>
                      {categoriasDaUnidade.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                    </select>
                    {categoriaEscolhida && <small className="manutencao-categoria-nota">
                      {categoriaEscolhida.descricao && `${categoriaEscolhida.descricao} `}Exemplos: {categoriaEscolhida.exemplos}.
                    </small>}
                    <button className="btn btn-outline manutencao-categoria-consultar" type="button"
                      onClick={() => dialogoCategorias.current?.showModal()}>Consultar categorias</button>
                    <dialog ref={dialogoCategorias} className="manutencao-categorias-dialogo"
                      aria-labelledby="manutencao-categorias-titulo">
                      <div className="historico-cabecalho">
                        <h3 id="manutencao-categorias-titulo">Categorias da unidade</h3>
                        <button type="button" className="btn btn-outline" onClick={() => dialogoCategorias.current?.close()}>Fechar</button>
                      </div>
                      <ul>
                        {explicacoesCategorias.map((categoria) => <li key={categoria.id}>
                          <button type="button" onClick={() => {
                            filtrarEquipamentos({ categoriaEquipamentoId: categoria.id, tipoEquipamentoManutencaoId: '' });
                            dialogoCategorias.current?.close();
                          }}>
                            <strong>{categoria.nome}</strong>
                            <span>{categoria.descricao && `${categoria.descricao} `}Exemplos: {categoria.exemplos}.</span>
                          </button>
                        </li>)}
                      </ul>
                    </dialog>
                  </div>}
                  {!numeroPatrimonio && form.categoriaEquipamentoId && tiposDaCategoria.length > 1 && <div className="field">
                    <label htmlFor="manutencao-tipo-equipamento">Tipo de equipamento</label>
                    <select id="manutencao-tipo-equipamento" value={form.tipoEquipamentoManutencaoId}
                      onChange={(e) => filtrarEquipamentos({ tipoEquipamentoManutencaoId: e.target.value })}>
                      <option value="">Todos os tipos</option>
                      {(['EQUIPAMENTO', 'PERIFERICO'] as const).map((grupo) => {
                        const tipos = tiposDaCategoria.filter((tipo) => (tipo.grupoChamado ?? 'EQUIPAMENTO') === grupo);
                        return tipos.length > 0 && <optgroup key={grupo} label={grupo === 'PERIFERICO' ? 'Periféricos' : 'Equipamentos'}>
                          {tipos.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
                        </optgroup>;
                      })}
                    </select>
                  </div>}
                  <div className="field">
                    <label htmlFor="manutencao-equipamento">Equipamento *</label>
                    <select
                      id="manutencao-equipamento"
                      disabled={!equipamentosParaManutencao.length}
                      value={equipamentoSelecionado?.id ?? ''}
                      onChange={(e) => setForm({ ...form, equipamentoManutencaoId: e.target.value })}
                      required
                    >
                      <option value="">{!numeroPatrimonio && !categoriaId && !itemVindoDaFicha ? 'Selecione primeiro a categoria' : 'Selecione o equipamento'}</option>
                      {equipamentosParaManutencao.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {eq.tipoEquipamento.nome} — {eq.tombamento}
                        </option>
                      ))}
                    </select>
                  </div>
                  {chaveConsulta && !resultadoCategoria && <p role="status">Buscando equipamentos da unidade…</p>}
                  {resultadoCategoria?.falha && <p role="alert">Não foi possível buscar os equipamentos. Selecione novamente a categoria.</p>}
                  {!numeroPatrimonio && resultadoCategoria?.itens && !equipamentosParaManutencao.length && <p role="status">Nenhum equipamento encontrado nesta seleção.</p>}
                </>}
              </div>
              {equipamentoSelecionado && <dl className="equipamento-dados" aria-label="Dados do equipamento encontrado">
                <div><dt>Equipamento</dt><dd>{equipamentoSelecionado.tipoEquipamento.nome}</dd></div>
                <div><dt>Patrimônio</dt><dd>{equipamentoSelecionado.tombamento}</dd></div>
                {equipamentoSelecionado.descricao && equipamentoSelecionado.descricao !== equipamentoSelecionado.tipoEquipamento.nome &&
                  <div><dt>Descrição</dt><dd>{equipamentoSelecionado.descricao}</dd></div>}
                <div><dt>Categoria</dt><dd>{equipamentoSelecionado.tipoEquipamento.categoria?.nome ?? 'Sem categoria cadastrada'}</dd></div>
                <div><dt>Unidade</dt><dd>{equipamentoSelecionado.unidade.nome}</dd></div>
                <div><dt>Setor</dt><dd>{equipamentoSelecionado.setor?.nome ?? 'Sem setor cadastrado'}</dd></div>
                <div><dt>Conservação</dt><dd>{ROTULO_ESTADO[equipamentoSelecionado.estadoConservacao] ?? 'Não informada'}</dd></div>
                {equipamentoSelecionado.nomenclaturaEpublica &&
                  <div><dt>Nomenclatura ePública</dt><dd>{equipamentoSelecionado.nomenclaturaEpublica}</dd></div>}
              </dl>}
              <div className="field">
                <label className="checkbox-linha interruptor-linha" htmlFor="manutencao-item-na-unidade">
                  <input
                    id="manutencao-item-na-unidade"
                    type="checkbox"
                    role="switch"
                    checked={itemNaUnidade}
                    onChange={(e) => setItemNaUnidade(e.target.checked)}
                  />
                  <span>O item está na minha unidade{unidadeHistorico ? `: ${unidadeHistorico}` : ''}</span>
                </label>
              </div>
              {equipamentoSelecionado && categoriaEquipamento && <h3>
                {categoriaEquipamento.nome} · {subtituloEquipamento} · {equipamentoSelecionado.tipoEquipamento.nome}
              </h3>}
              {perguntasEquipamento.length > 0 && <fieldset>
                <legend>Perguntas da categoria</legend>
                {perguntasEquipamento.map((pergunta, indice) => <div className="field" key={pergunta}>
                  <label htmlFor={`manutencao-equipamento-pergunta-${indice}`}>{pergunta}</label>
                  <input id={`manutencao-equipamento-pergunta-${indice}`} maxLength={500}
                    value={Object.hasOwn(respostasEquipamento, pergunta) ? respostasEquipamento[pergunta] : ''}
                    onChange={(e) => setRespostasPorEquipamento((atuais) => ({
                      ...atuais, [idEquipamentoSelecionado]: { ...atuais[idEquipamentoSelecionado], [pergunta]: e.target.value },
                    }))} />
                </div>)}
              </fieldset>}
              <div className="field">
                <label htmlFor="manutencao-problema">Descrição do problema *</label>
                <textarea
                  id="manutencao-problema"
                  rows={3}
                  value={form.descricaoProblema}
                  onChange={(e) => setForm({ ...form, descricaoProblema: e.target.value })}
                  required
                />
              </div>
            </div>
          )}

          {tipo === 'MANUTENCAO_CIVIL' && (
            <CamposManutencaoCivil
              setores={setoresDaUnidade}
              categorias={categoriasCivis}
              abertos={abertos}
              acrescentarEm={acrescentarEm}
              onAcrescentar={setAcrescentarEm}
              valor={form}
              onChange={(v) => setForm({ ...form, ...v })}
              fotos={fotosCivil}
              onFotos={setFotosCivil}
            />
          )}

          {tipo === 'CESSAO_USO' && (
            <div className="form-secao">
              <div className="form-secao-titulo">Itens a Ceder</div>
              <div className="field itens-alinhado">
                <label htmlFor="cessao-entidade">Entidade externa *</label>
                <input
                  id="cessao-entidade"
                  placeholder="Ex: Hospital Regional (outro município)"
                  value={form.entidadeExternaNome}
                  onChange={(e) => setForm({ ...form, entidadeExternaNome: e.target.value })}
                  required
                />
              </div>
              <div className="itens-lista" style={{ '--colunas': 'minmax(0,1fr) minmax(0,1fr) 34px' } as React.CSSProperties}>
                <div className="itens-cabecalho" aria-hidden>
                  <span>Item</span>
                  <span>Nº de patrimônio</span>
                  <span />
                </div>
                {form.itensCessao.map((item, i) => (
                  <div key={i} className="itens-linha" role="group" aria-label={`Item ${i + 1}`}>
                    <div className="itens-celula" data-rotulo="Item">
                      <SelectTipoEquipamento
                        label="Item"
                        categorias={categorias}
                        value={item.tipoEquipamentoId}
                        idsExcluidos={idsEmUso('itensCessao', 'tipoEquipamentoId', i)}
                        onChange={(id) => editarItem('itensCessao', i, { tipoEquipamentoId: id })}
                        required
                      />
                    </div>
                    <div className="itens-celula" data-rotulo="Nº de patrimônio">
                      <input
                        aria-label="Nº de patrimônio"
                        value={item.numeroPatrimonio}
                        onChange={(e) => editarItem('itensCessao', i, { numeroPatrimonio: e.target.value })}
                        required
                      />
                    </div>
                    <div className="itens-celula itens-celula-remover">{botaoRemover('itensCessao', i)}</div>
                  </div>
                ))}
              </div>
              {botaoAdicionar('itensCessao', { tipoEquipamentoId: '', numeroPatrimonio: '' })}
            </div>
          )}
          </div>

          {tipo !== 'SUBSTITUICAO' && tipo !== 'MANUTENCAO' && tipo !== 'MANUTENCAO_CIVIL' && (
          <div className="form-coluna">
          <div className="form-secao">
            <div className="form-secao-titulo">
              Detalhes
            </div>
            <div className="field">
              <label htmlFor="justificativa">Justificativa *</label>
              <textarea
                id="justificativa"
                rows={3}
                maxLength={JUSTIFICATIVA_MAX}
                placeholder="Explique o motivo da solicitação..."
                value={form.justificativa}
                onChange={(e) => setForm({ ...form, justificativa: e.target.value })}
                required
              />
              <div className="campo-contador">
                {form.justificativa.length}/{JUSTIFICATIVA_MAX} caracteres
              </div>
            </div>
            <div className="field">
              <span className="campo-rotulo">Anexo</span>
              <CampoAnexo
                arquivo={anexo}
                preview={previewAnexo}
                onSelecionar={(arquivo) => {
                  setAnexo(arquivo);
                  setPreviewAnexo(arquivo.type === 'application/pdf' ? null : URL.createObjectURL(arquivo));
                }}
                onRemover={() => {
                  setAnexo(null);
                  setPreviewAnexo(null);
                }}
              />
            </div>
          </div>
          </div>
          )}
          </div>
          {(tipo === 'SUBSTITUICAO' || tipo === 'RECOLHA' || tipo === 'EMPRESTIMO' || tipo === 'MANUTENCAO') && <ItemAusente />}
          </>
        )}
        </form>
      </div>
    </section>
  );
}
