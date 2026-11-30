import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { StatusPill } from '../../components/StatusPill';
import { useCarga } from '../../hooks/useCarga';

type Conta = { id: string; nome?: string; email: string; ativo: boolean };

export function UsuariosDoPrestador({ prestadorId }: { prestadorId: string }) {
  const rota = `/usuarios/prestador/${encodeURIComponent(prestadorId)}`;
  const { dados, carregando, falha, recarregar } = useCarga(() => api.get<Conta[]>(rota), true, 'Não foi possível carregar as contas.');
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [formularioAberto, setFormularioAberto] = useState(false);
  const primeiroCampo = useRef<HTMLInputElement>(null);
  const botaoCadastro = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (formularioAberto) primeiroCampo.current?.focus();
  }, [formularioAberto]);

  function fecharFormulario() {
    setFormularioAberto(false);
    setEmail('');
    setNome('');
    setSenha('');
    setErro('');
    botaoCadastro.current?.focus();
  }

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro('');
    setSucesso('');
    try {
      await api.post(rota, { email: email.trim(), ...(nome.trim() && { nome: nome.trim() }), ...(senha && { senha }) });
      fecharFormulario();
      setSucesso('Conta de terceiros cadastrada.');
      recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar a conta.');
    } finally {
      setEnviando(false);
    }
  }

  return <section className="equipamento-secao" aria-labelledby="prestador-usuarios-titulo">
    <div className="prestador-usuarios-cabecalho">
      <h3 id="prestador-usuarios-titulo">Usuários do prestador</h3>
      <button ref={botaoCadastro} type="button" className="btn btn-primary"
        aria-expanded={formularioAberto} aria-controls="prestador-usuario-formulario"
        disabled={enviando} onClick={() => {
          if (formularioAberto) fecharFormulario();
          else {
            setSucesso('');
            setFormularioAberto(true);
          }
        }}>{formularioAberto ? 'Fechar cadastro' : 'Cadastrar usuário'}</button>
    </div>
    {formularioAberto && <form id="prestador-usuario-formulario" onSubmit={(evento) => void cadastrar(evento)}>
      <div className="novo-equipamento-grade">
        <label className="field">Nome do usuário
          <input ref={primeiroCampo} value={nome} onChange={(e) => setNome(e.target.value)} minLength={3} disabled={enviando} />
        </label>
        <div className="field">
          <label htmlFor="prestador-usuario-email">E-mail do usuário</label>
          <input type="email" id="prestador-usuario-email" value={email} onChange={(evento) => setEmail(evento.target.value)}
            disabled={enviando} maxLength={254} required />
        </div>
        <div className="field">
          <label htmlFor="prestador-usuario-senha">Senha provisória</label>
          <input id="prestador-usuario-senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)}
            autoComplete="new-password" aria-describedby="prestador-usuario-senha-ajuda"
            minLength={15} maxLength={256} disabled={enviando} />
          <small id="prestador-usuario-senha-ajuda">Mínimo de 15 caracteres. Se ficar em branco, defina a senha depois na ficha do usuário.</small>
        </div>
        <div className="field">
          <label htmlFor="prestador-usuario-tipo">Tipo da conta</label>
          <input id="prestador-usuario-tipo" value="Terceiros" readOnly />
        </div>
      </div>
      <div className="inventario-lista-acoes">
        <button type="button" className="btn btn-outline" disabled={enviando} onClick={fecharFormulario}>Cancelar cadastro</button>
        <button type="submit" className="btn btn-primary" disabled={enviando || !email.trim()}>
          {enviando ? 'Salvando…' : 'Salvar usuário'}
        </button>
      </div>
    </form>}
    {erro && <p role="alert">{erro}</p>}
    {sucesso && <p role="status">{sucesso}</p>}
    {carregando && <p role="status">Carregando usuários…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {dados?.length ? <ul className="setores-lista">
      {dados.map((conta) => <li key={conta.id}>
        <Link to={`/configuracoes/usuarios/${conta.id}`}>{conta.nome ? `${conta.nome} · ${conta.email}` : conta.email}</Link>
        <StatusPill valor={conta.ativo ? 'ATIVO' : 'INATIVO'}>{conta.ativo ? 'Ativo' : 'Inativo'}</StatusPill>
      </li>)}
    </ul> : dados && !carregando && !falha && !formularioAberto && <p className="dado-apoio">Nenhum usuário cadastrado ainda.</p>}
  </section>;
}
