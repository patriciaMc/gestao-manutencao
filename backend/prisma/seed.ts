import { TODAS_PERMISSOES } from '../src/lib/permissoes';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Unidades — só existem 2 galpões operacionais reais (feedback do cliente)
  const galpao = await prisma.unidade.upsert({
    where: { nome: 'Galpão CIAD/Branet' },
    update: {},
    create: {
      nome: 'Galpão CIAD/Branet',
      tipo: 'GALPAO',
      endereco: 'R. do Almoxarifado, 100 - Joinville',
      emailBase: 'galpao.ciad@joinville.sc.gov.br',
    },
  });
  const galpaoGuanabara = await prisma.unidade.upsert({
    where: { nome: 'Galpão Guanabara' },
    update: {},
    create: {
      nome: 'Galpão Guanabara',
      tipo: 'GALPAO',
      endereco: 'R. Guanabara, s/n - Joinville',
      emailBase: 'galpao.guanabara@joinville.sc.gov.br',
    },
  });
  const nomesUnidades: Array<[string, 'UBSF' | 'UPA' | 'PA' | 'FARMACIA' | 'SERVICO_ESPECIAL' | 'UNIDADE_ADMINISTRATIVA']> = [
    ['UBS Centro', 'UBSF'],
    ['UBS Norte', 'UBSF'],
    ['UBS Sul', 'UBSF'],
    ['UPA Norte', 'UPA'],
    ['PA Boa Vista', 'PA'],
    ['Farmácia Central', 'FARMACIA'],
    ['UME Guanabara', 'UNIDADE_ADMINISTRATIVA'],
    ['CAC', 'SERVICO_ESPECIAL'],
  ];
  const unidades: Record<string, string> = {};
  for (const [nome, tipo] of nomesUnidades) {
    const u = await prisma.unidade.upsert({
      where: { nome },
      update: {},
      create: {
        nome,
        tipo,
        endereco: `Joinville - SC`,
        emailBase: `${nome.toLowerCase().replace(/\s/g, '.')}@joinville.sc.gov.br`,
      },
    });
    unidades[nome] = u.id;
  }

  // Usuários (um por perfil). O seed é demonstrativo: todos são "usuário de teste" e aparecem no "Entrar como"
  const criarUsuario = (nome: string, email: string, matricula: string, perfil: 'OPERADOR' | 'UNIDADE' | 'GALPAO', unidadeId?: string) =>
    prisma.usuario.upsert({
      where: { email },
      update: {},
      // O seed é demonstrativo: o operador nasce com todas as permissões
      create: { nome, email, matricula, perfil, usuarioTeste: true, unidadeId: unidadeId ?? null, permissoes: perfil === 'OPERADOR' ? [...TODAS_PERMISSOES] : [] },
    });

  await criarUsuario('Samuel Andrade', 'gestor@joinville.sc.gov.br', '10001', 'OPERADOR');
  await criarUsuario('Carla Fiscal', 'manutencao@joinville.sc.gov.br', '10002', 'OPERADOR');
  const rodrigo = await criarUsuario('Rodrigo Silva', 'ubs.centro@joinville.sc.gov.br', '10003', 'UNIDADE', unidades['UBS Centro']);
  const ana = await criarUsuario('Ana Paula', 'ubs.norte@joinville.sc.gov.br', '10004', 'UNIDADE', unidades['UBS Norte']);
  const paulo = await criarUsuario('Paulo Roberto', 'galpao.user@joinville.sc.gov.br', '10005', 'GALPAO', galpao.id);

  // Responsáveis das unidades (usuários do sistema)
  await prisma.unidade.update({ where: { id: unidades['UBS Centro'] }, data: { responsavelId: rodrigo.id } });
  await prisma.unidade.update({ where: { id: unidades['UBS Norte'] }, data: { responsavelId: ana.id } });
  await prisma.unidade.update({ where: { id: galpao.id }, data: { responsavelId: paulo.id } });

  // Categorias e tipos (taxonomia e-Pública)
  const categorias: Array<[string, string, Array<[string, string]>]> = [
    ['Esterilização', '#0d4f7e', [['AUT-V21', 'Autoclave Vertical 21L'], ['AUT-V50', 'Autoclave Vertical 50L'], ['AUT-V75', 'Autoclave Vertical 75L'], ['AUT-H100', 'Autoclave Horizontal 100L']]],
    ['Laboratório', '#16a34a', [['MIC-BIN', 'Microscópio Binocular'], ['CEN-01', 'Centrífuga de Bancada']]],
    ['Refrigeração', '#2563eb', [['GEL-300', 'Geladeira Hospitalar 300L'], ['GEL-500', 'Geladeira Hospitalar 500L']]],
    ['Climatização', '#9333ea', [['AR-12K', 'Ar-condicionado Split 12.000 BTUs']]],
    ['Odontologia', '#d97706', [['CAD-ODO', 'Cadeira Odontológica']]],
  ];
  const tipos: Record<string, string> = {};
  for (const [nomeCategoria, cor, listaTipos] of categorias) {
    const categoria = await prisma.categoria.upsert({
      where: { nome: nomeCategoria },
      update: { cor },
      create: { nome: nomeCategoria, cor },
    });
    for (const [codigo, nome] of listaTipos) {
      const t = await prisma.tipoEquipamento.upsert({
        where: { codigo },
        update: {},
        create: { codigo, nome, categoriaId: categoria.id },
      });
      tipos[codigo] = t.id;
    }
  }

  // Preço de referência de alguns tipos de demonstração (base do alerta de 50% nos orçamentos de manutenção)
  for (const [codigo, preco] of Object.entries({ 'AUT-V75': 38000, 'GEL-300': 6500, 'AR-12K': 3800, 'CAD-ODO': 22000 })) {
    await prisma.tipoEquipamento.updateMany({ where: { codigo, preco: null }, data: { preco } });
  }

  // Equipamentos de demonstração
  const equipamentos: Array<{
    tombamento: string;
    tipo: string;
    unidade: string;
    estado: 'OTIMO' | 'BOM' | 'REGULAR' | 'RUIM' | 'PESSIMO';
    aquisicao: string;
    emenda?: boolean;
  }> = [
    { tombamento: '12345/2024', tipo: 'AUT-V75', unidade: 'UBS Centro', estado: 'BOM', aquisicao: '2024-01-14' },
    { tombamento: '12346/2024', tipo: 'AUT-H100', unidade: 'UBS Norte', estado: 'REGULAR', aquisicao: '2023-06-09' },
    { tombamento: '12347/2024', tipo: 'MIC-BIN', unidade: 'UME Guanabara', estado: 'OTIMO', aquisicao: '2024-03-21' },
    { tombamento: '12348/2023', tipo: 'AUT-V21', unidade: 'UBS Sul', estado: 'BOM', aquisicao: '2023-09-04' },
    { tombamento: '12349/2024', tipo: 'GEL-300', unidade: 'CAC', estado: 'OTIMO', aquisicao: '2024-02-17', emenda: true },
    { tombamento: '12350/2023', tipo: 'AUT-V50', unidade: 'UBS Centro', estado: 'PESSIMO', aquisicao: '2020-11-29' },
    { tombamento: '12351/2024', tipo: 'AR-12K', unidade: 'UBS Norte', estado: 'BOM', aquisicao: '2024-05-02' },
    { tombamento: '12352/2024', tipo: 'CAD-ODO', unidade: 'UBS Centro', estado: 'BOM', aquisicao: '2024-04-11' },
  ];
  for (const e of equipamentos) {
    const criado = await prisma.equipamento.upsert({
      where: { tombamento: e.tombamento },
      update: {},
      create: {
        tombamento: e.tombamento,
        descricao: `Equipamento ${e.tombamento}`,
        tipoEquipamentoId: tipos[e.tipo],
        unidadeId: unidades[e.unidade] ?? galpao.id,
        estadoConservacao: e.estado,
        emendaParlamentar: e.emenda ?? false,
        dataAquisicao: new Date(e.aquisicao),
      },
    });
    const jaTemMovimentacao = await prisma.movimentacao.findFirst({
      where: { equipamentoId: criado.id },
    });
    if (!jaTemMovimentacao) {
      await prisma.movimentacao.create({
        data: {
          equipamentoId: criado.id,
          tipo: 'CADASTRO',
          descricao: 'Cadastro inicial (seed)',
          unidadeDestinoId: criado.unidadeId,
        },
      });
    }
  }

  // Atas
  await prisma.ata.upsert({
    where: { numero: '045/2025' },
    update: { fornecedor: 'Equipamentos Médicos Ltda' },
    create: {
      numero: '045/2025',
      fornecedor: 'Equipamentos Médicos Ltda',
      descricao: 'Ata de registro de preços — equipamentos de esterilização',
      valorTotal: 250000,
      saldo: 180000,
      vencimento: new Date(Date.now() + 200 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.ata.upsert({
    where: { numero: '052/2024' },
    update: { fornecedor: 'Hospitalar Brasil' },
    create: {
      numero: '052/2024',
      fornecedor: 'Hospitalar Brasil',
      descricao: 'Ata de registro de preços — refrigeração e climatização',
      valorTotal: 320000,
      saldo: 12500,
      vencimento: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
    },
  });

  // Prestadores e serviços de contrato (cadastros de Configurações)
  const tecSaude = await prisma.prestadorServico.upsert({
    where: { nome: 'TecSaúde Manutenção Hospitalar Ltda.' },
    update: {},
    create: { nome: 'TecSaúde Manutenção Hospitalar Ltda.', cnpj: '12345678000190' },
  });
  const labEquip = await prisma.prestadorServico.upsert({
    where: { nome: 'LabEquip Serviços' },
    update: {},
    create: { nome: 'LabEquip Serviços', cnpj: '98765432000110' },
  });
  // Usuário da empresa prestadora (perfil Terceirizada), vinculado ao prestador
  await prisma.usuario.upsert({
    where: { email: 'terceirizada@tecsaude.com.br' },
    update: {},
    create: {
      nome: 'Técnico TecSaúde',
      email: 'terceirizada@tecsaude.com.br',
      matricula: '10090',
      perfil: 'TERCEIRIZADA',
      usuarioTeste: true,
      prestadorId: tecSaude.id,
    },
  });
  const servicos: Record<string, string> = {};
  for (const nome of [
    'Serviço de manutenção preventiva e corretiva',
    'Serviço de manutenção preventiva',
    'Serviço de calibração',
    'Serviço de manutenção predial',
  ]) {
    servicos[nome] = (
      await prisma.servicoContrato.upsert({ where: { nome_escopo: { nome, escopo: 'CATALOGO' } }, update: {}, create: { nome } })
    ).id;
  }

  // Contratos de manutenção e serviços
  // Dois itens de exemplo da tabela SINAPI (valores demonstrativos, não oficiais) para testar o orçamento do chamado civil
  for (const item of [
    { codigo: '99001', descricao: 'Troca de sifão de pia ou lavatório', unidade: 'un', tipo: 'SERVICO' as const, preco: 45, referencia: '2026-10' },
    { codigo: '99002', descricao: 'Mão de obra de encanador', unidade: 'h', tipo: 'SERVICO' as const, preco: 28, referencia: '2026-10' },
  ]) {
    const existe = await prisma.itemSinapi.findFirst({ where: { codigo: item.codigo, tabelaPrecoId: null } });
    if (!existe) await prisma.itemSinapi.create({ data: item });
  }

  await prisma.contrato.upsert({
    where: { numero: 'CONT-2025-001' },
    update: {},
    create: {
      numero: 'CONT-2025-001',
      prestadorId: tecSaude.id,
      objeto: 'Manutenção corretiva e preventiva de equipamentos médico-hospitalares',
      valorTotal: 65000,
      status: 'ATIVO',
      vigenciaInicio: new Date('2025-01-01'),
      vigenciaFim: new Date('2026-12-31'),
      itens: {
        create: [
          { servicoId: servicos['Serviço de manutenção preventiva e corretiva'], valor: 30000 },
          { servicoId: servicos['Serviço de manutenção preventiva'], valor: 15000 },
          { servicoId: servicos['Serviço de manutenção predial'], valor: 20000, descontoPercentual: 12 },
        ],
      },
    },
  });
  await prisma.contrato.upsert({
    where: { numero: 'CONT-2024-045' },
    update: {},
    create: {
      numero: 'CONT-2024-045',
      prestadorId: labEquip.id,
      objeto: 'Calibração periódica de equipamentos laboratoriais',
      valorTotal: 18500,
      status: 'RENOVACAO_PENDENTE',
      vigenciaInicio: new Date('2024-05-31'),
      vigenciaFim: new Date('2025-05-31'),
      itens: {
        create: [{ servicoId: servicos['Serviço de calibração'], valor: 18500 }],
      },
    },
  });

  // Estoque dos galpões (CIAD/Branet e Guanabara — os 2 pools reais)
  for (const [codigo, quantidade] of [
    ['AUT-V21', 8],
    ['AUT-V75', 2],
    ['MIC-BIN', 8],
  ] as Array<[string, number]>) {
    await prisma.estoqueGalpao.upsert({
      where: { tipoEquipamentoId_unidadeId: { tipoEquipamentoId: tipos[codigo], unidadeId: galpao.id } },
      update: {},
      create: {
        tipoEquipamentoId: tipos[codigo],
        unidadeId: galpao.id,
        quantidade,
        ultimaEntradaEm: new Date(),
      },
    });
  }
  for (const [codigo, quantidade] of [
    ['GEL-300', 4],
    ['CEN-01', 3],
  ] as Array<[string, number]>) {
    await prisma.estoqueGalpao.upsert({
      where: { tipoEquipamentoId_unidadeId: { tipoEquipamentoId: tipos[codigo], unidadeId: galpaoGuanabara.id } },
      update: {},
      create: {
        tipoEquipamentoId: tipos[codigo],
        unidadeId: galpaoGuanabara.id,
        quantidade,
        ultimaEntradaEm: new Date(),
      },
    });
  }

  console.log('Seed concluído.');
  console.log('Usuários de demonstração (sem senha: defina o acesso local em Configurações ou com o comando definir-senha):');
  console.log('  gestor@joinville.sc.gov.br      — Administrador');
  console.log('  manutencao@joinville.sc.gov.br  — Administrador');
  console.log('  ubs.centro@joinville.sc.gov.br  — Unidade (UBS Centro)');
  console.log('  galpao.user@joinville.sc.gov.br — Galpão');
  console.log('  terceirizada@tecsaude.com.br    — Terceirizada (TecSaúde)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
