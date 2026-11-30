import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';
import type { Contrato } from '../../types';
import { formatarData } from '../../utils/format';

export function ContratosDoPrestador({ prestadorId }: { prestadorId: string }) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Contrato[]>('/contratos').then((itens) => itens.filter((c) => c.prestadorId === prestadorId)),
    true, 'Não foi possível consultar os contratos.',
  );
  return <section className="equipamento-secao" aria-labelledby="prestador-contratos-titulo">
    <div className="page-header">
      <h3 id="prestador-contratos-titulo">Contratos e serviços</h3>
      <Link to={`/contratos/novo?prestadorId=${encodeURIComponent(prestadorId)}`} className="btn btn-primary">Novo contrato</Link>
    </div>
    {carregando && <p role="status">Carregando contratos…</p>}
    {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar novamente</button></p>}
    {dados?.length === 0 && <p>Nenhum contrato vinculado.</p>}
    {dados?.map((contrato) => <div className="field" key={contrato.id}>
      <Link to={`/contratos/${contrato.id}`}>Contrato {contrato.numero}</Link>
      <p>{contrato.objeto} · {formatarData(contrato.vigenciaInicio)} a {formatarData(contrato.vigenciaFim)}</p>
      <ul>{contrato.itens.map((item) => {
        const cobertura = [item.preventiva && 'Preventiva', item.corretiva && 'Corretiva', item.forneceMateriais && 'Materiais'].filter(Boolean);
        return <li key={item.id}>{[item.modalidade === 'CIVIL' ? 'Civil' : item.modalidade === 'EQUIPAMENTO' ? 'Equipamentos' : null,
          item.categoriaCivil?.nome ?? item.categoriaEquipamento?.nome, item.tipoEquipamento?.nome, item.servico.nome,
          cobertura.join(', ')].filter(Boolean).join(' · ')}</li>;
      })}</ul>
    </div>)}
  </section>;
}
