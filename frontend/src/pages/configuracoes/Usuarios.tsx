import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ListaCadastro } from '../../components/ListaCadastro';
import type { Usuario } from '../../types';
import { ROTULO_TIPO_CONTA } from '../../utils/permissoes';
import { ROTULO_PERFIL } from '../../utils/format';
import { StatusPill } from '../../components/StatusPill';

export interface UsuarioLista extends Usuario {
  unidade?: { nome: string } | null;
  ativo: boolean;
  contaDemonstracao?: boolean;
}

const VISUALIZACOES = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'ativo', rotulo: 'Ativos' },
  { valor: 'inativo', rotulo: 'Inativos' },
  { valor: 'teste', rotulo: 'Usuários de Teste' },
];

export function Usuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioLista[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  function carregar() {
    setCarregando(true);
    setErro(null);
    api
      .get<UsuarioLista[]>('/usuarios')
      .then(setUsuarios)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os usuários.'))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  return (
      <ListaCadastro
        id="usuarios"
        titulo="Usuários"
        nomes={{
          singular: 'usuário',
          plural: 'usuários',
          nenhum: 'Nenhum usuário cadastrado',
          nenhumEncontrado: 'Nenhum usuário encontrado',
        }}
        acoes={<>
          <Link to="/configuracoes/usuarios/pedidos-acesso" className="btn btn-outline">Solicitações de Perfil</Link>
          <Link to="/configuracoes/usuarios/novo" className="btn btn-primary">
            Novo Usuário
          </Link>
        </>}
        itens={usuarios}
        carregando={carregando}
        erro={erro}
        onRecarregar={carregar}
        chave={(u) => u.id}
        textoBusca={(u) => [u.nome, u.email, u.matricula, u.numeroUsuarioPrefeitura, u.ipFixo, u.unidade?.nome, u.prestadorNome, u.tipoConta ? ROTULO_TIPO_CONTA[u.tipoConta] : undefined]}
        visualizacoes={VISUALIZACOES}
        correspondeVisualizacao={(u, valor) => (valor === 'teste' ? Boolean(u.usuarioTeste) : valor === 'ativo' ? u.ativo : !u.ativo)}
        colunas={[
          {
            titulo: 'Usuário',
            celula: (u) => (
              <>
                <div className="usuario-nome-linha">
                  <Link
                    className="inventario-equipamento-link"
                    to={`/configuracoes/usuarios/${u.id}`}
                    aria-label={`${u.contaDemonstracao ? 'Consultar' : 'Editar'} usuário ${u.nome}`}
                  >
                    {u.nome}
                  </Link>
                  {u.usuarioTeste && (
                    <span className="usuario-selo-teste">
                      <StatusPill valor="USUARIO_TESTE">Teste</StatusPill>
                    </span>
                  )}
                </div>
                <div className="cadastro-sub">{u.email}</div>
              </>
            ),
          },
          { titulo: 'Matrícula', celula: (u) => u.matricula },
          {
            titulo: 'Perfil',
            celula: (u) => (
              <>
                <div>{u.tipoConta ? `${ROTULO_PERFIL[u.perfil]} · ${ROTULO_TIPO_CONTA[u.tipoConta]}` : ROTULO_PERFIL[u.perfil]}</div>
                <div className="cadastro-sub">{u.prestadorNome ?? u.unidade?.nome ?? u.unidadeNome ?? '—'}</div>
              </>
            ),
          },
          {
            titulo: 'Status',
            celula: (u) => (
              <StatusPill valor={u.ativo ? 'ATIVO' : 'INATIVO'}>{u.ativo ? 'Ativo' : 'Inativo'}</StatusPill>
            ),
          },
        ]}
      />
  );
}
