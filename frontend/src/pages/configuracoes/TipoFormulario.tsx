import { useAuth } from '../../auth/AuthContext';
import { podeGerenciarCatalogo } from '../../utils/permissoes';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, urlArquivo } from '../../api/client';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { IconeUpload } from '../../components/icons';
import { TipoManutencaoSelect } from '../../components/TipoManutencaoSelect';
import { useCarga } from '../../hooks/useCarga';
import { useMensagemTemporaria } from '../../hooks/useMensagemTemporaria';
import type { Categoria, TipoEquipamento } from '../../types';
import { semAlteracoes } from '../../utils/form';

const VAZIO = {
  grupoChamado: 'EQUIPAMENTO' as NonNullable<TipoEquipamento['grupoChamado']>,
  codigo: '',
  nome: '',
  nomesAlternativos: '',
  categoriaId: '',
  descricao: '',
  preco: '',
  permitePreventiva: true,
  permiteCorretiva: true,
  requerHidraulica: false,
  requerEletrica: false,
  requerRede: false,
  requerDrenoNovo: false,
};

export function TipoFormulario() {
  const { usuario } = useAuth();
  const gerenciaCatalogo = podeGerenciarCatalogo(usuario);
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useMensagemTemporaria(8000);
  const parametros = new URLSearchParams(location.search);
  const categoriaRetorno = parametros.get('voltarCategoria');
  const prefixoCategorias = parametros.get('origem') === 'chamados'
    ? '/configuracoes/chamados/categorias-equipamentos' : '/configuracoes/itens/categorias';
  const retorno = categoriaRetorno ? `${prefixoCategorias}/${encodeURIComponent(categoriaRetorno)}` : '/configuracoes/itens/tipos';
  const [inicial, setInicial] = useState(() => ({
    ...VAZIO, categoriaId: parametros.get('categoriaId') ?? '',
    grupoChamado: parametros.get('grupo') === 'PERIFERICO' ? 'PERIFERICO' as const : VAZIO.grupoChamado,
  }));
  const [form, setForm] = useState(inicial);
  const [tipo, setTipo] = useState<TipoEquipamento | null>(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [imagemAtual, setImagemAtual] = useState<string | null>(null);
  const [arquivoImagem, setArquivoImagem] = useState<File | null>(null);
  const [previewImagem, setPreviewImagem] = useState<string | null>(null);
  const inputImagem = useRef<HTMLInputElement>(null);

  const { dados, carregando, falha } = useCarga(
    async () => {
      const [categorias, tipos] = await Promise.all([
        api.get<Categoria[]>('/categorias'),
        editando ? api.get<TipoEquipamento[]>('/categorias/tipos') : Promise.resolve([] as TipoEquipamento[]),
      ]);
      return { categorias, tipos };
    },
    true,
    'Não foi possível carregar os dados. Recarregue a página para tentar novamente.',
  );

  useEffect(() => {
    if (!dados || !editando) return;
    const encontrado = dados.tipos.find((t) => t.id === id);
    if (!encontrado) {
      setNaoEncontrado(true);
      return;
    }
    const valores = {
      grupoChamado: encontrado.grupoChamado ?? 'EQUIPAMENTO',
      codigo: encontrado.codigo,
      nome: encontrado.nome,
      nomesAlternativos: (encontrado.nomesAlternativos ?? []).join('\n'),
      categoriaId: encontrado.categoriaId,
      descricao: encontrado.descricao ?? '',
      preco: encontrado.preco ?? '',
      permitePreventiva: encontrado.permitePreventiva ?? true,
      permiteCorretiva: encontrado.permiteCorretiva ?? true,
      requerHidraulica: encontrado.requerHidraulica ?? false,
      requerEletrica: encontrado.requerEletrica ?? false,
      requerRede: encontrado.requerRede ?? false,
      requerDrenoNovo: encontrado.requerDrenoNovo ?? false,
    };
    setTipo(encontrado);
    setImagemAtual(encontrado.imagemUrl ?? null);
    setInicial(valores);
    setForm(valores);
  }, [dados, editando, id]);

  function voltar() {
    if (location.key !== 'default') void navigate(-1);
    else void navigate(retorno);
  }

  function concluir() {
    void navigate(retorno, { replace: true });
  }

  function selecionarImagem(arquivo: File) {
    setArquivoImagem(arquivo);
    setPreviewImagem(URL.createObjectURL(arquivo));
  }

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    const { nome, codigo, categoriaId, grupoChamado, nomesAlternativos, ...metadados } = form;
    const payload = {
      ...metadados,
      ...(gerenciaCatalogo && {
        nome, codigo, categoriaId, grupoChamado,
        ...((!editando || nomesAlternativos !== inicial.nomesAlternativos) && {
          nomesAlternativos: [...new Set(nomesAlternativos.split('\n').map((linha) => linha.trim()).filter(Boolean))],
        }),
      }),
      descricao: form.descricao || null,
      preco: form.preco === '' ? null : Number(form.preco),
    };
    try {
      const salvo = tipo
        ? await api.patch<TipoEquipamento>(`/categorias/tipos/${tipo.id}`, payload)
        : await api.post<TipoEquipamento>('/categorias/tipos', payload);
      if (arquivoImagem) {
        const dadosImagem = new FormData();
        dadosImagem.append('imagem', arquivoImagem);
        await api.post(`/categorias/tipos/${salvo.id}/imagem`, dadosImagem);
      }
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar o tipo.');
      setEnviando(false);
    }
  }

  async function excluir() {
    if (!tipo || enviando) return;
    if (!window.confirm(`Excluir o tipo "${tipo.nome}"?`)) return;
    setErro(null);
    setEnviando(true);
    try {
      await api.delete(`/categorias/tipos/${tipo.id}`);
      concluir();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir o tipo.');
      setEnviando(false);
    }
  }

  const bloqueado = carregando || Boolean(falha) || naoEncontrado;

  return (
    <PaginaCadastro
      id="tipo"
      titulo={editando ? (tipo?.nome ?? 'Tipo de Item') : 'Novo Tipo de Item'}
      formId="form-tipo"
      onCancelar={voltar}
      onEnviar={aoEnviar}
      desabilitarSalvar={(semAlteracoes(inicial, form) && !arquivoImagem) || naoEncontrado}
      enviando={enviando}
      erro={erro}
      aoExibirErro={() => setErro(null)}
      carregando={carregando}
      falha={falha ?? (naoEncontrado ? 'Tipo não encontrado.' : null)}
      acoesExtras={
        gerenciaCatalogo && tipo && (
          <button type="button" className="btn btn-outline" disabled={enviando} onClick={excluir}>
            Excluir
          </button>
        )
      }
    >
      <section className="equipamento-secao">
        <h3>Dados do Tipo</h3>
        <div className="novo-equipamento-grade">
          <div className="field novo-equipamento-largura-total">
            <label htmlFor="tipo-imagem-botao">Imagem do Item</label>
            <div className="imagem-upload">
              <input
                id="tipo-imagem"
                ref={inputImagem}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => {
                  const arquivo = e.target.files?.[0];
                  if (arquivo) selecionarImagem(arquivo);
                  e.target.value = '';
                }}
              />
              <button
                id="tipo-imagem-botao"
                type="button"
                className="imagem-upload-quadro"
                aria-label={imagemAtual || previewImagem ? 'Trocar imagem do item' : 'Selecionar imagem do item'}
                title={imagemAtual || previewImagem ? 'Trocar imagem' : 'Selecionar imagem'}
                disabled={bloqueado}
                onClick={() => inputImagem.current?.click()}
              >
                {previewImagem || imagemAtual ? (
                  <img src={previewImagem ?? urlArquivo(imagemAtual!)} alt="" />
                ) : (
                  <IconeUpload />
                )}
              </button>
              <p className="imagem-upload-dica">PNG, JPG ou WebP até 5 MB</p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="tipo-codigo">Código</label>
            <input
              id="tipo-codigo"
              placeholder="Ex.: AUT-V50"
              value={form.codigo}
              onChange={(e) => setForm({ ...form, codigo: e.target.value })}
              readOnly={!gerenciaCatalogo}
              disabled={bloqueado}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="tipo-nome">Nome do Item</label>
            <input
              id="tipo-nome"
              placeholder="Ex.: Autoclave vertical 50L"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              readOnly={!gerenciaCatalogo}
              disabled={bloqueado}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="tipo-alternativos">Variações para Busca</label>
            <textarea id="tipo-alternativos" rows={2} value={form.nomesAlternativos} readOnly={!gerenciaCatalogo}
              onChange={(e) => setForm({ ...form, nomesAlternativos: e.target.value })} aria-describedby="tipo-alternativos-ajuda" />
            <small id="tipo-alternativos-ajuda">Informe um nome antigo ou abreviação por linha. O cadastro usa o nome do item.</small>
          </div>
          <div className="field">
            <label htmlFor="tipo-categoria">Categoria</label>
            <select
              id="tipo-categoria"
              value={form.categoriaId}
              onChange={(e) => setForm({ ...form, categoriaId: e.target.value })}
              disabled={bloqueado || !gerenciaCatalogo}
              required
            >
              <option value="">Selecione…</option>
              {(dados?.categorias ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <label className="field">Subdivisão
            <select value={form.grupoChamado} disabled={bloqueado || !gerenciaCatalogo} onChange={(e) =>
              setForm({ ...form, grupoChamado: e.target.value === 'PERIFERICO' ? 'PERIFERICO' : 'EQUIPAMENTO' })}>
              <option value="EQUIPAMENTO">Equipamento</option>
              <option value="PERIFERICO">Periférico</option>
            </select>
          </label>
          <div className="field">
            <label htmlFor="tipo-preco">Preço de Referência (R$)</label>
            <input
              id="tipo-preco"
              type="number"
              step="0.01"
              min="0"
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: e.target.value })}
              disabled={bloqueado}
            />
          </div>
          <div className="field">
            <TipoManutencaoSelect
              id="tipo-manutencao-permitida"
              legenda="Manutenção permitida"
              permitirNenhuma
              preventiva={form.permitePreventiva}
              corretiva={form.permiteCorretiva}
              onChange={({ preventiva, corretiva }) =>
                setForm({ ...form, permitePreventiva: preventiva, permiteCorretiva: corretiva })
              }
              disabled={bloqueado}
            />
          </div>
          <div className="field novo-equipamento-largura-total">
            <label htmlFor="tipo-descricao">Descrição</label>
            <textarea
              id="tipo-descricao"
              rows={3}
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              disabled={bloqueado}
            />
          </div>
        </div>
      </section>
      <section className="equipamento-secao">
        <h3>Preparação de Infraestrutura para Instalação</h3>
        <p className="dado-apoio">Marque os pontos que a unidade precisa ter para instalar este tipo de equipamento.</p>
        <div className="novo-equipamento-grade">
          <label className="checkbox-linha">
            <input type="checkbox" checked={form.requerHidraulica} disabled={bloqueado || enviando}
              onChange={(e) => setForm({ ...form, requerHidraulica: e.target.checked })} />
            Requer Infraestrutura Hidráulica
          </label>
          <label className="checkbox-linha">
            <input type="checkbox" checked={form.requerEletrica} disabled={bloqueado || enviando}
              onChange={(e) => setForm({ ...form, requerEletrica: e.target.checked })} />
            Requer Infraestrutura Elétrica
          </label>
          <label className="checkbox-linha">
            <input type="checkbox" checked={form.requerRede} disabled={bloqueado || enviando}
              onChange={(e) => setForm({ ...form, requerRede: e.target.checked })} />
            Requer Infraestrutura de Rede / Tecnologia
          </label>
          <label className="checkbox-linha">
            <input type="checkbox" checked={form.requerDrenoNovo} disabled={bloqueado || enviando}
              onChange={(e) => setForm({ ...form, requerDrenoNovo: e.target.checked })} />
            Requer Ponto de Dreno Apenas para Equipamento Novo
          </label>
        </div>
      </section>
    </PaginaCadastro>
  );
}
