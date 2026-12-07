import { capitalizarPalavras } from '../utils/format';
import type { CSSProperties, ReactNode } from 'react';

// Fonte única da cor de status (ver "Cores de status" em documentation/DESIGN-SYSTEM.md):
//   verde    terminou bem ou está disponível
//   azul     em andamento, sem ninguém travando
//   amarelo  precisa de uma ação ou merece atenção
//   vermelho recusado ou com problema
//   cinza    encerrado ou inativo, sem juízo de valor (também é o padrão de um valor desconhecido)
// Roxo indica avaliação técnica; turquesa indica espera pela execução.
const CORES: Record<string, 'green' | 'blue' | 'yellow' | 'red' | 'gray' | 'purple' | 'teal'> = {
  // Estado de conservação
  OTIMO: 'green',
  BOM: 'green',
  REGULAR: 'yellow',
  RUIM: 'red',
  PESSIMO: 'red',
  // Equipamento
  ATIVO: 'green',
  EM_MANUTENCAO: 'yellow',
  EMPRESTADO: 'blue',
  CEDIDO: 'gray',
  BAIXADO: 'gray',
  // Manutenção e solicitação
  PENDENTE_APROVACAO: 'yellow',
  AGUARDANDO_AVALIACAO_TECNICA: 'purple',
  AGUARDANDO_VISTORIA: 'yellow',
  AVALIADO: 'blue',
  AGUARDANDO_ORCAMENTO: 'blue',
  ORCAMENTO_REGISTRADO: 'yellow',
  AGUARDANDO_EXECUCAO: 'teal',
  EM_EXECUCAO: 'blue',
  EXECUTADO: 'yellow',
  AGUARDANDO_RETORNO: 'yellow',
  AGUARDANDO_MEDICAO: 'yellow',
  REENCAMINHAMENTO_SOLICITADO: 'yellow',
  BLOQUEADO: 'red',
  CONTESTADO: 'red',
  AGUARDANDO_SAIDA: 'yellow',
  AGUARDANDO_RECEBIMENTO: 'yellow',
  AGUARDANDO_ENTREGA: 'yellow',
  CONCLUIDA: 'green',
  NEGADA: 'red',
  ENCERRADA: 'gray',
  EXPIRADA: 'gray',
  RESERVADO: 'blue',
  AGUARDANDO_DISPONIBILIDADE: 'yellow',
  AGUARDANDO_VALIDACAO: 'yellow',
  // Pseudo-status de solicitação (ver statusExibido)
  DISPONIVEL_PARA_RESERVA: 'green',
  AGUARDANDO_RECOLHA_PATRIMONIO: 'yellow',
  AGUARDANDO_RECOLHA_BRANET: 'blue',
  // Atas
  ATIVA: 'green',
  VENCENDO: 'yellow',
  VENCIDA: 'red',
  INATIVA: 'gray',
  SALDO_BAIXO: 'red',
  // Manutenção cujo orçamento passou de 50% do preço de referência do item
  NAO_SUGERIDA: 'yellow',
  // Contratos
  RENOVACAO_PENDENTE: 'yellow',
  EXPIRADO: 'red',
  // Estoque
  OK: 'green',
  BAIXO: 'yellow',
  ESGOTADO: 'red',
  // Relatos de problema (ABERTO e EM_ANALISE: alguém precisa agir; RESOLVIDO: pronto)
  ABERTO: 'yellow',
  EM_ANALISE: 'blue',
  RESOLVIDO: 'green',
  // Cadastros e empréstimos
  INATIVO: 'gray',
  ATRASADO: 'red',
};

// Paleta por etapa de manutenção, incluindo os estados das programações.
const TONS_MANUTENCAO: Partial<Record<string, string>> = {
  PENDENTE_APROVACAO: '#ac4908',
  AGUARDANDO_AVALIACAO_TECNICA: '#6932a2',
  AGUARDANDO_VISTORIA: '#a52e76',
  AVALIADO: '#4c50aa',
  AGUARDANDO_ORCAMENTO: '#91600a',
  ORCAMENTO_REGISTRADO: '#786310',
  AGUARDANDO_EXECUCAO: '#137369',
  EM_EXECUCAO: '#155b9c',
  EXECUTADO: '#006e8a',
  AGUARDANDO_RETORNO: '#3f738d',
  AGUARDANDO_MEDICAO: '#655720',
  REENCAMINHAMENTO_SOLICITADO: '#8b4e65',
  BLOQUEADO: '#7b2831',
  CONTESTADO: '#a21e52',
  CONCLUIDA: '#206a40',
  NEGADA: '#ad241b',
  ENCERRADA: '#465363',
  BAIXADO: '#705544',
  PROGRAMADA: '#536829',
  CANCELADA: '#655170',
};

export function corDoStatus(valor: string) {
  return CORES[valor] ?? 'gray';
}

/** Selo de status: texto com ponto colorido, na cor definida por `corDoStatus(valor)`. */
export function StatusPill({ valor, children }: { valor: string; children: ReactNode }) {
  const tom = TONS_MANUTENCAO[valor];
  const estilo = tom ? { '--status-tom': tom } as CSSProperties : undefined;
  return (
    <span style={estilo} className={`inventario-status${tom ? ' inventario-status--etapa' : ''} inventario-status--tom-${corDoStatus(valor)}`}>
      <span aria-hidden />
      {typeof children === 'string' ? capitalizarPalavras(children) : children}
    </span>
  );
}
