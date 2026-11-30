import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import type { Contrato } from '../../types';
import { acoesContrato, cadastroDoContrato, novoContratoDoPrestador } from './fluxoPrestador';
import { formatarData } from '../../utils/format';

export function ContratosDoPrestador({ prestadorId, modalidade }: { prestadorId: string; modalidade: string }) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Contrato[]>('/contratos').then((itens) => itens.filter((c) => (c.prestadorId ?? c.prestador?.id) === prestadorId)),
    true, 'Não foi possível consultar os contratos.',
  );
  const contratosCivis = dados?.filter((contrato) => contrato.itens.some((item) => item.modalidade === 'CIVIL'));
  return <section id="contratos-vinculados" className="equipamento-secao" aria-labelledby="prestador-contratos-titulo">
    <div className="page-header">
      <h3 id="prestador-contratos-titulo">Contratos e serviços</h3>
      <Link to={novoContratoDoPrestador(prestadorId, modalidade)} className="btn btn-primary">Novo contrato</Link>
    </div>
    {carregando && <p role="status">Carregando contratos…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {dados?.length === 0 && <p>Nenhum contrato vinculado.</p>}
    {modalidade && dados && !dados.some((contrato) => contrato.itens.some((item) => item.modalidade === modalidade)) && <div className="inventario-lista-acoes prestador-acoes-civil">
      {acoesContrato(modalidade === 'CIVIL').map(({ id, rotulo }) => <Link key={id} to={novoContratoDoPrestador(prestadorId, modalidade, id)} className="btn btn-outline">{rotulo}</Link>)}
    </div>}
    {dados?.map((contrato) => <div className="field" key={contrato.id}>
      <Link to={`/contratos/${contrato.id}`}>Contrato {contrato.numero}</Link>
      <p>{contrato.objeto} · {formatarData(contrato.vigenciaInicio)} a {formatarData(contrato.vigenciaFim)}</p>
      <div className="inventario-lista-acoes prestador-acoes-civil">
        {acoesContrato(Boolean(contratosCivis?.includes(contrato))).map(({ id, rotulo }) => (
          <Link key={id} className="btn btn-outline" to={cadastroDoContrato(contrato.id, id)}>{rotulo}</Link>
        ))}
      </div>
      <ul>{contrato.itens.map((item) => {
        const cobertura = [item.preventiva && 'Preventiva', item.corretiva && 'Corretiva', item.forneceMateriais && 'Insumos'].filter(Boolean);
        return <li key={item.id}>{[item.modalidade === 'CIVIL' ? 'Civil' : item.modalidade === 'EQUIPAMENTO' ? 'Equipamentos' : null,
          item.categoriaManual ?? item.categoriaCivil?.nome ?? item.categoriaEquipamento?.nome, item.tipoEquipamentoManual ?? item.tipoEquipamento?.nome, item.somenteCobertura ? null : item.servico.nome,
          cobertura.join(', ')].filter(Boolean).join(' · ')}</li>;
      })}</ul>
    </div>)}
  </section>;
}
