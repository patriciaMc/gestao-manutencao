import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { acoesContrato, novoContratoDoPrestador } from './fluxoPrestador';
import { useAuth } from '../../auth/AuthContext';
import { pode } from '../../utils/permissoes';
import { ContratosDoPrestador } from './ContratosDoPrestador';
import { UsuariosDoPrestador } from './UsuariosDoPrestador';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useFormularioCadastro } from '../../hooks/useCadastro';
import type { CategoriaCivil, PrestadorServico } from '../../types';

import './PrestadorFormulario.css';

type CategoriaAtendimento = Pick<CategoriaCivil, 'id' | 'nome' | 'significado'>;

const VAZIO = { nome: '', cnpj: '', telefone: '', email: '', categoriasCivisIds: [] as string[],
  categoriasEquipamentosIds: [] as string[], manutencaoPredial: null as boolean | null };

export function PrestadorFormulario() {
  const { usuario } = useAuth();
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const [modalidade, setModalidade] = useState(() => {
    const inicial = params.get('modalidade');
    return inicial === 'CIVIL' || inicial === 'EQUIPAMENTO' ? inicial : '';
  });
  const civil = modalidade === 'CIVIL';
  const [listaRecolhida, setListaRecolhida] = useState(false);
  const c = useFormularioCadastro<PrestadorServico, typeof VAZIO>({
    rotaApi: '/prestadores',
    rotaLista: '/contratos/prestadores',
    rotulo: 'o prestador',
    vazio: VAZIO,
    doItem: (p) => ({ nome: p.nome, cnpj: p.cnpj ?? '', telefone: p.telefone ?? '', email: p.email ?? '',
      categoriasCivisIds: p.categoriasCivisIds ?? [], categoriasEquipamentosIds: p.categoriasEquipamentosIds ?? [],
      manutencaoPredial: p.manutencaoPredial ?? null }),
    paraPayload: (f) => ({
      nome: f.nome.trim(),
      cnpj: f.cnpj.trim() || null,
      telefone: f.telefone.trim() || null,
      email: f.email.trim() || null,
      categoriasCivisIds: f.categoriasCivisIds,
      categoriasEquipamentosIds: f.categoriasEquipamentosIds,
      ...(f.manutencaoPredial !== null || civil ? { manutencaoPredial: f.manutencaoPredial ?? true } : {}),
    }),
    nomeDoItem: (p) => p.nome,
    destinoAposCriar: (p, etapa) => etapa
      ? novoContratoDoPrestador(p.id, modalidade, etapa)
      : modalidade ? `/contratos/prestadores/${encodeURIComponent(p.id)}?modalidade=${modalidade}`
        : '/contratos/prestadores',
  });
  const { form, setForm, bloqueado } = c;
  const categoriasCivis = useCarga(
    () => api.get<CategoriaAtendimento[]>('/categorias-civis'), civil, 'Não foi possível carregar as categorias civis.',
  );
  const categoriasEquipamentos = useCarga(
    () => api.get<CategoriaAtendimento[]>('/categorias'), modalidade === 'EQUIPAMENTO',
    'Não foi possível carregar as categorias de equipamentos.',
  );
  const { dados: categorias, carregando: carregandoCategorias, falha: falhaCategorias, recarregar: recarregarCategorias } =
    civil ? categoriasCivis : categoriasEquipamentos;
  const categoriasOrdenadas = Array.isArray(categorias)
    ? [...categorias].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    : [];
  const campoCategorias = civil ? 'categoriasCivisIds' : 'categoriasEquipamentosIds';

  const temPrestador = Boolean(c.item);
  useEffect(() => {
    if (temPrestador && hash === '#contratos-vinculados') {
      document.getElementById('contratos-vinculados')?.scrollIntoView?.({ block: 'start' });
    }
  }, [hash, temPrestador]);

  return (
    <PaginaCadastro
      id="prestador"
      titulo={c.editando ? (c.item?.nome ?? 'Prestadores de serviço') : 'Novo prestador de serviço'}
      formId="form-prestador"
      onCancelar={c.voltar}
      onEnviar={c.aoEnviar}
      desabilitarSalvar={c.semAlteracao}
      enviando={c.enviando}
      erro={c.erro}
      aoExibirErro={() => c.setErro(null)}
      carregando={c.carregando}
      falha={c.falha}
      aposFormulario={c.item && <div className="prestador-secoes-adicionais">
        {pode(usuario, 'USUARIOS_ADMINISTRAR') && <UsuariosDoPrestador key={c.item.id} prestadorId={c.item.id} />}
        <ContratosDoPrestador key={c.item.id} prestadorId={c.item.id} modalidade={modalidade} />
      </div>}
      acoesExtras={
        c.item && (
          <button type="button" className="btn btn-outline" disabled={c.enviando} onClick={c.excluir}>
            Excluir
          </button>
        )
      }
    >
      <section className="equipamento-secao">
        <h3>Dados da empresa</h3>
        <div className="novo-equipamento-grade">
          <div className="field">
            <label htmlFor="prestador-nome">Nome da empresa</label>
            <input
              id="prestador-nome"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              disabled={bloqueado}
              required
              minLength={2}
            />
          </div>
          <div className="field">
            <label htmlFor="prestador-cnpj">CNPJ</label>
            <input
              id="prestador-cnpj"
              inputMode="numeric"
              placeholder="Somente números"
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
              disabled={bloqueado}
            />
          </div>
          <div className="field">
            <label htmlFor="prestador-telefone">Telefone</label>
            <input
              id="prestador-telefone"
              type="tel"
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              disabled={bloqueado}
            />
          </div>
          <div className="field">
            <label htmlFor="prestador-email">E-mail</label>
            <input
              id="prestador-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              disabled={bloqueado}
            />
          </div>
        </div>
      </section>
      <section className="equipamento-secao" aria-labelledby="prestador-modalidade-titulo">
        <h3 id="prestador-modalidade-titulo">Categorias de atendimento</h3>
        <p className="dado-apoio">Marque as categorias que o prestador atende para aproveitar essa seleção nos contratos.</p>
        <div className="field">
          <label htmlFor="prestador-modalidade">Modalidade</label>
          <select id="prestador-modalidade" value={modalidade} disabled={bloqueado || c.enviando}
            onChange={(evento) => setModalidade(evento.target.value)}>
            <option value="">Selecione a modalidade</option>
            <option value="CIVIL">Civil</option>
            <option value="EQUIPAMENTO">Equipamentos</option>
          </select>
        </div>
        {civil && <label className="checkbox-linha">
          <input type="checkbox" checked={form.manutencaoPredial ?? true} disabled={bloqueado || c.enviando}
            onChange={(e) => setForm({ ...form, manutencaoPredial: e.target.checked })} />
          Empresa de manutenção predial (usa SINAPI)
        </label>}
        {modalidade && <fieldset className="prestador-categorias" disabled={bloqueado || c.enviando}>
          <legend>Categorias atendidas</legend>
          {carregandoCategorias && <p role="status">Carregando categorias…</p>}
          {falhaCategorias && <p role="alert">{falhaCategorias} <button type="button" className="btn btn-outline" onClick={recarregarCategorias}>Tentar novamente</button></p>}
          <div className="inventario-lista-acoes">
            {pode(usuario, 'CONFIGURACOES_GERENCIAR') && <Link className="btn btn-outline"
              to={civil ? '/configuracoes/chamados/categorias-civis' : '/configuracoes/chamados/categorias-equipamentos'}>
              {civil ? 'Configurar categorias civis' : 'Configurar categorias de equipamentos'}
            </Link>}
            {civil && !carregandoCategorias && !falhaCategorias && categoriasOrdenadas.length > 0 && (
              <button type="button" className="btn btn-outline"
                disabled={categoriasOrdenadas.every(({ id }) => form.categoriasCivisIds.includes(id))}
                onClick={() => setForm({ ...form, categoriasCivisIds: [...new Set([
                  ...form.categoriasCivisIds, ...categoriasOrdenadas.map(({ id }) => id),
                ])] })}>Selecionar todas as categorias civis</button>
            )}
            <button type="button" className="btn btn-outline" aria-expanded={!listaRecolhida}
              aria-controls="prestador-listagem-categorias" onClick={() => setListaRecolhida(!listaRecolhida)}>
              {listaRecolhida ? 'Mostrar listagem' : 'Ocultar listagem'}
            </button>
          </div>
          <div id="prestador-listagem-categorias" className="prestador-categorias-grade" hidden={listaRecolhida}>
            {categoriasOrdenadas.map((categoria) => {
              const significado = categoria.significado?.trim();
              const ajudaId = `prestador-categoria-ajuda-${categoria.id}`;
              const exibirAjuda = Boolean(significado && significado.localeCompare(categoria.nome.trim(), 'pt-BR', { sensitivity: 'base' }) !== 0);
              return <div key={categoria.id} className="prestador-categoria">
                <input id={`prestador-categoria-${categoria.id}`} type="checkbox"
                  aria-describedby={exibirAjuda ? ajudaId : undefined}
                  checked={form[campoCategorias].includes(categoria.id)}
                  onChange={(e) => setForm({ ...form, [campoCategorias]: e.target.checked
                    ? [...form[campoCategorias], categoria.id]
                    : form[campoCategorias].filter((id) => id !== categoria.id) })} />
                <div>
                  <label htmlFor={`prestador-categoria-${categoria.id}`}>{categoria.nome}</label>
                  {exibirAjuda && <small id={ajudaId} className="dado-apoio">{significado}</small>}
                </div>
              </div>;
            })}
          </div>
        </fieldset>}
        {modalidade && !c.editando && <>
          <p>Ao escolher uma opção, o sistema salva a empresa e abre um contrato na modalidade selecionada.</p>
          <div className="inventario-lista-acoes prestador-acoes-civil">
            {acoesContrato(civil, form.manutencaoPredial !== false).map(({ id, rotulo }) => <button key={id} type="submit" name="etapa" value={id}
              className="btn btn-outline" disabled={bloqueado || c.enviando || form.nome.trim().length < 2}>{rotulo}</button>)}
          </div>
        </>}
      </section>
    </PaginaCadastro>
  );
}
