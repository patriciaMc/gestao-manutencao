export const COMUNICADO_LAYOUT = {
  id: 'COMUNICADO_LAYOUT',
  nome: 'Comunicar Pedido de Alteração de Layout no SEI',
  ajuda: 'Informe à Manutenção que a unidade já solicitou a alteração no SEI.',
} as const;

export const ATENDIMENTOS_CIVIS = [
  { id: 'CORRETIVA', nome: 'Manutenção Corretiva', ajuda: 'Reparo de um problema no prédio ou no setor.' },
  { id: 'PLACAS', nome: 'Confecção de Placas', ajuda: 'Placa nova, substituição ou atualização da identificação de uma sala.' },
  { id: 'VISTORIA', nome: 'Solicitar Vistoria', ajuda: 'Registre o local e o motivo da avaliação presencial.' },
] as const;

export const ATENDIMENTOS_EQUIPAMENTOS = [
  { id: 'CORRETIVA', nome: 'Manutenção Corretiva', ajuda: 'Equipamento com defeito ou funcionando parcialmente.' },
  { id: 'PREVENTIVA', nome: 'Manutenção Preventiva', ajuda: 'Programar a revisão dos equipamentos da unidade.' },
  { id: 'INSTALACAO', nome: 'Instalação', ajuda: 'Montar ou colocar em funcionamento um item do inventário em um local já preparado.' },
  { id: 'DESINSTALACAO', nome: 'Desinstalação', ajuda: 'Desmontar e retirar um equipamento que já está instalado.' },
] as const;

export const GRUPOS_EQUIPAMENTOS = [
  { id: 'CADEIRA', nome: 'Cadeira Odontológica', filtro: /cadeira odont|equipo odont/ },
  { id: 'ODONTO', nome: 'Periféricos Odontológicos', filtro: /odonto|consultorio dent/ },
  { id: 'MEDICOS', nome: 'Equipamentos Médicos e de Enfermagem', filtro: /medic|enfermagem|equipamentos de saude|esteriliz/ },
  { id: 'AR', nome: 'Ar-condicionado', filtro: /ar.condicionado|climatiza|split/ },
  { id: 'EXAUSTAO', nome: 'Exaustores e Ventilação', filtro: /exaust|ventila/ },
  { id: 'BEBEDOURO', nome: 'Bebedouros', filtro: /bebedouro|purificador de agua/ },
  { id: 'PORTAO', nome: 'Portões Eletrônicos', filtro: /portao|portoes/ },
  { id: 'PORTA', nome: 'Portas Automáticas', filtro: /porta automatica|porta eletronica|portas automaticas/ },
  { id: 'TRANSPORTE', nome: 'Elevadores e Escadas Rolantes', filtro: /elevador|escada rolante|transporte vertical/ },
  { id: 'TODOS', nome: 'Outros / Consultar Todo o Inventário', filtro: null },
] as const;

export const CRONOGRAMAS_EQUIPAMENTOS = [
  { id: 'CADEIRA', titulo: 'Preventiva · Cadeira Odontológica', descricao: 'Cadeiras e equipos odontológicos.' },
  { id: 'ODONTO', titulo: 'Preventiva · Periféricos Odontológicos', descricao: 'Aparelhos e acessórios do consultório odontológico.' },
  { id: 'EXAUSTAO', titulo: 'Preventiva · Exaustores e Ventilação', descricao: 'Exaustores e sistemas de ventilação.' },
  { id: 'MEDICOS', titulo: 'Preventiva · Equipamentos Médicos e de Enfermagem', descricao: 'Aparelhos de assistência, diagnóstico e monitoramento.' },
  { id: 'AR', titulo: 'Preventiva · Ar-condicionado', descricao: 'Revisão de aparelhos de climatização.' },
  { id: 'PMOC', titulo: 'PMOC · Climatização', descricao: 'Programação do Plano de Manutenção, Operação e Controle.' },
] as const;

export function tituloCronogramaEquipamentos(grupo: string | null) {
  const cronograma = CRONOGRAMAS_EQUIPAMENTOS.find(({ id }) => id === grupo);
  if (cronograma) return cronograma.titulo;
  const categoria = GRUPOS_EQUIPAMENTOS.find(({ id }) => id === grupo && id !== 'TODOS');
  return categoria ? `Preventiva · ${categoria.nome}` : 'Preventiva de equipamentos';
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function pertenceAoGrupo(grupo: string | null, tipo: { nome: string; categoria?: { nome: string } | null }) {
  const filtro = GRUPOS_EQUIPAMENTOS.find(({ id }) => id === (grupo === 'PMOC' ? 'AR' : grupo))?.filtro;
  if (!filtro) return true;
  const nome = normalizar(tipo.nome);
  const texto = grupo === 'CADEIRA' ? nome : normalizar(`${tipo.nome} ${tipo.categoria?.nome ?? ''}`);
  return filtro.test(texto) && (grupo !== 'ODONTO' || !GRUPOS_EQUIPAMENTOS[0].filtro.test(nome));
}

export const INFRAESTRUTURA_PATRIMONIO = [
  { id: 'REDE', nome: 'Infraestrutura de Rede', categoria: /^rede|tecnologia/, ajuda: 'Ponto de rede, eletroduto ou passagem de cabos.' },
  { id: 'ELETRICA', nome: 'Infraestrutura Elétrica', categoria: /^eletrica/, ajuda: 'Tomada, circuito ou ponto de energia para o equipamento.' },
  { id: 'HIDRAULICA', nome: 'Infraestrutura Hidráulica', categoria: /^hidraulica/, ajuda: 'Ponto de água, escoamento ou dreno para instalação.' },
] as const;

export function categoriaDaInfraestrutura(infra: typeof INFRAESTRUTURA_PATRIMONIO[number], nome: string) {
  return infra.categoria.test(normalizar(nome));
}
