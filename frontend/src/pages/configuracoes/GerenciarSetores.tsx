import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import type { Unidade } from '../../types';
import { SetoresDaUnidade } from './SetoresDaUnidade';

export function GerenciarSetores() {
  const { id } = useParams();
  const [erro, setErro] = useState('');
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Unidade[]>('/unidades?incluirInativos=true'),
    true,
    'Não foi possível carregar a unidade.',
  );
  const unidade = dados?.find((item) => item.id === id);

  return <section className="gestao-page equipamento-pagina" aria-labelledby="gestao-setores-titulo">
    <div className="page-header">
      <h2 id="gestao-setores-titulo">{unidade ? `Setores de ${unidade.nome}` : 'Setores da Unidade'}</h2>
      <Link to="/configuracoes/unidades" className="btn btn-outline">Voltar para Unidades</Link>
    </div>
    {carregando && <p role="status">Carregando unidade…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
    {dados && !unidade && <p role="alert">Unidade não encontrada.</p>}
    {erro && <div role="alert" className="error-banner">{erro} <button type="button" className="btn btn-outline" onClick={() => setErro('')}>Fechar Aviso</button></div>}
    {unidade && <SetoresDaUnidade key={unidade.id} unidadeId={unidade.id} tipoUnidade={unidade.tipo} onErro={setErro} />}
  </section>;
}
