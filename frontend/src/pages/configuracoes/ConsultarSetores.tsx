import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { StatusPill } from '../../components/StatusPill';
import { useCarga } from '../../hooks/useCarga';
import type { Setor, Unidade } from '../../types';
import { normalizarNomeSetor } from './setoresSugeridos';

export function ConsultarSetores({ unidade, fechar }: { unidade: Unidade; fechar: () => void }) {
  const [busca, setBusca] = useState('');
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(unidade.id)}`),
    true,
    'Não foi possível carregar os setores.',
  );
  const setores = (dados ?? []).filter((setor) => normalizarNomeSetor(setor.nome).includes(normalizarNomeSetor(busca)));

  return <>
    <header className="setores-dialogo-cabecalho">
      <div>
        <h2 id="setores-dialogo-titulo">Setores Cadastrados</h2>
        <p>{unidade.nome}</p>
      </div>
      <button type="button" className="btn btn-outline" autoFocus onClick={fechar}>Fechar</button>
    </header>
    {carregando && <p role="status">Carregando setores…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {dados && !falha && <>
      <div className="field">
        <label htmlFor="setores-dialogo-busca">Buscar Setor</label>
        <input id="setores-dialogo-busca" value={busca} onChange={(evento) => setBusca(evento.target.value)} />
      </div>
      <p role="status">{setores.length} de {dados.length} setores</p>
      {setores.length ? <ul className="setores-lista setores-dialogo-lista">
        {setores.map((setor) => <li key={setor.id}>
          <span>{setor.nome}</span>
          <StatusPill valor={setor.ativo ? 'ATIVO' : 'INATIVO'}>{setor.ativo ? 'Ativo' : 'Inativo'}</StatusPill>
        </li>)}
      </ul> : <p>{busca ? 'Nenhum setor encontrado.' : 'Nenhum setor cadastrado.'}</p>}
    </>}
    <footer className="setores-dialogo-acoes">
      <Link to={`/configuracoes/unidades/${unidade.id}/setores`} className="btn btn-primary" onClick={fechar}>Editar Setores</Link>
    </footer>
  </>;
}
