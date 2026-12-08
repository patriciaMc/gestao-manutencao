import { useAuth } from '../../auth/AuthContext';
import { podeGerenciarCatalogo } from '../../utils/permissoes';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useCarga } from '../../hooks/useCarga';
import { useMensagemTemporaria } from '../../hooks/useMensagemTemporaria';
import type { Categoria } from '../../types';
import { semAlteracoes } from '../../utils/form';

const VAZIO = { nome: '', descricao: '', perguntasChamado: '' };

export function CategoriaFormulario() {
  const { usuario } = useAuth();
  const gerenciaCatalogo = podeGerenciarCatalogo(usuario);
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const emChamados = location.pathname.startsWith('/configuracoes/chamados/');
  const rota = emChamados ? '/configuracoes/chamados/categorias-equipamentos' : '/configuracoes/itens/categorias';
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  const [inicial, setInicial] = useState(VAZIO);
  const [form, setForm] = useState(VAZIO);
  const [categoria, setCategoria] = useState<Categoria | null>(null);
  const [naoEncontrada, setNaoEncontrada] = useState(false);

  const { dados, carregando, falha } = useCarga(
    () => api.get<Categoria[]>('/categorias'),
    editando,
    'Não foi possível carregar a categoria. Recarregue a página para tentar novamente.',
  );

  useEffect(() => {
    if (!dados || !editando) return;
    const encontrada = dados.find((c) => c.id === id);
    if (!encontrada) {
      setNaoEncontrada(true);
      return;
    }
    const valores = {
      nome: encontrada.nome,
      descricao: encontrada.descricao ?? '',
      perguntasChamado: (encontrada.perguntasChamado ?? []).join('\n'),
    };
    setCategoria(encontrada);
    setInicial(valores);
    setForm(valores);
  }, [dados, editando, id]);

  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate(rota);
  }

  function concluir() {
    void navigate(rota, { replace: true });
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    const payload = { ...(gerenciaCatalogo && { nome: form.nome }), descricao: form.descricao || null,
      ...(form.perguntasChamado !== inicial.perguntasChamado && {
        perguntasChamado: [...new Set(form.perguntasChamado.split('\n').map((linha) => linha.trim()).filter(Boolean))],
      }),
    };
    try {
      if (categoria) await api.patch(`/categorias/${categoria.id}`, payload);
      else await api.post('/categorias', payload);
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar a categoria.');
      setEnviando(false);
    }
  }

  async function excluir() {
    if (!categoria || enviando) return;
    if (!window.confirm(`Excluir a categoria "${categoria.nome}"?`)) return;
    setErro(null);
    setEnviando(true);
    try {
      await api.delete(`/categorias/${categoria.id}`);
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir a categoria.');
      setEnviando(false);
    }
  }

  const bloqueado = carregando || Boolean(falha) || naoEncontrada;

  return (
    <PaginaCadastro
      id="categoria"
      titulo={editando ? (categoria?.nome ?? 'Categorias de Equipamentos') : emChamados ? 'Nova Categoria de Equipamentos' : 'Nova Categoria de Itens'}
      formId="form-categoria"
      onCancelar={voltar}
      onEnviar={aoEnviar}
      desabilitarSalvar={semAlteracoes(inicial, form) || naoEncontrada}
      enviando={enviando}
      erro={erro}
      aoExibirErro={() => setErro(null)}
      carregando={carregando}
      falha={falha ?? (naoEncontrada ? 'Categoria não encontrada.' : null)}
      acoesExtras={
        gerenciaCatalogo && categoria && (
          <button type="button" className="btn btn-outline" disabled={enviando} onClick={excluir}>
            Excluir
          </button>
        )
      }
    >
      <section className="equipamento-secao">
        <h3>Dados da Categoria</h3>
        <div className="novo-equipamento-grade">
          <div className="field">
            <label htmlFor="categoria-nome">Nome da Categoria</label>
            <input
              id="categoria-nome"
              placeholder="Ex.: Esterilização"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              readOnly={!gerenciaCatalogo}
              disabled={bloqueado}
              required
            />
          </div>
          <div className="field novo-equipamento-largura-total">
            <label htmlFor="categoria-descricao">Descrição</label>
            <textarea
              id="categoria-descricao"
              rows={3}
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              disabled={bloqueado}
            />
          </div>
        </div>
      </section>
      <section className="equipamento-secao">
        <h3>Perguntas do Formulário de Equipamento</h3>
        <div className="field">
          <label htmlFor="categoria-perguntas">Uma Pergunta por Linha</label>
          <textarea id="categoria-perguntas" rows={4} value={form.perguntasChamado}
            onChange={(e) => setForm({ ...form, perguntasChamado: e.target.value })} disabled={bloqueado} />
          <small>As perguntas aparecem quando o equipamento selecionado pertence a esta categoria. As respostas opcionais ficam na descrição do chamado.</small>
        </div>
      </section>
      {categoria && <section className="equipamento-secao">
        <h3>{emChamados ? 'Instalação e Preparação de Infraestrutura' : 'Tipos Desta Categoria'}</h3>
        {emChamados && <p className="dado-apoio">Abra um tipo abaixo para definir os pontos hidráulicos, elétricos e de rede necessários à instalação.</p>}
        {([['EQUIPAMENTO', 'Equipamentos'], ['PERIFERICO', 'Periféricos']] as const).map(([grupo, rotulo]) => (
          <div key={grupo} className="field">
            <h4>{rotulo}</h4>
            <ul>{categoria.tipos.filter((tipo) => (tipo.grupoChamado ?? 'EQUIPAMENTO') === grupo).map((tipo) => (
              <li key={tipo.id}><Link to={`/configuracoes/itens/tipos/${tipo.id}?voltarCategoria=${encodeURIComponent(categoria.id)}${emChamados ? '&origem=chamados' : ''}`}>{tipo.nome}</Link>
                {emChamados && (tipo.requerHidraulica || tipo.requerEletrica || tipo.requerRede || tipo.requerDrenoNovo) && <small className="cadastro-sub">
                  {' · '}{[tipo.requerHidraulica && 'Hidráulica', tipo.requerEletrica && 'Elétrica', tipo.requerRede && 'Rede / Tecnologia', tipo.requerDrenoNovo && 'Dreno para equipamento novo'].filter(Boolean).join(', ')}
                </small>}
              </li>
            ))}</ul>
            {gerenciaCatalogo && <Link className="btn btn-outline" to={`/configuracoes/itens/tipos/novo?categoriaId=${encodeURIComponent(categoria.id)}&grupo=${grupo}&voltarCategoria=${encodeURIComponent(categoria.id)}${emChamados ? '&origem=chamados' : ''}`}>
              Adicionar {grupo === 'PERIFERICO' ? 'Periférico' : 'Equipamento'}
            </Link>}
          </div>
        ))}
      </section>}
    </PaginaCadastro>
  );
}
