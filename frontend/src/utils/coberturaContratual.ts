import type { Contrato, ContratoItem, Manutencao } from '../types';

export function contratosParaChamado(contratos: Contrato[], chamado: Manutencao) {
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  return contratos
    .filter((contrato) => contrato.ativo !== false && contrato.status !== 'EXPIRADO' &&
      (!contrato.vigenciaInicio || contrato.vigenciaInicio.slice(0, 10) <= hoje) &&
      (!contrato.vigenciaFim || contrato.vigenciaFim.slice(0, 10) >= hoje))
    .map((contrato) => ({ ...contrato, itens: contrato.itens.filter((item) => {
      if (item.categoriaManual || item.corretiva === false) return false;
      if (!item.modalidade) return true;
      if (item.modalidade !== chamado.tipo) return false;
      if (item.modalidade === 'CIVIL') return item.categoriaCivilId === chamado.categoriaCivilId;
      const tipo = chamado.equipamento?.tipoEquipamento;
      return Boolean(tipo && item.categoriaEquipamentoId === tipo.categoriaId &&
        (!item.tipoEquipamentoId || item.tipoEquipamentoId === chamado.equipamento?.tipoEquipamentoId));
    }) }))
    .filter((contrato) => contrato.itens.length > 0);
}

export function rotuloItemContrato(item: ContratoItem) {
  return [item.somenteCobertura ? null : item.servico.nome, item.categoriaCivil?.nome ?? item.categoriaEquipamento?.nome,
    item.tipoEquipamento?.nome].filter(Boolean).join(' · ');
}
