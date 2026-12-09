import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useAvisosDeRecados, useConversas } from '../hooks/useConversas';
import { acessosOperacao } from '../pages/operacao/acesso';
import type { AvisoUsuario, ConversaResumo } from '../types';
import { caminhoConversa, caminhoOrigem, codigoConversa, tituloConversa } from '../utils/conversas';
import { ContagemNaoLidas } from './ContagemNaoLidas';
import { NumeroChamado } from './NumeroChamado';

function agruparAvisos(avisos: AvisoUsuario[]) {
  const grupos = new Map<string, { aviso: AvisoUsuario; quantidade: number }>();
  for (const aviso of avisos) {
    const chave = aviso.href ?? aviso.id;
    const grupo = grupos.get(chave);
    if (grupo) grupo.quantidade += 1;
    else grupos.set(chave, { aviso, quantidade: 1 });
  }
  return [...grupos.values()];
}

function LinhaChamado({ conversa }: { conversa: ConversaResumo }) {
  const c = conversa;
  const origem = c.ultimoAutorPerfil === 'UNIDADE' ? 'Mensagem da Unidade'
    : c.ultimoAutorPerfil === 'TERCEIRIZADA' ? 'Mensagem do Prestador'
      : c.canalPrestador ? 'Conversa com o Prestador' : 'Conversa do Chamado';
  return <li className="inicio-mensagem-linha">
    <NumeroChamado codigo={codigoConversa(c)} para={caminhoOrigem(c.contexto, c.id)} />
    <Link to={caminhoConversa(c.contexto, c.id, c.canalPrestador)} className="inicio-mensagem">
      <span className="inicio-mensagem-corpo">
        <strong className="inicio-mensagem-titulo">{tituloConversa(c)}</strong>
        <span className="inicio-mensagem-origem">{[origem, c.unidade, c.setor].filter(Boolean).join(' · ')}</span>
        <span className="inicio-mensagem-trecho">{c.ultimoAutor}: {c.ultimoTexto}</span>
      </span>
      <ContagemNaoLidas total={c.naoLidas} />
    </Link>
  </li>;
}

export function MensagensInicio() {
  const { usuario, impersonando } = useAuth();
  const interno = usuario?.perfil === 'OPERADOR';
  const { conversas, erro, recarregar } = useConversas(usuario?.perfil !== 'SEM_ACESSO');
  const { avisos, erro: erroRecados } = useAvisosDeRecados(acessosOperacao(usuario).historico, true);
  if (usuario?.perfil === 'SEM_ACESSO') return null;
  const naoLidas = (conversas ?? []).filter(c => c.naoLidas > 0);
  const mensagensInternas = (avisos?.itens ?? []).filter(aviso =>
    aviso.tipo === 'COMUNICACAO_INTERSETORIAL' &&
    (!impersonando || !aviso.href?.startsWith('/conversas?canal=privadas&')));
  const privados = mensagensInternas.filter(a => a.href?.startsWith('/conversas?canal=privadas&'));
  const setor = mensagensInternas.filter(a => !privados.includes(a));
  const meus = interno ? naoLidas.filter(c => c.emAcompanhamento) : naoLidas;
  const equipe = interno ? naoLidas.filter(c => !c.emAcompanhamento) : [];
  const total = naoLidas.reduce((soma, c) => soma + c.naoLidas, 0) + mensagensInternas.length;
  const grupos = [
    { titulo: 'Para Mim', chamados: [], internos: privados, destino: '/conversas?canal=privadas' },
    { titulo: interno ? 'Chamados que Acompanho' : 'Meus Chamados', chamados: meus, internos: [], destino: '/conversas' },
    { titulo: 'Mensagens do Setor', chamados: equipe, internos: setor, destino: '/conversas' },
  ];

  return <section className="inicio-lista inicio-lista--mensagens" aria-labelledby="inicio-mensagens-titulo">
    <header className="inicio-lista-cabecalho inicio-mensagens-cabecalho">
      <div className="inicio-lista-titulo">
        <h3 id="inicio-mensagens-titulo">Mensagens Não Lidas</h3>
        {total > 0 && <span className="inicio-contagem" aria-label={`${total} mensagens não lidas`}>{total}</span>}
      </div>
      <Link to="/conversas" className="btn btn-outline">Central de Comunicação</Link>
    </header>
    <div className="inicio-lista-corpo">
      {erro && !conversas && <div className="inicio-estado-vazio" role="alert">
        <strong>Não foi possível carregar as mensagens</strong>
        <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button>
      </div>}
      {erroRecados && <p className="inicio-estado-vazio" role="alert">{erroRecados}</p>}
      {!conversas && !erro && <p className="inicio-estado-vazio" role="status">Carregando mensagens…</p>}
      {conversas && total === 0 && <div className="inicio-estado-vazio inicio-estado-vazio--ok">
        <strong>Nenhuma mensagem não lida</strong>
      </div>}
      {grupos.filter(grupo => grupo.chamados.length || grupo.internos.length).map(grupo => {
        const internos = agruparAvisos(grupo.internos);
        return <section className="inicio-mensagens-grupo" aria-label={grupo.titulo} key={grupo.titulo}>
          <h4>{grupo.titulo}</h4>
          <ul className="inicio-mensagens">
            {internos.slice(0, 5).map(({ aviso, quantidade }) => <li key={aviso.id}>
              <Link to={aviso.href ?? grupo.destino} className="inicio-mensagem">
                <span className="inicio-mensagem-corpo"><strong>{aviso.titulo}</strong>
                  <span className="inicio-mensagem-trecho">{aviso.mensagem}</span></span>
                <ContagemNaoLidas total={quantidade} />
              </Link>
            </li>)}
            {grupo.chamados.slice(0, 5).map(c => <LinhaChamado key={`${c.contexto}-${c.id}-${Boolean(c.canalPrestador)}`} conversa={c} />)}
          </ul>
          {(internos.length > 5 || grupo.chamados.length > 5) && <Link className="inicio-mensagens-mais" to={grupo.destino}>Ver Mais Conversas</Link>}
        </section>;
      })}
    </div>
  </section>;
}
