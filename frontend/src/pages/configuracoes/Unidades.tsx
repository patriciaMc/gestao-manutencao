import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ListaCadastro } from '../../components/ListaCadastro';
import type { Unidade } from '../../types';
import { ROTULO_COMPLEXIDADE_UNIDADE, ROTULO_TIPO_UNIDADE } from '../../utils/format';
import { StatusPill } from '../../components/StatusPill';

import { ConsultarSetores } from './ConsultarSetores';

const VISUALIZACOES = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'ativa', rotulo: 'Ativas' },
  { valor: 'inativa', rotulo: 'Inativas' },
];

export function Unidades() {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [distrito, setDistrito] = useState('');
  const [predioId, setPredioId] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [unidadeSelecionada, setUnidadeSelecionada] = useState<Unidade | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  function carregar() {
    setCarregando(true);
    setErro(null);
    api
      .get<Unidade[]>('/unidades?incluirInativos=true')
      .then(setUnidades)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar as unidades.'))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  const distritos = [...new Set(unidades.flatMap((u) => u.distrito ? [u.distrito] : []))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const predios = [...new Map(unidades.flatMap((u) =>
    u.predioCompartilhado ? [[u.predioCompartilhado.id, u.predioCompartilhado] as const] : [],
  )).values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return (<>
    <ListaCadastro
      id="unidades"
      titulo="Unidades"
      nomes={{
        singular: 'unidade',
        plural: 'unidades',
        nenhum: 'Nenhuma unidade cadastrada',
        nenhumEncontrado: 'Nenhuma unidade encontrada',
      }}
      acoes={
        <Link to="/configuracoes/unidades/nova" className="btn btn-primary">
          Nova Unidade
        </Link>
      }
      filtros={<div className="unidades-filtros">
        <div className="field">
          <label htmlFor="filtro-distrito-unidades">Distrito</label>
          <select id="filtro-distrito-unidades" value={distrito} onChange={(e) => setDistrito(e.target.value)}>
          <option value="">Todos os Distritos</option>
            {distritos.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filtro-predio-unidades">Prédio Compartilhado</label>
          <select id="filtro-predio-unidades" value={predioId} onChange={(e) => setPredioId(e.target.value)}>
            <option value="">Todos os Prédios</option>
            {predios.map((item) => <option key={item.id} value={item.id}>
              {[item.nome, item.distrito, item.endereco].filter(Boolean).join(' · ')}
            </option>)}
          </select>
        </div>
      </div>}
      itens={unidades.filter((u) => (!distrito || u.distrito === distrito) && (!predioId || u.predioCompartilhadoId === predioId))}
      carregando={carregando}
      erro={erro}
      onRecarregar={carregar}
      chave={(u) => u.id}
      textoBusca={(u) => [u.nome, ROTULO_TIPO_UNIDADE[u.tipo], u.responsavel?.nome, u.emailBase, u.endereco, u.distrito, u.predio, u.unidadePrincipal?.nome, u.complexidade && ROTULO_COMPLEXIDADE_UNIDADE[u.complexidade]]}
      visualizacoes={VISUALIZACOES}
      correspondeVisualizacao={(u, valor) => (valor === 'ativa' ? u.ativo : !u.ativo)}
      colunas={[
        {
          titulo: 'Unidade',
          celula: (u) => (
            <>
              <Link
                className="inventario-equipamento-link"
                to={`/configuracoes/unidades/${u.id}`}
                aria-label={`Editar unidade ${u.nome}`}
              >
                {u.nome}
              </Link>
              <div className="cadastro-sub">{ROTULO_TIPO_UNIDADE[u.tipo] ?? u.tipo}</div>
              {u.unidadePrincipal && !u.predioCompartilhado && <div className="cadastro-sub">Subunidade de {u.unidadePrincipal.nome}</div>}
            </>
          ),
        },
        { titulo: 'Distrito', celula: (u) => u.distrito ?? '—' },
        { titulo: 'Prédio', celula: (u) => u.predio ?? '—' },
        { titulo: 'Classificação', celula: (u) => u.complexidade ? ROTULO_COMPLEXIDADE_UNIDADE[u.complexidade] : '—' },
        { titulo: 'Endereço', celula: (u) => u.endereco ?? u.predioCompartilhado?.endereco ?? '—', larga: true },
        { titulo: 'Coordenação / Responsável', celula: (u) => u.responsavel?.nome ?? '—' },
        { titulo: 'E-mail', celula: (u) => u.emailBase ?? '—', larga: true },
        {
          titulo: 'Status',
          celula: (u) => (
            <StatusPill valor={u.ativo ? 'ATIVA' : 'INATIVA'}>{u.ativo ? 'Ativa' : 'Inativa'}</StatusPill>
          ),
        },
        { titulo: 'Gestão', celula: (u) => <Link className="btn btn-outline"
          to={`/configuracoes/unidades/${u.id}/gestao`}>Dados e Documentos</Link> },
        {
          titulo: 'Setores',
          celula: (u) => <button type="button" className="btn btn-outline" aria-label={`Ver setores de ${u.nome}`}
            onClick={() => { setUnidadeSelecionada(u); dialogo.current?.showModal(); }}>
            Ver Setores
          </button>,
        },
      ]}
    />
    <dialog ref={dialogo} className="setores-dialogo" aria-labelledby="setores-dialogo-titulo"
      onClose={() => setUnidadeSelecionada(null)}>
      {unidadeSelecionada && <ConsultarSetores key={unidadeSelecionada.id} unidade={unidadeSelecionada}
        fechar={() => dialogo.current?.close()} />}
    </dialog>
  </>);
}
