import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { acoesContrato, novoContratoDoPrestador } from './fluxoPrestador';
import { useAuth } from '../../auth/AuthContext';
import { pode } from '../../utils/permissoes';
import { ContratosDoPrestador } from './ContratosDoPrestador';
import { UsuariosDoPrestador } from './UsuariosDoPrestador';
import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useFormularioCadastro } from '../../hooks/useCadastro';
import type { PrestadorServico } from '../../types';

const VAZIO = { nome: '', cnpj: '', telefone: '', email: '' };

export function PrestadorFormulario() {
  const { usuario } = useAuth();
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const [modalidade, setModalidade] = useState(() => {
    const inicial = params.get('modalidade');
    return inicial === 'CIVIL' || inicial === 'EQUIPAMENTO' ? inicial : '';
  });
  const civil = modalidade === 'CIVIL';
  const c = useFormularioCadastro<PrestadorServico, typeof VAZIO>({
    rotaApi: '/prestadores',
    rotaLista: '/configuracoes/servicos/prestadores',
    rotulo: 'o prestador',
    vazio: VAZIO,
    doItem: (p) => ({ nome: p.nome, cnpj: p.cnpj ?? '', telefone: p.telefone ?? '', email: p.email ?? '' }),
    paraPayload: (f) => ({
      nome: f.nome.trim(),
      cnpj: f.cnpj.trim() || null,
      telefone: f.telefone.trim() || null,
      email: f.email.trim() || null,
    }),
    nomeDoItem: (p) => p.nome,
    destinoAposCriar: (p, etapa) => etapa
      ? novoContratoDoPrestador(p.id, modalidade, etapa)
      : modalidade ? `/configuracoes/servicos/prestadores/${encodeURIComponent(p.id)}?modalidade=${modalidade}`
        : '/configuracoes/servicos/prestadores',
  });
  const { form, setForm, bloqueado } = c;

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
      aposFormulario={c.item && <>
        <ContratosDoPrestador key={c.item.id} prestadorId={c.item.id} modalidade={modalidade} />
        {pode(usuario, 'USUARIOS_ADMINISTRAR') && <UsuariosDoPrestador key={c.item.id} prestadorId={c.item.id} />}
      </>}
      acoesExtras={
        c.item && (
          <button type="button" className="btn btn-outline" disabled={c.enviando} onClick={c.excluir}>
            Excluir
          </button>
        )
      }
    >
      <section className="equipamento-secao">
        <h3>Dados do prestador</h3>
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
        <h3 id="prestador-modalidade-titulo">Configurar atendimento</h3>
        <div className="field">
          <label htmlFor="prestador-modalidade">Modalidade</label>
          <select id="prestador-modalidade" value={modalidade} disabled={bloqueado || c.enviando}
            onChange={(evento) => setModalidade(evento.target.value)}>
            <option value="">Selecione a modalidade</option>
            <option value="CIVIL">Civil</option>
            <option value="EQUIPAMENTO">Equipamentos</option>
          </select>
        </div>
        {modalidade && !c.editando && <>
          <p>Ao escolher uma opção, o sistema salva a empresa e abre um contrato na modalidade selecionada.</p>
          <div className="inventario-lista-acoes prestador-acoes-civil">
            {acoesContrato(civil).map(({ id, rotulo }) => <button key={id} type="submit" name="etapa" value={id}
              className="btn btn-outline" disabled={bloqueado || c.enviando || form.nome.trim().length < 2}>{rotulo}</button>)}
          </div>
        </>}
      </section>
    </PaginaCadastro>
  );
}
