import { pode } from '../utils/permissoes';
import { FormEvent, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useMensagemTemporaria } from '../hooks/useMensagemTemporaria';
import { semAlteracoes } from '../utils/form';
import { ROTULO_ESTADO } from '../utils/format';
import type { Categoria, Equipamento, Setor, Unidade } from '../types';
import { useAlertaNativo } from '../hooks/useAlertaNativo';

const inicial = {
  tombamento: '',
  descricao: '',
  nomenclaturaEpublica: '',
  setorId: '',
  tipoEquipamentoId: '',
  unidadeId: '',
  estadoConservacao: 'BOM',
  dataAquisicao: '',
  valorAquisicao: '',
};

export function NovoEquipamento() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const podeCadastrar = usuario?.perfil === 'GALPAO' || pode(usuario, 'INVENTARIO_GERENCIAR');
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [carregandoOpcoes, setCarregandoOpcoes] = useState(true);
  const [falhaOpcoes, setFalhaOpcoes] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  useAlertaNativo(erro, () => setErro(null));
  const [form, setForm] = useState(inicial);

  useEffect(() => {
    if (!podeCadastrar) return;
    let ativo = true;
    setCarregandoOpcoes(true);
    setFalhaOpcoes(false);
    Promise.all([api.get<Unidade[]>('/unidades'), api.get<Categoria[]>('/categorias')])
      .then(([listaUnidades, listaCategorias]) => {
        if (!ativo) return;
        setUnidades(listaUnidades);
        setCategorias(listaCategorias);
      })
      .catch(() => {
        if (ativo) setFalhaOpcoes(true);
      })
      .finally(() => {
        if (ativo) setCarregandoOpcoes(false);
      });
    return () => {
      ativo = false;
    };
  }, [podeCadastrar]);

  const [setores, setSetores] = useState<Setor[]>([]);
  const [falhaSetores, setFalhaSetores] = useState(false);
  const unidadeId = form.unidadeId;
  useEffect(() => {
    setSetores([]);
    setFalhaSetores(false);
    if (!podeCadastrar || !unidadeId) return;
    let ativo = true;
    api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(unidadeId)}`)
      .then((lista) => { if (ativo) setSetores(lista.filter((setor) => setor.ativo && setor.unidadeId === unidadeId)); })
      .catch(() => { if (ativo) setFalhaSetores(true); });
    return () => { ativo = false; };
  }, [podeCadastrar, unidadeId]);

  if (!podeCadastrar) return <Navigate to="/inventario" replace />;

  // Volta para a página de origem; em acesso direto pela URL cai no inventário.
  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate('/inventario');
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      await api.post<Equipamento>('/equipamentos', {
        ...form,
        setorId: form.setorId || undefined,
        nomenclaturaEpublica: form.nomenclaturaEpublica.trim() || undefined,
        dataAquisicao: form.dataAquisicao || null,
        valorAquisicao: form.valorAquisicao === '' ? null : Number(form.valorAquisicao),
      });
      void navigate('/inventario', { replace: true });
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao cadastrar o equipamento.');
      setEnviando(false);
    }
  }

  const bloqueado = carregandoOpcoes || falhaOpcoes;

  return (
    <section className="gestao-page equipamento-pagina novo-equipamento" aria-labelledby="novo-equipamento-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div className="equipamento-titulo-linha">
          <h2 id="novo-equipamento-titulo">Novo Equipamento</h2>
        </div>
        <div className="novo-equipamento-acoes">
          <button type="button" className="btn btn-outline" onClick={voltar}>
            Cancelar
          </button>
          <button
            type="submit"
            form="form-novo-equipamento"
            className="btn btn-primary"
            disabled={enviando || bloqueado || semAlteracoes(inicial, form)}
          >
            {enviando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>

      {carregandoOpcoes && <p className="novo-equipamento-estado" role="status">Carregando opções…</p>}
      {falhaOpcoes && (
        <div className="error-banner" role="alert">
          Não foi possível carregar unidades e tipos de equipamento. Recarregue a página para tentar novamente.
        </div>
      )}

      <form id="form-novo-equipamento" onSubmit={aoEnviar} className="novo-equipamento-form">
        <div className="equipamento-detalhe-layout">
          <div className="equipamento-detalhe-principal">
            <section className="equipamento-secao">
              <h3>Informações do Equipamento</h3>
              <div className="novo-equipamento-grade">
                <div className="field">
                  <label htmlFor="ne-tipo">Tipo de Equipamento *</label>
                  <select
                    id="ne-tipo"
                    value={form.tipoEquipamentoId}
                    onChange={(e) => setForm({ ...form, tipoEquipamentoId: e.target.value })}
                    required
                    disabled={bloqueado}
                  >
                    <option value="">Selecione…</option>
                    {categorias.map((c) => (
                      <optgroup key={c.id} label={c.nome}>
                        {c.tipos.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nome}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ne-tombamento">Número de Tombamento *</label>
                  <input
                    id="ne-tombamento"
                    value={form.tombamento}
                    onChange={(e) => setForm({ ...form, tombamento: e.target.value })}
                    required
                  />
                </div>
                <div className="field novo-equipamento-largura-total">
                  <label htmlFor="ne-descricao">Descrição *</label>
                  <textarea
                    id="ne-descricao"
                    rows={3}
                    value={form.descricao}
                    onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ne-nomenclatura">Nomenclatura do EPública</label>
                  <input id="ne-nomenclatura" value={form.nomenclaturaEpublica} maxLength={200} disabled={bloqueado}
                    onChange={(e) => setForm({ ...form, nomenclaturaEpublica: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="ne-data">Data de Aquisição</label>
                  <input
                    id="ne-data"
                    type="date"
                    value={form.dataAquisicao}
                    onChange={(e) => setForm({ ...form, dataAquisicao: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="ne-valor">Valor de Aquisição (R$)</label>
                  <input id="ne-valor" type="number" min="0" max="9999999999.99" step="0.01"
                    inputMode="decimal" value={form.valorAquisicao} disabled={bloqueado}
                    onChange={(e) => setForm({ ...form, valorAquisicao: e.target.value })} />
                </div>
              </div>
            </section>
          </div>

          <aside className="equipamento-detalhe-lateral" aria-label="Situação e localização">
            <section className="equipamento-secao">
              <h3>Situação</h3>
              <div className="field">
                <label htmlFor="ne-estado">Estado de Conservação *</label>
                <select
                  id="ne-estado"
                  value={form.estadoConservacao}
                  onChange={(e) => setForm({ ...form, estadoConservacao: e.target.value })}
                >
                  {Object.entries(ROTULO_ESTADO).map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section className="equipamento-secao">
              <h3>Localização</h3>
              <div className="field">
                <label htmlFor="ne-unidade">Unidade de Destino *</label>
                <select
                  id="ne-unidade"
                  value={form.unidadeId}
                  onChange={(e) => { setSetores([]); setForm({ ...form, unidadeId: e.target.value, setorId: '' }); }}
                  required
                  disabled={bloqueado}
                >
                  <option value="">Selecione…</option>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ne-setor">Setor da Unidade</label>
                <select id="ne-setor" disabled={bloqueado || !unidadeId || falhaSetores} value={form.setorId}
                  onChange={(e) => setForm({ ...form, setorId: e.target.value })}>
                  <option value="">Sem Setor Informado</option>
                  {setores.map((setor) => <option key={setor.id} value={setor.id}>{setor.nome}</option>)}
                </select>
                {falhaSetores && <small role="status">Não foi possível carregar os setores da unidade.</small>}
              </div>
            </section>
          </aside>
        </div>
      </form>
    </section>
  );
}
