import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { pode } from '../../utils/permissoes';
import { api } from '../../api/client';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useCarga } from '../../hooks/useCarga';
import { useMensagemTemporaria } from '../../hooks/useMensagemTemporaria';
import type { ComplexidadeUnidade, PredioCompartilhado, Unidade } from '../../types';
import { semAlteracoes } from '../../utils/form';
import { ROTULO_COMPLEXIDADE_UNIDADE, ROTULO_TIPO_UNIDADE } from '../../utils/format';
import type { UsuarioLista } from './Usuarios';
import { SetoresDaUnidade } from './SetoresDaUnidade';
import { RegrasCronogramaUnidade } from './RegrasCronogramaUnidade';

const VAZIO = { nome: '', tipo: 'UBSF', complexidade: '' as ComplexidadeUnidade | '', endereco: '', distrito: '', predio: '',
  vinculoPredio: '', enderecoPredio: '', distritoPredio: '', nomePredio: '', emailBase: '', responsavelId: '', ativo: true };

export function UnidadeFormulario() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const podeListarResponsaveis = pode(usuario, 'USUARIOS_ADMINISTRAR');
  const editando = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  const [inicial, setInicial] = useState(VAZIO);
  const [form, setForm] = useState(VAZIO);
  const [unidade, setUnidade] = useState<Unidade | null>(null);
  const [naoEncontrada, setNaoEncontrada] = useState(false);

  const { dados, carregando, falha } = useCarga(
    async () => {
      const [usuarios, unidades, predios] = await Promise.all([
        podeListarResponsaveis ? api.get<UsuarioLista[]>('/usuarios') : Promise.resolve([] as UsuarioLista[]),
        api.get<Unidade[]>('/unidades?incluirInativos=true'),
        api.get<PredioCompartilhado[]>('/unidades/predios'),
      ]);
      return { usuarios, unidades, predios };
    },
    true,
    'Não foi possível carregar os dados. Recarregue a página para tentar novamente.',
  );

  useEffect(() => {
    if (!dados) return;
    if (!editando) {
      const predioId = new URLSearchParams(location.search).get('predio');
      const valores = { ...VAZIO, vinculoPredio: dados.predios.find((item) => item.id === predioId)?.id ?? '' };
      setInicial(valores);
      setForm(valores);
      return;
    }
    const encontrada = dados.unidades.find((u) => u.id === id);
    if (!encontrada) {
      setNaoEncontrada(true);
      return;
    }
    const valores: typeof VAZIO = {
      ...VAZIO,
      nome: encontrada.nome,
      tipo: encontrada.tipo,
      complexidade: encontrada.complexidade ?? '',
      endereco: encontrada.endereco ?? '',
      distrito: encontrada.distrito ?? '',
      predio: encontrada.predio ?? '',
      vinculoPredio: encontrada.predioCompartilhadoId ?? (encontrada.unidadePrincipalId ? 'legado' : ''),
      nomePredio: encontrada.predioCompartilhadoId ? '' : encontrada.predio ?? '',
      distritoPredio: encontrada.distrito ?? '',
      enderecoPredio: encontrada.endereco ?? '',
      emailBase: encontrada.emailBase ?? '',
      responsavelId: encontrada.responsavel?.id ?? encontrada.responsavelId ?? '',
      ativo: encontrada.ativo,
    };
    setUnidade(encontrada);
    setInicial(valores);
    setForm(valores);
  }, [dados, editando, id, location.search]);

  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate('/configuracoes/unidades');
  }

  function concluir() {
    void navigate('/configuracoes/unidades', { replace: true });
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    const mudouPredio = form.vinculoPredio !== inicial.vinculoPredio || (!editando && Boolean(form.vinculoPredio));
    const payload = {
      nome: form.nome,
      tipo: form.tipo,
      ...(form.complexidade !== inicial.complexidade && { complexidade: form.complexidade || null }),
      ...(!compartilhado && { endereco: form.endereco || null }),
      ...(compartilhado && mudouPredio && { endereco: null }),
      ...(!form.vinculoPredio && (mudouPredio || form.distrito !== inicial.distrito) && { distrito: form.distrito.trim() || null }),
      ...(!form.vinculoPredio && (mudouPredio || form.predio !== inicial.predio) && { predio: form.predio.trim() || null }),
      ...(novoPredio ? { novoPredio: { nome: form.nomePredio.trim(), distrito: form.distritoPredio.trim() || null, endereco: form.enderecoPredio.trim() } }
        : mudouPredio && { predioCompartilhadoId: form.vinculoPredio || null }),
      emailBase: form.emailBase || null,
      ...(!unidade && !compartilhado && form.responsavelId ? { responsavelId: form.responsavelId }
        : unidade && inicial.responsavelId !== form.responsavelId ? { responsavelId: form.responsavelId || null } : {}),
    };
    try {
      if (unidade) {
        await api.patch(`/unidades/${unidade.id}`, { ...payload, ativo: form.ativo });
      } else {
        await api.post('/unidades', payload);
      }
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar a unidade.');
      setEnviando(false);
    }
  }

  async function excluir() {
    if (!unidade || enviando) return;
    if (!window.confirm(`Excluir a unidade "${unidade.nome}"?`)) return;
    setErro(null);
    setEnviando(true);
    try {
      await api.delete(`/unidades/${unidade.id}`);
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir a unidade.');
      setEnviando(false);
    }
  }

  const bloqueado = carregando || Boolean(falha) || naoEncontrada;

  const unidades = dados?.unidades ?? [];
  const predios = dados?.predios ?? [];
  const predio = predios.find((item) => item.id === form.vinculoPredio);
  const novoPredio = form.vinculoPredio === 'novo';
  const compartilhado = novoPredio || Boolean(predio);
  const legado = form.vinculoPredio === 'legado';
  const responsaveis = (dados?.usuarios ?? []).filter((u) => (u.ativo || u.id === form.responsavelId) && (
    !editando || u.id === unidade?.responsavelId || u.id === unidade?.responsavel?.id ||
    (u.unidadeId === id && (!compartilhado || (u.perfil === 'UNIDADE' && u.tipoConta === 'COORDENACAO')))
  ));
  const distritos = [...new Set(unidades.flatMap((item) => item.distrito ? [item.distrito] : []))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <PaginaCadastro
      id="unidade"
      titulo={editando ? (unidade?.nome ?? 'Unidade') : 'Nova Unidade'}
      formId="form-unidade"
      onCancelar={voltar}
      onEnviar={aoEnviar}
      desabilitarSalvar={semAlteracoes(inicial, form) || naoEncontrada}
      enviando={enviando}
      erro={erro}
      aoExibirErro={() => setErro(null)}
      carregando={carregando}
      falha={falha ?? (naoEncontrada ? 'Unidade não encontrada.' : null)}
      acoesExtras={
        unidade && <>
          {unidade.predioCompartilhadoId && <Link className="btn btn-outline"
            to={`/configuracoes/unidades/nova?predio=${unidade.predioCompartilhadoId}`}>Adicionar Unidade ao Prédio</Link>}
          <button type="button" className="btn btn-outline" disabled={enviando} onClick={excluir}>
            Excluir
          </button>
        </>
      }
    >
      <section className="equipamento-secao">
        <h3>Dados da Unidade</h3>
        <div className="novo-equipamento-grade">
          <div className="field">
            <label htmlFor="unidade-nome">Nome da Unidade</label>
            <input
              id="unidade-nome"
              placeholder="Ex.: Ambulatório de Especialidades"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              disabled={bloqueado}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="unidade-tipo">Tipo</label>
            <select
              id="unidade-tipo"
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              disabled={bloqueado}
            >
              {Object.entries(ROTULO_TIPO_UNIDADE).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="unidade-complexidade">Classificação da Unidade</label>
            <select id="unidade-complexidade" value={form.complexidade} disabled={bloqueado}
              onChange={(e) => setForm({ ...form, complexidade: e.target.value as typeof form.complexidade })}>
              <option value="">Sem Classificação</option>
              {Object.entries(ROTULO_COMPLEXIDADE_UNIDADE).map(([valor, rotulo]) => (
                <option key={valor} value={valor}>{rotulo}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="unidade-email">E-mail</label>
            <input
              id="unidade-email"
              type="email"
              placeholder="Ex.: unidade@joinville.sc.gov.br"
              value={form.emailBase}
              onChange={(e) => setForm({ ...form, emailBase: e.target.value })}
              disabled={bloqueado}
              required={!editando}
            />
          </div>
          {editando && (
            <div className="field">
              <label htmlFor="unidade-status">Status</label>
              <select
                id="unidade-status"
                value={form.ativo ? 'ativo' : 'inativo'}
                onChange={(e) => setForm({ ...form, ativo: e.target.value === 'ativo' })}
                disabled={bloqueado}
              >
                <option value="ativo">Ativa</option>
                <option value="inativo">Inativa</option>
              </select>
            </div>
          )}
        </div>
      </section>
      <section className="equipamento-secao unidade-cadastro-secao">
        <h3>Prédio e Localização</h3>
        <div className="novo-equipamento-grade">
          <div className="field">
            <label htmlFor="unidade-vinculo-predio">Prédio Compartilhado</label>
            <select id="unidade-vinculo-predio" value={form.vinculoPredio} disabled={bloqueado}
              aria-describedby="unidade-vinculo-ajuda"
              onChange={(e) => setForm({ ...form, vinculoPredio: e.target.value, responsavelId: editando ? form.responsavelId : '' })}>
              <option value="">Sem Prédio Compartilhado</option>
              {legado && <option value="legado">Vínculo Atual · {unidade?.predio}</option>}
              <option value="novo">Cadastrar Prédio Compartilhado</option>
              {predios.map((item) => <option key={item.id} value={item.id}>
                {[item.nome, item.distrito, item.endereco].filter(Boolean).join(' · ')}
              </option>)}
            </select>
            <small id="unidade-vinculo-ajuda">Selecione o mesmo prédio para cada unidade ou setor que funciona nele.</small>
          </div>
          {predio ? (
            <dl className="unidade-predio-resumo">
              <div><dt>Distrito</dt><dd>{predio.distrito ?? 'Sem distrito cadastrado'}</dd></div>
              <div><dt>Endereço do Prédio</dt><dd>{predio.endereco ?? 'Sem endereço cadastrado'}</dd></div>
            </dl>
          ) : <>
            <div className="field">
              <label htmlFor="unidade-predio">Nome do Prédio</label>
              <input id="unidade-predio" maxLength={160} placeholder="Ex.: CAC"
                value={novoPredio ? form.nomePredio : form.predio} disabled={bloqueado} readOnly={legado}
                required={novoPredio} minLength={novoPredio ? 2 : undefined}
                onChange={(e) => setForm(novoPredio ? { ...form, nomePredio: e.target.value } : { ...form, predio: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="unidade-distrito">Distrito</label>
              <input id="unidade-distrito" list="unidade-distritos" maxLength={120}
                value={novoPredio ? form.distritoPredio : form.distrito} disabled={bloqueado} readOnly={legado}
                onChange={(e) => setForm(novoPredio ? { ...form, distritoPredio: e.target.value } : { ...form, distrito: e.target.value })} />
              <datalist id="unidade-distritos">
                {distritos.map((distrito) => <option key={distrito} value={distrito} />)}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="unidade-endereco">{novoPredio ? 'Endereço do Prédio' : 'Endereço'}</label>
              <input id="unidade-endereco" value={novoPredio ? form.enderecoPredio : form.endereco}
                disabled={bloqueado} required={novoPredio || !editando}
                maxLength={novoPredio ? 300 : undefined}
                onChange={(e) => setForm(novoPredio ? { ...form, enderecoPredio: e.target.value } : { ...form, endereco: e.target.value })} />
            </div>
          </>}
        </div>
      </section>
      <section className="equipamento-secao unidade-cadastro-secao">
        <h3>{compartilhado ? 'Coordenação da Unidade' : 'Responsável pela Unidade'}</h3>
        {compartilhado && !editando ? <p>Após salvar, vincule uma conta de Coordenação a esta unidade em Configurações → Usuários.</p> : (
          <div className="field">
            <label htmlFor="unidade-responsavel">{compartilhado ? 'Coordenador Responsável' : 'Responsável'}</label>
            <select id="unidade-responsavel" value={form.responsavelId}
              onChange={(e) => setForm({ ...form, responsavelId: e.target.value })}
              disabled={bloqueado || !podeListarResponsaveis} required={!editando && podeListarResponsaveis}>
              <option value="">Selecione…</option>
              {unidade?.responsavel && !responsaveis.some((item) => item.id === unidade.responsavel?.id) &&
                <option value={unidade.responsavel.id}>{unidade.responsavel.nome}</option>}
              {responsaveis.map((u) => <option key={u.id} value={u.id}>{u.nome} — {u.email}</option>)}
            </select>
            {compartilhado && podeListarResponsaveis && <small>
              Selecione uma conta de Coordenação vinculada a esta unidade.{' '}
              <Link to={`/configuracoes/usuarios/novo?coordenacaoDaUnidade=${id}`}>Cadastrar Coordenação</Link>
            </small>}
          </div>
        )}
      </section>
      {unidade && <RegrasCronogramaUnidade key={unidade.id} unidade={unidade} />}
      {unidade && <SetoresDaUnidade key={unidade.id} unidadeId={unidade.id} tipoUnidade={unidade.tipo} onErro={setErro} />}
    </PaginaCadastro>
  );
}
