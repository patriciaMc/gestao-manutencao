(() => {
  const email = 'demo@exemplo.org';
  const senha = 'triagem-demonstracao';
  const token = 'sessao-ficticia-sgp';
  const tokenUnidade = 'sessao-ficticia-unidade';
  const tokenTecnico = 'sessao-ficticia-tecnico';
  const unidade = { id: 'unidade-demo', nome: 'UBSF Jardim Âmbar', tipo: 'UBSF' };
  const pdca = ['GOVERNANCA_GERIR', 'GOVERNANCA_ATESTAR', 'GOVERNANCA_VALIDAR', 'GOVERNANCA_AUTORIZAR'];
  const usuario = {
    id: 'operador-demo', nome: 'Patricia Maciel · Teste', email, matricula: 'DEMO',
    perfil: 'OPERADOR', unidadeId: unidade.id, unidadeNome: unidade.nome,
    permissoes: [...pdca, 'PLANEJAMENTO_EDITAR', 'ORCAMENTOS_EDITAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_FISCALIZAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'ESTOQUE_GERENCIAR', 'CONFIGURACOES_GERENCIAR', 'USUARIOS_ADMINISTRAR', 'CONTRATOS_GERENCIAR', 'ATAS_GERENCIAR', 'SOLICITACOES_GERENCIAR', 'RELATORIOS_VISUALIZAR', 'PROJETOS_GERENCIAR'],
  };
  const permissoesConhecidas = new Set([
    ...usuario.permissoes, 'MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR',
    'PLANEJAMENTO_CONSULTAR', 'ORCAMENTOS_CONSULTAR', 'CONTRATOS_CONSULTAR', 'ATAS_CONSULTAR', 'MONITORAMENTO_CONTRATUAL_CONSULTAR',
    'CONTRATOS_FINANCEIRO_CONSULTAR', 'CONVERSAS_CIVIL_RECEBER', 'CONVERSAS_EQUIPAMENTOS_RECEBER', 'PBA_CONFERIR_ITENS',
  ]);
  const perfilUnidade = { ...usuario, id: 'usuario-unidade-demo', nome: 'Unidade · Teste', email: 'unidade@exemplo.org', perfil: 'UNIDADE', permissoes: [] };
  const colegaUnidade = { ...perfilUnidade, id: 'colega-unidade-demo', nome: 'Colega da unidade · Teste', email: 'colega@exemplo.org' };
  const perfilOutraUnidade = { ...perfilUnidade, id: 'unidade-vale-demo', nome: 'UBSF Vila do Ipê · Teste',
    email: 'unidade-vale@exemplo.org', unidadeId: 'unidade-vale', unidadeNome: 'UBSF Vila do Ipê' };
  const perfilTecnico = { ...usuario, id: 'tecnico-demo', nome: 'Técnico · Teste', email: 'tecnico@exemplo.org', tipoConta: 'TECNICO',
    permissoes: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'GOVERNANCA_ATESTAR', 'PBA_CONFERIR_ITENS', 'ORCAMENTOS_CONSULTAR'] };
  const tokenPrestador = 'sessao-ficticia-prestador';
  const perfilPrestador = {
    id: 'usuario-prestador-demo', nome: 'Prestador · Teste', email: 'prestador@exemplo.org',
    perfil: 'TERCEIRIZADA', unidadeId: null, prestadorId: 'prestador-demo',
    prestadorNome: 'Prestador de demonstração', permissoes: [],
  };
  const perfis = new Map([[token, usuario], [tokenUnidade, perfilUnidade], ['sessao-ficticia-colega', colegaUnidade], ['sessao-ficticia-unidade-vale', perfilOutraUnidade], [tokenTecnico, perfilTecnico], [tokenPrestador, perfilPrestador]]);
  const categorias = [
    [1, "Hidráulica", "Tubulações de água, torneiras, registros, vazamentos na rede de abastecimento e pontos de água."],
    [2, "Cobertura", null],
    [3, "Elétrica", "Tomadas, interruptores, iluminação, circuitos elétricos, disjuntores e instalações elétricas prediais."],
    [9, "Civil / Estrutural", "Avaliação e reparos em elementos construtivos e estruturais, com responsabilidade técnica quando exigida."],
    [10, "Marcenaria", "Fabricação, instalação, ajuste e reparo de armários, balcões, bancadas, gavetas, prateleiras e móveis planejados ou fixos."],
    [11, "Pintura", "Pintura interna e externa, recuperação de superfícies e acabamento."],
    [12, "Artefatos", "Fixação de suportes, prateleiras, dispensadores, saboneteiras, espelhos e acessórios fixos."],
    [13, "Acesso / Segurança", "Manutenção de fechaduras, cadeados, portões, grades e dispositivos físicos de controle de acesso."],
    [14, "Área Externa", "Reparos em calçadas, passeios, pátios, muros, cercamentos e estruturas externas."],
    [15, "Rede / Tecnologia", "Infraestrutura física de redes de dados, incluindo eletrodutos, canaletas, caixas de passagem e suportes, sem configuração de sistemas de TI."],
    [8, "Outros", "Serviços não enquadrados nas categorias existentes, mediante descrição detalhada e avaliação da Manutenção Civil."],
    [16, "Hidrossanitária", "Vasos sanitários, pias, sifões, ralos, esgoto, caixas de inspeção e sistemas de drenagem sanitária."],
    [17, "Climatização (Infraestrutura)", "Infraestrutura predial relacionada à instalação de ar-condicionado, drenos, suportes e adequações."],
    [18, "Alvenaria", "Paredes, reboco, fissuras, reparos em estruturas não portantes e adequações físicas."],
    [19, "Pisos e revestimentos", "Pisos, azulejos, rodapés, revestimentos e piso tátil."],
    [20, "Cobertura e impermeabilização", "Reparos em telhados, impermeabilização e correção de infiltrações na cobertura. Não inclui serviços em calhas."],
    [21, "Esquadrias e vidraçaria", "Portas, janelas, fechaduras, dobradiças, vidros e ferragens."],
    [22, "Carpintaria e marcenaria", "Reparos e adequações em elementos fixos de madeira."],
    [23, "Serralheria", "Fabricação, instalação e reparos em grades, portões, corrimãos, estruturas metálicas, suportes e serviços de soldagem."],
    [40, "Confecção de Placas", "Confecção de placas de identificação e sinalização."],
    [24, "Acessibilidade", "Rampas, barras de apoio, corrimãos, adequações de circulação e acessibilidade predial."],
    [25, "Adequação de ambientes", "Alterações de layout, divisórias, adaptações de salas e reorganização física dos espaços."],
    [26, "Manutenção preventiva predial", "Inspeções, revisões e serviços preventivos programados."],
    [27, "Serviços gerais de manutenção civil", "Pequenos reparos e serviços prediais não enquadrados nas demais categorias, mediante avaliação da Manutenção Civil."],
    [28, "Carpintaria", "Construção, instalação e reparo de estruturas de madeira, batentes, portas, divisórias e elementos construtivos."],
    [29, "Calhas / Drenagem Pluvial", "Correção de entupimentos, vazamentos e problemas de drenagem pluvial nas calhas e tubulações de escoamento da água da chuva. Serviço de outra empresa."],
    [30, "Cobertura / Telhados", "Inspeção e reparos em telhados, substituição de telhas danificadas e correção de infiltrações na cobertura. Não inclui calhas."],
    [31, "Jardinagem / Poda de Pequeno Porte", "Manutenção de canteiros, retirada de vegetação rasteira e poda de pequenos arbustos e árvores de até 1 metro de altura."],
    [32, "Rede de Esgoto Sanitário — Cozinhas e Banheiros", "Rede de Esgoto Sanitário — Cozinhas e Banheiros"],
    [33, "Drenagem Pluvial", "Drenagem Pluvial"],
    [34, "Instalação de Exaustores", "Instalação de Exaustores"],
    [35, "Rede de Gases Medicinais", "Rede de Gases Medicinais"],
    [36, "Caçambas e Entulho", "Remoção de entulho e utilização de caçambas para resíduos de obras e manutenção."],
    [37, "Calhas", "Manutenção, limpeza, reparo e substituição de calhas de cobertura."],
    [38, "Forros e Gesso", "Manutenção e recuperação de forros, placas e elementos de gesso."],
    [39, "Portas e Fechaduras", "Manutenção de portas, fechaduras, dobradiças e acessórios de fechamento."],
    [4, "Infiltração", null],
    [5, "Alvenaria e pintura", null],
    [6, "Esquadrias e vidros", null],
    [7, "Climatização", null],
  ].map(([id, nome, significado], i) => ({
    id: 'categoria-' + id, nome, significado, ativo: ![2, 4, 5, 6, 7, 8].includes(id), ordem: i + 1,
    perguntas: id === 1 ? [{ id: 'pergunta-vazamento', texto: 'O vazamento é contínuo?', tipo: 'OPCOES',
      opcoes: ['Sim', 'Não'], obrigatoria: false, ordem: 0, ativo: true }] : [],
  }));
  const categoriaInventario = { id: 'climatizacao', nome: 'Climatização' };
  const tipoInventario = { id: 'tipo-ar', nome: 'Ar-condicionado', categoriaId: categoriaInventario.id, categoria: categoriaInventario };
  const equipamentos = [{
    id: 'equipamento-demo', tombamento: 'DEMO-015', descricao: 'Ar-condicionado da recepção',
    status: 'ATIVO', estadoConservacao: 'BOM', unidade, tipoEquipamentoId: tipoInventario.id, tipoEquipamento: tipoInventario,
    nomenclaturaEpublica: 'CONDICIONADOR DE AR TIPO SPLIT', setorId: 'unidade-demo-setor-1',
    setor: { id: 'unidade-demo-setor-1', nome: 'Recepção' },
  }];
  const unidadesIniciais = [
    unidade, { id: 'unidade-vale', nome: 'UBSF Vila do Ipê', tipo: 'UBSF' },
    { id: 'unidade-central', nome: 'UPA Horizonte de Papel', tipo: 'UPA' },
    { id: 'unidade-lagoa', nome: 'UPA Parque Âmbar', tipo: 'UPA' },
  ].map((item, indice) => ({ ...item, ativo: true, endereco: `Via Cenário, ${100 + indice}`, emailBase: `unidade${indice + 1}@exemplo.invalid` }));
  const galpoesDemo = [
    { id: 'galpao-ciad-demo', nome: 'Galpão CIAD/Branet', email: 'galpao-ciad@exemplo.org' },
    { id: 'galpao-guanabara-demo', nome: 'Galpão Guanabara', email: 'galpao-guanabara@exemplo.org' },
  ];
  const setoresIniciais = unidadesIniciais.flatMap((item) =>
    (item.tipo === 'UPA' ? ['Recepção', 'Classificação de risco', 'Sala vermelha', 'Observação adulta', 'Raio X']
      : ['Recepção', 'Consultório médico', 'Sala de vacinação', 'Farmácia', 'Sala de curativos'])
      .map((nome, indice) => ({ id: `${item.id}-setor-${indice + 1}`, unidadeId: item.id, nome, ativo: true, _count: { manutencoes: 0 } })));
  const setoresComuns = [
    'Banheiro feminino', 'Banheiro masculino', 'Banheiro PCD feminino', 'Banheiro PCD masculino',
    'Sanitário', 'Sanitário feminino', 'Sanitário masculino', 'Vestiário feminino', 'Vestiário masculino',
    'Vestiário feminino de funcionários', 'Vestiário masculino de funcionários',
    'Corredor', 'Área externa', 'Fachada', 'Fundos', 'Lateral',
  ];
  const setoresCadastrados = () => {
    const cadastrados = carregarInventario('setores-demo', setoresIniciais);
    const chave = (unidadeId, nome) => unidadeId + ':' + nome.trim().toLocaleLowerCase('pt-BR');
    const existentes = new Set(cadastrados.map((setor) => chave(setor.unidadeId, setor.nome)));
    const comuns = carregarInventario('unidades', unidadesIniciais).flatMap((item) =>
      setoresComuns.flatMap((nome, indice) => existentes.has(chave(item.id, nome)) ||
        cadastrados.some((setor) => setor.id === item.id + '-setor-comum-' + (indice + 1)) ? [] : [{
        id: item.id + '-setor-comum-' + (indice + 1), unidadeId: item.id, nome, ativo: true, _count: { manutencoes: 0 },
      }]));
    return [...cadastrados, ...comuns];
  };
  const catalogoInicial = [
    { ...categoriaInventario, tipos: [tipoInventario] },
    { id: 'mobiliario', nome: 'Mobiliário', tipos: [{ id: 'tipo-cadeira', nome: 'Cadeira de atendimento', categoriaId: 'mobiliario', codigo: 'CAD' }] },
    { id: 'informatica', nome: 'Informática', tipos: [{ id: 'tipo-computador', nome: 'Computador', categoriaId: 'informatica', codigo: 'PC' }] },
    { id: 'saude', nome: 'Equipamentos de saúde', tipos: [{ id: 'tipo-balanca', nome: 'Balança clínica', categoriaId: 'saude', codigo: 'BAL' }] },
  ];
  const familiasManutencao = [
    ['odonto', 'Equipamentos odontológicos', 'Aparelhos usados no atendimento odontológico.', ['Cadeira odontológica', 'Periféricos odontológicos']],
    ['medicos', 'Equipamentos médicos', 'Aparelhos usados para examinar ou monitorar pacientes.', ['Monitor multiparamétrico', 'Eletrocardiógrafo']],
    ['enfermagem', 'Equipamentos de enfermagem', 'Aparelhos usados nos cuidados de enfermagem.', ['Bomba de infusão', 'Esfigmomanômetro']],
    ['transporte-vertical', 'Transporte vertical', 'Equipamentos que transportam pessoas ou cargas entre pisos.', ['Elevador', 'Escada rolante']],
    ['exaustao', 'Ventilação e exaustão', 'Equipamentos que retiram ou renovam o ar do ambiente.', ['Exaustor']],
    ['acessos', 'Automação de acessos', 'Equipamentos que abrem, fecham ou controlam entradas.', ['Portão eletrônico', 'Porta automática']],
  ].map(([id, nome, descricao, nomes]) => ({
    id, nome, descricao,
    tipos: nomes.map((tipo, indice) => ({ id: `tipo-${id}-${indice + 1}`, nome: tipo, categoriaId: id, codigo: `${id.toUpperCase()}-${indice + 1}` })),
  }));
  const bensManutencao = familiasManutencao.flatMap(({ id, nome, tipos }) => tipos.map((tipo) => ({
    id: `bem-${tipo.id}`, tombamento: `DEMO-${tipo.codigo}`, descricao: tipo.nome, tipoEquipamentoId: tipo.id,
    tipoEquipamento: { ...tipo, categoria: { id, nome } }, estadoConservacao: 'BOM', status: 'ATIVO',
    unidade: unidadesIniciais[0], dataAquisicao: null,
  })));
  const bensIniciais = [...equipamentos, ...catalogoInicial.flatMap((categoria, indice) => (
    Array.from({ length: [6, 15, 11, 8][indice] }, (_, i) => {
      const tipo = categoria.tipos[0];
      return {
        id: `bem-${indice}-${i}`, tombamento: `DEMO-${indice + 1}-${String(i + 1).padStart(2, '0')}`,
        descricao: tipo.nome, estadoConservacao: 'BOM', status: i % 7 === 0 ? 'EM_MANUTENCAO' : 'ATIVO',
        tipoEquipamentoId: tipo.id, tipoEquipamento: { ...tipo, categoria: { id: categoria.id, nome: categoria.nome } },
        unidade: unidadesIniciais[(i + indice) % 3], dataAquisicao: null,
      };
    })
  )), ...bensManutencao];
  catalogoInicial.push(...familiasManutencao);
  const carregarInventario = (chave, padrao) => JSON.parse(localStorage.getItem('sgp-previa-inventario-' + chave) || 'null') ?? padrao;
  const salvarInventario = (chave, dados) => localStorage.setItem('sgp-previa-inventario-' + chave, JSON.stringify(dados));
  const galpoesCadastrados = [...carregarInventario('unidades', unidadesIniciais)];
  let incluiuGalpao = false;
  for (const { id, nome, email } of galpoesDemo) {
    let galpao = galpoesCadastrados.find((item) => item.nome.trim().toLowerCase() === nome.toLowerCase());
    if (!galpao) {
      galpao = { id, nome, tipo: 'GALPAO', ativo: true };
      galpoesCadastrados.push(galpao);
      incluiuGalpao = true;
    }
    if (galpao.tipo !== 'GALPAO' || !galpao.ativo) continue;
    perfis.set('sessao-ficticia-' + id, {
      id: 'usuario-' + id, nome: nome + ' · Teste', email, perfil: 'GALPAO', matricula: id,
      unidadeId: galpao.id, unidadeNome: galpao.nome, permissoes: [],
    });
  }
  if (incluiuGalpao) salvarInventario('unidades', galpoesCadastrados);
  const inventarioFicticio = window.sgpInventarioFicticio;
  if (inventarioFicticio && !carregarInventario('inventario-ficticio-v1', false)) {
    const unidades = carregarInventario('unidades', unidadesIniciais);
    const setores = setoresCadastrados();
    const catalogo = carregarInventario('categorias', catalogoInicial);
    const bens = carregarInventario('bens', bensIniciais);
    for (const unidade of inventarioFicticio.unidades) {
      if (!unidades.some((item) => item.id === unidade.id)) unidades.push({ ...unidade, ativo: true });
      for (const [indice, nome] of unidade.setores.entries()) {
        if (!setores.some((item) => item.unidadeId === unidade.id && item.nome === nome)) {
          setores.push({ id: unidade.id + '-setor-fic-' + indice, unidadeId: unidade.id, nome, ativo: true, _count: { manutencoes: 0 } });
        }
      }
    }
    for (const bem of inventarioFicticio.bens) {
      if (bens.some((item) => item.tombamento === bem.tombamento)) continue;
      const unidadeId = inventarioFicticio.unidades[bem.unidade].id;
      const unidade = unidades.find((item) => item.id === unidadeId);
      const setor = setores.find((item) => item.unidadeId === unidadeId && item.nome === bem.setor);
      let categoria = catalogo.find((item) => item.nome === bem.categoria);
      if (!categoria) {
        categoria = { id: 'categoria-fic-' + bem.codigo, nome: bem.categoria, tipos: [] };
        catalogo.push(categoria);
      }
      let tipo = categoria.tipos.find((item) => item.nome === bem.tipo);
      if (!tipo) {
        tipo = { id: 'tipo-fic-' + bem.codigo, nome: bem.tipo, codigo: bem.codigo, categoriaId: categoria.id };
        categoria.tipos.push(tipo);
      }
      bens.push({ id: 'bem-' + bem.tombamento, tombamento: bem.tombamento, descricao: bem.descricao,
        tipoEquipamentoId: tipo.id, tipoEquipamento: { ...tipo, categoria: { id: categoria.id, nome: categoria.nome } },
        unidade, setorId: setor.id, setor: { id: setor.id, nome: setor.nome }, estadoConservacao: bem.estado, status: 'ATIVO' });
    }
    salvarInventario('unidades', unidades);
    salvarInventario('setores-demo', setores);
    salvarInventario('categorias', catalogo);
    salvarInventario('bens', bens);
    salvarInventario('inventario-ficticio-v1', true);
  }
  if (!carregarInventario('categorias-manutencao-v2', false)) {
    for (const [chave, novos, padrao] of [['categorias', familiasManutencao, catalogoInicial], ['bens', bensManutencao, bensIniciais]]) {
      const anteriores = carregarInventario(chave, padrao);
      const ids = new Set(anteriores.map((item) => item.id));
      const atualizados = chave === 'categorias' ? anteriores.map((item) => {
        const modelo = familiasManutencao.find((categoria) => categoria.id === item.id);
        return modelo && !item.descricao ? { ...item, descricao: modelo.descricao } : item;
      }) : anteriores;
      salvarInventario(chave, [...atualizados, ...novos.filter((item) => !ids.has(item.id))]);
    }
    salvarInventario('categorias-manutencao-v2', true);
  }
  function registroSolicitanteDaSessao(autor, unidadeRepresentada) {
    return { id:autor.id,nome:autor.nome,perfil:autor.perfil,
      origem:autor.perfil==='OPERADOR'?'SETOR_MANUTENCAO':autor.perfil==='UNIDADE'?'UNIDADE':'OUTRA',
      unidadeId:autor.unidadeId||null,unidadeNome:autor.perfil==='UNIDADE'?(autor.unidadeNome||null):null,
      ...(autor.perfil === 'OPERADOR' && unidadeRepresentada && {
        unidadeRepresentada: { id: unidadeRepresentada.id, nome: unidadeRepresentada.nome },
      }) };
  }
  const campos = {
    unidade, solicitante: { id:usuario.id,nome:usuario.nome,perfil:usuario.perfil }, solicitanteRegistro:registroSolicitanteDaSessao(usuario), localAfetado: 'Recepção',
    motivoNegacao: null, orcamentoValor: null, orcamentoDescricao: null, custoFinal: null,
    confirmadoUnidade: false, confirmadoGestor: false, laudoBaixa: null, dataConclusao: null,
  };
  const servicoDemo = { id: 'servico-demo', nome: 'Manutenção de demonstração', descricao: 'Atendimento preventivo e corretivo.',
    exigeAvaliacaoTecnica: false, exigeOrcamentoPrevio: false };
  const contratoDemo = {
    id: 'contrato-demo', numero: 'DEMO-01', status: 'ATIVO', prestadorId: 'prestador-demo', prestador: { id: 'prestador-demo', nome: 'Prestador de demonstração', manutencaoPredial: true, categoriasCivisIds: ['categoria-1'] },
    objeto: 'Manutenção preventiva e corretiva', processoSei: 'DEMO.2026/001',
    vigenciaInicio: '2026-01-01', vigenciaFim: '2027-01-01', ativo: true, valorTotal: '5000',
    itens: [{ id: 'item-demo', servicoId: servicoDemo.id, saldo: 5000, valor: '5000', descontoPercentual: '0', servico: servicoDemo }],
  };
  const contratoEmpenhosDemo = {
    ...contratoDemo, id: 'contrato-empenhos', numero: 'DEMO-EMPENHOS', valorTotal: '90',
    itens: [{ ...contratoDemo.itens[0], id: 'item-empenhos', valor: '90', saldo: 90, modalidade: 'CIVIL',
      categoriaCivilId: categorias[0].id, categoriaCivil: categorias[0] }],
  };
  const contratoEquipamentosDemo = {
    ...contratoDemo, id: 'contrato-equipamentos-demo', numero: 'DEMO-EQUIP-01',
    itens: [{ ...contratoDemo.itens[0], id: 'item-equipamentos-demo', modalidade: 'EQUIPAMENTO',
      categoriaEquipamentoId: equipamentos[0].tipoEquipamento.categoriaId }],
  };
  const prestadoresModelo = [
    {
      id: 'empresa-civil-ficticia', nome: 'Aurora Manutenção Predial (Fictícia)', cnpj: '00000000000001',
      telefone: null, email: 'aurora-predial@example.invalid', manutencaoPredial: true,
      categoriasCivisIds: [categorias[0].id], categoriasEquipamentosIds: [],
    },
    {
      id: 'empresa-equipamentos-ficticia', nome: 'Horizonte Equipamentos (Fictícia)', cnpj: '00000000000002',
      telefone: null, email: 'horizonte-equipamentos@example.invalid', manutencaoPredial: false,
      categoriasCivisIds: [], categoriasEquipamentosIds: [equipamentos[0].tipoEquipamento.categoriaId],
    },
  ];
  const prestadoresIniciais = [
    { ...contratoDemo.prestador, cnpj: null, telefone: null, email: null }, ...prestadoresModelo,
  ];
  function prestadoresCadastrados() {
    const lista = carregarInventario('prestadores', prestadoresIniciais);
    return [...lista, ...prestadoresModelo.filter(empresa => !lista.some(p => p.id === empresa.id))];
  }
  function modalidadesPrestador(empresa) {
    const modalidades = new Set(contratosCadastrados().filter(c => c.prestadorId === empresa.id)
      .flatMap(c => c.itens.map(item => item.modalidade).filter(Boolean)));
    if (empresa.manutencaoPredial || empresa.categoriasCivisIds?.length) modalidades.add('CIVIL');
    if (empresa.categoriasEquipamentosIds?.length) modalidades.add('EQUIPAMENTO');
    return [...modalidades];
  }
  const contratosModelo = [
    [contratoEmpenhosDemo, prestadoresModelo[0], 'DEMO-PREDIAL', 'Manutenção hidráulica predial', 'DEMO.2026/005'],
    [contratoEquipamentosDemo, prestadoresModelo[1], 'DEMO-CLIMATIZACAO', 'Manutenção de equipamentos de climatização', 'DEMO.2026/006'],
  ].map(([base, empresa, numero, objeto, processoSei]) => ({
    ...base, id: 'contrato-' + empresa.id, numero, objeto, processoSei,
    prestadorId: empresa.id, prestador: empresa, valorTotal: '5000',
    itens: [{ ...base.itens[0], id: 'item-' + empresa.id, valor: '5000', saldo: 5000 }],
  }));
  const permissoesTriagem = ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR'];
  const perfisModelo = [
    { tipoConta: 'GESTOR', nome: 'Gestão Geral', email: 'gestao-geral@example.invalid',
      perfil: 'OPERADOR', permissoes: [...permissoesConhecidas] },
    { tipoConta: 'TRIAGEM_PATRIMONIO', nome: 'Triagem Patrimonial', email: 'triagem-patrimonio@example.invalid',
      perfil: 'OPERADOR', permissoes: ['SOLICITACOES_GERENCIAR'] },
    { tipoConta: 'TRIAGEM_CIVIL', nome: 'Triagem Civil', email: 'triagem-civil@example.invalid',
      perfil: 'OPERADOR', permissoes: [...permissoesTriagem, 'CONVERSAS_CIVIL_RECEBER'] },
    { tipoConta: 'TRIAGEM_EQUIPAMENTOS', nome: 'Triagem de Equipamentos', email: 'triagem-equipamentos@example.invalid',
      perfil: 'OPERADOR', permissoes: [...permissoesTriagem, 'CONVERSAS_EQUIPAMENTOS_RECEBER'] },
    { tipoConta: 'PROJETOS_PBA', nome: 'Projetos e PBA', email: 'projetos-pba@example.invalid',
      perfil: 'OPERADOR', permissoes: ['PROJETOS_GERENCIAR'] },
    { tipoConta: 'GESTOR_PATRIMONIO', nome: 'Gerente de Patrimônio', email: 'gestor-patrimonio@example.invalid',
      perfil: 'OPERADOR', permissoes: [...pdca, 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'SOLICITACOES_GERENCIAR',
        'ESTOQUE_GERENCIAR', 'ATAS_GERENCIAR', 'RELATORIOS_VISUALIZAR'] },
    { tipoConta: 'GESTOR_MANUTENCAO', nome: 'Gerente de Manutenção', email: 'gestor-manutencao@example.invalid',
      perfil: 'OPERADOR', permissoes: [...pdca, ...permissoesTriagem, 'PLANEJAMENTO_EDITAR', 'ORCAMENTOS_EDITAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR',
        'MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR',
        'CONTRATOS_GERENCIAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR',
        'RELATORIOS_VISUALIZAR', 'CONVERSAS_CIVIL_RECEBER', 'CONVERSAS_EQUIPAMENTOS_RECEBER'] },
    ...[
      ['PATRIMONIO', 'Patrimônio', 'patrimonio'], ['CIVIL', 'Manutenção Civil', 'civil'], ['EQUIPAMENTOS', 'Equipamentos', 'equipamentos'],
    ].map(([setor, nome, email]) => ({
      tipoConta: 'ADMINISTRATIVO_' + setor, nome: 'Administrativo de ' + nome,
      email: 'administrativo-' + email + '@example.invalid', perfil: 'OPERADOR',
      permissoes: ['GOVERNANCA_VALIDAR', 'ATAS_GERENCIAR', 'MONITORAMENTO_CONTRATUAL_EDITAR', 'RELATORIOS_VISUALIZAR',
        ...(setor === 'PATRIMONIO' ? [] : ['CONTRATOS_CONSULTAR', 'ORCAMENTOS_CONSULTAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'CONTRATOS_FINANCEIRO_CONSULTAR'])],
    })),
    { tipoConta: 'ADMINISTRATIVO', nome: 'Administrativo', email: 'administrativo@example.invalid',
      perfil: 'OPERADOR', permissoes: ['MONITORAMENTO_CONTRATUAL_EDITAR', 'CONTRATOS_FINANCEIRO_CONSULTAR', 'CONTRATOS_CONSULTAR', 'ORCAMENTOS_CONSULTAR',
        'MANUTENCAO_CONSULTAR', 'MANUTENCAO_MEDICAO_PREPARAR', 'RELATORIOS_VISUALIZAR'] },
    ...prestadoresModelo.map((empresa, indice) => ({
      tipoConta: indice === 0 ? 'PRESTADOR_CIVIL' : 'PRESTADOR_EQUIPAMENTOS',
      nome: indice === 0 ? 'Prestador Civil' : 'Prestador de Equipamentos',
      email: indice === 0 ? 'prestador-civil@example.invalid' : 'prestador-equipamentos@example.invalid',
      perfil: 'TERCEIRIZADA', prestadorId: empresa.id, prestadorNome: empresa.nome, permissoes: [],
    })),
  ].map((modelo) => ({ id: modelo.tipoConta.toLowerCase() + '-demo', matricula: 'DEMO-' + modelo.tipoConta,
    unidadeId: null, ativo: true, usuarioTeste: true, ...modelo, nome: modelo.nome + ' · Teste' }));
  for (const conta of perfisModelo) perfis.set('sessao-ficticia-' + conta.id, conta);

  const movimentosDemo = [
    { id: 'dot-1', tipo: 'DOTACAO', codigo: '1111', valor: 4500 },
    { id: 'dot-2', tipo: 'DOTACAO', codigo: '2222', valor: 4500 },
    { id: 'emp-1', tipo: 'EMPENHO', codigo: '1111', numero: '1054/2026', data: '2026-11-21', valor: 1000 },
    { id: 'emp-2', tipo: 'EMPENHO', codigo: '2222', numero: '1055/2026', data: '2026-11-20', valor: 2000 },
    { id: 'conf-1', tipo: 'CONFIRMAR_EMPENHO', empenhoId: 'emp-1', data: '2026-11-21' },
    { id: 'conf-2', tipo: 'CONFIRMAR_EMPENHO', empenhoId: 'emp-2', data: '2026-11-20' },
    { id: 'anul-1', tipo: 'ANULACAO', empenhoId: 'emp-1', data: '2026-12-12', valor: 500 },
  ];
  function contratosCadastrados() {
    const lista = carregarInventario('contratos', [contratoDemo, contratoEmpenhosDemo]);
    return [...lista, ...[contratoEmpenhosDemo, contratoEquipamentosDemo, ...contratosModelo].filter((demo) => !lista.some((c) => c.id === demo.id))];
  }
  function atasCadastradas() {
    const atas = carregarInventario('atas', [{
      id: 'ata-demo', numero: 'DEMO-04', prestadorId: contratoDemo.prestadorId,
      fornecedor: contratoDemo.prestador.nome, descricao: 'Registro de preços de equipamentos',
      processoSei: 'DEMO.2026/004', valorTotal: '12000', saldo: '8500', vencimento: '2027-02-28', ativo: true,
    }]);
    if (carregarInventario('atas-modalidades-v1', false)) return atas;
    const exemplos = [
      ['CIVIL', 'DEMO-ATA-CIVIL', prestadoresModelo[0], 'Materiais de manutenção predial'],
      ['EQUIPAMENTO', 'DEMO-ATA-EQUIP', prestadoresModelo[1], 'Peças de manutenção de equipamentos'],
    ].map(([modalidade, numero, prestador, descricao]) => ({
      id: 'ata-demo-' + modalidade.toLowerCase(), numero, modalidade, prestadorId: prestador.id,
      fornecedor: prestador.nome, descricao, processoSei: 'SIM-SEI-' + numero,
      valorTotal: '6000', saldo: '6000', vencimento: '2027-12-31', ativo: true,
    }));
    const atualizadas = [...atas, ...exemplos.filter(exemplo => !atas.some(ata => ata.id === exemplo.id || ata.numero === exemplo.numero))];
    salvarInventario('atas', atualizadas);
    salvarInventario('atas-modalidades-v1', true);
    return atualizadas;
  }
  const acompanhamentoDemo = {
    versao: 1, arquivo: null, criadoEm: '2026-12-08T12:00:00.000Z', autorNome: 'Administrativo · Teste',
    dados: {
      itens: [{ campos: { periodo: 'CTR', item: '01', descricao: 'Reparo hidráulico de demonstração',
        unidade: 'h', quantidade: '20', unitario: '60' } }],
      empenhos: [{ campos: { periodo: 'CTR', dotacao: 'DEMO', numero: 'DEMO-EMP-01', item: '01',
        quantidade: '10', unitario: '60' } }],
      notas: [{ campos: { empenho: 'DEMO-EMP-01', item: '01', nota: 'DEMO-NF-01', quantidade: '5', unitario: '60' } }],
      certificacoes: [{ campos: { unidade: unidade.nome, descricao: 'Reparo hidráulico de demonstração',
        mes: 'Novembro', ano: '2026', total: '300' } }],
      observacoes: 'Acompanhamento fictício para simular a conferência pelo administrativo.',
    },
  };
  const exemplos = [
    ['Vazamento no corredor', 'A torneira apresenta vazamento contínuo.', 0, 'PENDENTE_APROVACAO'],
    ['Baixa pressão nas torneiras', 'A água chega com pouca pressão.', 0, 'PENDENTE_APROVACAO'],
    ['Goteira na cobertura', 'A recepção apresenta infiltração quando chove.', 1, 'AVALIADO'],
    ['Luminárias intermitentes', 'Três luminárias oscilam durante o atendimento.', 2, 'PENDENTE_APROVACAO'],
    ['Climatização da recepção', 'O aparelho liga, mas não refrigera.', null, 'PENDENTE_APROVACAO'],
    ['Revisão do ar-condicionado', 'Limpeza dos filtros concluída.', null, 'CONCLUIDA'],
    ['Troca de torneira', 'Foi restaurado o fluxo de água.', 0, 'CONCLUIDA'],
    ['Verificar infiltração no consultório', 'A triagem solicitou avaliação da origem da infiltração.', 1, 'AGUARDANDO_AVALIACAO_TECNICA'],
    ['Vistoria da iluminação da recepção', 'É necessário verificar os circuitos no local.', 2, 'AGUARDANDO_VISTORIA'],
  ].map(([titulo, descricaoProblema, categoria, status], i) => ({
    ...campos, unidade: i === 3 ? unidadesIniciais[1] : unidade, id: 'exemplo-' + (i + 1), numero: i + 1, titulo, descricaoProblema, status,
    tipo: categoria === null ? 'EQUIPAMENTO' : 'CIVIL',
    categoriaCivil: categorias[categoria] ?? null, categoriaCivilId: categorias[categoria]?.id ?? null,
    equipamento: categoria === null ? equipamentos[0] : null,
    criadoEm: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
  }));

  const agora = Date.now();
  [
    { titulo: 'Reparo de tubulação', prioridadeCivil: 'CRITICA', slaCivilVenceEm: new Date(agora - 3600000).toISOString() },
    { titulo: 'Reparo de registro', prioridadeCivil: 'MEDIA', slaCivilVenceEm: new Date(agora + 86400000).toISOString() },
    { titulo: 'Revisão das torneiras', prioridadeCivil: 'BAIXA', slaCivilVenceEm: null },
  ].forEach((dados, indice) => {
    const numero = indice + 10;
    exemplos.push({
      ...exemplos[0], ...dados, id: 'exemplo-' + numero, numero, status: 'AGUARDANDO_EXECUCAO',
      descricaoProblema: 'Serviço civil de demonstração.',
      contrato: contratoDemo, contratoItem: contratoDemo.itens[0],
      slaCivilIniciadoEm: new Date(agora - (indice === 0 ? 3 : 24) * 3600000).toISOString(),
    });
  });

  const execucaoMedicaoDemo = {
    ordemServico: { id: 'os-medicao-demo-13', numero: 1, equipe: 'Equipe de demonstração', escopo: 'Troca de registro',
      dataPrevista: exemplos[6].criadoEm, geradaEm: exemplos[6].criadoEm, entradaEm: exemplos[6].criadoEm,
      saidaEm: exemplos[6].criadoEm, executadaEm: exemplos[6].criadoEm, resultado: 'TOTAL', documentos: [] },
    linhasRelatorio: [{ id: 'linha-medicao-demo-13', tipo: 'SERVICO', descricao: 'Troca de registro para conferência',
      quantidade: '1', unidadeMedida: 'un', valorUnitario: '30.00', criadoEm: exemplos[6].criadoEm }],
  };
  const pecasFicticias = [
    { id: 'peca-demo-capacitor', codigo: 'PEC-CAP', descricao: 'Capacitor de ar-condicionado 35 µF', unidade: 'un', preco: '95.00' },
    { id: 'servico-demo-corretiva', codigo: 'SRV-CORR', descricao: 'Mão de obra de manutenção corretiva', unidade: 'h', preco: '85.00' },
  ];
  const ordemFicticiaAnexada = 'os-anexo-simulacao';
  const arDoIpe = bensIniciais.find(bem => bem.tipoEquipamentoId === tipoInventario.id && bem.unidade.id === 'unidade-vale');
  const cenariosMedicao = [
    ['modelo-medicao-equipamentos', 19, exemplos[5], contratosModelo[1], 'Simulação · Substituição de capacitor',
      'Capacitor substituído e climatização testada com a unidade.', pecasFicticias, true],
    ['modelo-execucao-equipamentos', 20, { ...exemplos[5], unidade: arDoIpe.unidade, equipamento: arDoIpe },
      contratosModelo[1], 'Simulação · Revisão dos filtros',
      'Filtros revisados. Anexe a OS de demonstração para avançar.', [pecasFicticias[1]], false],
    ['modelo-medicao-civil', 21, exemplos[6], contratosModelo[0], 'Simulação · Reparo de registro hidráulico',
      'Registro substituído e estanqueidade conferida.', [{ descricao: 'Reparo de registro hidráulico', unidade: 'un', preco: '120.00' }], true],
  ].map(([id, numero, base, contrato, titulo, relatorioExecucao, itens, pronto]) => ({
    ...base, id, numero, titulo, descricaoProblema: relatorioExecucao, contrato, contratoItem: contrato.itens[0],
    status: pronto ? 'AGUARDANDO_MEDICAO' : 'EXECUTADO', confirmadoUnidade: pronto, confirmadoGestor: pronto,
    tombamentoReferencia: base.equipamento?.tombamento ?? null, localAfetado: 'Recepção',
    orcamentoValor: null, custoFinal: pronto ? itens.reduce((soma, item) => soma + Number(item.preco), 0).toFixed(2) : null,
    ordemServico: {
      ...execucaoMedicaoDemo.ordemServico, id: 'os-' + id, numero, escopo: titulo, relatorioExecucao,
      documentos: pronto ? [{ id: ordemFicticiaAnexada, tipo: 'OS_ASSINADA', enviadoEm: base.criadoEm,
        arquivo: `/manutencoes/${id}/documentos/${ordemFicticiaAnexada}/arquivo`, recusadoEm: null }] : [],
    },
    linhasRelatorio: itens.map((item, i) => ({
      id: `${id}-linha-${i}`, tipo: 'SERVICO', descricao: item.descricao, quantidade: '1',
      unidadeMedida: item.unidade, valorUnitario: item.preco, criadoEm: base.criadoEm,
    })),
  }));
  exemplos.push(
    { ...exemplos[6], ...execucaoMedicaoDemo, id: 'exemplo-medicao-civil', numero: 13, status: 'AGUARDANDO_MEDICAO',
      contrato: contratoEmpenhosDemo, contratoItem: contratoEmpenhosDemo.itens[0], titulo: 'Troca de registro para conferência',
      descricaoProblema: 'Registro da torneira da recepção com vazamento. A unidade solicitou a troca do registro.',
      custoFinal: '30.00', confirmadoUnidade: true },
    { ...exemplos[5], id: 'exemplo-medicao-equipamentos', numero: 14,
      contrato: contratoEquipamentosDemo, contratoItem: contratoEquipamentosDemo.itens[0], titulo: 'Corretiva concluída · ar-condicionado',
      status: 'AGUARDANDO_MEDICAO', descricaoProblema: 'Ar-condicionado sem refrigeração. Substituição do capacitor e teste de funcionamento.',
      ordemServico: { ...execucaoMedicaoDemo.ordemServico, id: 'os-medicao-demo-14', numero: 3,
        escopo: 'Reparo de climatização', relatorioExecucao: 'Capacitor substituído e funcionamento conferido.' },
      orcamentoValor: '180.00', custoFinal: '180.00' },
    { ...exemplos[5], id: 'exemplo-orcamento-equipamentos', numero: 16, status: 'AGUARDANDO_ORCAMENTO',
      contrato: contratoEquipamentosDemo, contratoItem: contratoEquipamentosDemo.itens[0], titulo: 'Corretiva · ar-condicionado sem refrigeração',
      custoFinal: null, orcamentoValor: null },
    { ...exemplos[6], id: 'exemplo-medicao-civil-seguinte', numero: 15, status: 'AGUARDANDO_MEDICAO',
      contrato: contratoEmpenhosDemo, contratoItem: contratoEmpenhosDemo.itens[0], titulo: 'Vedação da torneira do consultório',
      descricaoProblema: 'Gotejamento na torneira do consultório. A unidade solicitou revisão da vedação.',
      localAfetado: 'Consultório', custoFinal: '30.00', confirmadoUnidade: true,
      ordemServico: { ...execucaoMedicaoDemo.ordemServico, id: 'os-medicao-demo-15', numero: 2, escopo: 'Revisão da vedação' },
      linhasRelatorio: execucaoMedicaoDemo.linhasRelatorio.map((linha) => ({
        ...linha, id: 'linha-medicao-demo-15', descricao: 'Revisão da vedação da torneira',
      })) },
  );
  exemplos.push(
    { ...exemplos[0], id: 'modelo-chamado-civil', numero: 17, status: 'AGUARDANDO_EXECUCAO',
      titulo: 'Verificar vazamento na recepção', contrato: contratosModelo[0], contratoItem: contratosModelo[0].itens[0] },
    { ...exemplos[4], id: 'modelo-chamado-equipamentos', numero: 18, status: 'AGUARDANDO_ORCAMENTO',
      titulo: 'Diagnóstico do ar-condicionado', contrato: contratosModelo[1], contratoItem: contratosModelo[1].itens[0] },
    ...cenariosMedicao,
  );
  const chave = 'sgp-chamados-ficticios-v1';
  const chaveReinicioMedicao = 'sgp-previa-reinicio-exemplos-medicao-20261207';
  if (!localStorage.getItem(chaveReinicioMedicao)) {
    const gravados = JSON.parse(localStorage.getItem(chave) || 'null');
    if (gravados) {
      const fichas = new Map(exemplos.filter(item => [13, 14, 15].includes(item.numero)).map(item => [item.id, item]));
      localStorage.setItem(chave, JSON.stringify(gravados.map(item =>
        fichas.has(item.id) ? { ...fichas.get(item.id), numero: item.numero } : item,
      )));
    }
    localStorage.setItem(chaveReinicioMedicao, '1');
  }
  const carregar = () => {
    let registros = JSON.parse(localStorage.getItem(chave) || 'null');
    // Corrige somente a autoria genérica dos exemplos fictícios conhecidos; nunca substitui autores reais pelo visualizador.
    if(registros)registros=registros.map(m=>exemplos.some(e=>e.id===m.id)&&m.solicitante?.nome==='Equipe de demonstração'&&!m.solicitante?.id?{...m,solicitante:{id:usuario.id,nome:usuario.nome,perfil:usuario.perfil},solicitanteRegistro:registroSolicitanteDaSessao(usuario)}:m);
    if (!registros) return exemplos;
    const novosExemplos = exemplos.filter((m) => m.numero >= 8 && !registros.some((r) => r.id === m.id));
    let numero = Math.max(0, ...registros.map((m) => m.numero));
    const atualizados = registros.map((m) => m.id === 'exemplo-medicao-civil' && m.status === 'AGUARDANDO_MEDICAO'
      && !m.ordemServico && !m.linhasRelatorio?.length ? { ...m, ...execucaoMedicaoDemo } : m);
    return [...atualizados.map((m) => m.id === 'exemplo-medicao-civil' && m.descricaoProblema === 'Foi restaurado o fluxo de água.'
      ? { ...m, descricaoProblema: exemplos.find((exemplo) => exemplo.id === m.id).descricaoProblema } : m),
    ...novosExemplos.map((m) => ({ ...m, numero: ++numero }))];
  };
  function salvar(chamados) {
    localStorage.setItem(chave, JSON.stringify(chamados));
  }
  const emSimulacaoMedicoes = () => new URLSearchParams(location.search).get('simulacao') === 'medicoes';
  function ativarSimulacaoMedicoes() {
    const estado = 'simulacao-medicoes-v1';
    if (carregarInventario(estado, false) || !window.criarSimulacaoMedicoes) return;
    const anteriores = carregar();
    const contratos = contratosCadastrados();
    const empresaFicticia = (id, nome) => ({ id, nome, cnpj: null, manutencaoPredial: true, categoriasCivisIds: [] });
    const empresas = {
      civil: prestadoresModelo[0], equipamentos: prestadoresModelo[1],
      frota: empresaFicticia('prestador-sim-frota', 'Oficina do Vale (Fictícia)'),
      placas: empresaFicticia('prestador-sim-placas', 'Sinaliza Norte (Fictícia)'),
    };
    const cenario = window.criarSimulacaoMedicoes({
      unidades: unidadesIniciais, categorias, campos, contratoBase: contratoDemo, empresas,
      ultimoNumero: Math.max(0, ...anteriores.map(chamado => chamado.numero)),
    });
    const anexar = (lista, novos) => [...lista, ...novos.filter(novo => !lista.some(item => item.id === novo.id))];
    salvarInventario('contratos', anexar(contratos, cenario.contratos));
    salvarInventario('prestadores', anexar(prestadoresCadastrados(), Object.values(empresas)));
    for (const [chave, dados] of [
      ...cenario.licitados.map(([id, itens]) => ['precos-licitados-' + id, itens]),
      ...cenario.tabelas.map(([id, tabelas]) => ['tabelas-preco-' + id, tabelas]),
    ]) salvarInventario(chave, anexar(carregarInventario(chave, []), dados));
    for (const registro of cenario.emissoes) {
      const chave = 'medicoes-prestador-demo-20261207-' + registro.prestadorId;
      salvarInventario(chave, anexar(carregarInventario(chave, []), [registro]));
    }
    salvar(anexar(anteriores, cenario.chamados));
    salvarInventario(estado, true);
  }
  const json = (dados, status = 200) => new Response(JSON.stringify(dados), {
    status, headers: { 'Content-Type': 'application/json' },
  });
  const erro = (mensagem, status) => json({ mensagem }, status);
  const abertos = (chamado) => !['NEGADA', 'ENCERRADA', 'CONCLUIDA', 'BAIXADO'].includes(chamado.status);
  function categoriaDe(chamado) {
    if (chamado.tipo === 'CIVIL') return chamado.categoriaCivilId;
    return chamado.equipamento?.tipoEquipamento?.categoriaId ?? (chamado.equipamento?.id === equipamentos[0].id ? categoriaInventario.id : null);
  }
  function historicoRelacionados({ tipo, unidadeId, categoria, excluir }) {
    const chamados = carregar().filter((m) => m.id !== excluir && m.unidade.id === unidadeId && m.tipo === tipo && (!categoria || categoriaDe(m) === categoria))
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.numero - a.numero);
    return json({ total: chamados.length, chamados: chamados.slice(0, 8), mesmaCategoria: Boolean(categoria) });
  }
  const andamentoTecnico = ['AGUARDANDO_AVALIACAO_TECNICA', 'AGUARDANDO_VISTORIA', 'AVALIADO'];
  function atualizarChamado(id, dados) {
    const registros = carregar();
    const i = registros.findIndex((m) => m.id === id);
    if (i < 0) return null;
    registros[i] = { ...registros[i], ...dados };
    salvar(registros);
    return registros[i];
  }
  function paginar(registros, url) {
    const porPagina = 25;
    const pagina = Math.max(1, Number(url.searchParams.get('pagina')) || 1);
    return json({ itens: registros.slice((pagina - 1) * porPagina, pagina * porPagina), total: registros.length, porPagina });
  }
  async function pbaLocal(id, arquivo) {
    const banco = await new Promise((resolve, reject) => {
      const pedido = indexedDB.open('sgp-demonstracao-pba', 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore('arquivos');
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(pedido.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const transacao = banco.transaction('arquivos', arquivo ? 'readwrite' : 'readonly');
        const loja = transacao.objectStore('arquivos');
        const pedido = arquivo ? loja.put(arquivo, id) : loja.get(id);
        transacao.oncomplete = () => resolve(pedido.result);
        transacao.onabort = () => reject(transacao.error);
      });
    } finally {
      banco.close();
    }
  }
  const requisicaoOriginal = window.fetch.bind(window);
  const idSinapiSC = 'sinapi-sc-2026-08-composicoes';
  const referenciaSinapiSC = {
    id: idSinapiSC, nome: 'SINAPI Florianópolis/SC · 08/2026 · Sem desoneração', origem: 'SINAPI', ativo: true,
    dataBase: '2026-08-01T00:00:00.000Z', emitidaEm: '2026-09-11T00:00:00.000Z', validaAte: '2027-08-31T23:59:59.999Z',
    localidade: 'Florianópolis/SC', descontoPercentual: 0, bdiPercentual: 0, _count: { itens: 8402 },
  };
  const idSinapiMedicao = 'sinapi-sc-2026-08-medicao';
  const referenciaSinapiMedicao = {
    ...referenciaSinapiSC, id: idSinapiMedicao, descontoPercentual: 30.01, bdiPercentual: 22.12, _count: { itens: 12538 },
  };
  const idOrcamentoMedicao = 'orcamento-ficticio-medicao';
  const orcamentoMedicao = {
    id: idOrcamentoMedicao, nome: 'Orçamento fictício para demonstração', origem: 'ORCAMENTO', ativo: true,
    dataBase: referenciaSinapiSC.dataBase, validaAte: referenciaSinapiSC.validaAte,
    descontoPercentual: 0, bdiPercentual: 0, _count: { itens: 4 },
    itens: [
      ['ORC-333', 'Reparo hidráulico complementar (fictício)', 'UN', 120],
      ['ORC1', 'Tampa metálica galvanizada de 40 × 40 cm (fictício)', 'UN', 185],
      ['ORC2', 'Hidrojateamento de tubulações (fictício)', 'M', 42],
      ['ORC3', 'Caçamba para descarte de entulho (fictício)', 'UN', 340],
    ].map(([codigo, descricao, unidade, preco]) => ({
      id: idOrcamentoMedicao + '-' + codigo, codigo, descricao, unidade, tipo: 'SERVICO', preco, origemPreco: 'ORCAMENTO',
      tabelaPrecoId: idOrcamentoMedicao, tabelaPreco: { origem: 'ORCAMENTO', nome: 'Orçamento fictício para demonstração' },
    })),
  };
  const arquivosSinapi = {
    [idSinapiSC]: '/sinapi-sc-2026-08-composicoes.json',
    [idSinapiMedicao]: '/sinapi-sc-2026-08-medicao.json',
  };
  const cacheSinapi = new Map();

  function regraSinapiDoChamado(chamado) {
    const contrato=contratosCadastrados().find(c=>c.id===chamado?.contrato?.id) || chamado?.contrato;
    return {regimeMedicao:contrato?.regimeMedicao || 'ATUAL', regraSinapi:contrato?.regraSinapi||'CONFORME_CONTRATO',orientacaoSinapi:contrato?.orientacaoSinapi||null};
  }
  function itemPermitidoPeloContrato(chamado,item,origem) {
    if (origem === 'ORCAMENTO' || origem === 'LICITACAO') return true;
    const regra=regraSinapiDoChamado(chamado).regraSinapi;
    return regra==='COMPOSICOES'?item.tipo==='COMPOSICAO':regra==='ITENS_SEPARADOS'?item.tipo!=='COMPOSICAO':true;
  }
  function tabelasDoContrato(contratoId) {
    const salvas = carregarInventario('tabelas-preco-' + contratoId, []);
    const orcamentos = carregarInventario('pesquisas-orcamento', []).flatMap(registro =>
      registro.tabelaPublicada?.contratoId === contratoId ? [registro.tabelaPublicada] : []);
    for (const tabela of orcamentos) if (!salvas.some(item => item.id === tabela.id)) salvas.push(tabela);
    const temSinapi = salvas.some((tabela) => tabela.origem === 'SINAPI' && tabela.dataBase.slice(0, 7) === '2026-08');
    if (contratoId === contratoEmpenhosDemo.id) {
      return [...(!temSinapi ? [referenciaSinapiMedicao] : []),
        ...(!salvas.some((tabela) => tabela.id === idOrcamentoMedicao) ? [orcamentoMedicao] : []), ...salvas];
    }
    return contratoId === contratoDemo.id && !temSinapi ? [referenciaSinapiSC, ...salvas] : salvas;
  }

  function itensDaTabela(tabela) {
    const caminho = arquivosSinapi[tabela?.id];
    if (!caminho) return Promise.resolve(tabela?.itens ?? []);
    if (!cacheSinapi.has(tabela.id)) {
      const carga = requisicaoOriginal(caminho).then((resposta) => {
        if (!resposta.ok) throw new Error('Não foi possível carregar a referência SINAPI SC.');
        return resposta.json();
      }).then((linhas) => {
        if (!Array.isArray(linhas) || linhas.length !== tabela._count.itens) throw new Error('A referência SINAPI SC está incompleta.');
        return linhas.map(([codigo, descricao, unidade, preco, tipo = 'COMPOSICAO']) => ({
          id: tabela.id + '-' + codigo, codigo, descricao, unidade, tipo, preco: Number(preco),
          origemPreco: 'SINAPI', referencia: '2026-08', tabelaPrecoId: tabela.id,
          tabelaPreco: { origem: 'SINAPI', nome: tabela.nome },
        }));
      }).catch((falha) => { cacheSinapi.delete(tabela.id); throw falha; });
      cacheSinapi.set(tabela.id, carga);
    }
    return cacheSinapi.get(tabela.id);
  }

  const hojeDemo = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const diaExecucaoDemo = chamado => (chamado?.ordemServico?.saidaEm ?? chamado?.ordemServico?.executadaEm ??
    chamado?.aguardandoRetornoEm ?? chamado?.dataConclusao)?.slice(0, 10);
  const licitadosDemo = contratoId => carregarInventario('precos-licitados-' + contratoId, []);

  function itensLicitadosVigentes(chamado) {
    const dias = diaExecucaoDemo(chamado) ?? hojeDemo();
    const porCodigo = new Map();
    for (const item of licitadosDemo(chamado.contrato.id).slice().sort((a, b) => b.tabelaPreco.dataBase.localeCompare(a.tabelaPreco.dataBase))) {
      if (item.tabelaPreco.dataBase <= dias && !porCodigo.has(item.codigo)) porCodigo.set(item.codigo, item);
    }
    return [...porCodigo.values()];
  }

  function tabelasVigentesDemo(contratoId, diaExecucao) {
    if (!contratoId) return null;
    const contrato = contratosCadastrados().find(c => c.id === contratoId);
    const regime = contrato?.regimeMedicao ?? 'ATUAL';
    const tabelas = tabelasDoContrato(contratoId);
    if (!tabelas.length && regime === 'ATUAL') return null;
    const hoje = hojeDemo();
    const validas = tabelas.filter(tabela => {
      const dia = (tabela.origem === 'ORCAMENTO' || regime === 'SINAPI_SC_ANUAL') ? diaExecucao ?? hoje : hoje;
      return tabela.ativo !== false && tabela.dataBase.slice(0, 10) <= dia && tabela.validaAte.slice(0, 10) >= dia;
    }).sort((a, b) => b.dataBase.localeCompare(a.dataBase));
    const sinapi = validas.filter(tabela => tabela.origem === 'SINAPI' &&
      (regime !== 'SINAPI_SC_ANUAL' || /(?:\bSC\b|Santa Catarina|Florian[oó]polis)/i.test(tabela.localidade ?? '')));
    if (regime === 'ITENS_LICITADOS') return [];
    return [...(regime === 'ORCAMENTOS' ? [] : sinapi.filter(tabela => tabela.dataBase === sinapi[0]?.dataBase)),
      ...validas.filter(tabela => tabela.origem === 'ORCAMENTO')];
  }

  async function catalogoSinapiVigente(contratoId, legado, diaExecucao) {
    const tabelas = tabelasVigentesDemo(contratoId, diaExecucao);
    return tabelas === null ? legado : (await Promise.all(tabelas.map(itensDaTabela))).flat();
  }

  const solicitacaoChatDemo = {
    id: 'sol-chat-demo', numero: 1, titulo: 'Solicitar cadeira de atendimento',
    tipo: 'AMPLIACAO', status: 'PENDENTE_APROVACAO', unidadeOrigem: unidade,
    criadoEm: exemplos[0].criadoEm, justificativa: 'Substituir a cadeira da sala de espera.',
  };
  const rotasLista = new Map([
    ['/dashboard/alertas', []],
  ]);

  async function responderEstoqueDemo(rota, metodo, url, opcoes, atual, unidades, catalogo) {
    const contaGalpao = atual.perfil === 'GALPAO';
    if (!contaGalpao && !atual.permissoes.includes('ESTOQUE_GERENCIAR')) return erro('Acesso restrito.', 403);
    if (contaGalpao && !atual.unidadeId) return erro('Sua conta precisa estar vinculada a um galpão.', 403);

    const tipos = catalogo.flatMap(({ tipos, id, nome, cor }) =>
      tipos.map((tipo) => ({ ...tipo, categoria: { id, nome, cor } })));
    const porTipo = new Map(tipos.map((tipo) => [tipo.id, tipo]));
    const galpoes = unidades.filter((u) => u.tipo === 'GALPAO');
    const tiposComCodigo = tipos.filter((tipo) => tipo.codigo);
    const saldoInicial = galpoesDemo.flatMap(({ nome }, indice) => {
      const galpao = galpoes.find((u) => u.nome.trim().toLowerCase() === nome.toLowerCase());
      if (!galpao) return [];
      return tiposComCodigo.slice(indice * 2, indice * 2 + 2).map((tipo, posicao) => ({
        id: `estoque-${galpao.id}-${tipo.id}`, unidadeId: galpao.id, tipoEquipamentoId: tipo.id,
        quantidade: 6 + indice * 3 + posicao, ultimaEntradaEm: null,
      }));
    });
    if (metodo === 'GET' && rota === '/estoque') {
      const id = contaGalpao ? atual.unidadeId : url.searchParams.get('unidadeId');
      return json(carregarInventario('estoque-galpoes', saldoInicial)
        .filter((item) => (!id || item.unidadeId === id) && porTipo.has(item.tipoEquipamentoId))
        .map((item) => ({ ...item, reservado: 0, tipoEquipamento: porTipo.get(item.tipoEquipamentoId),
          unidade: galpoes.find((u) => u.id === item.unidadeId) })));
    }
    if (metodo !== 'POST') return erro('Ação de estoque indisponível na prévia.', 404);
    const importando = rota === '/estoque/importar-csv';
    if (!importando && !['/estoque/entrada', '/estoque/saida'].includes(rota)) {
      return erro('Ação de estoque indisponível na prévia.', 404);
    }
    const dados = importando ? opcoes.body : JSON.parse(opcoes.body);
    const galpaoId = contaGalpao ? atual.unidadeId : importando ? dados.get('unidadeId') : dados.unidadeId;
    if (!galpoes.some((item) => item.id === galpaoId && item.ativo)) return erro('Selecione um galpão ativo.', 422);
    const alteracoes = new Map();
    const duplicados = new Set();
    let totalLinhas = 1;

    if (importando) {
      const arquivo = dados.get('arquivo');
      if (!(arquivo instanceof Blob) || arquivo.size > 5 * 1024 * 1024) return erro('Selecione um CSV de até 5 MB.', 422);
      let linhas;
      try {
        const csv = await arquivo.text();
        const primeiraLinha = csv.split(/\r?\n/, 1)[0];
        linhas = window.csv_parse_sync.parse(csv, {
          bom: true, trim: true, skip_empty_lines: true, delimiter: primeiraLinha.includes(';') ? ';' : ',',
          columns: (colunas) => colunas.map((coluna) => coluna.toLowerCase()),
        });
      } catch { return erro('Não foi possível ler o relatório de estoque.', 422); }
      if (!linhas.length || linhas.length > 10000) return erro('Use um CSV com até 10.000 linhas de dados.', 422);
      totalLinhas = linhas.length;
      const porCodigo = new Map(tiposComCodigo.map((tipo) => [tipo.codigo, tipo.id]));
      for (const linha of linhas) {
        const codigo = linha.mercadoriacodigocliente;
        const tipoId = porCodigo.get(codigo);
        if (!tipoId) return erro(`Código ausente no Catálogo Patrimonial: ${codigo || 'não informado'}.`, 422);
        if (!linha.mercadorianome || !Object.hasOwn(linha, 'quantidadeestoque')) return erro('Confira as colunas do relatório.', 422);
        if (alteracoes.has(tipoId)) duplicados.add(codigo);
        alteracoes.set(tipoId, Math.max(0, Number.parseInt(linha.quantidadeestoque, 10) || 0));
      }
    } else {
      if (!porTipo.has(dados.tipoEquipamentoId)) return erro('Selecione um item cadastrado.', 422);
      if (!Number.isSafeInteger(dados.quantidade) || dados.quantidade < 1) return erro('Informe uma quantidade inteira positiva.', 422);
      const saida = rota === '/estoque/saida';
      if (saida && !unidades.some((item) => item.id === dados.unidadeDestinoId)) return erro('Selecione a unidade de destino.', 422);
      alteracoes.set(dados.tipoEquipamentoId, saida ? -dados.quantidade : dados.quantidade);
    }

    const saldos = carregarInventario('estoque-galpoes', saldoInicial);
    let ajustes = 0;
    let atualizado;
    for (const [tipoEquipamentoId, valor] of alteracoes) {
      const registro = saldos.find((item) => item.unidadeId === galpaoId && item.tipoEquipamentoId === tipoEquipamentoId);
      const anterior = registro?.quantidade ?? 0;
      const quantidade = importando ? valor : anterior + valor;
      if (quantidade < 0) return erro('Quantidade indisponível no estoque.', 422);
      if (quantidade !== anterior) ajustes += 1;
      atualizado = {
        id: registro?.id ?? crypto.randomUUID(), unidadeId: galpaoId, tipoEquipamentoId, quantidade,
        ultimaEntradaEm: quantidade > anterior ? new Date().toISOString() : registro?.ultimaEntradaEm ?? null,
      };
      if (registro) Object.assign(registro, atualizado);
      else saldos.push(atualizado);
    }
    try { salvarInventario('estoque-galpoes', saldos); }
    catch { return erro('Não foi possível salvar o estoque no navegador.', 422); }
    return importando ? json({ totalLinhas, itensUnicos: alteracoes.size, tiposCriados: 0,
      itensAtualizados: alteracoes.size, ajustes, duplicados: [...duplicados] })
      : json(atualizado, rota === '/estoque/entrada' ? 201 : 200);
  }

  window.fetch = async (entrada, opcoes = {}) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return requisicaoOriginal(entrada, opcoes);
    const rota = url.pathname.slice(4);
    const metodo = opcoes.method ?? 'GET';
    if (rota === '/auth/login' && metodo === 'POST') {
      const dados = JSON.parse(opcoes.body);
      const emailInformado = dados.email.trim().toLowerCase();
      if (dados.senha === senha && emailInformado === perfilUnidade.email) return json({ token: tokenUnidade, usuario: perfilUnidade });
      if (dados.senha === senha && emailInformado === perfilPrestador.email) return json({ token: tokenPrestador, usuario: perfilPrestador });
      const perfilDeTeste = [...perfis].find(([, conta]) =>
        conta.email === emailInformado && (conta.perfil === 'GALPAO' || conta === perfilTecnico || perfisModelo.includes(conta)));
      if (perfilDeTeste && dados.senha === senha) return json({ token: perfilDeTeste[0], usuario: perfilDeTeste[1] });
      return emailInformado === email && dados.senha === senha
        ? json({ token, usuario })
        : erro('Use uma conta de demonstração e a senha indicada na página.', 401);
    }
    const autorizacao = new Headers(opcoes.headers).get('Authorization');
    const atual = autorizacao?.startsWith('Bearer ') ? perfis.get(autorizacao.slice(7)) : null;
    if (!atual) return erro('Sessão expirada.', 401);
    if (/^\/painel-executivo(?:\/chamados(?:\/[^/]+)?)?$/.test(rota) && metodo === 'GET') {
      return window.sgpPainelExecutivoDemo({ rota, url, atual, unidades: carregarInventario('unidades', unidadesIniciais), json, erro });
    }
    if (/^\/governanca(?:\/|$)/.test(rota)) {
      return window.sgpGovernancaDemo({
        rota, metodo, url, opcoes, atual, chamados: carregar(),
        solicitacoes: carregarInventario('solicitacoes-patrimoniais', [solicitacaoChatDemo]),
        bens: carregarInventario('bens', bensIniciais), carregar: carregarInventario, salvar: salvarInventario, json, erro,
      });
    }
    if (/^\/(planejador|bens-integrados|gestao-bens|monitoramento-sla|comunicacao)(?:\/|$)/.test(rota)) {
      return window.sgpOperacaoDemo.atender({
        rota, metodo, url, opcoes, atual, perfis, carregar: carregarInventario, salvar: salvarInventario,
        carregarChamados: carregar, salvarChamados: salvar, bensIniciais, unidadesIniciais, categoriasIniciais: categorias,
        solicitacoesIniciais: [solicitacaoChatDemo], guardarFoto: pbaLocal, camposChamado: campos, json, erro,
      });
    }
    const setorTriagem = atual.perfil === 'OPERADOR' ? {
      TRIAGEM_CIVIL: 'CIVIL', TRIAGEM_EQUIPAMENTOS: 'EQUIPAMENTO', TRIAGEM_PATRIMONIO: 'PATRIMONIO',
    }[atual.tipoConta] : null;
    const setorAdministrativo = atual.perfil === 'OPERADOR' ? {
      ADMINISTRATIVO_PATRIMONIO: 'PATRIMONIO', ADMINISTRATIVO_CIVIL: 'CIVIL', ADMINISTRATIVO_EQUIPAMENTOS: 'EQUIPAMENTO',
    }[atual.tipoConta] : null;
    const setorDaConta = setorTriagem ?? setorAdministrativo;
    const modalidadeAtaAdministrativa = setorDaConta === 'PATRIMONIO' ? null : setorDaConta;
    const ataDoSetor = ata => !setorDaConta || (ata.modalidade ?? null) === modalidadeAtaAdministrativa;
    const contratoTemCobertura = (contrato, tipo) => contrato.itens?.some(i => i.modalidade === tipo)
      || carregar().some(m => m.contrato?.id === contrato.id && m.tipo === tipo);
    const contratoDoSetor = contrato => !setorDaConta || (setorDaConta !== 'PATRIMONIO'
      && contratoTemCobertura(contrato, setorDaConta)
      && !contratoTemCobertura(contrato, setorDaConta === 'CIVIL' ? 'EQUIPAMENTO' : 'CIVIL'));
    const modalidadePrestador = atual.perfil === 'TERCEIRIZADA'
      ? { PRESTADOR_CIVIL: 'CIVIL', PRESTADOR_EQUIPAMENTOS: 'EQUIPAMENTO' }[atual.tipoConta] : null;
    const permiteModalidade = tipo => !modalidadePrestador || modalidadePrestador === tipo;
    const outraModalidade = () => erro('Esta operação pertence a outra modalidade de manutenção.', 403);
    if (modalidadePrestador && /^\/auth\/(impersonaveis|impersonar(?:\/|$))/.test(rota)) {
      return erro('Seu perfil não pode alternar para outra conta.', 403);
    }
    if (modalidadePrestador === 'EQUIPAMENTO' && /^\/(orcamentos|sinapi)(?:\/|$)/.test(rota)) return outraModalidade();
    if (modalidadePrestador === 'CIVIL' && rota === '/medicao-prestador/catalogo/equipamentos') return outraModalidade();
    const permiteTriagem = setor => !setorDaConta || setorDaConta === setor;
    const erroSetor = () => erro('Esta operação pertence a outro setor.', 403);
    if (/^\/solicitacoes(?:\/|$)/.test(rota) && !permiteTriagem('PATRIMONIO')) return erroSetor();
    if (/^\/manutencoes(?:\/|$)/.test(rota) && setorDaConta === 'PATRIMONIO') return erroSetor();
    if (setorDaConta && /^\/contratos(?:\/|$)/.test(rota) && (setorDaConta === 'PATRIMONIO' || metodo !== 'GET'
      || /\/(precos|configuracao-medicao)(?:\/|$)/.test(rota))) return erroSetor();
    if (setorAdministrativo) {
      if (setorAdministrativo !== 'CIVIL' && rota !== '/orcamentos/equipamentos' && /^\/(orcamentos|sinapi)(?:\/|$)/.test(rota)) return erroSetor();
      if (rota === '/manutencoes/gestao-medicoes' && url.searchParams.get('tipo') !== setorAdministrativo) return erroSetor();
    }
    const rotaMonitoramento = rota.match(/^\/monitoramento\/(contratos|atas)(?:\/([^/]+))?$/);
    if (rotaMonitoramento) {
      const [, tipo, id] = rotaMonitoramento;
      const ata = tipo === 'atas';
      const editores = ['MONITORAMENTO_CONTRATUAL_EDITAR'];
      const leitores = [...editores, 'MONITORAMENTO_CONTRATUAL_CONSULTAR'];
      if (atual.perfil !== 'OPERADOR' || !(metodo === 'GET' ? leitores : editores).some(p => atual.permissoes.includes(p))) {
        return erro('Acesso restrito.', 403);
      }
      const instrumentos = ata ? atasCadastradas().filter(ataDoSetor) : contratosCadastrados().filter(contratoDoSetor);
      const prestadores = new Map(prestadoresCadastrados().map(empresa => [empresa.id, empresa.nome]));
      const historicos = carregarInventario('monitoramento-instrumentos', { [contratoDemo.id]: [acompanhamentoDemo] });
      const resumo = (i) => {
        const fim = (ata ? i.vencimento : i.vigenciaFim)?.slice(0, 10) || null;
        const hoje = hojeDemo();
        // A edição da demonstração salva prestadorId. Os registros antigos podem ter uma cópia do prestador.
        const nomeSalvo = ata ? i.fornecedor : i.prestador?.id === i.prestadorId ? i.prestador?.nome : undefined;
        const fornecedor = prestadores.get(i.prestadorId) || nomeSalvo || 'Fornecedor não localizado';
        return { id: i.id, numero: i.numero, processoSei: i.processoSei ?? null, fornecedor,
          inicio: ata ? null : i.vigenciaInicio?.slice(0, 10) || null,
          fim, saldoOficial: ata ? i.saldo ?? null : null, valorOficial: i.valorTotal ?? null,
          situacao: !i.ativo ? 'INATIVO' : i.status === 'EXPIRADO' || (fim && fim < hoje) ? 'VENCIDO' : fim ? 'ATIVO' : 'SEM_VIGENCIA' };
      };
      if (metodo === 'GET' && !id) {
        const modalidade = url.searchParams.get('modalidade');
        if (modalidade !== null && !['CIVIL', 'EQUIPAMENTO', 'PATRIMONIO'].includes(modalidade)) return erro('Modalidade inválida.', 422);
        if (setorDaConta && modalidade && modalidade !== setorDaConta) return erroSetor();
        if (!ata && modalidade === 'PATRIMONIO') return erro('Selecione uma modalidade de manutenção para os contratos.', 422);
        const modalidadeAta = modalidade === 'PATRIMONIO' ? null : modalidade;
        const busca = (url.searchParams.get('busca') || '').toLowerCase();
        const inicio = (Math.max(1, Number(url.searchParams.get('pagina')) || 1) - 1) * 20;
        const registros = instrumentos.filter(i => setorAdministrativo || !modalidade || (ata ? (i.modalidade ?? null) === modalidadeAta
          : i.itens?.some(item => item.modalidade === modalidade))).map(resumo)
          .filter(i => [i.numero, i.fornecedor, i.processoSei].some(v => v?.toLowerCase().includes(busca)))
          .sort((a, b) => a.numero.localeCompare(b.numero, 'pt-BR'));
        return json({ mais: registros.length > inicio + 20, registros: registros.slice(inicio, inicio + 20)
          .map(i => ({ ...i, versao: historicos[i.id]?.[0]?.versao ?? null })) });
      }
      const instrumento = instrumentos.find(i => i.id === id);
      if (!instrumento) return erro('Registro de monitoramento não encontrado.', 404);
      const historico = historicos[id] ?? [];
      if (metodo === 'GET') {
        const versao = url.searchParams.get('versao');
        const registro = versao ? historico.find(r => r.versao === Number(versao)) : historico[0];
        if (versao && !registro) return erro('Versão não encontrada.', 404);
        return json({ instrumento: resumo(instrumento), registro: registro ?? null, historico: historico.slice(0, 30)
          .map(({ versao, arquivo, criadoEm, autorNome }) => ({ versao, arquivo, criadoEm, autorNome })) });
      }
      if (metodo === 'PUT') {
        const { dados, arquivo, versaoBase } = JSON.parse(opcoes.body);
        const anterior = historico[0];
        if (anterior?.arquivo === arquivo && JSON.stringify(anterior?.dados) === JSON.stringify(dados)) return json(anterior);
        if (versaoBase !== (anterior?.versao ?? 0)) return erro('Outra pessoa salvou uma versão mais recente.', 409);
        if (!dados || !['itens', 'empenhos', 'notas', 'certificacoes'].every(aba => Array.isArray(dados[aba]) && dados[aba].length <= 500)) {
          return erro('Confira as linhas de acompanhamento.', 422);
        }
        const registro = { versao: versaoBase + 1, arquivo, criadoEm: new Date().toISOString(), autorNome: atual.nome, dados };
        try { salvarInventario('monitoramento-instrumentos', { ...historicos, [id]: [registro, ...historico] }); }
        catch { return erro('O navegador não tem espaço para guardar outra versão da demonstração.', 507); }
        return json(registro);
      }
    }
    if (rota === '/pedidos-acesso' || rota.startsWith('/pedidos-acesso/administracao')) {
      const catalogo = [
      { area: 'Unidade', funcoes: [
        { id: 'UNIDADE_APOIO', nome: 'Apoio', campos: ['unidade'] },
        { id: 'UNIDADE_COORDENACAO', nome: 'Coordenação', campos: ['unidade'] },
      ] },
      { area: 'Prestador', funcoes: [
        { id: 'PRESTADOR_CIVIL', nome: 'Civil', campos: ['empresa', 'contrato'] },
        { id: 'PRESTADOR_EQUIPAMENTOS', nome: 'Equipamentos', campos: ['empresa', 'contrato'] },
        { id: 'PRESTADOR', nome: 'Prestador', campos: ['empresa', 'contrato'] },
      ] },
      { area: 'Patrimônio', funcoes: [
        { id: 'PATRIMONIO_ADM', nome: 'Administrador', campos: [] },
        { id: 'PATRIMONIO_TRIAGEM', nome: 'Triagem', campos: [] },
        { id: 'PATRIMONIO_GALPAO', nome: 'Operador de galpão', campos: ['galpao'] },
      ] },
      ...[{ chave: 'CIVIL', area: 'Manutenção civil' }, { chave: 'EQUIPAMENTOS', area: 'Manutenção de equipamentos' }]
        .map(({ chave, area }) => ({
          area, funcoes: [
            { id: `${chave}_TRIAGEM`, nome: 'Triagem', campos: [] },
            { id: `${chave}_TECNICO`, nome: 'Técnico', campos: [] },
            { id: `${chave}_ADM`, nome: 'Administrador', campos: [] },
            { id: `${chave}_GESTOR`, nome: 'Gestor', campos: [] },
          ],
        })),
      { area: 'Desenvolvimento', funcoes: [{ id: 'DESENVOLVEDOR', nome: 'Desenvolvedor', campos: [] }] },
    ];
      const registros = carregarInventario('pedidos-acesso', []);
      if (rota === '/pedidos-acesso' && metodo === 'GET') {
        return json({ catalogo, pedidos: registros.filter((pedido) => pedido.usuario.id === atual.id).slice(0, 50) });
      }
      if (rota === '/pedidos-acesso' && metodo === 'POST') {
        const dados = JSON.parse(opcoes.body);
        const funcao = catalogo.flatMap((grupo) => grupo.funcoes).find((item) => item.id === dados.funcao);
        const justificativa = typeof dados.justificativa === 'string' ? dados.justificativa.trim() : '';
        if (!funcao || justificativa.length < 5 || justificativa.length > 1500 ||
          funcao.campos.some((campo) => typeof dados[campo] !== 'string' || !dados[campo].trim() || dados[campo].trim().length > 160)) {
          return erro('Preencha a função, os vínculos e a justificativa.', 422);
        }
        const pedido = { id: crypto.randomUUID(), funcao: funcao.id, justificativa, situacao: 'PENDENTE',
          criadoEm: new Date().toISOString(), usuario: { id: atual.id, nome: atual.nome, email: atual.email, matricula: atual.matricula },
          ...Object.fromEntries(funcao.campos.map((campo) => [campo, dados[campo].trim()])) };
        salvarInventario('pedidos-acesso', [pedido, ...registros]);
        return json(pedido, 201);
      }
      if (atual.perfil !== 'OPERADOR' || !atual.permissoes.includes('USUARIOS_ADMINISTRAR')) return erro('Acesso restrito.', 403);
      if (metodo === 'GET' && rota === '/pedidos-acesso/administracao') {
        const pagina = Number(url.searchParams.get('pagina') ?? 1);
        if (!Number.isInteger(pagina) || pagina < 1 || pagina > 10000) return erro('Página inválida.', 422);
        const inicio = (pagina - 1) * 25;
        const ordenados = [...registros].sort((a, b) => Number(b.situacao === 'PENDENTE') - Number(a.situacao === 'PENDENTE'));
        return json({ catalogo, pedidos: ordenados.slice(inicio, inicio + 25), mais: ordenados.length > inicio + 25 });
      }
      const id = /^\/pedidos-acesso\/administracao\/([^/]+)$/.exec(rota)?.[1];
      if (metodo === 'PATCH' && id) {
        const { situacao, devolutiva } = JSON.parse(opcoes.body);
        if (!['ATENDIDA', 'RECUSADA'].includes(situacao) || typeof devolutiva !== 'string' || devolutiva.trim().length < 5 || devolutiva.trim().length > 1000) {
          return erro('Informe a decisão e a devolutiva.', 422);
        }
        if (!registros.some((pedido) => pedido.id === id && pedido.situacao === 'PENDENTE')) return erro('Solicitação indisponível para análise.', 409);
        salvarInventario('pedidos-acesso', registros.map((pedido) => pedido.id === id ? { ...pedido, situacao,
          devolutiva: devolutiva.trim(), decididoEm: new Date().toISOString() } : pedido));
        return new Response(null, { status: 204 });
      }
      return erro('Ação indisponível.', 404);
    }
    const vinculaMedicao = (medicao, id) => !medicao.substituidaPor &&
      !medicao.chamadosInativos?.includes(id) && medicao.documento.chamados.some((chamado) => chamado.id === id);
    const doPrestador = chamado => Boolean(atual.prestadorId && chamado?.contrato?.prestadorId === atual.prestadorId && permiteModalidade(chamado.tipo));
      const contratoDoPrestador = contrato => atual.prestadorId && contrato.prestadorId === atual.prestadorId
      && (!modalidadePrestador || contratoTemCobertura(contrato, modalidadePrestador));
    const contratoMisto = contrato => modalidadePrestador
      && contratoTemCobertura(contrato, modalidadePrestador === 'CIVIL' ? 'EQUIPAMENTO' : 'CIVIL');
    function chamadoParaPerfil(chamado) {
      if (atual.perfil !== 'TERCEIRIZADA' || chamado.tipo !== 'CIVIL') return chamado;
      const medicaoPrestadorEmitida = carregarInventario('medicoes-prestador-demo-20261207-' + atual.prestadorId, [])
        .some((medicao) => vinculaMedicao(medicao, chamado.id));
      return { ...chamado, custoFinal: null, orcamentoValor: null, medicaoPrestadorEmitida,
        contrato: chamado.contrato ? { id: chamado.contrato.id, numero: chamado.contrato.numero,
          prestadorId: chamado.contrato.prestadorId, prestador: chamado.contrato.prestador } : null,
        contratoItem: chamado.contratoItem ? { id: chamado.contratoItem.id, servico: chamado.contratoItem.servico } : null,
        linhasRelatorio: (chamado.linhasRelatorio ?? []).map(({ precoSinapi, descontoPercentual, bdiPercentual, ...linha }) => ({ ...linha, valorUnitario: null })),
      };
    }
    if (metodo === 'GET' && /^\/uploads\/solicitacoes\/(?:arte|foto)-[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(rota)) {
      const chamado = carregar().find((m) => [...(m.fotos ?? []), ...(m.problemasExtras ?? []).flatMap(p => p.fotos ?? [])].includes(rota) && (
        atual.perfil === 'UNIDADE' ? m.unidade.id === atual.unidadeId :
          atual.perfil === 'TERCEIRIZADA' ? doPrestador(m) : atual.permissoes.includes('MANUTENCAO_CONSULTAR')));
      if (!chamado) return erro('Arquivo não encontrado.', 404);
      const arquivo = await pbaLocal(rota).catch(() => null);
      return arquivo ? new Response(arquivo, { headers: { 'Content-Type': arquivo.type } }) : erro('Anexo não encontrado neste navegador.', 404);
    }
    if (rota === '/orcamentos' || rota.startsWith('/orcamentos/')) {
      const interno = atual.perfil === 'OPERADOR' && ['ORCAMENTOS_CONSULTAR', 'ORCAMENTOS_EDITAR'].some(p => atual.permissoes.includes(p));
      if (rota === '/orcamentos/equipamentos' && metodo === 'GET') {
        if (!interno || !permiteTriagem('EQUIPAMENTO')) return erro('Acesso restrito.', 403);
        return json(carregar().filter(m => m.tipo === 'EQUIPAMENTO' &&
          (['AGUARDANDO_ORCAMENTO', 'ORCAMENTO_REGISTRADO'].includes(m.status) || m.orcamentoValor != null))
          .map(({ id, numero, titulo, status, unidade, contrato, orcamentoValor }) => ({
            id, numero, titulo, status, unidade: { nome: unidade.nome }, contrato: contrato ? { numero: contrato.numero } : null, orcamentoValor,
          })));
      }
      if (!permiteTriagem('CIVIL')) return erroSetor();
      if (!interno && !(atual.perfil === 'TERCEIRIZADA' && atual.prestadorId)) return erro('Acesso restrito.',403);
      const chave = 'pesquisas-orcamento';
      const registros = carregarInventario(chave,[]);
      const autorizado = r => interno || r.prestadorId === atual.prestadorId && carregar().some(m=>m.id===r.manutencaoId&&doPrestador(m));
      if (rota === '/orcamentos' && metodo === 'GET') return json(registros.filter(autorizado).slice().reverse());
      if (rota === '/orcamentos' && metodo === 'POST') {
        if (atual.perfil !== 'TERCEIRIZADA') return erro('Somente o prestador envia propostas.',403);
        let dados;
        try { dados=JSON.parse(opcoes.body.get('dados')); } catch { return erro('Dados inválidos.',422); }
        if (!window.SGPOrcamentos) return erro('Atualize a página para carregar a validação dos orçamentos.',503);
        let falha;
        try { falha=window.SGPOrcamentos.validarOrcamento(dados); } catch { falha='Dados das lojas incompletos.'; }
        if(falha)return erro(falha,422);
        const id=opcoes.body.get('manutencaoId');
        const m=carregar().find(m=>m.id===id&&m.tipo==='CIVIL'&&doPrestador(m));
        if(!m)return erro('Chamado não encontrado para seu prestador.',404);
        const arquivos=opcoes.body.getAll('arquivos');
        if(arquivos.length!==3)return erro('Anexe exatamente três PDFs.',422);
        const hashes=[];
        for(const a of arquivos){
          if(!(a instanceof Blob)||a.size>8000000||await a.slice(0,4).text()!=='%PDF')return erro('PDF inválido ou maior que 8 MB.',422);
          hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await a.arrayBuffer()))).join(','));
        }
        if(new Set(hashes).size!==3)return erro('Anexe três documentos diferentes, um de cada loja.',422);
        const rid=crypto.randomUUID(), chaves=arquivos.map((_,i)=>`orcamento-${rid}-${i}`);
        try {
          for(let i=0;i<3;i++)await pbaLocal(chaves[i],arquivos[i]);
          const registro={id:rid,manutencaoId:id,prestadorId:atual.prestadorId,status:'EM_ANALISE',dados,enviadoEm:new Date().toISOString(),enviadoPor:atual.nome,enviadoPorId:atual.id,manutencao:{id:m.id,numero:m.numero,titulo:m.titulo,unidade:m.unidade}};
          salvarInventario(chave,[...registros,registro]);
          return json(registro,201);
        }catch{return erro('Não foi possível armazenar os PDFs neste navegador. Nada foi enviado para aprovação.',422);}
      }
      const arquivo = /^\/orcamentos\/([^/]+)\/arquivo\/([0-2])$/.exec(rota);
      if(arquivo&&metodo==='GET'){
        const r=registros.find(r=>r.id===arquivo[1]&&autorizado(r));if(!r)return erro('Orçamento não encontrado.',404);
        const a=await pbaLocal(`orcamento-${r.id}-${arquivo[2]}`).catch(()=>null);
        return a?new Response(a,{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store'}}):erro('Arquivo não encontrado neste navegador.',404);
      }
      const decidir = /^\/orcamentos\/([^/]+)\/decidir$/.exec(rota);
      if(decidir&&metodo==='POST'){
        if(!interno||!atual.permissoes.includes('ORCAMENTOS_EDITAR'))return erro('Sem permissão para decidir.',403);
        const r=registros.find(r=>r.id===decidir[1]);if(!r||r.status!=='EM_ANALISE')return erro('O orçamento já foi decidido ou não foi encontrado.',409);
        let d;try{d=JSON.parse(opcoes.body);}catch{return erro('Decisão inválida.',422);}
        if(!['APROVADO','DEVOLVIDO'].includes(d.status)||!Number.isInteger(d.indice)||d.indice<0||d.indice>2||typeof d.parecer!=='string'||d.parecer.trim().length<10)return erro('Informe proposta e parecer.',422);
        if(d.status==='APROVADO'&&!['cadastroConferido','independenciaConferida','comparabilidadeConferida','documentosConferidos'].every(k=>d[k]===true))return erro('Conclua as conferências antes de aprovar.',422);
        const alterado={...r,status:d.status,decisao:{...d,autor:atual.nome,data:new Date().toISOString()}};
        salvarInventario(chave,registros.map(a=>a.id===r.id?alterado:a));return json(alterado);
      }
      const publicar = /^\/orcamentos\/([^/]+)\/publicar-preco$/.exec(rota);
      if (publicar && metodo === 'POST') {
        if (!interno || !atual.permissoes.includes('ORCAMENTOS_EDITAR')) return erro('Acesso restrito.', 403);
        const r = registros.find(item => item.id === publicar[1]);
        if (!r) return erro('Pesquisa não encontrada.', 404);
        if (r.status !== 'APROVADO') return erro('Aprove a pesquisa antes de publicar seu preço.', 422);
        if (r.tabelaPublicada) return erro('Esta pesquisa já tem preço publicado.', 409);
        const contrato = carregar().find(m => m.id === r.manutencaoId)?.contrato;
        if (!contrato || contrato.prestadorId !== r.prestadorId) return erro('Vincule o contrato do prestador ao chamado.', 422);
        const { codigo, descricao, unidade, preco, dataPublicacao, referenciaSei } = JSON.parse(opcoes.body);
        const dia = new Date(dataPublicacao);
        if (!codigo?.trim() || !descricao?.trim() || !unidade?.trim() || !referenciaSei?.trim() || !Number.isFinite(dia.getTime()) ||
            dia.toISOString().slice(0, 10) !== dataPublicacao || !Number.isFinite(preco) || preco <= 0 || Number(preco.toFixed(2)) !== preco) {
          return erro('Confira os campos do preço e da publicação.', 422);
        }
        dia.setUTCDate(dia.getUTCDate() + 89);
        const validaAte = dia.toISOString();
        const codigoNormalizado = codigo.trim().toUpperCase();
        if (tabelasDoContrato(contrato.id).some(t => t.origem === 'ORCAMENTO' &&
            t.dataBase.slice(0, 10) <= validaAte.slice(0, 10) && t.validaAte.slice(0, 10) >= dataPublicacao &&
            t.itens.some(i => i.codigo.toUpperCase() === codigoNormalizado))) return erro('Este código já possui vigência sobreposta.', 409);
        const id = crypto.randomUUID();
        const tabelaPublicada = { id, contratoId: contrato.id, nome: 'Orçamento ' + codigoNormalizado, origem: 'ORCAMENTO',
          dataBase: new Date(dataPublicacao).toISOString(), validaAte, referenciaSei, ativo: true, _count: { itens: 1 },
          itens: [{ id: crypto.randomUUID(), tabelaPrecoId: id, codigo: codigoNormalizado, descricao, unidade, preco,
            tipo: 'SERVICO', origemPreco: 'ORCAMENTO', tabelaPreco: { origem: 'ORCAMENTO' } }] };
        salvarInventario(chave, registros.map(item => item.id === r.id ? { ...item, tabelaPublicada } : item));
        return json(tabelaPublicada, 201);
      }
      return erro('Ação não encontrada.',404);
    }
    const itensTeste = [
      { id: 'sinapi-demo-servico', codigo: 'DEMO-S01', descricao: 'Serviço de reparo hidráulico', tipo: 'SERVICO', unidadeMedida: 'un', preco: '30.00', origemPreco: 'SINAPI' },
      { id: 'sinapi-demo-insumo', codigo: 'DEMO-I01', descricao: 'Registro hidráulico', tipo: 'INSUMO', unidadeMedida: 'un', preco: '15.00', origemPreco: 'SINAPI' },
    ];
    if (rota === '/sinapi/favoritos') {
      if (atual.perfil !== 'TERCEIRIZADA' || !atual.prestadorId) return erro('Acesso restrito.', 403);
      const dados = metodo === 'PUT' ? JSON.parse(opcoes.body) : Object.fromEntries(url.searchParams);
      const contrato = contratosCadastrados().find(c => c.id === dados.contratoId && contratoDoPrestador(c));
      if (!contrato) return erro('Contrato não encontrado.', 404);
      const chave = `sinapi-favoritos-${atual.prestadorId}-${contrato.id}`;
      const favoritos = carregarInventario(chave, []);
      if (metodo === 'GET') return json(favoritos);
      if (metodo === 'DELETE') {
        salvarInventario(chave, favoritos.filter(item => item.codigo !== dados.codigo));
        return new Response(null, { status: 204 });
      }
      if (metodo === 'PUT') {
        try {
          const catalogo = await catalogoSinapiVigente(contrato.id, itensTeste);
          const item = catalogo.find(item => item.id === dados.itemId && (item.origemPreco ?? item.tabelaPreco?.origem) !== 'ORCAMENTO' &&
            itemPermitidoPeloContrato({ contrato }, item, 'SINAPI'));
          if (!item) return erro('Selecione um código SINAPI vigente deste contrato.', 422);
          const outros = favoritos.filter(favorito => favorito.codigo !== item.codigo);
          if (outros.length >= 100) return erro('O contrato atingiu o limite de 100 códigos salvos.', 422);
          const favorito = { codigo: item.codigo, descricao: item.descricao };
          salvarInventario(chave, [favorito, ...outros]);
          return json(favorito);
        } catch {
          return erro('Não foi possível salvar o código.', 503);
        }
      }
    }
    if (rota === '/manutencoes/gestao-medicoes' && metodo === 'GET') {
      const permissoes = atual.permissoes ?? [];
      if (atual.perfil !== 'OPERADOR' || !permissoes.includes('MANUTENCAO_CONSULTAR') ||
          !['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR'].some(p => permissoes.includes(p))) {
        return erro('Acesso restrito.', 403);
      }
      if (emSimulacaoMedicoes()) ativarSimulacaoMedicoes();
      const chamados = carregar();
      const aprovados = new Set(chamados.filter(m => m.conferidoMedicaoEm).map(m => m.id));
      return json(chamados.filter(m => m.tipo === url.searchParams.get('tipo') && aprovados.has(m.id)).map(m => {
        const registro = carregarInventario('medicoes-prestador-demo-20261207-' + m.contrato?.prestadorId, []).find(r => vinculaMedicao(r, m.id));
        const linhas = registro?.documento.chamados.find(c => c.id === m.id)?.linhas;
        const centavos = m.valorMedicaoAprovado != null ? Math.round(Number(m.valorMedicaoAprovado) * 100) : linhas ? linhas.reduce((soma, l) => soma + Math.round(l.total * 100), 0)
          : m.custoFinal == null ? null : Math.round(Number(m.custoFinal) * 100);
        return { id: m.id, numero: m.numero, titulo: m.titulo, unidade: m.unidade, linhas, simulacao: m.simulacaoMedicoes,
          contrato: m.contrato, conferidoMedicaoEm: m.conferidoMedicaoEm, centavos,
          descricaoProblema: m.descricaoProblema, setor: m.localAfetado || m.equipamento?.setor?.nome,
          categoria: m.categoriaCivil?.nome || m.equipamento?.tipoEquipamento?.categoria?.nome,
          itemContrato: m.contratoItem?.servico?.nome, certificacao: m.certificacaoMedicao,
          medicao: registro ? { id: registro.id, numero: registro.documento.numero, periodo: registro.documento.periodo,
            parcial: registro.documento.chamados.some(c => vinculaMedicao(registro, c.id) && !aprovados.has(c.id)) } : null };
      }));
    }
    const enviarCopiaMedicao = /^\/manutencoes\/([^/]+)\/conferencia-medicao\/enviar-copia$/.exec(rota);
    if (enviarCopiaMedicao && metodo === 'POST') {
      if (!atual.permissoes.includes('MANUTENCAO_CONSULTAR') ||
          !['MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR'].some(p => atual.permissoes.includes(p))) return erro('Acesso restrito.', 403);
      const chamado = carregar().find(m => m.id === enviarCopiaMedicao[1]);
      const registros = carregarInventario('medicoes-prestador-demo-20261207-' + chamado?.contrato?.prestadorId, []);
      if (!chamado || !registros.some(r => vinculaMedicao(r, chamado.id))) return erro('Medição ainda não emitida.', 409);
      return json({ setor: 'SIMULADA', prestador: 'SIMULADA' });
    }
    const conferenciaMedicao = /^\/manutencoes\/([^/]+)\/conferencia-medicao(\/pdf-assinado)?$/.exec(rota);
    if (conferenciaMedicao && metodo === 'GET') {
      const permissoes = atual.permissoes ?? [];
      if (atual.perfil !== 'OPERADOR' || !permissoes.includes('MANUTENCAO_CONSULTAR') ||
          !['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR', 'CONTRATOS_GERENCIAR'].some((p) => permissoes.includes(p))) {
        return erro('Acesso restrito.', 403);
      }
      const chamado = carregar().find((m) => m.id === conferenciaMedicao[1]);
      if (!chamado) return erro('Chamado não encontrado.', 404);
      const registros = carregarInventario('medicoes-prestador-demo-20261207-' + chamado.contrato?.prestadorId, []);
      const registro = registros.find(r => vinculaMedicao(r, chamado.id));
      if (conferenciaMedicao[2]) {
        const arquivo = registro ? await pbaLocal('medicao-assinada-' + registro.id).catch(() => null) : null;
        return arquivo ? new Response(arquivo, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store' } })
          : erro('PDF não encontrado neste navegador.', 404);
      }
      const osAssinada = chamado.ordemServico?.documentos?.find(doc => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm);
      const relatorioExecucao = chamado.ordemServico?.relatorioExecucao;
      const historico = registros.flatMap(r => r.id === registro?.id ? [] : r.documento.chamados.filter(c => c.id === chamado.id)
        .map(c => ({ id: r.id, numero: r.documento.numero, emitidaEm: r.documento.emitidaEm, emissao: r.documento.emissao, linhas: c.linhas })));
      return json({ documento: registro?.documento ?? null, medicaoId: registro?.id, historico,
        temPdfAssinado: Boolean(registro?.temPdfAssinado), certificacao: chamado.certificacaoMedicao ?? null,
        osAssinada, relatorioExecucao, revisaoDocumentos: osAssinada && relatorioExecucao?.trim() ? osAssinada.id + ':' + relatorioExecucao : undefined });
    }
    if (rota === '/medicao-prestador' || rota.startsWith('/medicao-prestador/')) {
      if (atual.perfil !== 'TERCEIRIZADA' || !atual.prestadorId) return erro('Acesso restrito.', 403);
      const empresaBase = prestadoresCadastrados().find((p) => p.id === atual.prestadorId)
        ?? (contratoDemo.prestador.id === atual.prestadorId ? contratoDemo.prestador : null);
      if (!empresaBase) return erro('Conta sem empresa vinculada.', 403);
      const contratos = contratosCadastrados().filter(c => c.prestadorId === atual.prestadorId &&
        (c.itens?.some(i => i.modalidade === 'EQUIPAMENTO') || carregar().some(m => m.tipo === 'EQUIPAMENTO' && m.contrato?.id === c.id)));
      const pecasDoContrato = id => {
        const iniciais = id === contratoEquipamentosDemo.id || id === contratosModelo[1].id ? pecasFicticias : [];
        const salvas = carregarInventario('pecas-equipamentos-' + id, []);
        return [...salvas, ...iniciais.filter(item => !salvas.some(salva => salva.codigo === item.codigo))];
      };
      if (rota === '/medicao-prestador/catalogo/equipamentos') {
        if (metodo === 'GET') {
          const chamado = carregar().find(m => m.id === url.searchParams.get('chamado') && m.tipo === 'EQUIPAMENTO' && doPrestador(m));
          const id = url.searchParams.has('chamado') ? chamado?.contrato.id : url.searchParams.get('contratoId');
          const busca = (url.searchParams.get('busca') ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
          const itens = contratos.some(c => c.id === id) ? pecasDoContrato(id).filter(i =>
            [i.codigo, i.descricao].join(' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(busca)) : [];
          return json({ contratos: contratos.map(({ id, numero }) => ({ id, numero })), itens });
        }
        if (metodo === 'POST') {
          const { contratoId, item, csv } = JSON.parse(opcoes.body);
          if (!contratos.some(c => c.id === contratoId)) return erro('Contrato de equipamentos indisponível.', 404);
          let entradas = [item];
          if (csv) {
            const primeiraLinha = csv.split(/\r?\n/, 1)[0];
            let linhas;
            try {
              linhas = window.csv_parse_sync.parse(csv, { bom: true, trim: true, skip_empty_lines: true, delimiter: primeiraLinha.includes(';') ? ';' : ',' });
            } catch { return erro('Não foi possível ler a planilha CSV.', 422); }
            if (!linhas.length) return erro('A planilha está vazia.', 422);
            const colunas = linhas.shift().map(c => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
            const registros = linhas.filter(l => l.some(Boolean));
            if (colunas.join(',') !== 'codigo,descricao,unidade,valor' || !registros.length || registros.length > 1000 ||
              registros.some(l => l.length !== 4)) return erro('Confira as colunas Código, Descrição, Unidade e Valor.', 422);
            entradas = registros.map(([codigo, descricao, unidade, valor]) => {
              const moeda = valor.replace(/^R\$\s*/, '');
              return { codigo, descricao, unidade, preco: Number(moeda.includes(',') ? moeda.replace(/\./g, '').replace(',', '.') : moeda) };
            });
          }
          const codigos = new Set();
          const itens = new Map(pecasDoContrato(contratoId).map(i => [i.codigo, i]));
          for (const entrada of entradas) {
            const codigo = entrada?.codigo?.trim().toUpperCase();
            const descricao = entrada?.descricao?.trim();
            const unidade = entrada?.unidade?.trim();
            const preco = entrada?.preco;
            if (!codigo || codigo.length > 20 || !descricao || descricao.length > 500 || !unidade || unidade.length > 20 ||
              !Number.isFinite(preco) || preco <= 0 || preco > 9999999999.99 || Number(preco.toFixed(2)) !== preco || codigos.has(codigo)) {
              return erro('Confira os dados, os valores e os códigos repetidos.', 422);
            }
            codigos.add(codigo);
            itens.set(codigo, { id: itens.get(codigo)?.id ?? crypto.randomUUID(), codigo, descricao, unidade, preco: preco.toFixed(2) });
          }
          salvarInventario('pecas-equipamentos-' + contratoId, [...itens.values()]);
          return json({ quantidade: entradas.length });
        }
      }
      const chavePerfil = 'perfil-medicao-' + atual.prestadorId;
      const chaveMedicoes = 'medicoes-prestador-demo-20261207-' + atual.prestadorId;
      const dadosFicticios = atual.prestadorId === perfilPrestador.prestadorId || prestadoresModelo.some(p => p.id === atual.prestadorId)
        ? { responsavelMedicao: 'Responsável técnico de demonstração', creaMedicao: 'SC-000000 (fictício)' }
        : { responsavelMedicao: null, creaMedicao: null };
      const empresa = { nome: empresaBase.nome, cnpj: empresaBase.cnpj ?? null, logoMedicao: null,
        ...dadosFicticios, ...carregarInventario(chavePerfil, {}) };
      const medicoes = carregarInventario(chaveMedicoes, []);
      const medicaoDoPerfil = medicao => permiteModalidade(medicao.documento.chamados[0]?.tipo ?? 'CIVIL');
      if (rota === '/medicao-prestador/perfil' && metodo === 'GET') return json(empresa);
      if (rota === '/medicao-prestador/perfil' && metodo === 'PATCH') {
        const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
        const responsavelMedicao = dados.responsavelMedicao?.trim();
        const creaMedicao = dados.creaMedicao?.trim();
        const logoMedicao = dados.logoMedicao ?? empresa.logoMedicao;
        if (!responsavelMedicao || responsavelMedicao.length < 3 || responsavelMedicao.length > 160 || !creaMedicao
          || creaMedicao.length < 3 || creaMedicao.length > 40 || (logoMedicao &&
            (logoMedicao.length > 280000 || !/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+={0,2}$/.test(logoMedicao)))) {
          return erro('Confira o nome, o CREA e o arquivo de logo.', 422);
        }
        const perfil = { responsavelMedicao, creaMedicao, logoMedicao: dados.logoMedicao === null ? null : logoMedicao };
        salvarInventario(chavePerfil, perfil);
        return json({ ...empresa, ...perfil });
      }
      const rotaRelatorio = /^\/medicao-prestador\/chamado\/([^/]+)\/relatorio$/.exec(rota);
      if (rotaRelatorio && metodo === 'PATCH') {
        const chamado = carregar().find((m) => m.id === rotaRelatorio[1] && doPrestador(m));
        if (!chamado) return erro('Chamado não encontrado.', 404);
        if (chamado.conferidoMedicaoEm || !chamado.ordemServico?.executadaEm || !['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(chamado.status)) {
          return erro('O relatório pode ser salvo após a execução e antes da conferência final.', 409);
        }
        const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
        const texto = typeof dados.texto === 'string' ? dados.texto.trim() : '';
        if (texto.length < 3 || texto.length > 4000) return erro('Informe um relatório entre 3 e 4.000 caracteres.', 422);
        atualizarChamado(chamado.id, { ordemServico: { ...chamado.ordemServico, relatorioExecucao: texto } });
        return json({ relatorioExecucao: texto });
      }
      const pdfAssinado = /^\/medicao-prestador\/([^/]+)\/pdf-assinado$/.exec(rota);
      if (pdfAssinado) {
        const registro = medicoes.find(item => item.id === pdfAssinado[1] && medicaoDoPerfil(item));
        if (!registro) return erro('Medição não encontrada.', 404);
        const chaveArquivo = 'medicao-assinada-' + registro.id;
        const arquivoAtual = await pbaLocal(chaveArquivo).catch(() => null);
        if (metodo === 'GET') return arquivoAtual ? new Response(arquivoAtual, { headers: { 'Content-Type': 'application/pdf' } }) : erro('PDF não encontrado.', 404);
        if (metodo === 'POST') {
          if (arquivoAtual) return erro('Já foi anexado um PDF para esta medição.', 409);
          const arquivo = opcoes.body?.get('arquivo');
          if (!arquivo || arquivo.size > 8 * 1024 * 1024 || await arquivo.slice(0, 4).text() !== '%PDF') return erro('Selecione um PDF de até 8 MB.', 422);
          try {
            await pbaLocal(chaveArquivo, arquivo);
            salvarInventario(chaveMedicoes, medicoes.map((item) => item.id === registro.id ? { ...item, temPdfAssinado: true } : item));
            return json({ temPdfAssinado: true }, 201);
          } catch { return erro('Não foi possível armazenar o PDF neste navegador.', 422); }
        }
        return erro('Ação indisponível.', 404);
      }
      const usados = new Set(medicoes.flatMap((m) => m.documento.chamados.filter(({ id }) => vinculaMedicao(m, id)).map(({ id }) => id)));
      const disponiveis = carregar().filter((m) => doPrestador(m)
        && ['EXECUTADO', 'AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO', 'CONCLUIDA'].includes(m.status)
      );
      const rotaLicitados = /^\/medicao-prestador\/chamado\/([^/]+)\/itens-licitados$/.exec(rota);
      if (rotaLicitados && metodo === 'GET') {
        const chamado = disponiveis.find(m => m.id === rotaLicitados[1]);
        if (!chamado) return erro('Chamado indisponível para medição.', 404);
        if (regraSinapiDoChamado(chamado).regimeMedicao !== 'ITENS_LICITADOS') return json([]);
        const busca = (url.searchParams.get('busca') ?? '').toLowerCase().trim();
        return json(itensLicitadosVigentes(chamado).filter(item => [item.codigo, item.descricao]
          .some(texto => texto.toLowerCase().includes(busca))).slice(0, 50));
      }
      async function precificar(chamado, entrada) {
        if (!Number.isFinite(entrada?.quantidade) || entrada.quantidade <= 0 || entrada.quantidade > 1000000) return null;
        if (regraSinapiDoChamado(chamado).regimeMedicao === 'ITENS_LICITADOS') {
          const item = itensLicitadosVigentes(chamado).find(i => i.id === entrada.itemSinapiId);
          if (!item) return null;
          const unitario = Number(item.preco);
          return { itemSinapiId: item.id, codigo: item.codigo, descricao: item.descricao, unidade: item.unidade,
            origem: 'LICITACAO', precoBase: unitario, desconto: 0, unitario, quantidade: entrada.quantidade,
            total: Math.round(entrada.quantidade * unitario * 100) / 100,
            quantidadeContratada: Number(item.quantidadeContratada), referenciaPreco: item.tabelaPreco.referenciaSei };
        }
        if (chamado.tipo === 'EQUIPAMENTO') {
          const item = pecasDoContrato(chamado.contrato.id).find(i => i.id === entrada.itemSinapiId);
          if (!item) return null;
          const unitario = Number(item.preco);
          return { ...item, itemSinapiId: item.id, origem: 'ORCAMENTO', precoBase: unitario, desconto: 0, unitario,
            quantidade: entrada.quantidade, total: Math.round(entrada.quantidade * unitario * 100) / 100 };
        }
        const vigentes = tabelasVigentesDemo(chamado.contrato.id, diaExecucaoDemo(chamado));
        const catalogos = vigentes === null ? [itensTeste] : await Promise.all(vigentes.map(itensDaTabela));
        for (const [indice, catalogo] of catalogos.entries()) {
          const item = catalogo.find((i) => i.id === entrada.itemSinapiId && (!i.categoriaCivil || i.categoriaCivil.id === chamado.categoriaCivilId));
          if (!item) continue;
          const tabela = vigentes?.[indice];
          if(!itemPermitidoPeloContrato(chamado,item,tabela?.origem??item.origemPreco)) throw Object.assign(new Error('Item Não Permitido pela Regra SINAPI do Contrato.'),{regraContrato:true});
          const precoBase = Number(item.preco);
          const desconto = Number(tabela?.descontoPercentual ?? chamado.contratoItem?.descontoPercentual ?? 0);
          const descontado = Math.round(precoBase * (1 - desconto / 100) * 100) / 100;
          const unitario = Math.round(descontado * (1 + Number(tabela?.bdiPercentual ?? 0) / 100) * 100) / 100;
          return { itemSinapiId: entrada.itemSinapiId, codigo: item.codigo, descricao: item.descricao, quantidade: entrada.quantidade, unidade: item.unidadeMedida ?? item.unidade,
            origem: tabela?.origem ?? item.origemPreco, precoBase, desconto, unitario, total: Math.round(unitario * entrada.quantidade * 100) / 100 };
        }
        return null;
      }
      const rotaPreco = /^\/medicao-prestador\/chamado\/([^/]+)\/precificar$/.exec(rota);
      if (rotaPreco && metodo === 'POST') {
        const chamado = disponiveis.find((m) => m.id === rotaPreco[1] && !m.conferidoMedicaoEm && (m.ordemServico?.executadaEm));
        if (!chamado) return erro('Chamado indisponível para medição.', 404);
        try {
          const linha = await precificar(chamado, JSON.parse(opcoes.body));
          return linha ? json(linha) : erro('Confira o código e a quantidade.', 422);
        } catch (falha) { return falha.regraContrato ? erro(falha.message,422) : erro('Não foi possível carregar os itens da tabela.', 503); }
      }
      const linhaDePlanilha = (item) => ({
        ...regraSinapiDoChamado(item), id: item.id, tipo: item.tipo, numero: item.numero, titulo: item.titulo, aprovada: Boolean(item.conferidoMedicaoEm), medido: usados.has(item.id), contrato: item.contrato?.numero ?? '', contratoId: item.contrato?.id,
        unidade: item.unidade.nome, local: item.localAfetado, os: item.ordemServico?.numero ?? null, osExecutada: Boolean(item.ordemServico?.executadaEm),
        osAssinada: Boolean(item.ordemServico?.documentos.some((doc) => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm)),
        relatorioExecucao: item.ordemServico?.relatorioExecucao ?? item.ordemServico?.observacaoExecucao ?? null,
        encerradoEm: item.conferidoMedicaoEm ?? item.dataConclusao ?? null,
        linhas: (item.linhasRelatorio ?? []).map((l) => ({
          id: l.id, codigo: l.codigoSinapi ?? null, descricao: l.descricao, quantidade: Number(l.quantidade), unidade: l.unidadeMedida,
          origem: l.origemPreco ?? (l.codigoSinapi ? 'SINAPI' : null), precoBase: Number(l.precoSinapi ?? l.valorUnitario),
          desconto: l.descontoPercentual == null ? null : Number(l.descontoPercentual),
          unitario: Number(l.valorUnitario), total: Math.round(Number(l.quantidade) * Number(l.valorUnitario) * 100) / 100,
        })),
      });
      if (rota !== '/medicao-prestador' && metodo === 'GET') {
        const registro = medicoes.find(item => rota === '/medicao-prestador/' + item.id && medicaoDoPerfil(item));
        return registro ? json(registro.documento) : erro('Medição não encontrada.', 404);
      }
      const parametro = url.searchParams.get('modalidade');
      const modalidade = parametro === null ? modalidadePrestador ?? 'CIVIL' : parametro === 'EQUIPAMENTO' ? 'EQUIPAMENTO' : 'CIVIL';
      if (metodo === 'GET' && !permiteModalidade(modalidade)) return outraModalidade();
      if (metodo === 'GET') return json({
        numerosUsados: medicoes.filter(medicaoDoPerfil).map(m => m.documento.numero),
        empresa, chamados: disponiveis.filter(m => m.tipo === modalidade).sort((a, b) => b.numero - a.numero).map(linhaDePlanilha),
        medicoes: medicoes.filter(m => (m.documento.chamados[0]?.tipo ?? 'CIVIL') === modalidade).map((medicao) => { const { id, documento, temPdfAssinado } = medicao; return {
          id, numero: documento.numero, emitidaEm: documento.emitidaEm, temPdfAssinado,
          chamados: documento.chamados.map(({ id, numero, titulo, unidade }) => ({ id, numero, titulo, unidade })),
          chamadosAtivos: documento.chamados.filter(({ id }) => vinculaMedicao(medicao, id)).map(({ id }) => id),
        }; }).reverse(),
      });
      if (rota === '/medicao-prestador' && metodo === 'POST') {
        const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
        const numero = dados.numero?.trim().toUpperCase();
        const ids = dados.chamadosIds;
        if (!numero || numero.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N}./_-]*$/u.test(numero)
          || !Array.isArray(ids) || !ids.length || ids.length > 50 || new Set(ids).size !== ids.length) return erro('Confira o número e os chamados.', 422);
        const anterior = medicoes.find(({ documento }) => documento.numero === numero);
        if (anterior) return medicaoDoPerfil(anterior) && anterior.documento.chamados.length === ids.length && anterior.documento.chamados.every(({ id }) => ids.includes(id) && vinculaMedicao(anterior, id))
          ? json(anterior.documento) : erro('Este número de medição já foi usado pela empresa.', 409);
        if (!empresa.responsavelMedicao || !empresa.creaMedicao) return erro('Cadastre o responsável técnico e o CREA no perfil da empresa.', 422);
        const revisao = dados.medicaoAnteriorId ? medicoes.find(m => m.id === dados.medicaoAnteriorId && medicaoDoPerfil(m) && vinculaMedicao(m, ids[0])) : null;
        if (dados.medicaoAnteriorId && (!revisao || ids.length !== 1)) return erro('A medição deste chamado foi alterada. Abra o chamado novamente.', 409);
        const selecionados = disponiveis.filter((item) => ids.includes(item.id) && (item.ordemServico?.executadaEm &&
          item.ordemServico.documentos.some((doc) => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm)) && (!usados.has(item.id) || revisao && !item.conferidoMedicaoEm && item.status !== 'CONCLUIDA') && (dados.itens || item.linhasRelatorio?.length));
        if (selecionados.length !== ids.length || new Set(selecionados.map(m => m.tipo)).size !== 1) return erro('Confira a disponibilidade dos chamados selecionados.', 409);
        if (new Set(selecionados.map((item) => item.contrato?.id)).size !== 1) return erro('Selecione chamados do mesmo contrato.', 422);
        const chamados = selecionados.sort((a, b) => a.numero - b.numero).map(linhaDePlanilha);
        if (dados.itens !== undefined) {
          if (ids.length !== 1 || !Array.isArray(dados.itens) || !dados.itens.length || dados.itens.length > 200) return erro('Confira os itens da medição.', 422);
          try {
            const originais = new Map(chamados[0].linhas.map((linha) => [linha.id, linha]));
            const linhas = await Promise.all(dados.itens.map((entrada) => {
              if (Number.isInteger(entrada?.linhaAnteriorIndice)) {
                const linha = revisao?.documento.chamados.find(c => c.id === ids[0])?.linhas[entrada.linhaAnteriorIndice];
                const quantidade = entrada.quantidade;
                if (!linha || linha.id || !Number.isFinite(quantidade) || quantidade <= 0 || quantidade > 1000000) return null;
                return { ...linha, quantidade, total: Math.round(quantidade * linha.unitario * 100) / 100 };
              }
              if (!entrada?.linhaRelatorioId) return precificar(selecionados[0], entrada);
              const linha = originais.get(entrada.linhaRelatorioId);
              const quantidade = entrada.quantidade;
              if (!linha || !Number.isFinite(quantidade) || quantidade < 0.001 || quantidade > 1000000 || Number(quantidade.toFixed(3)) !== quantidade) return null;
              originais.delete(entrada.linhaRelatorioId);
              return { ...linha, quantidade, total: Math.round(quantidade * linha.unitario * 100) / 100 };
            }));
            if (linhas.some((linha) => !linha)) return erro('Confira os códigos e as quantidades.', 422);
            chamados[0].linhas = linhas;
          } catch (falha) { return falha.regraContrato ? erro(falha.message,422) : erro('Não foi possível carregar os itens da tabela.', 503); }
        }
        const total = Math.round(chamados.flatMap((item) => item.linhas).reduce((soma, linha) => soma + linha.total, 0) * 100) / 100;
        const documento = { numero, empresa, chamados, total, emitidaEm: new Date().toISOString(), emitidoPor: atual.nome };
        const novaId = crypto.randomUUID();
        salvarInventario(chaveMedicoes, [...medicoes.map(m => revisao?.id === m.id ? { ...m, chamadosInativos: [...(m.chamadosInativos ?? []), ids[0]] } : m), { id: novaId, documento }]);
        return json(documento);
      }
      return erro('Ação indisponível.', 404);
    }
    if (atual.perfil === 'TERCEIRIZADA') {
      const liberada = metodo === 'GET' && ['/auth/me', '/dashboard/alertas', '/conversas', '/conversas/nao-lidas',
        '/conversas/buscar-chamado', '/solicitacoes', '/manutencoes', '/sinapi', '/contratos', '/avisos'].includes(rota)
        || (metodo === 'GET' && /^\/contratos\/[^/]+\/financeiro$/.test(rota))
        || (metodo === 'POST' && /^\/avisos\/(ler-todas|[^/]+\/ler)$/.test(rota));
      const atendimento = /^\/manutencoes\/([^/]+)(?:\/(.+))?$/.exec(rota);
      if (atendimento) {
        const [, id, acao] = atendimento;
        if (!doPrestador(carregar().find((m) => m.id === id))) return erro('Chamado não encontrado.', 404);
        const consulta = metodo === 'GET' && (!acao || /^(historico|trajetoria|mensagens(?:-prestador)?(?:\/eventos)?|documentos\/[^/]+\/arquivo)$/.test(acao));
        const gravacao = metodo === 'POST' && /^(gerar-os|preparar-os|relatorio|registrar-retorno|documentos|orcamento|solicitar-reencaminhamento|mensagens(?:-prestador)?(?:\/lida)?)$/.test(acao || '');
        const remover = metodo === 'DELETE' && /^relatorio\/[^/]+$/.test(acao || '');
        if (!consulta && !gravacao && !remover) return erro('Acesso restrito.', 403);
      } else if (!liberada) return erro('Acesso restrito.', 403);
      if (rota === '/solicitacoes') return json([]);
      if (rota === '/contratos') return json(contratosCadastrados().filter(contratoDoPrestador).map(contrato => ({
        ...contrato,
        ...(contratoMisto(contrato) && { valorTotal: null, saldoDisponivelGlobal: null }),
        itens: (contrato.itens ?? []).filter(item => permiteModalidade(item.modalidade)),
      })));
    }
    if (rota === '/importacao/csv' && metodo === 'POST') {
      if (atual.perfil !== 'GALPAO' && !atual.permissoes.includes('INVENTARIO_GERENCIAR')) return erro('Acesso restrito.', 403);
      const arquivo = opcoes.body?.get('arquivo');
      if (!arquivo || typeof arquivo.text !== 'function' || arquivo.size > 5 * 1024 * 1024) {
        return erro('Selecione um arquivo CSV de até 5 MB.', 422);
      }
      try {
        const normalizar = (valor) => valor.trim().toLocaleLowerCase('pt-BR');
        const linhas = window.csv_parse_sync.parse(await arquivo.text(), {
          columns: nomes => nomes.map(normalizar), delimiter: [',', ';'], skip_empty_lines: true, bom: true, trim: true,
        });
        if (!linhas.length || linhas.length > 10000) return erro('O arquivo deve ter de 1 a 10.000 linhas.', 422);
        const unidades = carregarInventario('unidades', unidadesIniciais);
        const categorias = carregarInventario('categorias', catalogoInicial);
        const setores = setoresCadastrados();
        const bens = carregarInventario('bens', bensIniciais);
        const existentes = new Set(bens.map(bem => bem.tombamento));
        const tipos = new Map(categorias.flatMap(categoria => (categoria.tipos ?? []).map(tipo => [
          normalizar(tipo.codigo ?? ''), { ...tipo, categoria: { id: categoria.id, nome: categoria.nome } },
        ])));
        const vistos = new Set();
        const novos = [];
        const conflitos = [];
        for (const [indice, linha] of linhas.entries()) {
          const { tombamento, descricao } = linha;
          const unidade = unidades.find(item => normalizar(item.nome) === normalizar(linha.unidade ?? ''));
          const tipoEquipamento = tipos.get(normalizar(linha.tipo_codigo ?? ''));
          const estadoConservacao = (linha.estado_conservacao ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
          const setor = linha.setor && setores.find(item => item.ativo && item.unidadeId === unidade?.id && normalizar(item.nome) === normalizar(linha.setor));
          if (!tombamento || !descricao || !unidade || !tipoEquipamento || vistos.has(tombamento) ||
            !['OTIMO', 'BOM', 'REGULAR', 'RUIM', 'PESSIMO'].includes(estadoConservacao) || (linha.setor && !setor) ||
            (linha.nomenclatura_epublica?.length ?? 0) > 200 || (linha.data_aquisicao && !Number.isFinite(Date.parse(linha.data_aquisicao)))) {
            return erro(`Linha ${indice + 2}: confira o tombamento, a descrição, a conservação, a unidade, o tipo e os campos opcionais.`, 422);
          }
          vistos.add(tombamento);
          if (existentes.has(tombamento)) conflitos.push(tombamento);
          else novos.push({ id: crypto.randomUUID(), tombamento, descricao, unidade, tipoEquipamento, setor: setor || null,
            setorId: setor?.id ?? null, unidadeId: unidade.id, tipoEquipamentoId: tipoEquipamento.id, status: 'ATIVO', estadoConservacao,
            nomenclaturaEpublica: linha.nomenclatura_epublica || null,
            emendaParlamentar: ['sim', 'true', '1', 'x'].includes(normalizar(linha.emenda_parlamentar ?? '')),
            dataAquisicao: linha.data_aquisicao ? new Date(linha.data_aquisicao).toISOString() : null,
          });
        }
        if (novos.length) salvarInventario('bens', [...bens, ...novos]);
        return json({ importados: novos.length, conflitos });
      } catch {
        return erro('Não foi possível importar o CSV do e-Pública na demonstração.', 422);
      }
    }
    if (rota === '/importacao/cadastro' && metodo === 'POST') {
      if (!atual.permissoes.includes('INVENTARIO_GERENCIAR')) return erro('Acesso restrito.', 403);
      const arquivo = opcoes.body?.get('arquivo');
      if (!arquivo || typeof arquivo.text !== 'function' || arquivo.size > 5 * 1024 * 1024) {
        return erro('Selecione uma planilha CSV ou TSV de até 5 MB.', 422);
      }
      try {
        const texto = await arquivo.text();
        const unidades = structuredClone(carregarInventario('unidades', unidadesIniciais));
        const setores = setoresCadastrados();
        const catalogo = structuredClone(carregarInventario('categorias', catalogoInicial));
        const bens = structuredClone(carregarInventario('bens', bensIniciais));
        const resumo = window.planejarImportacaoInventarioDemo(texto, unidades, setores, catalogo, bens);
        if (url.searchParams.get('confirmar') !== 'true') return json(resumo);
        if (resumo.totalErros) return erro(resumo.erros[0], 422);
        if (!resumo.bens) return json(resumo);
        const alteracoes = Object.entries({ unidades, 'setores-demo': setores, categorias: catalogo, bens })
          .map(([chave, dados]) => {
            const storageKey = 'sgp-previa-inventario-' + chave;
            return { storageKey, anterior: localStorage.getItem(storageKey), novo: JSON.stringify(dados) };
          });
        try {
          for (const { storageKey, novo } of alteracoes) localStorage.setItem(storageKey, novo);
        } catch (falha) {
          for (const { storageKey, anterior } of alteracoes) {
            if (anterior === null) localStorage.removeItem(storageKey);
            else localStorage.setItem(storageKey, anterior);
          }
          throw new Error('A demonstração não conseguiu salvar a planilha neste navegador.');
        }
        return json(resumo);
      } catch (falha) {
        return erro(falha.message, 422);
      }
    }
    const rotaModeloPermissoes = rota.match(/^\/usuarios\/modelos-permissoes(?:\/([^/]+))?$/);
    if (rotaModeloPermissoes) {
      if (atual.perfil !== 'OPERADOR' || !atual.permissoes.includes('USUARIOS_ADMINISTRAR')) {
        return erro('Acesso restrito.', 403);
      }
      const [, id] = rotaModeloPermissoes;
      const modelos = carregarInventario('modelos-permissoes', []);
      if (!id && metodo === 'GET') return json(modelos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      if ((!id && metodo === 'POST') || (id && metodo === 'PATCH')) {
        const { nome: entrada, permissoes } = JSON.parse(opcoes.body);
        const nome = typeof entrada === 'string' ? entrada.trim().replace(/\s+/g, ' ') : '';
        if (nome.length < 3 || nome.length > 80 || !Array.isArray(permissoes) || !permissoes.length ||
          permissoes.length > permissoesConhecidas.size || !permissoes.every(item => permissoesConhecidas.has(item))) {
          return erro('Informe um nome de 3 a 80 caracteres e selecione pelo menos uma permissão válida.', 422);
        }
        const chave = valor => valor.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
        if (id && !modelos.some(modelo => modelo.id === id)) return erro('Modelo de permissões não encontrado.', 404);
        if (modelos.some(modelo => modelo.id !== id && chave(modelo.nome) === chave(nome))) {
          return erro('Já existe um modelo de permissões com esse nome.', 409);
        }
        const modelo = { id: id || crypto.randomUUID(), nome, permissoes: [...new Set(permissoes)],
          atualizadoEm: new Date().toISOString() };
        salvarInventario('modelos-permissoes', [...modelos.filter(obsoleto => obsoleto.id !== id), modelo]);
        return json(modelo, id ? 200 : 201);
      }
      return erro('Operação indisponível.', 404);
    }
    const rotaUsuario = rota.match(/^\/usuarios(?:\/prestador\/([^/]+)|\/([^/]+))?$/);
    if (rotaUsuario) {
      if (!atual.permissoes.includes('USUARIOS_ADMINISTRAR')) return erro('Acesso restrito.', 403);
      const [, prestadorId, id] = rotaUsuario;
      const contas = carregarInventario('contas-ficticias', []);
      const modelos = [...new Map([...perfis.values()].map(conta => [conta.id, conta])).values()]
        .map(conta => ({ ...conta, ativo: true, usuarioTeste: true, contaDemonstracao: true,
          unidade: conta.unidadeId ? { nome: conta.unidadeNome } : null }));
      const lista = [...modelos, ...contas];
      const tiposConta = {
        SAP: 'OPERADOR', GESTOR: 'OPERADOR', ADMINISTRADOR: 'OPERADOR', TECNICO: 'OPERADOR', APOIO: 'UNIDADE', COORDENACAO: 'UNIDADE',
        TRIAGEM_CIVIL: 'OPERADOR', TRIAGEM_EQUIPAMENTOS: 'OPERADOR', GESTOR_MANUTENCAO: 'OPERADOR',
        GESTOR_PATRIMONIO: 'OPERADOR', TRIAGEM_PATRIMONIO: 'OPERADOR', PROJETOS_PBA: 'OPERADOR', ADMINISTRATIVO: 'OPERADOR',
        ADMINISTRATIVO_PATRIMONIO: 'OPERADOR', ADMINISTRATIVO_CIVIL: 'OPERADOR', ADMINISTRATIVO_EQUIPAMENTOS: 'OPERADOR', DESENVOLVEDOR: 'OPERADOR',
        PRESTADOR_CIVIL: 'TERCEIRIZADA', PRESTADOR_EQUIPAMENTOS: 'TERCEIRIZADA',
      };
      if (id === 'prestadores-vinculo' && metodo === 'GET') return json(prestadoresCadastrados()
        .map(({ id, nome, cnpj, email, telefone, ...empresa }) => ({
          id, nome, cnpj, email, telefone, modalidades: modalidadesPrestador({ id, ...empresa }),
        })));
      function erroVinculoEmpresa(empresaId, tipoConta) {
        const empresa = prestadoresCadastrados().find(p => p.id === empresaId);
        if (!empresa) return erro('Prestador de serviço não encontrado.', 422);
        const modalidade = { PRESTADOR_CIVIL: 'CIVIL', PRESTADOR_EQUIPAMENTOS: 'EQUIPAMENTO' }[tipoConta];
        if (modalidade && !modalidadesPrestador(empresa).includes(modalidade)) {
          return erro('Selecione uma empresa com atuação cadastrada na modalidade do modelo.', 422);
        }
      }
      const galpaoAtivo = unidadeId => carregarInventario('unidades', unidadesIniciais)
        .some(unidade => unidade.id === unidadeId && unidade.tipo === 'GALPAO' && unidade.ativo);
      function ipValido(ip) {
        if (ip == null) return true;
        if (typeof ip !== 'string') return false;
        if (/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(ip)) {
          return ip.split('.').every(parte => Number(parte) <= 255 && String(Number(parte)) === parte);
        }
        if (!/^[0-9a-f:.]+$/i.test(ip) || !ip.includes(':')) return false;
        try { return Boolean(new URL(`http://[${ip}]`).hostname); } catch { return false; }
      }
      const tipos = ['OPERADOR', 'UNIDADE', 'GALPAO', 'TERCEIRIZADA', 'SEM_ACESSO'];
      if (metodo === 'GET') {
        if (id) {
          const conta = lista.find(usuario => usuario.id === id);
          return conta ? json(conta) : erro('Usuário não encontrado.', 404);
        }
        return json(prestadorId ? contas.filter(conta => conta.perfil === 'TERCEIRIZADA' && conta.prestadorId === prestadorId) : lista);
      }
      if (metodo === 'POST' && !id) {
        const dados = JSON.parse(opcoes.body);
        const email = dados.email?.trim().toLowerCase();
        const perfil = prestadorId ? 'TERCEIRIZADA' : dados.perfil;
        const empresa = prestadorId || dados.prestadorId;
        if (!ipValido(dados.ipFixo)) return erro('Informe um endereço IPv4 ou IPv6 válido.', 422);
        if (dados.tipoConta && tiposConta[dados.tipoConta] !== perfil) return erro('O tipo de conta não corresponde ao perfil.', 422);
        if (['UNIDADE', 'GALPAO'].includes(perfil) && !dados.unidadeId) return erro('Vincule o usuário à unidade correspondente.', 422);
        if (perfil === 'GALPAO' && !galpaoAtivo(dados.unidadeId)) return erro('Selecione um galpão ativo para vincular o usuário.', 422);
        if (!email || !tipos.includes(perfil)) return erro('Informe o e-mail e o perfil.', 422);
        if (contas.some((conta) => conta.email === email) || [...perfis.values()].some((conta) => conta.email === email)) return erro('E-mail já cadastrado.', 409);
        const falhaVinculo = perfil === 'TERCEIRIZADA' && erroVinculoEmpresa(empresa, dados.tipoConta);
        if (falhaVinculo) return falhaVinculo;
        const { senha: _senha, ...campos } = prestadorId ? { tipoConta: dados.tipoConta } : dados;
        const novo = { ...campos, id: crypto.randomUUID(), nome: dados.nome?.trim() || email.split('@')[0],
          matricula: dados.matricula?.trim() || email, email, perfil, ativo: true, permissoes: perfil === 'OPERADOR' ? dados.permissoes ?? [] : [], prestadorId: perfil === 'TERCEIRIZADA' ? empresa : null,
          unidadeId: perfil === 'TERCEIRIZADA' ? null : dados.unidadeId ?? null };
        salvarInventario('contas-ficticias', [...contas, novo]);
        return json(novo, 201);
      }
      if (metodo === 'PATCH' && id) {
        if (modelos.some(conta => conta.id === id)) return erro('As contas da demonstração ficam disponíveis para consulta e simulação.', 403);
        const anterior = contas.find((conta) => conta.id === id);
        if (!anterior) return erro('Usuário não encontrado.', 404);
        const { senha: _senha, ...dados } = JSON.parse(opcoes.body);
        const perfil = dados.perfil ?? anterior.perfil;
        if ((perfil === 'TERCEIRIZADA') !== (anterior.perfil === 'TERCEIRIZADA')) return erro('A conta de terceiros mantém seu tipo.', 422);
        if (!ipValido(dados.ipFixo)) return erro('Informe um endereço IPv4 ou IPv6 válido.', 422);
        const tipoConta = dados.tipoConta === undefined ? perfil === anterior.perfil ? anterior.tipoConta : null : dados.tipoConta;
        if (tipoConta && tiposConta[tipoConta] !== perfil) return erro('O tipo de conta não corresponde ao perfil.', 422);
        const prestadorFinal = dados.prestadorId === undefined ? anterior.prestadorId : dados.prestadorId;
        if (perfil === 'TERCEIRIZADA' && (prestadorFinal !== anterior.prestadorId || tipoConta !== anterior.tipoConta)) {
          const falhaVinculo = erroVinculoEmpresa(prestadorFinal, tipoConta);
          if (falhaVinculo) return falhaVinculo;
        }
        const unidadeFinal = dados.unidadeId === undefined ? anterior.unidadeId : dados.unidadeId;
        if (['UNIDADE', 'GALPAO'].includes(perfil) && !unidadeFinal) {
          return erro('Vincule o usuário à unidade correspondente.', 422);
        }
        if (perfil === 'GALPAO' && (perfil !== anterior.perfil || unidadeFinal !== anterior.unidadeId) && !galpaoAtivo(unidadeFinal)) {
          return erro('Selecione um galpão ativo para vincular o usuário.', 422);
        }
        const atualizado = { ...anterior, ...dados, tipoConta, id: anterior.id, email: anterior.email,
          permissoes: perfil === 'OPERADOR' ? dados.permissoes ?? anterior.permissoes ?? [] : [] };
        salvarInventario('contas-ficticias', contas.map((conta) => conta.id === id ? atualizado : conta));
        return json(atualizado);
      }
    }
    const relatorioPatrimonio = /^\/relatorios\/(visao-geral|ranking-unidades|resumo-item|emprestimos|cessoes|itens-estoque)$/.exec(rota)?.[1];
    if (metodo === 'GET' && relatorioPatrimonio) {
      if (!atual.permissoes.includes('RELATORIOS_VISUALIZAR')) return erro('Acesso restrito.', 403);
      // A demonstração tem uma solicitação de ampliação pendente e ainda não tem empréstimos, cessões ou fila de estoque.
      if (relatorioPatrimonio === 'emprestimos') return json({ total: 0, emAndamento: 0, concluida: 0, negadaCancelada: 0, percentualAtraso: 0, itens: [] });
      if (relatorioPatrimonio === 'cessoes') return json({ total: 0, concluida: 0, aguardandoBranet: 0, valorTotal: 0, itens: [] });
      if (relatorioPatrimonio === 'itens-estoque') return json([]);

      const filtros = url.searchParams;
      const unidades = filtros.get('unidadeId')?.split(',');
      const item = filtros.get('tipoEquipamentoId');
      const inicio = filtros.get('dataInicio')?.slice(0, 10);
      const fim = filtros.get('dataFim')?.slice(0, 10);
      const noPeriodo = (registro) => {
        const dia = registro.criadoEm.slice(0, 10);
        return (!inicio || dia >= inicio) && (!fim || dia <= fim);
      };
      const tipos = carregarInventario('categorias', catalogoInicial).flatMap((categoria) => categoria.tipos ?? []);
      const cadeira = tipos.find((tipo) => tipo.nome === 'Cadeira de atendimento');
      const ampliacao = solicitacaoChatDemo;
      const pedidoNoPeriodo = noPeriodo(ampliacao) && (!item || item === cadeira?.id);
      const exibePedido = pedidoNoPeriodo && (!unidades || unidades.includes(ampliacao.unidadeOrigem.id));
      if (relatorioPatrimonio === 'resumo-item') {
        const nome = item ? tipos.find((tipo) => tipo.id === item)?.nome : 'Todos os itens';
        return json({ itemNome: nome ?? 'Item não encontrado', entregue: 0, pendente: Number(pedidoNoPeriodo), demandaQuantidade: 0, demandaValor: 0 });
      }

      const manutencoes = setorAdministrativo === 'PATRIMONIO' ? [] : carregar().filter((m) => noPeriodo(m)
        && (!unidades || unidades.includes(m.unidade.id)) && (!item || m.equipamento?.tipoEquipamento?.id === item));
      if (relatorioPatrimonio === 'ranking-unidades') {
        const ranking = new Map();
        const grupoDe = (unidade) => {
          if (!ranking.has(unidade.id)) ranking.set(unidade.id, { unidadeId: unidade.id, unidade: unidade.nome,
            SUBSTITUICAO: 0, AMPLIACAO: 0, EMPRESTIMO: 0, RECOLHA: 0, MANUTENCAO: 0 });
          return ranking.get(unidade.id);
        };
        if (exibePedido) grupoDe(ampliacao.unidadeOrigem).AMPLIACAO += 1;
        for (const m of manutencoes) grupoDe(m.unidade).MANUTENCAO += 1;
        return json([...ranking.values()].sort((a, b) => b.MANUTENCAO + b.AMPLIACAO - a.MANUTENCAO - a.AMPLIACAO));
      }
      const concluida = manutencoes.filter((m) => m.status === 'CONCLUIDA').length;
      const negadaCancelada = manutencoes.filter((m) => ['NEGADA', 'ENCERRADA', 'BAIXADO'].includes(m.status)).length;
      return json([
        ...['SUBSTITUICAO', 'AMPLIACAO', 'EMPRESTIMO', 'RECOLHA', 'CESSAO_USO'].map((tipo) => ({
          tipo, emAndamento: Number(tipo === 'AMPLIACAO' && exibePedido), concluida: 0, negadaCancelada: 0,
        })),
        ...(setorAdministrativo === 'PATRIMONIO' ? [] : [{ tipo: 'MANUTENCAO', emAndamento: manutencoes.length - concluida - negadaCancelada, concluida, negadaCancelada }]),
      ]);
    }
    const relatorioManutencao = ['/relatorios/manutencoes', '/relatorios/manutencoes/mapa'].includes(rota);
    if (rota.startsWith('/relatorios/') && setorDaConta && (setorDaConta === 'PATRIMONIO') === relatorioManutencao) return erroSetor();
    if (metodo === 'GET' && relatorioManutencao) {
      if (atual.perfil !== 'OPERADOR' || !atual.permissoes.includes('RELATORIOS_VISUALIZAR')) return erro('Acesso restrito.', 403);
      const filtros = url.searchParams;
      const tipoSolicitado = filtros.get('tipoManutencao');
      if (tipoSolicitado && !['CIVIL', 'EQUIPAMENTO'].includes(tipoSolicitado)) return erro('Tipo de manutenção inválido.', 422);
      if (setorDaConta && tipoSolicitado && tipoSolicitado !== setorDaConta) return erroSetor();
      const tipo = setorDaConta ?? tipoSolicitado;
      if (rota.endsWith('/mapa')) {
        if (!tipo) return erro('Selecione a modalidade do mapa.', 422);
        const totais = new Map();
        for (const m of carregar()) {
          if (m.tipo !== tipo) continue;
          const unidadeId = m.unidade.id;
          const grupo = totais.get(unidadeId) ?? { unidadeId, quantidade: 0, concluidos: 0, custo: 0 };
          grupo.quantidade++;
          if (m.status === 'CONCLUIDA') grupo.concluidos++;
          grupo.custo += Number(m.custoFinal ?? 0);
          totais.set(unidadeId, grupo);
        }
        return json([...totais.values()]);
      }
      const unidadesFiltro = filtros.get('unidadeId')?.split(',');
      const item = filtros.get('tipoEquipamentoId');
      const prestador = filtros.get('prestadorId');
      const inicio = filtros.get('dataInicio');
      const fim = filtros.get('dataFim');
      const busca = filtros.get('busca')?.trim().toLowerCase();
      const situacao = filtros.get('situacao');
      const situacaoDe = (m) => m.status === 'ENCERRADA' ? 'NEGADA' : abertos(m) ? 'EM_ANDAMENTO' : m.status;
      const registros = carregar().filter((m) => {
        const instante = Date.parse(m.criadoEm);
        const texto = ['MAN-' + String(m.numero).padStart(4, '0'), m.numero, m.titulo, m.equipamento?.tombamento,
          m.equipamento?.descricao, m.descricaoProblema].join(' ').toLowerCase();
        return (!tipo || m.tipo === tipo) && (!unidadesFiltro || unidadesFiltro.includes(m.unidade.id))
          && (!item || m.equipamento?.tipoEquipamento?.id === item) && (!prestador || m.contrato?.prestador?.id === prestador)
          && (!inicio || (inicio.length === 10 ? m.criadoEm.slice(0, 10) >= inicio : instante >= Date.parse(inicio)))
          && (!fim || (fim.length === 10 ? m.criadoEm.slice(0, 10) <= fim : instante <= Date.parse(fim)))
          && (!situacao || situacaoDe(m) === situacao) && (!busca || texto.includes(busca));
      }).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      const contar = (valor) => registros.filter((m) => situacaoDe(m) === valor).length;
      const meses = new Map(), prestadores = new Map(), tipos = new Map();
      function adicionar(grupos, id, campos, custo) {
        const grupo = grupos.get(id) ?? { ...campos, quantidade: 0, custo: 0 };
        grupo.quantidade += 1;
        grupo.custo += custo;
        grupos.set(id, grupo);
      }
      let custoTotal = 0;
      const itens = registros.map((m) => {
        const empresa = m.contrato?.prestador;
        const equipamento = m.equipamento;
        const tipoEquipamento = equipamento?.tipoEquipamento;
        const mes = m.criadoEm.slice(0, 7);
        const custo = Number(m.custoFinal ?? m.orcamentoValor ?? 0);
        custoTotal += custo;
        adicionar(meses, mes, { mes }, custo);
        if (empresa) adicionar(prestadores, empresa.id, { prestadorId: empresa.id, prestador: empresa.nome }, custo);
        if (tipoEquipamento) adicionar(tipos, tipoEquipamento.id, { tipoEquipamentoId: tipoEquipamento.id, nome: tipoEquipamento.nome }, custo);
        return { id: m.id, numero: m.numero, titulo: m.titulo, status: m.status, tipo: m.tipo, abertoPorContestacao: m.abertoPorContestacao,
          equipamento: equipamento?.descricao ?? m.categoriaCivil?.nome ?? 'Serviço civil',
          tombamento: m.tombamentoReferencia ?? equipamento?.tombamento ?? null, setor: m.localAfetado ?? equipamento?.setor?.nome ?? null,
          categoria: m.categoriaCivil?.nome ?? tipoEquipamento?.categoria?.nome ?? null, tipoItem: tipoEquipamento?.nome ?? null,
          slaVenceEm: (m.tipo === 'CIVIL' ? m.slaCivilVenceEm : m.slaEquipamentoVenceEm) ?? null,
          unidadeId: m.unidade.id, unidade: m.unidade.nome, prestador: empresa?.nome ?? null, contrato: m.contrato?.numero ?? null,
          orcamento: m.orcamentoValor == null ? null : Number(m.orcamentoValor),
          custoFinal: m.custoFinal == null ? null : Number(m.custoFinal), criadoEm: m.criadoEm, dataConclusao: m.dataConclusao ?? null };
      });
      return json({ total: itens.length, itensTotal: itens.length, truncado: false, emAndamento: contar('EM_ANDAMENTO'),
        concluidas: contar('CONCLUIDA'), negadas: contar('NEGADA'), baixadas: contar('BAIXADO'), custoTotal, tempoMedioDias: null,
        orcamentosAltos: 0, porMes: [...meses.values()].reverse(), porPrestador: [...prestadores.values()],
        porItem: [...tipos.values()].sort((a, b) => b.quantidade - a.quantidade),
        itens: filtros.get('exportar') === 'true' ? itens : itens.slice(0, 200) });
    }
    if (rota === '/auth/me') return json(atual);
    const categoriasCivisAtuais = carregarInventario('categorias-civis', categorias);
    if (!categoriasCivisAtuais.some((c) => c.nome.trim().toLowerCase() === 'confecção de placas')) {
      categoriasCivisAtuais.push(categorias.find((c) => c.id === 'categoria-40'));
    }
    const veManutencao = (chamado) => permiteTriagem(chamado.tipo) && (atual.perfil === 'TERCEIRIZADA' ? doPrestador(chamado)
      : atual.perfil !== 'GALPAO' && (atual.perfil !== 'UNIDADE' || chamado.unidade.id === atual.unidadeId));
    const veSolicitacao = permiteTriagem('PATRIMONIO') && (atual.perfil !== 'UNIDADE' ||
      [solicitacaoChatDemo.unidadeOrigem.id, solicitacaoChatDemo.unidadeDestino?.id].includes(atual.unidadeId));
    const configuracaoMedicao = /^\/contratos\/([^/]+)\/configuracao-medicao(\/itens)?$/.exec(rota);
    if (configuracaoMedicao) {
      if (!atual.permissoes.includes('CONTRATOS_GERENCIAR')) return erro('Acesso restrito.', 403);
      const [, id, itens] = configuracaoMedicao;
      const contratos = contratosCadastrados();
      const contrato = contratos.find(item => item.id === id);
      if (!contrato) return erro('Contrato não encontrado.', 404);
      const revisoes = licitadosDemo(id);
      if (metodo === 'GET' && !itens) {
        const busca = (url.searchParams.get('busca') ?? '').toLowerCase().trim();
        const pagina = Math.max(1, Number(url.searchParams.get('pagina')) || 1);
        const selecionadas = revisoes.filter(item => [item.codigo, item.descricao].some(campo => campo.toLowerCase().includes(busca)))
          .sort((a, b) => a.codigo.localeCompare(b.codigo) || b.tabelaPreco.dataBase.localeCompare(a.tabelaPreco.dataBase));
        return json({ ...contrato, regimeMedicao: contrato.regimeMedicao ?? 'ATUAL', total: selecionadas.length, pagina,
          revisoes: selecionadas.slice((pagina - 1) * 30, pagina * 30) });
      }
      if (metodo === 'PATCH' && !itens) {
        const { regimeMedicao } = JSON.parse(opcoes.body);
        if (!['ATUAL', 'SINAPI_SC_ANUAL', 'ITENS_LICITADOS', 'ORCAMENTOS'].includes(regimeMedicao) ||
            regimeMedicao === 'SINAPI_SC_ANUAL' && !contrato.itens.some(i => i.modalidade === 'CIVIL')) {
          return erro('Confira a fonte de preços e a modalidade do contrato.', 422);
        }
        salvarInventario('contratos', contratos.map(item => item.id === id ? { ...item, regimeMedicao } : item));
        return new Response(null, { status: 204 });
      }
      if (metodo === 'POST' && itens) {
        const dados = JSON.parse(opcoes.body);
        let entradas = dados.itens;
        const decimal = valor => {
          const texto = (valor ?? '').trim().replace(/^R\$\s*/, '');
          return texto ? Number(texto.includes(',') ? texto.replaceAll('.', '').replace(',', '.') : texto) : NaN;
        };
        if (typeof dados.csv === 'string') {
          if (dados.csv.length > 150000) return erro('O arquivo excede o limite da importação.', 422);
          try {
            const linhas = window.csv_parse_sync.parse(dados.csv, { bom: true, columns: true, skip_empty_lines: true,
              delimiter: dados.csv.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ';' });
            entradas = linhas.map(l => ({ codigo: l.codigo, descricao: l.descricao, unidade: l.unidade,
              quantidadeContratada: decimal(l.quantidade_contratada), preco: decimal(l.valor_unitario),
              dataBase: l.inicio_vigencia, referenciaSei: l.referencia_sei }));
          } catch { return erro('Confira o modelo da planilha.', 422); }
        }
        if (!Array.isArray(entradas) || !entradas.length || entradas.length > 200) return erro('Informe de 1 a 200 itens.', 422);
        const novas = [];
        const trim = valor => typeof valor === 'string' ? valor.trim() : '';
        for (const entrada of entradas) {
          const codigo = trim(entrada?.codigo).toUpperCase();
          const descricao = trim(entrada?.descricao);
          const unidade = trim(entrada?.unidade);
          const referenciaSei = trim(entrada?.referenciaSei);
          const { preco, quantidadeContratada, dataBase } = entrada ?? {};
          const dia = new Date(dataBase);
          if (!codigo || codigo.length > 20 || descricao.length < 2 || descricao.length > 3000 ||
              !unidade || unidade.length > 20 || referenciaSei.length < 3 || referenciaSei.length > 160 ||
              !Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== dataBase ||
              !Number.isFinite(preco) || preco < 0 || preco > 1e9 || Number(preco.toFixed(2)) !== preco ||
              !Number.isFinite(quantidadeContratada) || quantidadeContratada <= 0 || quantidadeContratada > 1e6 ||
              Number(quantidadeContratada.toFixed(3)) !== quantidadeContratada) return erro('Confira os dados do item e da vigência.', 422);
          if ([...revisoes, ...novas].some(i => i.codigo === codigo && i.tabelaPreco.dataBase === dataBase)) {
            return erro('Já existe uma revisão para este código e data.', 409);
          }
          novas.push({ id: crypto.randomUUID(), codigo, descricao, unidade, preco: preco.toFixed(2), quantidadeContratada: String(quantidadeContratada),
            tipo: 'SERVICO', tabelaPreco: { dataBase, referenciaSei, origem: 'LICITACAO' } });
        }
        salvarInventario('precos-licitados-' + id, [...revisoes, ...novas]);
        return json({ quantidade: novas.length }, 201);
      }
      return erro('Ação indisponível.', 404);
    }
    const rotaPrecos = rota.match(/^\/contratos\/([^/]+)\/precos(?:\/([^/]+)(\/itens)?)?$/);
    if (rotaPrecos) {
      if (!atual.permissoes.includes('CONTRATOS_GERENCIAR')) return erro('Acesso restrito.', 403);
      const [, contratoId, tabelaId, sufixoItens] = rotaPrecos;
      const contrato = contratosCadastrados().find((item) => item.id === contratoId);
      if (!contrato) return erro('Contrato não encontrado.', 404);
      const tabelas = tabelasDoContrato(contratoId);
      const validarValidade = (valor, inicio) => {
        const validade = new Date(`${valor}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(validade.getTime()) ||
            validade.toISOString().slice(0, 10) !== valor || valor < inicio.slice(0, 10)) {
          throw new Error('Informe uma validade igual ou posterior ao início da competência SINAPI.');
        }
        return validade.toISOString();
      };
      if (metodo === 'PATCH' && tabelaId && !sufixoItens) {
        const tabela = tabelas.find((item) => item.id === tabelaId && item.origem === 'SINAPI');
        if (!tabela) return erro('Referência SINAPI não encontrada neste contrato.', 404);
        const dados = JSON.parse(opcoes.body);
        try {
          const validaAte = dados.validaAte === undefined ? tabela.validaAte : validarValidade(dados.validaAte, tabela.dataBase);
          const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
          if (dados.ativo === true && validaAte.slice(0, 10) < hoje) {
            return erro('Atualize a data de validade antes de ativar uma referência vencida.', 422);
          }
          const atualizada = { ...tabela, validaAte, ativo: dados.ativo ?? tabela.ativo ?? true };
          salvarInventario('tabelas-preco-' + contratoId, tabelas.map((item) => item.id === tabelaId ? atualizada : item));
          const { itens: _itens, ...resposta } = atualizada;
          return json(resposta);
        } catch (falha) {
          return erro(falha.message, 422);
        }
      }
      if (metodo === 'GET' && tabelaId && sufixoItens) {
        const busca = (url.searchParams.get('busca') ?? '').trim().toLowerCase();
        try {
          const itens = await itensDaTabela(tabelas.find((item) => item.id === tabelaId));
          return json(itens.filter((item) => [item.codigo, item.descricao, item.categoriaCivil?.nome ?? '']
            .some((campo) => campo.toLowerCase().includes(busca))).slice(0, 50));
        } catch (falha) { return falha.regraContrato ? erro(falha.message,422) : erro('Não foi possível carregar os itens da tabela.', 503); }
      }
      if (metodo === 'GET') return json(tabelas.map(({ itens: _itens, ...tabela }) => tabela));
      if (metodo === 'POST' && !tabelaId) {
        if (!contrato.itens.some((item) => item.modalidade === 'CIVIL')) return erro('Cadastre um item Civil no contrato.', 422);
        const formulario = typeof opcoes.body !== 'string';
        const campos = formulario ? Object.fromEntries(opcoes.body) : JSON.parse(opcoes.body);
        try {
          const { lerItensPreco, calcularVigencia, numeroPreco, itemPrecoSchema } = await import('/importar-precos.js?v=composicao');
          const nome = campos.nome?.trim();
          const origem = campos.origem;
          if (origem === 'SINAPI' && prestadoresCadastrados()
            .find((prestador) => prestador.id === contrato.prestadorId)?.manutencaoPredial === false) {
            return erro('O prestador não está configurado para manutenção predial civil.', 422);
          }
          if (!nome || nome.length < 2 || !['SINAPI', 'ORCAMENTO'].includes(origem)) return erro('Informe o nome e a origem da tabela.', 422);
          const { dataBase, validaAte } = calcularVigencia(origem, campos.dataBase);
          if (tabelas.some((t) => t.nome === nome && t.origem === origem && t.dataBase === dataBase.toISOString())) {
            return erro('A tabela já foi cadastrada com este nome e data.', 409);
          }
          const linhas = formulario ? lerItensPreco(await campos.arquivo.text(), campos.tipoPadrao)
            : campos.itens.map((item) => itemPrecoSchema.parse(item));
          const desconto = origem === 'SINAPI' ? numeroPreco(campos.desconto ?? '0') : 0;
          const bdi = origem === 'SINAPI' ? numeroPreco(campos.bdi ?? '0') : 0;
          if ([desconto, bdi].some((valor) => !Number.isFinite(valor) || valor < 0 || valor > 100)) return erro('Confirme o desconto e o BDI.', 422);
          if (!linhas.length || new Set(linhas.map((item) => item.codigo.toUpperCase())).size !== linhas.length) return erro('Informe itens com códigos distintos.', 422);
          const id = crypto.randomUUID();
          const validade = origem === 'SINAPI' && campos.validaAte
            ? validarValidade(campos.validaAte, dataBase.toISOString()) : validaAte.toISOString();
          const tabela = { id, nome, origem, ativo: true, dataBase: dataBase.toISOString(), validaAte: validade,
            emitidaEm: campos.emitidaEm || null, localidade: campos.localidade || null,
            descontoPercentual: desconto, bdiPercentual: bdi, _count: { itens: linhas.length } };
          const itens = linhas.map(({ categoria, ...item }) => {
            const nomeCategoria = categoria ?? campos.categoria;
            const categoriaCivil = nomeCategoria && contrato.itens.map((linha) => linha.categoriaCivil)
              .find((cadastro) => cadastro?.nome.toLocaleLowerCase('pt-BR') === nomeCategoria.toLocaleLowerCase('pt-BR'));
            if (nomeCategoria && !categoriaCivil) throw new Error(`A categoria “${nomeCategoria}” não está configurada para este contrato.`);
            return { ...item, codigo: item.codigo.toUpperCase(), id: crypto.randomUUID(), categoriaCivil: categoriaCivil || null,
              tabelaPrecoId: id, tabelaPreco: { origem, nome }, referencia: campos.dataBase.slice(0, 7) };
          });
          salvarInventario('tabelas-preco-' + contratoId, [{ ...tabela, itens }, ...tabelas]);
          return json(tabela, 201);
        } catch (falha) {
          return erro(falha instanceof Error ? falha.message : 'Não foi possível processar a tabela.', 422);
        }
      }
    }
    if (metodo === 'GET' && rota === '/sinapi') {
      if (atual.perfil !== 'TERCEIRIZADA' && !atual.permissoes.some((p) => ['CONTRATOS_GERENCIAR', 'MANUTENCAO_CONSULTAR', 'MANUTENCAO_AVALIAR'].includes(p))) {
        return erro('Acesso restrito.', 403);
      }
      const chamadoId = url.searchParams.get('manutencaoId');
      const chamado = carregar().find(item => item.id === chamadoId);
      const contratoId = !chamadoId && url.searchParams.get('contratoId');
      const contratoDireto = contratoId && contratosCadastrados().find(c => c.id === contratoId && contratoDoPrestador(c));
      if (contratoId && !contratoDireto) return erro('Contrato não encontrado.', 404);
      if (atual.perfil === 'TERCEIRIZADA' && !contratoDireto && !doPrestador(chamado)) return erro('Chamado não encontrado.', 404);
      if (chamado && chamado.tipo !== 'CIVIL') return erro('Tabela de preços disponível apenas para chamados civis.', 422);
      const busca = (url.searchParams.get('busca') ?? '').trim().toLowerCase();
      const codigoExato = url.searchParams.get('codigo');
      const apenasSinapi = contratoDireto || url.searchParams.get('origem') === 'SINAPI';
      let catalogo;
      try {
        catalogo = await catalogoSinapiVigente(chamado?.contrato?.id ?? contratoDireto?.id,
          contratoDireto || doPrestador(chamado) ? itensTeste : [], url.searchParams.get('medicao') === '1' ? diaExecucaoDemo(chamado) : undefined);
      } catch (falha) { return falha.regraContrato ? erro(falha.message,422) : erro('Não foi possível carregar os itens da tabela.', 503); }
      const itens = catalogo
        .filter(item => !codigoExato || item.codigo === codigoExato)
        .filter(item => {
          const origem = item.origemPreco ?? item.tabelaPreco?.origem;
          return (!apenasSinapi || origem !== 'ORCAMENTO') && itemPermitidoPeloContrato(contratoDireto ? { contrato: contratoDireto } : chamado, item, origem);
        })
        .filter((item) => contratoDireto || !item.categoriaCivil || item.categoriaCivil.id === chamado?.categoriaCivilId)
        .filter((item) => [item.codigo, item.descricao, item.categoriaCivil?.nome ?? ''].some((campo) => campo.toLowerCase().includes(busca)))
        .sort((a, b) => Number(b.codigo.toLowerCase() === busca) - Number(a.codigo.toLowerCase() === busca))
        .slice(0, 50);
      return json(atual.perfil === 'TERCEIRIZADA' ? itens.map(({ preco: _preco, ...item }) => item) : itens);
    }
    const rotaFinanceira = rota.match(/^\/contratos\/([^/]+)\/financeiro(\/habilitacao)?$/);
    if (rotaFinanceira) {
      const podeEditar = atual.permissoes.includes('CONTRATOS_GERENCIAR') || atual.permissoes.includes('MANUTENCAO_FISCALIZAR');
      if (!podeEditar && (metodo !== 'GET' || (atual.perfil !== 'TERCEIRIZADA' && !atual.permissoes.includes('CONTRATOS_FINANCEIRO_CONSULTAR')))) return erro('Acesso restrito.', 403);
      const contrato = contratosCadastrados().find((item) => item.id === rotaFinanceira[1]);
      if (!contrato || !contratoDoSetor(contrato)) return erro('Contrato não encontrado.', 404);
      if (atual.perfil === 'TERCEIRIZADA' && (!contratoDoPrestador(contrato) || contratoMisto(contrato))) return erro('Contrato não encontrado.',404);
      const historicos = carregarInventario('movimentos-contrato', { [contratoEmpenhosDemo.id]: movimentosDemo });
      const historico = historicos[contrato.id] ?? [];
      const base = { total: Math.round(Number(contrato.valorTotal) * 100), inicio: contrato.vigenciaInicio.slice(0, 10),
        fim: contrato.vigenciaFim.slice(0, 10), vigente: contrato.ativo && contrato.status !== 'EXPIRADO', ativo: contrato.ativo };
      const { resumirFinanceiro, validarMovimento } = window.sgpFinanceiro;
      if (metodo === 'PATCH' && rotaFinanceira[2]) {
        const { ativo } = JSON.parse(opcoes.body);
        if (typeof ativo !== 'boolean') return erro('Informe se o contrato está habilitado.', 422);
        salvarInventario('contratos', contratosCadastrados().map((item) => item.id === contrato.id ? { ...item, ativo } : item));
        return json({ ...base, ativo, vigente: ativo && contrato.status !== 'EXPIRADO', numero: contrato.numero, ...resumirFinanceiro(base, historico) });
      }
      if (metodo === 'GET') return json({ ...base, numero: contrato.numero, ...resumirFinanceiro(base, historico) });
      if (metodo === 'POST') {
        const dados = JSON.parse(opcoes.body);
        if (dados.valor !== undefined && (!Number.isSafeInteger(dados.valor) || dados.valor < 0)) return erro('Confira o valor.', 422);
        const falha = validarMovimento(base, historico, dados);
        if (falha) return erro(falha, 422);
        const novos = [...historico, { ...dados, id: crypto.randomUUID() }];
        salvarInventario('movimentos-contrato', { ...historicos, [contrato.id]: novos });
        if (dados.tipo === 'ADITIVO' && dados.fim) {
          salvarInventario('contratos', contratosCadastrados().map((item) => item.id === contrato.id ? { ...item, vigenciaFim: dados.fim } : item));
        }
        return json({ ...base, numero: contrato.numero, ...resumirFinanceiro(base, novos) }, 201);
      }
    }
    const rotaCadastro = rota.match(/^\/(contratos|atas|prestadores|servicos-contrato)(?:\/([^/]+))?$/);
    if (rotaCadastro) {
      const [, cadastro, id] = rotaCadastro;
      const contratos = contratosCadastrados();
      const atas = atasCadastradas();
      const prestadores = prestadoresCadastrados();
      const servicos = carregarInventario('servicos-contrato', [servicoDemo]);
      const gerenciaContratos = atual.permissoes.includes('CONTRATOS_GERENCIAR');
      const gerenciaAtas = atual.permissoes.includes('ATAS_GERENCIAR');
      if (cadastro === 'prestadores' && id === 'catalogo' && metodo === 'GET') {
        return gerenciaContratos || gerenciaAtas || atual.permissoes.includes('RELATORIOS_VISUALIZAR') ? json(prestadores.map(({ id, nome }) => ({ id, nome }))) : erro('Acesso restrito.', 403);
      }
      const permitido = cadastro === 'atas' ? gerenciaAtas || (metodo === 'GET' && atual.permissoes.includes('ATAS_CONSULTAR')) : gerenciaContratos ||
        (cadastro === 'contratos' && metodo === 'GET' && (atual.permissoes.includes('CONTRATOS_CONSULTAR') ||
          (!id && url.searchParams.get('uso') === 'avaliacao' && atual.permissoes.includes('MANUTENCAO_AVALIAR'))));
      if (!permitido) return erro('Acesso restrito.', 403);
      const registros = { contratos, atas, prestadores, 'servicos-contrato': servicos }[cadastro];
      const prestadorDe = (id) => prestadores.find((p) => p.id === id);
      const completar = (item) => {
        const prestador = prestadorDe(item.prestadorId);
        if (cadastro === 'atas') return { ...item, fornecedor: prestador?.nome ?? item.fornecedor, prestador: prestador ?? null };
        if (cadastro === 'contratos') {
          const ids = new Set(item.itens.map((i) => i.id));
          const comprometido = item.saldoGlobal ? carregar().reduce((centavos, chamado) => {
            if (!ids.has(chamado.contratoItemId ?? chamado.contratoItem?.id) ||
              ['NEGADA', 'ENCERRADA', 'BAIXADO'].includes(chamado.status)) return centavos;
            return centavos + Math.round(Number(chamado.custoFinal || chamado.orcamentoValor || 0) * 100);
          }, 0) : 0;
          return { ...item, prestador: prestador ?? item.prestador,
            itens: setorAdministrativo ? item.itens.filter(i => i.modalidade === setorAdministrativo) : item.itens,
            saldoDisponivelGlobal: item.saldoGlobal ? (Math.round(Number(item.valorTotal) * 100) - comprometido) / 100 : null };
        }
        if (cadastro === 'prestadores') return { ...item, _count: {
          contratos: contratos.filter((c) => c.prestadorId === item.id).length,
          atas: atas.filter((a) => a.prestadorId === item.id).length,
        } };
        return { ...item, _count: { itens: contratos.flatMap((c) => c.itens).filter((i) => i.servicoId === item.id).length } };
      };
      const permiteRegistro = cadastro === 'atas' ? ataDoSetor : cadastro === 'contratos' ? contratoDoSetor : () => true;
      if (metodo === 'GET' && !id) return json(registros.filter(permiteRegistro).map(completar));
      const anterior = id && registros.find((item) => item.id === id && permiteRegistro(item));
      if (id && !anterior) return erro('Registro não encontrado.', 404);
      if (metodo === 'POST' || metodo === 'PATCH') {
        const dados = JSON.parse(opcoes.body);
        const novo = { ...anterior, ...dados, id: id || crypto.randomUUID() };
        if (novo.numero && registros.some((item) => item.numero === novo.numero && item.id !== id)) return erro('Já existe um registro com este número.', 409);
        if (['atas', 'contratos'].includes(cadastro) && !prestadorDe(novo.prestadorId)) return erro('Selecione um fornecedor cadastrado.', 422);
        if (cadastro === 'atas') {
          if (setorDaConta && dados.modalidade === undefined && !anterior) novo.modalidade = modalidadeAtaAdministrativa;
          if (!ataDoSetor(novo)) return erroSetor();
          novo.ativo ??= true;
          novo.saldo ??= String(novo.valorTotal);
          if (dados.unidadeEspecificaId !== undefined) {
            novo.unidadeEspecifica = carregarInventario('unidades', unidadesIniciais).find((u) => u.id === dados.unidadeEspecificaId) ?? null;
          }
        }
        if (cadastro === 'contratos') {
          novo.ativo ??= true;
          if (dados.valorGlobal !== undefined) {
            novo.saldoGlobal = dados.valorGlobal !== null;
            if (novo.saldoGlobal) novo.valorTotal = String(dados.valorGlobal);
          }
          delete novo.valorGlobal;
          if (dados.itens) {
            if (novo.vigenciaInicio > novo.vigenciaFim) return erro('O fim da vigência deve ser igual ou posterior ao início.', 422);
            const chaves = dados.itens.map((item) =>
              JSON.stringify([(item.somenteCobertura ? 'COBERTURA' : item.servicoId) ?? item.nomeServicoManual?.toLocaleLowerCase('pt-BR'), item.modalidade ?? null, item.categoriaId ?? item.categoriaManual ?? null, item.tipoEquipamentoId ?? item.tipoEquipamentoManual ?? null]));
            if (new Set(chaves).size !== chaves.length) return erro('O mesmo serviço já foi informado para esta cobertura.', 422);
            const catalogoEquipamentos = carregarInventario('categorias', catalogoInicial);
            for (const item of dados.itens) {
              const categoria = (item.modalidade === 'CIVIL' ? categoriasCivisAtuais : catalogoEquipamentos).find((c) => c.id === item.categoriaId);
              if (item.somenteCobertura && (!novo.saldoGlobal || !categoria)) {
                return erro('Informe valor global e uma categoria de cobertura.', 422);
              }
              if (item.modalidade && !categoria && !item.categoriaManual?.trim()) return erro('Selecione a categoria da cobertura.', 422);
              if (item.tipoEquipamentoId && (item.modalidade !== 'EQUIPAMENTO' || !categoria?.tipos?.some((t) => t.id === item.tipoEquipamentoId))) {
                return erro('O tipo de equipamento não pertence à categoria escolhida.', 422);
              }
              if (item.modalidade && !item.preventiva && !item.corretiva && !item.forneceMateriais) {
                return erro('Marque ao menos uma opção de cobertura.', 422);
              }
            }
            novo.itens = dados.itens.map((item) => {
              const idItem = item.id ?? crypto.randomUUID();
              const nomeServico = item.somenteCobertura ? 'Cobertura contratual' : item.nomeServicoManual?.trim();
              const servico = nomeServico && !item.servicoId
                ? { id: crypto.randomUUID(), nome: nomeServico, escopo: idItem }
                : anterior?.itens.find((salvo) => salvo.id === idItem && salvo.servicoId === item.servicoId)?.servico
                  ?? servicos.find((registrado) => registrado.id === item.servicoId);
              return {
                ...item, id: idItem, servicoId: servico?.id, valor: String(novo.saldoGlobal ? 0 : item.valor), saldo: novo.saldoGlobal ? null : Number(item.valor),
                servico,
                tipoEquipamento: item.tipoEquipamentoId
                  ? catalogoEquipamentos.flatMap((c) => c.tipos).find((t) => t.id === item.tipoEquipamentoId) ?? null : null,
                categoriaCivilId: item.modalidade === 'CIVIL' ? item.categoriaId : null,
                categoriaEquipamentoId: item.modalidade === 'EQUIPAMENTO' ? item.categoriaId : null,
                categoriaCivil: item.modalidade === 'CIVIL' ? categoriasCivisAtuais.find((c) => c.id === item.categoriaId) : null,
                categoriaEquipamento: item.modalidade === 'EQUIPAMENTO'
                  ? carregarInventario('categorias', catalogoInicial).find((c) => c.id === item.categoriaId) : null,
              };
            });
            if (novo.itens.some((item) => !item.servico)) return erro('Selecione um serviço cadastrado.', 422);
            if (!novo.saldoGlobal) novo.valorTotal = String(novo.itens.reduce((soma, item) => soma + Math.round(Number(item.valor) * 100), 0) / 100);
          }
        }
        salvarInventario(cadastro, [...registros.filter((item) => item.id !== id), novo]);
        return json(completar(novo), id ? 200 : 201);
      }
      if (metodo === 'DELETE' && anterior) {
        if (cadastro === 'contratos' && carregarInventario('monitoramento-instrumentos', { [contratoDemo.id]: [acompanhamentoDemo] })[id]?.length) {
          return erro('O contrato possui histórico de monitoramento. Desative-o para preservar os registros.', 422);
        }
        if (cadastro === 'prestadores' && carregarInventario('contas-ficticias', []).some((conta) => conta.prestadorId === id)) {
          return erro('O prestador tem contas de terceiros vinculadas e não pode ser excluído.', 422);
        }
        if (cadastro === 'contratos' && carregarInventario('movimentos-contrato', { [contratoEmpenhosDemo.id]: movimentosDemo })[id]?.length) {
          return erro('O contrato possui lançamentos financeiros. Desative o contrato para preservar o histórico.', 422);
        }
        if (cadastro === 'contratos' && carregarInventario('tabelas-preco-' + id, []).length) return erro('O contrato possui tabelas de preços.', 422);
        if (cadastro === 'prestadores' && (contratos.some((c) => c.prestadorId === id) || atas.some((a) => a.prestadorId === id))) return erro('Fornecedor vinculado a contrato ou ata.', 422);
        if (cadastro === 'servicos-contrato' && contratos.some((c) => c.itens.some((item) => item.servicoId === id))) return erro('Serviço vinculado a contrato.', 422);
        salvarInventario(cadastro, registros.filter((item) => item.id !== id));
        return new Response(null, { status: 204 });
      }
    }
    if (rota === '/auth/impersonaveis') {
      return json([...perfis.values()].map(({ id, nome, perfil, unidadeNome, prestadorNome }) => ({ id, nome, perfil, unidadeNome, prestadorNome, proprio: id === usuario.id })));
    }
    if (metodo === 'POST' && rota.startsWith('/auth/impersonar/')) {
      const destino = [...perfis].find(([, u]) => rota.endsWith('/' + u.id));
      if (destino?.[1].perfil === 'OPERADOR' && atual.perfil !== 'OPERADOR') return erro('Acesso restrito à equipe interna.', 403);
      return destino ? json({ usuario: destino[1], token: destino[0] }) : erro('Perfil de teste não encontrado.', 404);
    }
    const preventivaAtiva = (unidadeId) => carregarInventario('programacoes', []).find((item) =>
      item.unidade.id === unidadeId && item.tipo === 'PREVENTIVA' && item.modalidade === 'CIVIL' && item.iniciadaEm && !item.concluidaEm);
    if (rota === '/programacoes-manutencao/preventiva-ativa' && metodo === 'GET') {
      if (atual.perfil !== 'UNIDADE') return erro('Acesso restrito.', 403);
      const ativa = preventivaAtiva(atual.unidadeId);
      return json(ativa ? { titulo: ativa.titulo, chamadoPreventiva: ativa.chamadoPreventiva } : null);
    }
    const calendarioFeriados = () => {
      const fixos = ['01-01', '03-09', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
      const padrao = Object.fromEntries(Object.entries({ 2026: ['04-03', '06-04'], 2027: ['03-26', '05-27'] })
        .map(([ano, moveis]) => [ano, [...fixos, ...moveis].sort().map(data => ano + '-' + data)]));
      return { ...padrao, ...carregarInventario('cronograma-feriados', {}) };
    };
    if (rota === '/programacoes-manutencao/feriados') {
      const configura = atual.permissoes.includes('CONFIGURACOES_GERENCIAR');
      if (metodo === 'GET' && (configura || ['PLANEJAMENTO_CONSULTAR', 'PLANEJAMENTO_EDITAR'].some(p => atual.permissoes.includes(p)))) return json(calendarioFeriados());
      if (metodo !== 'PATCH' || !configura) return erro('Acesso restrito.', 403);
      const { ano, datas } = corpo();
      if (!Number.isInteger(ano) || ano < 2000 || ano > 2100 || !Array.isArray(datas) || !datas.length || datas.length > 100 ||
        datas.some(data => typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !data.startsWith(ano + '-'))) return erro('Confira as datas do ano selecionado.', 422);
      const salvas = [...new Set(datas)].sort();
      salvarInventario('cronograma-feriados', { ...carregarInventario('cronograma-feriados', {}), [ano]: salvas });
      return json(salvas);
    }
    const tituloReservatorios = 'Limpeza de Reservatórios de Água';
    const programacaoReservatoriosValida = item => item.titulo === tituloReservatorios && item.tipo === 'PREVENTIVA'
      && item.modalidade === 'CIVIL' && item.chamadoPreventiva && !item.canceladaEm;
    const turnoReservatorios = { MANHA: 'manhã', TARDE: 'tarde', INTEGRAL: 'dia inteiro' };
    const lerCicloReservatorios = item => {
      if (item.cicloReservatorios) return item.cicloReservatorios;
      const turno = /^Agendamento: \d{2}\/\d{2}\/\d{4} \((manhã|tarde|dia inteiro)\)/m.exec(item.observacoes ?? '')?.[1];
      return { periodo: Object.keys(turnoReservatorios).find(k => turnoReservatorios[k] === turno) };
    };
    const ordemReservatorios = (a, b) => b.dataPrevista.localeCompare(a.dataPrevista) || (b.criadoEm ?? '').localeCompare(a.criadoEm ?? '')
      || b.id.localeCompare(a.id);
    if (rota === '/programacoes-manutencao/reservatorios/proximas' && metodo === 'GET') {
      const permissoes = atual.permissoes;
      if (!permiteTriagem('CIVIL') || atual.perfil !== 'OPERADOR' || !permissoes.includes('PLANEJAMENTO_EDITAR') || !permissoes.includes('MANUTENCAO_AVALIAR') ||
        !permissoes.some(p => ['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR'].includes(p))) return erro('Acesso restrito.', 403);
      const fichas = carregarInventario('gestao-unidades', {});
      const unidadesAtuais = new Map(carregarInventario('unidades', unidadesIniciais).map((unidade) => [unidade.id, unidade]));
      const ultimas = new Map();
      for (const item of carregarInventario('programacoes', [])) {
        if (!programacaoReservatoriosValida(item)) continue;
        const unidade = unidadesAtuais.get(item.unidade.id);
        if (!unidade?.ativo || (ultimas.get(unidade.id)?.dataPrevista ?? '') >= item.dataPrevista) continue;
        const ficha = fichas[unidade.id]?.dadosGestao;
        ultimas.set(unidade.id, { id: unidade.id, nome: unidade.nome, dataPrevista: item.dataPrevista,
          regras: ficha?.regrasPorCronograma?.RESERVATORIOS ?? ficha?.regrasCronograma ?? null });
      }
      return json({ calendario: calendarioFeriados(), itens: [...ultimas.values()] });
    }
    if (rota.startsWith('/avaliacao-tecnica') || rota.startsWith('/programacoes-manutencao')) {
      const programacao = rota.startsWith('/programacoes-manutencao');
      const autorizado = programacao
        ? atual.permissoes.includes('PLANEJAMENTO_EDITAR') || (metodo === 'GET' && atual.permissoes.includes('PLANEJAMENTO_CONSULTAR'))
        : atual.permissoes.includes('MANUTENCAO_AVALIAR') || atual.permissoes.includes('MANUTENCAO_VISTORIAR');
      if (programacao && (setorDaConta === 'PATRIMONIO' || (setorDaConta === 'EQUIPAMENTO' &&
        /^\/programacoes-manutencao\/(reservatorios|rocada|calhas|dedetizacao)(?:\/|$)/.test(rota)))) return erroSetor();
      if (!autorizado) return erro('O perfil não possui permissão para esta operação.', 403);
      const candidatosNotas = () => [...new Map([...perfis.values(), ...carregarInventario('contas-ficticias', [])]
        .map((pessoa) => [pessoa.id, pessoa])).values()].filter((pessoa) => pessoa.id !== atual.id && pessoa.ativo !== false
          && pessoa.perfil === 'OPERADOR' && pessoa.permissoes?.includes('MANUTENCAO_CONSULTAR')
          && pessoa.permissoes.some((p) => ['MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR'].includes(p)));
      if (rota === '/avaliacao-tecnica/destinatarios-anotacoes' && metodo === 'GET') {
        return json(candidatosNotas().map(({ id, nome }) => ({ id, nome })));
      }
      const notaVisivel = (nota) => !nota.arquivadaEm && !nota.desativada
        && (nota.autor.id === atual.id || nota.compartilhada || nota.destinatarios?.includes(atual.id));
      const agendaNotas = carregarInventario('anotacoes-tecnicas', {});
      const exemplosProgramacao = [
        { id: 'programacao-preventiva-demo', tipo: 'PREVENTIVA', modalidade: 'EQUIPAMENTO', titulo: 'Revisão preventiva dos aparelhos', unidade,
          dataPrevista: '2026-12-03', concluidaEm: null, observacoes: 'Conferir filtros e conexões.' },
        { id: 'programacao-layout-demo', tipo: 'ALTERACAO_LAYOUT', modalidade: 'CIVIL', titulo: 'Adequação da recepção', unidade: unidadesIniciais[1],
          dataPrevista: '2026-12-08', concluidaEm: null, observacoes: 'Reorganizar o espaço de atendimento.' },
        { id: 'programacao-preventiva-civil', tipo: 'PREVENTIVA', modalidade: 'CIVIL', titulo: 'Inspeção da cobertura',
          unidade, dataPrevista: '2026-12-09', concluidaEm: null },
        { id: 'programacao-layout-equipamentos', tipo: 'ALTERACAO_LAYOUT', modalidade: 'EQUIPAMENTO',
          titulo: 'Redistribuição dos aparelhos', unidade, dataPrevista: '2026-12-10', concluidaEm: null },
      ];
      const programacoes = carregarInventario('programacoes', exemplosProgramacao);
      const prestadorDoCronograma = (id) => prestadoresCadastrados().find((p) => p.id === id);
      exemplosProgramacao.forEach((exemplo) => {
        const salvo = programacoes.find((item) => item.id === exemplo.id);
        if (!salvo) programacoes.push(exemplo);
        else if (!salvo.modalidade) salvo.modalidade = exemplo.modalidade;
      });
      const escopo = url.searchParams.get('unidadeId');
      const tipo = url.searchParams.get('tipo');
      const corpo = () => JSON.parse(opcoes.body ?? '{}');
      if (rota === '/avaliacao-tecnica' && metodo === 'GET') {
        const visao = url.searchParams.get('visao');
        const busca = (url.searchParams.get('busca') ?? '').trim().toLowerCase();
        const situacao = url.searchParams.get('situacao');
        const inicio = url.searchParams.get('diaInicio');
        const fim = url.searchParams.get('diaFim');
        const notasVisiveis = (id) => (agendaNotas[id] ?? []).some(notaVisivel);
        const chamados = carregar().filter((m) => {
          const agenda = situacao === 'realizadas' ? (m.status !== 'AGUARDANDO_VISTORIA' && Boolean(m.parecerVistoria))
            : m.status === 'AGUARDANDO_VISTORIA' && (situacao !== 'sem-data' || !m.vistoriaAgendadaEm) && (situacao !== 'agendadas' || m.vistoriaAgendadaEm);
          const emLista = visao === 'agenda' ? agenda && (!inicio || (m.vistoriaAgendadaEm >= inicio && m.vistoriaAgendadaEm < fim)) : visao === 'fila'
            ? m.status === 'AGUARDANDO_AVALIACAO_TECNICA'
            : andamentoTecnico.includes(m.status) || m.parecerTecnico || m.parecerVistoria || notasVisiveis(m.id);
          const texto = ['MAN-' + String(m.numero).padStart(4, '0'), m.numero, m.titulo, m.descricaoProblema, m.unidade.nome, m.categoriaCivil?.nome, m.equipamento?.tipoEquipamento?.categoria?.nome].join(' ').toLowerCase();
          return emLista && (!escopo || m.unidade.id === escopo) && (!tipo || m.tipo === tipo) && (!busca || texto.includes(busca));
        });
        if (visao === 'agenda') chamados.sort((a, b) => (a.vistoriaAgendadaEm ?? '9999').localeCompare(b.vistoriaAgendadaEm ?? '9999'));
        return paginar(chamados, url);
      }
      const avaliacao = rota.match(/^\/avaliacao-tecnica\/([^/]+)\/(visita|anotacoes)(?:\/([^/]+))?$/);
      if (avaliacao) {
        const [, id, secao, notaId] = avaliacao;
        const chamado = carregar().find((m) => m.id === id);
        if (!chamado) return erro('Chamado não encontrado.', 404);
        if (secao === 'visita' && metodo === 'PATCH') {
          if (chamado.status !== 'AGUARDANDO_VISTORIA') return erro('O chamado não está aguardando vistoria.', 409);
          const { dataHora, responsavel } = corpo();
          if (!(Date.parse(dataHora) > Date.now())) return erro('Selecione uma data e hora futuras.', 422);
          return json(atualizarChamado(id, { vistoriaAgendadaEm: dataHora, vistoriaResponsavel: responsavel?.trim() || null }));
        }
        const notas = (agendaNotas[id] ?? []).map((nota) => ({
          ...nota, compartilhada: nota.compartilhada ?? false, arquivadaEm: nota.arquivadaEm ?? null, autor: { id: usuario.id, ...nota.autor },
        }));
        if (secao === 'anotacoes' && metodo === 'GET') {
          const arquivo = url.searchParams.get('arquivo') ?? 'ativas';
          if (arquivo === 'arquivadas') return json(notas.filter((nota) => nota.autor.id === atual.id && nota.arquivadaEm));
          if (arquivo === 'inativas') return json(notas.filter((nota) => nota.autor.id === atual.id && !nota.arquivadaEm && nota.desativada));
          if (arquivo !== 'ativas') return erro('Filtro de anotações inválido.', 422);
          return json(notas.filter(notaVisivel));
        }
        if (secao === 'anotacoes' && metodo === 'PATCH' && notaId) {
          const nota = notas.find((item) => item.id === notaId && item.autor.id === atual.id);
          if (!nota) return erro('Anotação não encontrada.', 404);
          const acao = corpo();
          const { arquivada, compartilhada, desativada, destinatarios } = acao;
          if (typeof desativada === 'boolean' && Object.keys(acao).length === 1 && !nota.arquivadaEm) {
            nota.desativada = desativada;
          } else if (Array.isArray(destinatarios) && Object.keys(acao).length === 1 && !nota.arquivadaEm) {
            const elegiveis = new Set(candidatosNotas().map((pessoa) => pessoa.id));
            if (destinatarios.length > 30 || new Set(destinatarios).size !== destinatarios.length || destinatarios.some((id) => !elegiveis.has(id))) {
              return erro('Selecione pessoas autorizadas da equipe técnica.', 422);
            }
            nota.destinatarios = destinatarios;
          } else if (!(arquivada === true && compartilhada === true) && (typeof arquivada === 'boolean') === (typeof compartilhada === 'boolean')) return erro('Escolha uma ação para a anotação.', 422);
          else if (typeof arquivada === 'boolean') {
            if (arquivada && !nota.arquivadaEm) nota.arquivadaEm = new Date().toISOString();
            if (!arquivada) nota.arquivadaEm = null;
            if (compartilhada === true) { nota.compartilhada = true; nota.desativada = false; }
          } else {
            if (nota.arquivadaEm) return erro('Desarquive a anotação para alterar o compartilhamento.', 409);
            nota.compartilhada = compartilhada;
          }
          agendaNotas[id] = notas;
          salvarInventario('anotacoes-tecnicas', agendaNotas);
          return json(nota);
        }
        if (secao === 'anotacoes' && metodo === 'POST') {
          const texto = corpo().texto?.trim();
          if (!texto || texto.length < 3) return erro('Informe a anotação.', 422);
          const nota = { id: crypto.randomUUID(), texto, compartilhada: corpo().compartilhada === true, arquivadaEm: null, criadoEm: new Date().toISOString(), autor: { id: atual.id, nome: atual.nome } };
          agendaNotas[id] = [nota, ...(agendaNotas[id] ?? [])];
          salvarInventario('anotacoes-tecnicas', agendaNotas);
          return json(nota, 201);
        }
      }
      if (rota === '/programacoes-manutencao' && metodo === 'GET') {
        const situacao = url.searchParams.get('situacao');
        const modalidade = url.searchParams.get('modalidade');
        const titulo = url.searchParams.get('titulo');
        if (modalidade && !permiteTriagem(modalidade)) return erroSetor();
        const titulos = titulo === 'Inspeção de Hidrantes e Teste Hidrostático'
          ? [titulo, 'Inspeção de hidrantes', 'Teste hidrostático'] : [titulo];
        const porId = new Map(carregar().map((chamado) => [chamado.id, chamado]));
        return paginar(programacoes.filter((p) => p.tipo === tipo && permiteTriagem(p.modalidade) && (!modalidade || p.modalidade === modalidade) && (!escopo || p.unidade.id === escopo)
          && (!url.searchParams.has('programacaoId') || p.id === url.searchParams.get('programacaoId'))
          && (!titulo || titulos.includes(p.titulo))
          && (!url.searchParams.has('mes') || p.dataPrevista.slice(0, 7) === url.searchParams.get('mes'))
          && (situacao === 'todas' || (situacao === 'canceladas' ? Boolean(p.canceladaEm)
            : !p.canceladaEm && (situacao === 'validas' || Boolean(p.concluidaEm) === (situacao === 'concluidas')))))
          .sort((a, b) => (url.searchParams.get('ordem') === 'desc' ? -1 : 1) * a.dataPrevista.localeCompare(b.dataPrevista))
          .map((p) => {
            const atualizarStatus = (etapa) => etapa.chamadoPreventiva
              ? { ...etapa, chamadoPreventiva: { ...etapa.chamadoPreventiva, status: porId.get(etapa.chamadoPreventiva.id)?.status } }
              : etapa;
            return { ...atualizarStatus(p), etapasGeradas: (p.etapasGeradas ?? []).map(atualizarStatus) };
          }), url);
      }
      if (rota === '/programacoes-manutencao/prestadores-preventiva' && metodo === 'GET') {
        return json(prestadoresCadastrados()
          .map(({ id, nome }) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      }
      if (rota === '/programacoes-manutencao/equipamentos-preventiva' && metodo === 'GET') {
        return json(carregarInventario('bens', bensIniciais)
          .filter((item) => item.status !== 'BAIXADO' && (item.unidadeTemporaria?.id ?? item.unidade.id) === escopo)
          .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR') || a.tombamento.localeCompare(b.tombamento, 'pt-BR'))
          .map(({ id, tombamento, descricao, setor, tipoEquipamento }) => ({ id, tombamento, descricao, setor, tipoEquipamento })));
      }
      if (rota === '/programacoes-manutencao/equipamentos-instalacao' && metodo === 'GET') {
        return json(carregarInventario('bens', bensIniciais)
          .filter((item) => item.unidade.id === escopo && item.status === 'ATIVO' && !item.unidadeTemporaria)
          .map(({ id, tombamento, descricao }) => ({ id, tombamento, descricao })));
      }
      const rotaPba = rota.match(/^\/programacoes-manutencao\/([^/]+)\/pba$/);
      if (rotaPba && metodo === 'GET') {
        if (!programacoes.some(p => p.id === rotaPba[1] && permiteTriagem(p.modalidade))) return erro('PBA não encontrado.', 404);
        const arquivo = await pbaLocal(rotaPba[1]).catch(() => null);
        return arquivo ? new Response(arquivo) : erro('PBA não encontrado.', 404);
      }
      if (rota === '/programacoes-manutencao/dedetizacao' && metodo === 'POST') {
        const { id, unidadeId, data, periodo, acao, feito, reforco, prestadorId } = corpo();
        const unidade = carregarInventario('unidades', unidadesIniciais).find((u) => u.id === unidadeId && u.ativo !== false);
        const turnos = { 'Manhã': 'MANHA', Tarde: 'TARDE', 'Dia inteiro': 'INTEGRAL' };
        const dataValida = (dia) => typeof dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dia) &&
          !Number.isNaN(Date.parse(dia)) && new Date(dia).toISOString().slice(0, 10) === dia;
        if (!unidade || typeof id !== 'string' || !dataValida(data) || !Object.hasOwn(turnos, periodo)
          || !['Dedetização', 'Desratização', 'Descupinização', 'Controle integrado', 'Outro'].includes(acao) || typeof feito !== 'boolean'
          || (reforco && (typeof reforco.feito !== 'boolean' || Boolean(reforco.data) !== Boolean(reforco.periodo)
            || (reforco.data && (!dataValida(reforco.data) || reforco.data < data || !Object.hasOwn(turnos, reforco.periodo)))
            || (reforco.feito && (!feito || !reforco.data))))) return erro('Confira os dados da dedetização e do reforço.', 422);
        const titulo = 'Dedetização';
        const anterior = programacoes.find((p) => p.id === id);
        if (anterior && (anterior.unidade.id !== unidadeId || anterior.titulo !== titulo || anterior.tipo !== 'PREVENTIVA'
          || anterior.modalidade !== 'CIVIL' || anterior.canceladaEm || !/^Executada: (Sim|Não)$/m.test(anterior.observacoes ?? ''))) {
          return erro('Esta programação não pode ser editada pela planilha.', 409);
        }
        const regra = carregarInventario('gestao-unidades', {})[unidadeId]?.dadosGestao?.regrasPorCronograma?.DEDETIZAÇÃO;
        const permitido = (dia, turno) => !regra || ((!regra.dias.length || regra.dias.includes(new Date(dia).getUTCDay()))
          && (regra.periodo === 'LIVRE' || regra.periodo === turnos[turno]));
        if (!permitido(data, periodo) || (reforco?.data && !permitido(reforco.data, reforco.periodo))) {
          return erro('Confira o dia e o período permitidos para dedetização nesta unidade.', 422);
        }
        const observacoes = [
          `Ação: ${acao}`, `Período: ${periodo}`, `Executada: ${feito ? 'Sim' : 'Não'}`,
          `Reforço necessário: ${reforco ? 'Sim' : 'Não'}`,
          ...(reforco ? [`Data do reforço: ${reforco.data ?? ''}`, `Período do reforço: ${reforco.periodo ?? ''}`,
            `Reforço executado: ${reforco.feito ? 'Sim' : 'Não'}`] : []),
        ].join('\n');
        const concluidaEm = feito && (!reforco || reforco.feito) ? anterior?.concluidaEm ?? new Date().toISOString() : null;
        const prestador = prestadorDoCronograma(prestadorId);
        if (prestadorId && !prestador) return erro('Confira o prestador selecionado.', 422);
        const prestadoresPrevistos = prestadorId === undefined ? anterior?.prestadoresPrevistos ?? [] : prestador ? [prestador.nome] : [];
        const item = { ...anterior, id, unidade, titulo, modalidade: 'CIVIL', tipo: 'PREVENTIVA', dataPrevista: data, observacoes, concluidaEm, prestadoresPrevistos };
        salvarInventario('programacoes', [...programacoes.filter((p) => p.id !== id), item]);
        return json(item);
      }
      if (['/programacoes-manutencao/rocada/lote', '/programacoes-manutencao/calhas/lote'].includes(rota) && metodo === 'POST') {
        const { itens } = corpo();
        const calhas = rota.endsWith('/calhas/lote');
        const titulo = calhas ? 'Calhas e drenagem' : 'Roçada e áreas externas';
        const medida = calhas ? 'm' : 'm²';
        const nomeCategoria = calhas ? 'Calhas / Drenagem Pluvial' : 'Jardinagem / Poda de Pequeno Porte';
        const categoria = categoriasCivisAtuais.find((c) => c.ativo && c.nome === nomeCategoria);
        if (!Array.isArray(itens) || !itens.length || itens.length > 100 || new Set(itens.map((item) => `${item.unidadeId}:${item.data}`)).size !== itens.length) {
          return erro('Informe uma programação por unidade e data neste lote.', 422);
        }
        const periodos = { MANHA: 'Manhã', TARDE: 'Tarde', INTEGRAL: 'Dia inteiro' };
        const feriados = calendarioFeriados();
        const fichas = carregarInventario('gestao-unidades', {});
        const unidades = carregarInventario('unidades', unidadesIniciais);
        const registros = [];
        const novos = [];
        for (const { unidadeId, data, metragem, periodo, prestadorId, situacao = 'PROGRAMADA' } of itens) {
          if (!['PROGRAMADA', 'CONCLUIDA'].includes(situacao)) return erro('Selecione uma situação válida.', 422);
          const concluida = situacao === 'CONCLUIDA';
          const prestador = prestadorDoCronograma(prestadorId);
          if (prestadorId && !prestador) return erro('Confira o prestador selecionado.', 422);
          const prestadoresPrevistos = prestador ? [prestador.nome] : [];
          const selecionada = unidades.find((u) => u.id === unidadeId && u.ativo !== false);
          if (!selecionada || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !Number.isFinite(metragem) || metragem <= 0 ||
            metragem > 1_000_000 || !Object.hasOwn(periodos, periodo)) return erro('Confira a unidade, a data, a metragem e o período.', 422);
          if (feriados[data.slice(0, 4)]?.includes(data)) return erro(`A data de ${selecionada.nome} é feriado.`, 422);
          const regra = fichas[unidadeId]?.dadosGestao?.regrasPorCronograma?.[calhas ? 'CALHAS' : 'ROÇADA'];
          if (regra && ((regra.dias.length && !regra.dias.includes(new Date(data + 'T00:00:00Z').getUTCDay())) ||
            (regra.periodo !== 'LIVRE' && regra.periodo !== periodo))) return erro(`Confira o dia e o período permitidos para ${selecionada.nome}.`, 422);
          const observacoes = `Metragem: ${metragem.toLocaleString('pt-BR')} ${medida}\nPeríodo: ${periodos[periodo]}`;
          const existente = programacoes.find((p) => p.titulo === titulo && p.unidade.id === unidadeId && p.dataPrevista.slice(0, 10) === data && !p.canceladaEm);
          if (existente && (existente.observacoes !== observacoes || Boolean(existente.concluidaEm) !== concluida ||
            (prestador && !existente.prestadoresPrevistos?.includes(prestador.nome)))) return erro(`Já existe uma programação de ${titulo.toLocaleLowerCase('pt-BR')} para ${selecionada.nome} nessa data.`, 409);
          const registro = existente ?? { id: crypto.randomUUID(), tipo: 'PREVENTIVA', modalidade: 'CIVIL',
            unidade: selecionada, titulo, dataPrevista: data, observacoes, prestadoresPrevistos, servicosLayout: categoria ? [categoria.nome] : [], concluidaEm: concluida ? new Date().toISOString() : null };
          registros.push(registro);
          if (!existente) novos.push(registro);
        }
        salvarInventario('programacoes', [...programacoes, ...novos]);
        return json(registros, 201);
      }
      if (rota === '/programacoes-manutencao/reservatorios/ciclos' && metodo === 'GET') {
        const unidadesAtivas = new Set(carregarInventario('unidades', unidadesIniciais).filter(u => u.ativo).map(u => u.id));
        const ciclos = new Map();
        for (const item of programacoes.filter(programacaoReservatoriosValida).sort(ordemReservatorios)) {
          if (!unidadesAtivas.has(item.unidade.id)) continue;
          const dados = lerCicloReservatorios(item);
          const resumo = { data: item.dataPrevista.slice(0, 10), periodo: dados.periodo, chamado: item.chamadoPreventiva };
          const ciclo = ciclos.get(item.unidade.id);
          if (!ciclo) {
            ciclos.set(item.unidade.id, { unidadeId: item.unidade.id, atual: resumo, anterior: dados.anterior ?? null });
          } else if (resumo.data < ciclo.atual.data && (!ciclo.anterior || resumo.data > ciclo.anterior.data)) {
            ciclo.anterior = resumo;
          }
        }
        return json([...ciclos.values()]);
      }
      if (rota === '/programacoes-manutencao/reservatorios/lote' && metodo === 'POST') {
        const { itens } = corpo();
        const unidadesDoLote = new Map(carregarInventario('unidades', unidadesIniciais).map((unidade) => [unidade.id, unidade]));
        if (!Array.isArray(itens) || !itens.length || itens.length > 100 || new Set(itens.map(i => i.unidadeId)).size !== itens.length) {
          return erro('Selecione um agendamento por unidade.', 422);
        }
        const chamados = carregar();
        const mensagens = carregarInventario('mensagens', {});
        const gerados = [];
        const titulo = tituloReservatorios;
        const autor = { id: atual.id, nome: atual.nome, perfil: atual.perfil };
        let numero = Math.max(0, ...chamados.map(m => m.numero));
        const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
        const calendario = calendarioFeriados();
        const fichas = carregarInventario('gestao-unidades', {});
        for (const item of itens) {
          const unidade = unidadesDoLote.get(item.unidadeId);
          const periodo = turnoReservatorios[item.periodo];
          if (!unidade?.ativo || !periodo || !/^\d{4}-\d{2}-\d{2}$/.test(item.data)) return erro('Confira a unidade, data e período.', 422);
          const agendamentos = programacoes.filter(p => p.unidade.id === unidade.id && programacaoReservatoriosValida(p)).sort(ordemReservatorios);
          const existente = agendamentos.find(p => p.dataPrevista.slice(0, 10) === item.data);
          const prestador = prestadorDoCronograma(item.prestadorId);
          if (item.prestadorId && !prestador) return erro('Confira o prestador selecionado.', 422);
          const prestadoresPrevistos = prestador ? [prestador.nome] : [];
          if (existente) {
            const anterior = lerCicloReservatorios(existente);
            if (anterior.periodo && anterior.periodo !== item.periodo || prestador && !existente.prestadoresPrevistos?.includes(prestador.nome)) {
              return erro(`Já existe um chamado para ${unidade.nome} nessa data. Confira o período e o prestador cadastrados.`, 409);
            }
            gerados.push({ unidadeId: unidade.id, ...existente.chamadoPreventiva });
            continue;
          }
          const feriados = calendario[item.data.slice(0, 4)];
          if (!feriados?.length || item.data < hoje || feriados.includes(item.data)) return erro('Confira o calendário de feriados de ' + unidade.nome + '.', 422);
          const ficha = fichas[unidade.id]?.dadosGestao;
          const regras = ficha?.regrasPorCronograma?.RESERVATORIOS ?? ficha?.regrasCronograma;
          const data = new Date(item.data + 'T00:00:00Z');
          if (!Number.isFinite(+data) || data.toISOString().slice(0, 10) !== item.data || !regras ||
            (regras.dias.length && !regras.dias.includes(data.getUTCDay())) ||
            (regras.periodo !== 'LIVRE' && regras.periodo !== item.periodo)) return erro('Confira as regras de ' + unidade.nome + '.', 422);
          const agendamentoAtual = agendamentos[0];
          if (agendamentoAtual && agendamentoAtual.dataPrevista.slice(0, 10) >= item.data) return erro('Escolha uma data posterior ao agendamento atual.', 409);
          const anterior = agendamentoAtual ? lerCicloReservatorios(agendamentoAtual).anterior : item.anterior;
          if (anterior && (!/^\d{4}-\d{2}-\d{2}$/.test(anterior.data) || anterior.data >= item.data ||
              (anterior.periodo && !Object.hasOwn(turnoReservatorios, anterior.periodo)))) return erro('Confira o agendamento anterior.', 422);
          const id = crypto.randomUUID();
          const programacaoId = crypto.randomUUID();
          const criadoEm = new Date().toISOString();
          const agendamento = item.data.split('-').reverse().join('/') + ' (' + periodo + ')';
          const chamado = { ...campos, id, numero: ++numero, titulo, criadoEm, unidade, tipo: 'CIVIL', solicitante: autor, solicitanteRegistro:registroSolicitanteDaSessao(atual),
            status: 'PENDENTE_APROVACAO', descricaoProblema: ['Agendamento: ' + agendamento,
              regras.abastecimento && 'Requer abastecimento de água.', prestador && 'Prestador previsto: ' + prestador.nome, item.anotacao].filter(Boolean).join('\n'),
            programacoesPreventivas: [{ id: programacaoId, tipo: 'PREVENTIVA', servicosLayout: [] }] };
          chamados.push(chamado);
          mensagens[id] = [{ id: crypto.randomUUID(), autor, criadoEm,
            texto: 'Prezada equipe da unidade ' + unidade.nome + ', a limpeza está agendada para ' + agendamento +
              '. Chamado MAN-' + String(numero).padStart(4, '0') + '. Pedimos que a coordenação ou o apoio confirme ciência nesta conversa.' }];
          const vinculo = { id, numero };
          programacoes.push({ id: programacaoId, titulo, unidade, tipo: 'PREVENTIVA', modalidade: 'CIVIL', dataPrevista: item.data,
            concluidaEm: null, criadoEm, chamadoPreventiva: vinculo, prestadoresPrevistos,
            cicloReservatorios: { periodo: item.periodo, anterior },
            observacoes: [item.glpi && 'GLPI anterior: ' + item.glpi, chamado.descricaoProblema].filter(Boolean).join('\n') });
          gerados.push({ unidadeId: unidade.id, ...vinculo });
        }
        salvar(chamados);
        salvarInventario('programacoes', programacoes);
        salvarInventario('mensagens', mensagens);
        return json(gerados);
      }
      if (rota === '/programacoes-manutencao' && metodo === 'POST') {
        const multipart = opcoes.body instanceof FormData;
        const dados = multipart ? JSON.parse(opcoes.body.get('dados')) : corpo();
        const arquivo = multipart ? opcoes.body.get('pba') : null;
        const selecionada = carregarInventario('unidades', unidadesIniciais).find((u) => u.id === dados.unidadeId);
        if (!selecionada || !['CIVIL', 'EQUIPAMENTO'].includes(dados.modalidade) || !dados.titulo?.trim() || !dados.dataPrevista) return erro('Preencha os campos da programação.', 422);
        if (!permiteTriagem(dados.modalidade)) return erroSetor();
        const tipoRegra = dados.tipo === 'ALTERACAO_LAYOUT' ? 'ALTERACAO_LAYOUT'
          : dados.modalidade === 'EQUIPAMENTO' ? 'PREVENTIVA_EQUIPAMENTOS' : dados.categoriaCronograma ?? 'PREVENTIVA_CIVIL';
        const regras = carregarInventario('gestao-unidades', {})[selecionada.id]?.dadosGestao?.regrasPorCronograma;
        const regra = regras?.[tipoRegra] ?? (tipoRegra === 'HIDRANTES' ? regras?.TESTE_HIDROSTATICO : undefined);
        if (regra?.dias.length && !regra.dias.includes(new Date(dados.dataPrevista + 'T00:00:00Z').getUTCDay())) {
          return erro('Escolha uma data que corresponda aos dias permitidos pela unidade.', 422);
        }
        if (dados.tipo === 'ALTERACAO_LAYOUT' && (!dados.processoSei?.trim() || !dados.servicosIds?.length)) {
          return erro('Informe o número do processo SEI e selecione uma categoria de serviço.', 422);
        }
        const equipamentoInstalacao = dados.equipamentoInstalacaoId
          ? carregarInventario('bens', bensIniciais).find((item) => item.id === dados.equipamentoInstalacaoId && item.unidade.id === dados.unidadeId &&
            item.status === 'ATIVO' && !item.unidadeTemporaria) : null;
        if (dados.equipamentoInstalacaoId && !equipamentoInstalacao) return erro('Selecione um equipamento ativo já entregue à unidade escolhida.', 422);
        const setoresIds = new Set(dados.setoresIds ?? []);
        const servicosIds = new Set(dados.servicosIds ?? []);
        const setoresLayout = setoresCadastrados().filter((s) => s.ativo && s.unidadeId === dados.unidadeId && setoresIds.has(s.id)).map((s) => s.nome);
        const servicosLayout = categoriasCivisAtuais.filter((c) => c.ativo && servicosIds.has(c.id)).map((c) => c.nome);
        if (setoresLayout.length !== setoresIds.size || servicosLayout.length !== servicosIds.size) return erro('Confira os setores e tipos de serviço.', 422);
        const { hidrantes, iluminacao, fontanario, ...programacao } = dados;
        const testeHidrantes = dados.tipo === 'PREVENTIVA' && dados.modalidade === 'CIVIL'
          && dados.titulo === 'Inspeção de Hidrantes e Teste Hidrostático' && tipoRegra === 'HIDRANTES';
        if ((hidrantes && !testeHidrantes) || (testeHidrantes && (!hidrantes || !Array.isArray(hidrantes.mangueiras)
          || !hidrantes.mangueiras.length || hidrantes.mangueiras.length > 50 || hidrantes.mangueiras.some(({ quantidade, metragem }) =>
            !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 10000 || !Number.isFinite(metragem) || metragem < 0.01 || metragem > 1000)))) {
          return erro('Informe as quantidades e os comprimentos das mangueiras.', 422);
        }
        if (hidrantes?.ultimoTeste && hidrantes.ultimoTeste >= dados.dataPrevista) return erro('A data do próximo teste deve ser posterior à do último.', 422);
        const vistoriaIluminacao = dados.tipo === 'PREVENTIVA' && dados.modalidade === 'CIVIL'
          && dados.titulo === 'Iluminação de emergência' && tipoRegra === 'LUZES_EMERGENCIA';
        const periodosSubstituicao = { MANHA: 'Manhã', TARDE: 'Tarde', INTEGRAL: 'Dia inteiro' };
        const quantidadeValida = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= 10000;
        const substituicao = iluminacao?.substituicao;
        const substituicaoValida = substituicao === null || (substituicao && /^\d{4}-\d{2}-\d{2}$/.test(substituicao.data)
          && Object.hasOwn(periodosSubstituicao, substituicao.periodo));
        if (Boolean(iluminacao) !== vistoriaIluminacao || (iluminacao &&
          (!quantidadeValida(iluminacao.luminarias) || !quantidadeValida(iluminacao.placas) || !substituicaoValida))) {
          return erro('Confira os dados da vistoria de iluminação de emergência.', 422);
        }
        if (iluminacao?.substituicao && iluminacao.substituicao.data < dados.dataPrevista) {
          return erro('A substituição deve ser na data da vistoria ou depois.', 422);
        }
        const vistoriaFontanario = dados.tipo === 'PREVENTIVA' && dados.modalidade === 'CIVIL'
          && dados.titulo === 'Splash ou fontanário' && tipoRegra === 'SPLASH_FONTANARIO';
        const atividadesFontanario = { MANUTENCAO: 'Manutenção', CONTROLE_PH: 'Controle de pH', ROTINA_MENSAL: 'Rotina mensal' };
        if (Boolean(fontanario) !== vistoriaFontanario || (fontanario &&
          (!Object.hasOwn(periodosSubstituicao, fontanario.periodo) || !Object.hasOwn(atividadesFontanario, fontanario.atividade)))) {
          return erro('Informe o período e a atividade do splash ou fontanário.', 422);
        }
        if (fontanario && regra && regra.periodo !== 'LIVRE' && regra.periodo !== fontanario.periodo) {
          return erro('Escolha o período permitido para esta unidade.', 422);
        }
        const observacoes = hidrantes ? [
          hidrantes.ultimoTeste && `Último teste: ${hidrantes.ultimoTeste.split('-').reverse().join('/')}`,
          `Total de mangueiras: ${hidrantes.mangueiras.reduce((total, grupo) => total + grupo.quantidade, 0)}`,
          ...hidrantes.mangueiras.map(({ quantidade, metragem }) => `${quantidade} × ${metragem.toLocaleString('pt-BR')} m por mangueira`),
          dados.observacoes,
        ].filter(Boolean).join('\n') : iluminacao ? [
          `Luminárias de emergência: ${iluminacao.luminarias}`,
          `Placas refletivas de saída: ${iluminacao.placas}`,
          `Substituição necessária: ${iluminacao.substituicao ? 'Sim' : 'Não'}`,
          ...(iluminacao.substituicao ? [
            `Data da substituição: ${iluminacao.substituicao.data.split('-').reverse().join('/')}`,
            `Período da substituição: ${periodosSubstituicao[iluminacao.substituicao.periodo]}`,
          ] : []),
          dados.observacoes,
        ].filter(Boolean).join('\n') : fontanario ? [
          `Atividade: ${atividadesFontanario[fontanario.atividade]}`,
          `Período: ${periodosSubstituicao[fontanario.periodo]}`,
          dados.observacoes,
        ].filter(Boolean).join('\n') : dados.observacoes;
        const id = crypto.randomUUID();
        let pbaFormato = null;
        if (arquivo) {
          pbaFormato = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[arquivo.type];
          if (testeHidrantes && pbaFormato !== 'pdf') return erro('Envie o laudo em PDF.', 422);
          if ((!testeHidrantes && dados.tipo !== 'ALTERACAO_LAYOUT') || !pbaFormato || arquivo.size > 2 * 1024 * 1024) return erro('Envie o PBA em PDF ou imagem de até 2 MB.', 422);
          try { await pbaLocal(id, arquivo); }
          catch { return erro('Não foi possível armazenar o PBA neste navegador.', 422); }
        }
        const prestadoresIds = new Set(dados.prestadoresIds ?? []);
        const prestadoresPrevistos = prestadoresCadastrados()
          .filter((prestador) => prestadoresIds.has(prestador.id)).map(({ nome }) => nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        if (prestadoresPrevistos.length !== prestadoresIds.size) {
          return erro('Confira os prestadores selecionados.', 422);
        }
        const nova = { ...programacao, observacoes, prestadoresPrevistos, id, unidade: selecionada, concluidaEm: null, setoresLayout, servicosLayout, pbaFormato, equipamentoInstalacao };
        salvarInventario('programacoes', [...programacoes, nova]);
        return json(nova, 201);
      }
      const ativacao = rota.match(/^\/programacoes-manutencao\/([^/]+)\/ativar$/);
      if (ativacao && metodo === 'PATCH') {
        const item = programacoes.find((p) => p.id === ativacao[1] && permiteTriagem(p.modalidade) && p.tipo === 'PREVENTIVA' && p.modalidade === 'CIVIL' && !p.concluidaEm && !p.canceladaEm);
        if (!item) return erro('Selecione uma preventiva civil programada.', 422);
        const ativa = preventivaAtiva(item.unidade.id);
        if (ativa && ativa.id !== item.id) return erro('Já existe outra preventiva civil ativa nesta unidade.', 409);
        const dadosAtivacao = corpo();
        const { fase } = dadosAtivacao;
        const etapa = dadosAtivacao.etapa ?? item.etapa ?? 1;
        if (!Number.isInteger(etapa) || etapa < 1 || etapa > 9999) return erro('Informe um número de etapa entre 1 e 9999.', 422);
        if ((item.chamadoPreventiva && etapa === (item.etapa ?? 1)) || item.etapasGeradas?.some((registro) => registro.etapa === etapa)) {
          return erro('Já existe um chamado para esta etapa da preventiva.', 409);
        }
        if (!['ESTUDO', 'AGENDADA'].includes(fase)) return erro('Selecione a situação inicial.', 422);
        const estudo = fase === 'ESTUDO';
        const chamados = carregar();
        const categorias = item.servicosLayout ?? [];
        const setores = item.setoresLayout ?? [];
        const categoriaCivil = categorias.length === 1
          ? categoriasCivisAtuais.find((c) => c.ativo && c.nome === categorias[0]) : null;
        const agora = new Date().toISOString();
        const chamado = {
          ...campos, id: crypto.randomUUID(), numero: Math.max(0, ...chamados.map((m) => m.numero)) + 1,
          tipo: 'CIVIL', status: estudo ? 'AGUARDANDO_AVALIACAO_TECNICA' : 'PENDENTE_APROVACAO',
          titulo: item.titulo.slice(0, 80), unidade: item.unidade, criadoEm: agora,
          solicitante: { id: atual.id, nome: atual.nome, perfil: atual.perfil }, solicitanteRegistro:registroSolicitanteDaSessao(atual),
          categoriaCivil, categoriaCivilId: categoriaCivil?.id ?? null,
          localAfetado: setores.join(', '),
          setores: setoresCadastrados().filter((s) => s.ativo && s.unidadeId === item.unidade.id && setores.includes(s.nome)).map((setor) => ({ setor })),
          programacoesPreventivas: [{ id: item.id, tipo: item.tipo, setoresLayout: setores, servicosLayout: categorias, processoSei: item.processoSei }],
          descricaoProblema: [
            estudo ? 'Estudo de preventiva' : 'Preventiva agendada',
            'Data prevista: ' + item.dataPrevista.slice(0, 10).split('-').reverse().join('/'),
            'Etapa ' + etapa,
            item.prestadoresPrevistos?.length && 'Prestadores previstos: ' + item.prestadoresPrevistos.join(', '),
            categorias.length && 'Categorias: ' + categorias.join(', '),
            item.observacoes,
          ].filter(Boolean).join('\n'),
        };
        const chamadoPreventiva = { id: chamado.id, numero: chamado.numero, status: chamado.status };
        if (item.chamadoPreventiva) {
          item.etapasGeradas = [...(item.etapasGeradas ?? []), { etapa, chamadoPreventiva }];
        } else {
          Object.assign(item, { etapa, iniciadaEm: agora, chamadoPreventiva });
        }
        salvar([...chamados, chamado]);
        salvarInventario('programacoes', programacoes);
        return json(item);
      }
      const cancelamento = rota.match(/^\/programacoes-manutencao\/([^/]+)\/cancelar$/);
      if (cancelamento && metodo === 'PATCH') {
        const motivo = corpo().motivo?.trim();
        if (!motivo || motivo.length < 3 || motivo.length > 500) return erro('Informe o motivo do cancelamento.', 422);
        const item = programacoes.find((p) => p.id === cancelamento[1] && permiteTriagem(p.modalidade) && p.tipo === 'PREVENTIVA'
          && !p.iniciadaEm && !p.chamadoPreventiva && !p.concluidaEm && !p.canceladaEm);
        if (!item) return erro('Só é possível cancelar uma preventiva programada e ainda não iniciada.', 409);
        item.canceladaEm = new Date().toISOString();
        item.motivoCancelamento = motivo;
        salvarInventario('programacoes', programacoes);
        return json(item);
      }
      const conclusao = rota.match(/^\/programacoes-manutencao\/([^/]+)\/concluir$/);
      if (conclusao && metodo === 'PATCH') {
        const item = programacoes.find((p) => p.id === conclusao[1] && permiteTriagem(p.modalidade) && !p.concluidaEm && !p.canceladaEm);
        if (!item) return erro('Programação indisponível.', 409);
        item.concluidaEm = new Date().toISOString();
        salvarInventario('programacoes', programacoes);
        return json(item);
      }
    }
    if (metodo === 'GET' && rota === '/manutencoes/historico-triagem') {
      const tipo = url.searchParams.get('tipo');
      if (!permiteTriagem(tipo)) return erroSetor();
      return historicoRelacionados({ tipo, unidadeId: atual.perfil === 'UNIDADE' ? atual.unidadeId : url.searchParams.get('unidadeId'), categoria: url.searchParams.get('categoriaId') });
    }
    const rotaAviso = rota.match(/^\/avisos(?:\/([^/]+))?(?:\/ler)?$/);
    if (rotaAviso) {
      const avisos = carregarInventario('avisos-chat', {})[atual.id] ?? [];
      const avisoVisivel = aviso => (aviso.tipo !== window.sgpOperacaoDemo.TIPO || window.sgpOperacaoDemo.areas(atual).length > 0)
        && (!modalidadePrestador || (!aviso.solicitacaoId &&
        (!aviso.manutencaoId || carregar().some(m => m.id === aviso.manutencaoId && doPrestador(m)))));
      if (metodo === 'GET') {
        const canal = url.searchParams.get('canal');
        const disponiveis = avisos.filter(aviso => avisoVisivel(aviso) &&
          (canal !== 'recados' || aviso.tipo === window.sgpOperacaoDemo.TIPO) &&
          (canal !== 'atualizacoes' || ![window.sgpOperacaoDemo.TIPO, 'MENSAGEM_CHAMADO'].includes(aviso.tipo)));
        const pendentes = disponiveis.filter((aviso) => !aviso.lidaEm);
        if (rota === '/avisos/nao-lidos') return json({ total: pendentes.length });
        const selecionados = ['1', 'true'].includes(url.searchParams.get('apenasNaoLidas')) ? pendentes : disponiveis;
        return json({ itens: selecionados.slice(0, Number(url.searchParams.get('limite')) || 10), total: selecionados.length });
      }
      if (metodo === 'POST') {
        const todos = carregarInventario('avisos-chat', {});
        const atualizados = avisos.map((aviso) => avisoVisivel(aviso) && (rotaAviso[1] === 'ler-todas' || rotaAviso[1] === aviso.id)
          ? { ...aviso, lidaEm: new Date().toISOString() } : aviso);
        salvarInventario('avisos-chat', { ...todos, [atual.id]: atualizados });
        return new Response(null, { status: 204 });
      }
    }
    if (/^\/(?:solicitacoes|projetos)(?:\/|$)/.test(rota)) {
      const resposta = await window.sgpPatrimonioDemo.atender({
        atual, rota, metodo, opcoes, url, json, erro, carregar: carregarInventario, salvar: salvarInventario,
        arquivoLocal: pbaLocal, unidades: carregarInventario('unidades', unidadesIniciais),
        categorias: carregarInventario('categorias', catalogoInicial), bens: carregarInventario('bens', bensIniciais),
        setores: setoresCadastrados(), chamados: carregar(), salvarChamados: salvar, exemplo: solicitacaoChatDemo,
      });
      if (resposta) return resposta;
    }
    if (metodo === 'GET' && /^\/(?:manutencoes|solicitacoes)\/[^/]+\/mensagens(?:-prestador)?\/eventos$/.test(rota)) {
      return erro('A prévia usa atualização entre abas do mesmo navegador.', 501);
    }
    const rotaChat = rota.match(/^\/(manutencoes|solicitacoes)\/([^/]+)\/mensagens(-prestador)?(\/lida)?$/);
    if (rota.startsWith('/conversas') || rotaChat) {
      const chamados = carregar().filter(veManutencao)
        .map((m) => ({ ...m, contexto: 'manutencao', setor: m.tipo === 'CIVIL' ? 'Manutenção Civil' : 'Manutenção de Equipamentos' }));
      if (veSolicitacao) {
        chamados.push({ ...solicitacaoChatDemo, unidade, contexto: 'solicitacao', setor: 'Patrimônio' });
      }
      const buscaChamado = rota === '/conversas/buscar-chamado';
      if (buscaChamado) {
        const busca = /^(SOL|MAN)?[-\s#]*0*(\d{1,9})$/i.exec((url.searchParams.get('numero') ?? '').trim());
        if (!busca || !Number(busca[2])) return erro('Informe um número de chamado, como MAN-0001 ou SOL-0001.', 422);
        return json(chamados.filter((m) => m.numero === Number(busca[2]) &&
          (!busca[1] || busca[1].toUpperCase() === (m.contexto === 'solicitacao' ? 'SOL' : 'MAN')))
          .map((chamado) => {
            const { id, numero, titulo, setor, contexto } = chamado;
            const canalPrestador = contexto === 'manutencao' && chavePrestador(chamado)
              && (atual.perfil === 'TERCEIRIZADA' || podeFalarComPrestador(chamado));
            return { id, numero, titulo, setor, contexto, ...(canalPrestador && { canalPrestador: true }) };
          }));
      }
      const conversas = carregarInventario('mensagens', {
        'exemplo-1': [{
          id: 'mensagem-demo', texto: 'A equipe da unidade confirmou que o vazamento continua na recepção.',
          criadoEm: exemplos[0].criadoEm,
          autor: { id: perfilUnidade.id, nome: perfilUnidade.nome, perfil: perfilUnidade.perfil },
        }, {
          id: 'resposta-demo', texto: 'A equipe de Manutenção Civil vai verificar o vazamento. Avisaremos por aqui sobre a visita.',
          criadoEm: new Date(Date.parse(exemplos[0].criadoEm) + 30 * 60000).toISOString(),
          autor: { id: perfilTecnico.id, nome: perfilTecnico.nome, perfil: perfilTecnico.perfil },
        }],
      });
      const leituras = carregarInventario('mensagens-lidas', {});
      const porUsuario = leituras[atual.id] ?? {};
      function podeFalarComPrestador(chamado) {
        const permissao = chamado.tipo === 'CIVIL' ? 'CONVERSAS_CIVIL_RECEBER' : 'CONVERSAS_EQUIPAMENTOS_RECEBER';
        return atual.perfil === 'OPERADOR' && atual.permissoes.includes('MANUTENCAO_CONSULTAR') &&
          [permissao, 'MANUTENCAO_TRIAR', 'MANUTENCAO_FISCALIZAR'].some((acao) => atual.permissoes.includes(acao));
      }
      function chavePrestador(chamado) {
        const prestadorId = chamado.contrato?.prestadorId;
        return prestadorId && `${chamado.id}:prestador:${prestadorId}`;
      }
      if (rotaChat) {
        const [, colecao, id, canal, lida] = rotaChat;
        const chamado = chamados.find((m) => m.id === id && m.contexto === (colecao === 'solicitacoes' ? 'solicitacao' : 'manutencao'));
        if (!chamado) return erro('Chamado não encontrado.', 404);
        const canalPrestador = Boolean(canal) || atual.perfil === 'TERCEIRIZADA';
        if (canalPrestador && (colecao !== 'manutencoes' || (atual.perfil !== 'TERCEIRIZADA' && !podeFalarComPrestador(chamado)))) {
          return erro('Esta conversa é restrita ao setor da manutenção e ao prestador.', 403);
        }
        const chaveChat = canalPrestador ? chavePrestador(chamado) : id;
        if (!chaveChat) return erro('O chamado precisa ter um prestador vinculado.', 409);
        const mensagens = [...(conversas[chaveChat] ?? []), ...(!canalPrestador ? (chamado.conferenciasOS ?? []).map(c => c.mensagemChat) : [])].sort((a,b) => a.criadoEm.localeCompare(b.criadoEm));
        if (metodo === 'GET' && !lida) {
          const depois = url.searchParams.get('depois') ?? '';
          return json(mensagens.filter((m) => m.criadoEm > depois));
        }
        if (metodo === 'POST' && lida) {
          const { ate } = JSON.parse(opcoes.body);
          if (ate > (porUsuario[chaveChat] ?? '')) {
            salvarInventario('mensagens-lidas', { ...leituras, [atual.id]: { ...porUsuario, [chaveChat]: ate } });
            const avisos = carregarInventario('avisos-chat', {});
            const href = `/conversas/${chamado.contexto}/${id}${canalPrestador ? '?canal=prestador' : ''}`;
            const lidaEm = new Date().toISOString();
            avisos[atual.id] = (avisos[atual.id] ?? []).map(aviso =>
              aviso.href === href && aviso.criadoEm <= ate && !aviso.lidaEm ? { ...aviso, lidaEm } : aviso);
            salvarInventario('avisos-chat', avisos);
          }
          return json({ ok: true });
        }
        if (metodo === 'POST') {
          if (atual.perfil === 'TERCEIRIZADA' && !mensagens.some((m) => m.autor.perfil === 'OPERADOR')) {
            return erro('Aguarde uma mensagem do setor da manutenção para responder.', 403);
          }
          const texto = JSON.parse(opcoes.body).texto?.trim();
          if (!texto) return erro('Digite uma mensagem.', 422);
          const nova = {
            id: crypto.randomUUID(), texto, criadoEm: new Date().toISOString(),
            autor: { id: atual.id, nome: atual.nome, perfil: atual.perfil },
          };
          salvarInventario('mensagens', { ...conversas, [chaveChat]: [...mensagens, nova] });
          const avisos = carregarInventario('avisos-chat', {});
          const codigo = (chamado.contexto === 'solicitacao' ? 'SOL-' : 'MAN-') + String(chamado.numero).padStart(4, '0');
          const aviso = { tipo: 'MENSAGEM_CHAMADO',
            titulo: atual.perfil === 'UNIDADE' ? 'Nova mensagem da unidade'
              : atual.perfil === 'TERCEIRIZADA' ? 'Nova resposta do prestador' : 'Nova mensagem do setor responsável',
            mensagem: `${codigo} · ${chamado.setor}`, href: `/conversas/${chamado.contexto}/${id}${canalPrestador ? '?canal=prestador' : ''}`,
            ...(chamado.contexto === 'manutencao' ? { manutencaoId: id } : { solicitacaoId: id }),
            lidaEm: null, criadoEm: nova.criadoEm };
          const candidatos = new Map([...perfis.values(), ...carregarInventario('contas-ficticias', [])].map(pessoa => [pessoa.id, pessoa]));
          const setor = chamado.contexto === 'solicitacao' ? 'PATRIMONIO' : chamado.tipo;
          for (const pessoa of candidatos.values()) {
            if (pessoa.id === atual.id || pessoa.ativo === false) continue;
            if (atual.perfil === 'UNIDADE' || atual.perfil === 'TERCEIRIZADA') {
              if (pessoa.perfil !== 'OPERADOR') continue;
              const escopo = {
                TRIAGEM_CIVIL: 'CIVIL', TRIAGEM_EQUIPAMENTOS: 'EQUIPAMENTO', TRIAGEM_PATRIMONIO: 'PATRIMONIO',
                ADMINISTRATIVO_CIVIL: 'CIVIL', ADMINISTRATIVO_EQUIPAMENTOS: 'EQUIPAMENTO', ADMINISTRATIVO_PATRIMONIO: 'PATRIMONIO',
              }[pessoa.tipoConta];
              if (escopo && escopo !== setor) continue;
              const permissoes = pessoa.permissoes ?? [];
              if (setor === 'PATRIMONIO') {
                if (!permissoes.includes('SOLICITACOES_GERENCIAR')) continue;
              } else {
                const permissao = setor === 'CIVIL' ? 'CONVERSAS_CIVIL_RECEBER' : 'CONVERSAS_EQUIPAMENTOS_RECEBER';
                if (!permissoes.includes('MANUTENCAO_CONSULTAR') || !(permissoes.includes(permissao) ||
                  pessoa.tipoConta === 'GESTOR_MANUTENCAO' || (escopo === setor && permissoes.includes('MANUTENCAO_TRIAR')))) continue;
              }
            } else if (canalPrestador) {
              if (pessoa.perfil !== 'TERCEIRIZADA' || pessoa.prestadorId !== chamado.contrato?.prestadorId) continue;
              if (pessoa.tipoConta === 'PRESTADOR_CIVIL' && setor !== 'CIVIL') continue;
              if (pessoa.tipoConta === 'PRESTADOR_EQUIPAMENTOS' && setor !== 'EQUIPAMENTO') continue;
            } else if (pessoa.perfil !== 'UNIDADE' || pessoa.unidadeId !== (chamado.unidadeId ?? chamado.unidade?.id)) continue;
            avisos[pessoa.id] = [{ ...aviso, id: crypto.randomUUID() }, ...(avisos[pessoa.id] ?? [])];
          }
          salvarInventario('avisos-chat', avisos);
          return json(nova, 201);
        }
      }
      const resumos = chamados.flatMap((m) => {
        const canais = atual.perfil === 'TERCEIRIZADA' ? [true]
          : m.contexto === 'manutencao' && podeFalarComPrestador(m) ? [false, true] : [false];
        return canais.flatMap((canalPrestador) => {
        const chaveChat = canalPrestador ? chavePrestador(m) : m.id;
        const mensagens = conversas[chaveChat] ?? [];
        const ultima = mensagens.at(-1);
        if (!ultima) return [];
        return [{
          contexto: m.contexto, id: m.id, canalPrestador, numero: m.numero, titulo: m.titulo,
          tipoSolicitacao: m.contexto === 'solicitacao' ? m.tipo : null, item: m.equipamento?.descricao ?? null, unidade: m.unidade.nome, setor: m.setor,
          ultimaEm: ultima.criadoEm, ultimoTexto: ultima.texto, ultimoAutor: ultima.autor.nome, ultimoAutorPerfil: ultima.autor.perfil,
          emAcompanhamento: [m.solicitanteId, m.criadoPorId, m.decididoPorId, m.conferidoMedicaoPorId, m.solicitante?.id].includes(atual.id),
          naoLidas: mensagens.filter((msg) => msg.autor.id !== atual.id && msg.criadoEm > (porUsuario[chaveChat] ?? '')).length,
        }];
        });
      }).sort((a, b) => b.ultimaEm.localeCompare(a.ultimaEm));
      if (rota === '/conversas') return json(resumos);
      if (rota === '/conversas/nao-lidas') return json({ total: resumos.reduce((total, item) => total + item.naoLidas, 0) });
    }
    const unidadesBrutas = carregarInventario('unidades', unidadesIniciais);
    const prediosSalvos = carregarInventario('predios-compartilhados', []);
    const prediosLegados = unidadesBrutas.filter((item) => item.predio && !item.predioCompartilhadoId &&
      unidadesBrutas.some((sub) => sub.unidadePrincipalId === item.id && sub.predioCompartilhadoId === undefined))
      .map(({ id, predio: nome, distrito, endereco }) => ({ id, nome, distrito: distrito ?? null, endereco: endereco ?? null }));
    const predios = [...new Map([
      ...prediosLegados, ...unidadesBrutas.flatMap((item) => item.predioCompartilhado ? [item.predioCompartilhado] : []), ...prediosSalvos,
    ].map((item) => [item.id, item])).values()];
    const unidadesCadastradas = unidadesBrutas.map((item) => {
      const predio = predios.find((p) => p.id === (item.predioCompartilhadoId === undefined
        ? item.unidadePrincipalId ?? item.id : item.predioCompartilhadoId));
      return predio ? { ...item, predioCompartilhado: predio, predioCompartilhadoId: predio.id } : item;
    });
    const catalogo = carregarInventario('categorias', catalogoInicial);
    const unidadePorId = new Map(unidadesCadastradas.map((item) => [item.id, item]));
    const setores = setoresCadastrados();
    const setorPorId = new Map(setores.map((item) => [item.id, item]));
    if (rota === '/estoque' || rota.startsWith('/estoque/')) {
      return responderEstoqueDemo(rota, metodo, url, opcoes, atual, unidadesCadastradas, catalogo);
    }
    const veBem = (bem) => !['UNIDADE', 'GALPAO'].includes(atual.perfil)
      || [bem.unidade.id, bem.unidadeTemporaria?.id ?? bem.unidadeTemporariaId].includes(atual.unidadeId);
    const bens = carregarInventario('bens', bensIniciais).map((item) => {
      const setor = setorPorId.get(item.setorId ?? item.setor?.id);
      const categoria = catalogo.find((cadastro) => cadastro.tipos.some((tipo) => tipo.id === item.tipoEquipamento.id));
      const tipo = categoria?.tipos.find((cadastro) => cadastro.id === item.tipoEquipamento.id);
      return { ...item, tipoEquipamento: tipo ? { ...item.tipoEquipamento, ...tipo,
        categoria: { id: categoria.id, nome: categoria.nome } } : item.tipoEquipamento, unidade: unidadePorId.get(item.unidade.id) ?? item.unidade,
        setor: setor ? { id: setor.id, nome: setor.nome } : null };
    });
    const rotaGestao = rota.match(/^\/unidades\/([^/]+)\/gestao(?:\/documentos(?:\/([^/]+))?)?$/);
    if (rotaGestao) {
      const [, unidadePedida, documentoId] = rotaGestao;
      const propria = atual.perfil === 'UNIDADE';
      const idUnidade = propria && unidadePedida === 'minha' ? atual.unidadeId : unidadePedida;
      if ((propria && idUnidade !== atual.unidadeId) || (!propria && !atual.permissoes.some((p) =>
        ['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR', 'PROJETOS_GERENCIAR', 'INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'PBA_CONFERIR_ITENS'].includes(p)))) return erro('Acesso restrito à unidade.', 403);
      const daUnidade = unidadePorId.get(idUnidade);
      if (!daUnidade) return erro('Unidade não encontrada.', 404);
      const fichas = carregarInventario('gestao-unidades', {});
      const ficha = fichas[idUnidade] ?? { dadosGestao: null, documentosGestao: [] };
      const { fichaCivil: fichaSalva, ...outrosDados } = ficha.dadosGestao ?? {};
      const fichaCivil = fichaSalva ?? (idUnidade === 'unidade-demo' ? {
        unidade: { areaConstruidaM2: 486.5, pavimentos: 1, cobertura: 'Telhado de duas águas', fonte: 'Levantamento fictício da demonstração' },
        ambientes: { 'unidade-demo-setor-1': { areaUtilM2: 28.8, peDireitoM: 2.8, piso: 'Cerâmica', fonte: 'Levantamento fictício da demonstração' } },
      } : undefined);
      const dadosVisiveis = ficha.dadosGestao || (!propria && fichaCivil)
        ? { ...outrosDados, ...(!propria && fichaCivil && { fichaCivil }) } : null;
      if (metodo === 'GET' && !documentoId) return json({ id: daUnidade.id, nome: daUnidade.nome, tipo: daUnidade.tipo,
        endereco: daUnidade.endereco ?? `Via Cenário, ${100 + unidadesCadastradas.findIndex((item) => item.id === idUnidade)}`,
        emailBase: daUnidade.emailBase ?? `unidade${unidadesCadastradas.findIndex((item) => item.id === idUnidade) + 1}@exemplo.invalid`,
        responsavel: daUnidade.responsavel ?? { nome: 'Responsável da unidade' },
        setores: setoresCadastrados().filter((s) => s.ativo && s.unidadeId === idUnidade), ...ficha, dadosGestao: dadosVisiveis });
      const enviandoPba = metodo === 'POST' && rota.endsWith('/documentos') && opcoes.body.get('tipo') === 'PBA';
      if (metodo !== 'GET' && (atual.perfil !== 'OPERADOR' ||
        !(enviandoPba ? atual.permissoes.includes('PROJETOS_GERENCIAR')
          : atual.permissoes.some(p => ['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'].includes(p))))) {
        return erro('Acesso restrito à edição da unidade.', 403);
      }
      if (metodo === 'PATCH') {
        const { regraCronograma, fichaCivil: alteracaoCivil, ...alteracoes } = JSON.parse(opcoes.body);
        if ((regraCronograma || 'regrasCronograma' in alteracoes) && !atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
        let fichaAtualizada = fichaCivil;
        if (alteracaoCivil) {
          const { tipo, id, dados } = alteracaoCivil;
          if (tipo === 'UNIDADE') fichaAtualizada = { ...fichaCivil, unidade: dados };
          else {
            const ed = tipo === 'EDIFICACAO';
            const locais = ed ? ficha.dadosGestao?.edificacoes ?? []
              : setoresCadastrados().filter(s => s.ativo && s.unidadeId === idUnidade);
            if ((!ed && tipo !== 'AMBIENTE') || !locais.some(local => local.id === id)) {
              return erro('Selecione um local cadastrado nesta unidade.', 422);
            }
            const chave = ed ? 'edificacoes' : 'ambientes';
            fichaAtualizada = { ...fichaCivil, [chave]: { ...fichaCivil?.[chave], [id]: dados } };
          }
        }
        const dadosGestao = { ...ficha.dadosGestao, ...alteracoes, ...(fichaAtualizada && { fichaCivil: fichaAtualizada }), ...(regraCronograma && {
          regrasPorCronograma: { ...ficha.dadosGestao?.regrasPorCronograma, [regraCronograma.tipo]: regraCronograma.regras },
        }) };
        salvarInventario('gestao-unidades', { ...fichas, [idUnidade]: { ...ficha, dadosGestao } });
        return json(dadosGestao);
      }
      if (metodo === 'POST' && rota.endsWith('/documentos')) {
        const { arquivo, tipo, titulo, data, referencia } = Object.fromEntries(opcoes.body);
        const formato = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[arquivo?.type];
        if (tipo === 'PBA' && !referencia?.trim()) return erro('Informe a referência da aprovação da planta.', 422);
        if (!['LAUDO', 'PBA'].includes(tipo) || !titulo?.trim() || !data || !formato || arquivo.size > 2 * 1024 * 1024) {
          return erro('Confira os dados e selecione um documento de até 2 MB.', 422);
        }
        const documento = { id: crypto.randomUUID(), tipo, titulo, data, referencia, formato };
        try { await pbaLocal('gestao-' + documento.id, arquivo); }
        catch { return erro('Não foi possível armazenar o arquivo neste navegador.', 422); }
        salvarInventario('gestao-unidades', { ...fichas, [idUnidade]: { ...ficha, documentosGestao: [documento, ...ficha.documentosGestao] } });
        return json(documento, 201);
      }
      if (metodo === 'GET' && ficha.documentosGestao.some(item => item.id === documentoId &&
        (propria || item.tipo === 'PBA' || atual.permissoes.some(p => ['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'].includes(p))))) {
        const arquivo = await pbaLocal('gestao-' + documentoId).catch(() => null);
        if (arquivo) return new Response(arquivo);
      }
      return erro('Documento não encontrado.', 404);
    }
    if (metodo === 'GET' && rota === '/unidades/predios') {
      if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
      return json([...predios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    }
    if (metodo === 'GET' && rota === '/unidades') {
      const fichas = carregarInventario('gestao-unidades', {});
      const veRegras = atual.perfil === 'OPERADOR' && atual.permissoes.some((p) => ['CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'].includes(p));
      const veMapa = atual.perfil === 'OPERADOR' && atual.permissoes.includes('RELATORIOS_VISUALIZAR');
      const pontosTeste = {
        'unidade-demo': { latitude: -26.235, longitude: -48.940 },
        'unidade-vale': { latitude: -26.345, longitude: -48.884 },
        'unidade-central': { latitude: -26.282, longitude: -48.847 },
        'unidade-lagoa': { latitude: -26.392, longitude: -48.938 },
      };
      return json(unidadesCadastradas.filter((item) => url.searchParams.get('incluirInativos') === 'true' || item.ativo)
        .map((item) => {
          const dados = fichas[item.id]?.dadosGestao ?? {};
          const pontoFicticio = !('localizacao' in dados) && pontosTeste[item.id];
          return { ...window.sgpPatrimonioDemo.vinculada(item, unidadesCadastradas), ...(veRegras && { temDadosGestao: Object.keys(dados).length > 0, regrasCronograma: dados.regrasCronograma, regrasPorCronograma: dados.regrasPorCronograma }),
            ...(veMapa && { localizacao: pontoFicticio || dados.localizacao, localizacaoFicticia: Boolean(pontoFicticio) }) };
        }));
    }
    const unidadeEdicao = rota.match(/^\/unidades\/([^/]+)$/);
    if (metodo === 'PATCH' && unidadeEdicao) {
      if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
      const anterior = unidadePorId.get(unidadeEdicao[1]);
      if (!anterior) return erro('Unidade não encontrada.', 404);
      const dados = JSON.parse(opcoes.body);
      const nome = (dados.nome ?? anterior.nome).trim();
      if (nome.length < 2) return erro('Informe o nome da unidade.', 422);
      if (unidadesCadastradas.some((item) => item.id !== anterior.id && item.nome === nome)) return erro('Já existe unidade com este nome.', 409);
      const atualizado = { ...anterior, ...dados, nome, id: anterior.id };
      let predio;
      try { predio = window.sgpPatrimonioDemo.resolverPredio(dados, predios, anterior); }
      catch (falha) { return erro(falha.message, 422); }
      delete atualizado.novoPredio;
      if (dados.novoPredio || dados.predioCompartilhadoId !== undefined) {
        Object.assign(atualizado, { predioCompartilhadoId: predio?.id ?? null, predioCompartilhado: predio ?? null, unidadePrincipalId: null });
        if (predio) Object.assign(atualizado, { distrito: null, predio: null });
      }
      if (dados.responsavelId !== undefined) {
        const responsavel = carregarInventario('contas-ficticias', []).find(item => item.id === dados.responsavelId);
        if (dados.responsavelId && (!responsavel?.ativo || responsavel.unidadeId !== atualizado.id ||
          (predio && (responsavel.perfil !== 'UNIDADE' || responsavel.tipoConta !== 'COORDENACAO')))) {
          return erro('Selecione um responsável vinculado a esta unidade.', 422);
        }
        atualizado.responsavel = responsavel ? { id: responsavel.id, nome: responsavel.nome } : null;
      }
      const vinculoInvalido = window.sgpPatrimonioDemo.validarVinculo(atualizado, unidadesCadastradas);
      if (vinculoInvalido) return erro(vinculoInvalido, 422);
      if (dados.novoPredio) salvarInventario('predios-compartilhados', [...predios, predio]);
      salvarInventario('unidades', unidadesCadastradas.map((item) => item.id === anterior.id ? atualizado : item));
      return json(atualizado);
    }
    if (metodo === 'DELETE' && unidadeEdicao) {
      if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
      const id = unidadeEdicao[1];
      if (!unidadePorId.has(id)) return erro('Unidade não encontrada.', 404);
      const ligada = unidadesCadastradas.some(item => item.unidadePrincipalId === id) ||
        bens.some(item => item.unidade.id === id) || carregar().some(item => item.unidade.id === id) ||
        carregarInventario('solicitacoes-patrimoniais', [solicitacaoChatDemo])
          .some(item => [item.unidadeOrigem.id, item.unidadeDestino?.id].includes(id)) ||
        Boolean(carregarInventario('gestao-unidades', {})[id]?.documentosGestao?.length);
      if (ligada) return erro('A unidade possui registros vinculados. Desative-a no cadastro.', 422);
      salvarInventario('unidades', unidadesCadastradas.filter(item => item.id !== id));
      return new Response(null, { status: 204 });
    }
    const rotaSetor = rota.match(/^\/setores(?:\/([^/]+))?$/);
    if (rotaSetor) {
      const unidadeId = atual.perfil === 'UNIDADE' ? atual.unidadeId : url.searchParams.get('unidadeId');
      if (metodo === 'GET') {
        return json(setores.filter((item) => (!unidadeId || item.unidadeId === unidadeId) && (atual.perfil !== 'UNIDADE' || item.ativo))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      }
      if (!['CONFIGURACOES_GERENCIAR', 'INVENTARIO_GERENCIAR', ...(metodo === 'POST' ? ['PROJETOS_GERENCIAR'] : [])]
        .some(permissao => atual.permissoes.includes(permissao))) return erro('Acesso restrito.', 403);
      if (metodo === 'POST' && !rotaSetor[1]) {
        const dados = JSON.parse(opcoes.body);
        const nome = dados.nome?.trim();
        const proprietaria = unidadesCadastradas.find((item) => item.id === dados.unidadeId);
        if (!nome || nome.length < 2 || nome.length > 80 || !proprietaria) return erro('Informe o setor e a unidade.', 422);
        if (setores.some((item) => item.unidadeId === proprietaria.id && item.nome === nome)) return erro('Já existe setor com este nome nesta unidade.', 409);
        const novo = { id: crypto.randomUUID(), unidadeId: proprietaria.id, nome, ativo: true, _count: { manutencoes: 0 } };
        salvarInventario('setores-demo', [...setores, novo]);
        return json(novo, 201);
      }
      if (metodo === 'PATCH' && rotaSetor[1]) {
        const anterior = setorPorId.get(rotaSetor[1]);
        if (!anterior) return erro('Setor não encontrado.', 404);
        if (anterior.pbaOficialId) return erro('Nome oficial da PBA. Solicite a adequação de placa a Projetos.', 409);
        const nome = JSON.parse(opcoes.body).nome?.trim();
        if (!nome || nome.length < 2 || nome.length > 80) return erro('Informe o nome do setor.', 422);
        if (setores.some((item) => item.id !== anterior.id && item.unidadeId === anterior.unidadeId && item.nome === nome)) {
          return erro('Já existe setor com este nome nesta unidade.', 409);
        }
        const atualizado = { ...anterior, nome };
        salvarInventario('setores-demo', setores.map((item) => item.id === anterior.id ? atualizado : item));
        return json(atualizado);
      }
      if (metodo === 'DELETE' && rotaSetor[1]) {
        return erro('A exclusão de setores não é permitida.', 405);
      }
    }
    const rotaCategoriaEdicao = rota.match(/^\/categorias(?:\/(tipos))?\/([^/]+)$/);
    if (metodo === 'PATCH' && rotaCategoriaEdicao) {
      if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
      const [, tipo, id] = rotaCategoriaEdicao;
      const dados = JSON.parse(opcoes.body);
      if (!tipo) {
        const categoria = catalogo.find((item) => item.id === id);
        if (!categoria) return erro('Categoria não encontrada.', 404);
        const atualizada = { ...categoria, ...dados, id, tipos: categoria.tipos };
        salvarInventario('categorias', catalogo.map((item) => item.id === id ? atualizada : item));
        return json(atualizada);
      }
      const antigo = catalogo.flatMap((item) => item.tipos).find((item) => item.id === id);
      if (!antigo) return erro('Tipo de item não encontrado.', 404);
      const atualizado = { ...antigo, ...dados, id };
      if (!catalogo.some((item) => item.id === atualizado.categoriaId)) return erro('Selecione a categoria.', 422);
      salvarInventario('categorias', catalogo.map((item) => ({
        ...item, tipos: [...item.tipos.filter((registro) => registro.id !== id),
          ...(item.id === atualizado.categoriaId ? [atualizado] : [])],
      })));
      return json(atualizado);
    }
    if (metodo === 'GET' && rota === '/categorias') return json(catalogo);
    if (metodo === 'GET' && rota === '/categorias/tipos') return json(catalogo.flatMap((item) => item.tipos));
    const edicaoCatalogo = rota.match(/^\/categorias\/(tipos\/)?([^/]+)$/);
    if (metodo === 'PATCH' && edicaoCatalogo) {
      if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
      const dados = JSON.parse(opcoes.body);
      const [, rotaTipo, id] = edicaoCatalogo;
      if (rotaTipo) {
        const anterior = catalogo.flatMap((item) => item.tipos).find((tipo) => tipo.id === id);
        if (!anterior) return erro('Tipo de equipamento não encontrado.', 404);
        const atualizado = { ...anterior, ...dados, id };
        if (!catalogo.some((categoria) => categoria.id === atualizado.categoriaId)) return erro('Selecione a categoria.', 422);
        salvarInventario('categorias', catalogo.map((categoria) => ({
          ...categoria,
          tipos: [...categoria.tipos.filter((tipo) => tipo.id !== id),
            ...(categoria.id === atualizado.categoriaId ? [atualizado] : [])],
        })));
        return json(atualizado);
      }
      const anterior = catalogo.find((categoria) => categoria.id === id);
      if (!anterior) return erro('Categoria não encontrada.', 404);
      const atualizada = { ...anterior, ...dados, id, tipos: anterior.tipos };
      salvarInventario('categorias', catalogo.map((categoria) => categoria.id === id ? atualizada : categoria));
      return json(atualizada);
    }
    if (metodo === 'POST' && ['/unidades', '/categorias', '/categorias/tipos', '/equipamentos'].includes(rota)) {
      const podeCadastrarBem = rota === '/equipamentos' &&
        (atual.perfil === 'GALPAO' || atual.permissoes.includes('INVENTARIO_GERENCIAR'));
      if (rota === '/equipamentos' ? !podeCadastrarBem : atual.perfil !== 'OPERADOR') {
        return erro('Acesso restrito.', 403);
      }
      const dados = JSON.parse(opcoes.body);
      const id = crypto.randomUUID();
      if (rota === '/unidades') {
        if (!atual.permissoes.includes('CONFIGURACOES_GERENCIAR')) return erro('Acesso restrito.', 403);
        const nova = { ...dados, nome: dados.nome?.trim(), id, ativo: true };
        if (!nova.nome || nova.nome.length < 2) return erro('Informe o nome da unidade.', 422);
        if (unidadesCadastradas.some(item => item.nome === nova.nome)) return erro('Já existe unidade com este nome.', 409);
        const vinculoInvalido = window.sgpPatrimonioDemo.validarVinculo(nova, unidadesCadastradas);
        if (vinculoInvalido) return erro(vinculoInvalido, 422);
        let predio;
        try { predio = window.sgpPatrimonioDemo.resolverPredio(dados, predios); }
        catch (falha) { return erro(falha.message, 422); }
        delete nova.novoPredio;
        if (predio) {
          if (dados.responsavelId) return erro('Vincule a conta de Coordenação após cadastrar a unidade.', 422);
          Object.assign(nova, { predioCompartilhadoId: predio.id, predioCompartilhado: predio, distrito: null, predio: null });
        }
        if (dados.novoPredio) salvarInventario('predios-compartilhados', [...predios, predio]);
        salvarInventario('unidades', [...unidadesCadastradas, nova]);
        return json(nova, 201);
      }
      if (rota === '/categorias') {
        const nova = { ...dados, id, tipos: [] };
        salvarInventario('categorias', [...catalogo, nova]);
        return json(nova, 201);
      }
      if (rota === '/categorias/tipos') {
        if (!catalogo.some((categoria) => categoria.id === dados.categoriaId)) return erro('Selecione a categoria.', 422);
        const novo = { ...dados, id };
        salvarInventario('categorias', catalogo.map((categoria) => categoria.id === dados.categoriaId
          ? { ...categoria, tipos: [...categoria.tipos, novo] } : categoria));
        return json(novo, 201);
      }
      const proprietaria = unidadesCadastradas.find((item) => item.id === dados.unidadeId);
      const categoria = catalogo.find((item) => item.tipos.some((tipo) => tipo.id === dados.tipoEquipamentoId));
      const tipo = categoria?.tipos.find((item) => item.id === dados.tipoEquipamentoId);
      if (!tipo || !proprietaria) return erro('Selecione a unidade e o tipo de item.', 422);
      if (bens.some((item) => item.tombamento === dados.tombamento)) return erro('Tombamento já cadastrado.', 409);
      const setor = dados.setorId && setoresCadastrados().find((item) => item.id === dados.setorId && item.unidadeId === proprietaria.id && item.ativo);
      if (dados.setorId && !setor) return erro('Selecione um setor ativo da unidade.', 422);
      const novo = { ...dados, id, descricao: tipo.nome, status: 'ATIVO', unidade: proprietaria, setor: setor || null, tipoEquipamento: { ...tipo, categoria: { id: categoria.id, nome: categoria.nome } } };
      salvarInventario('bens', [...bens, novo]);
      return json(novo, 201);
    }
    const equipamentoParaChamado = rota.match(/^\/equipamentos\/para-chamado(?:\/([^/]+))?$/);
    if (metodo === 'GET' && equipamentoParaChamado) {
      if (atual.perfil !== 'UNIDADE' && !(atual.perfil === 'OPERADOR' && atual.permissoes.includes('MANUTENCAO_ESCREVER'))) {
        return erro('Acesso restrito.', 403);
      }
      const id = equipamentoParaChamado[1];
      const unidadeId = atual.perfil === 'UNIDADE' ? atual.unidadeId : url.searchParams.get('unidadeId');
      if (atual.perfil === 'UNIDADE' && !unidadeId) return erro('Sua conta precisa estar vinculada a uma unidade.', 403);
      if (!id && !unidadeId) return erro('Selecione uma unidade para consultar os equipamentos.', 422);
      const elegiveis = bens.filter((bem) => (!unidadeId || bem.unidade.id === unidadeId) && bem.status === 'ATIVO' &&
        !bem.unidadeTemporaria && (bem.tipoEquipamento.permiteCorretiva !== false || bem.tipoEquipamento.permitePreventiva !== false));
      function cadastroChamado(item) {
        const { id, tombamento, descricao, setor, unidade, estadoConservacao, nomenclaturaEpublica } = item;
        const { id: tipoId, codigo, nome, grupoChamado, categoriaId, categoria } = item.tipoEquipamento;
        const nomeCategoria = categoria?.nome ?? catalogo.find((c) => c.id === categoriaId)?.nome;
        const perguntasChamado = catalogo.find((c) => c.id === categoriaId)?.perguntasChamado ?? [];
        return { id, tombamento, descricao, setor, unidade, estadoConservacao, nomenclaturaEpublica,
          tipoEquipamento: { id: tipoId, codigo, nome, grupoChamado, categoriaId,
            categoria: nomeCategoria ? { nome: nomeCategoria, perguntasChamado } : null } };
      }
      if (id) {
        const equipamento = elegiveis.find((item) => item.id === id);
        return equipamento ? json(cadastroChamado(equipamento)) : erro('Equipamento indisponível para abrir chamado. Escolha outro item no inventário.', 404);
      }
      const setorId = url.searchParams.get('setorId');
      const categoriaId = url.searchParams.get('categoriaId');
      const busca = (url.searchParams.get('busca') ?? '').trim().toLowerCase();
      const pagina = Number(url.searchParams.get('pagina') ?? 1);
      if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100000 || busca.length > 120) {
        return erro('Confira os filtros da busca de equipamentos.', 422);
      }
      const ouSemSetor = setorId === 'sem-setor';
      const porSetor = elegiveis.filter((item) => !setorId || (ouSemSetor ? !item.setor : item.setor?.id === setorId));
      const termos = busca.split(/\s+/).filter(Boolean);
      const selecionados = porSetor.filter((item) => {
        if (categoriaId && item.tipoEquipamento.categoriaId !== categoriaId) return false;
        const texto = [item.tombamento, item.descricao, item.tipoEquipamento.nome, item.tipoEquipamento.codigo,
          item.nomenclaturaEpublica, item.unidade.nome, item.setor?.nome, item.tipoEquipamento.categoria?.nome].join(' ').toLowerCase();
        return termos.every((termo) => texto.includes(termo));
      }).sort((a, b) => a.tombamento.localeCompare(b.tombamento, 'pt-BR'));
      const porPagina = 15;
      const setores = [...new Map(elegiveis.flatMap((item) => item.setor ? [[item.setor.id, item.setor]] : [])).values()];
      const categorias = catalogo.filter((categoria) => porSetor.some((item) => item.tipoEquipamento.categoriaId === categoria.id))
        .map(({ id, nome }) => ({ id, nome }));
      const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
      return json({ itens: selecionados.slice((pagina - 1) * porPagina, pagina * porPagina).map(cadastroChamado),
        total: selecionados.length, setores: setores.sort(porNome), categorias: categorias.sort(porNome),
        semSetor: elegiveis.some((item) => !item.setor), porPagina });
    }
    if (metodo === 'GET' && rota === '/equipamentos/por-patrimonio') {
      if (atual.perfil !== 'UNIDADE' && !atual.permissoes.includes('MANUTENCAO_ESCREVER')) return erro('Acesso restrito.', 403);
      const unidadeId = atual.perfil === 'UNIDADE' ? atual.unidadeId : url.searchParams.get('unidadeId');
      const numero = url.searchParams.get('numero')?.trim();
      if (!unidadeId || !numero) return erro('Informe a unidade e o número de patrimônio.', 422);
      return json(bens.find((item) => item.unidade.id === unidadeId && item.status === 'ATIVO' && item.tombamento === numero) ?? null);
    }
    const rotaLocalizacao = rota.match(/^\/equipamentos\/([^/]+)\/localizacao$/);
    if (metodo === 'PATCH' && rotaLocalizacao) {
      if (!atual.permissoes.includes('INVENTARIO_GERENCIAR')) return erro('Acesso restrito.', 403);
      const item = bens.find((bem) => bem.id === rotaLocalizacao[1]);
      if (!item) return erro('Equipamento não encontrado.', 404);
      if (item.status !== 'ATIVO' || item.unidadeTemporaria) return erro('O equipamento deve estar ativo na unidade proprietária.', 409);
      const { unidadeId, setorId } = JSON.parse(opcoes.body);
      const destino = unidadesCadastradas.find((u) => u.id === unidadeId && u.ativo);
      const setor = setorId ? setoresCadastrados().find((s) => s.id === setorId && s.unidadeId === unidadeId && s.ativo) : null;
      if (!destino || (setorId && !setor)) return erro('Selecione uma unidade ativa e um setor dela.', 422);
      const atualizado = { ...item, unidade: destino, setorId, setor: setor ? { id: setor.id, nome: setor.nome } : null };
      salvarInventario('bens', bens.map((bem) => bem.id === item.id ? atualizado : bem));
      return json(atualizado);
    }
    if (metodo === 'GET' && ['/equipamentos/painel', '/equipamentos', '/equipamentos/relatorio-unidade'].includes(rota)) {
      const gerencial = rota === '/equipamentos/relatorio-unidade';
      if (gerencial && (atual.perfil !== 'OPERADOR' || !atual.permissoes.includes('RELATORIOS_VISUALIZAR') || !permiteTriagem('PATRIMONIO'))) {
        return erro('Acesso restrito.', 403);
      }
      if (gerencial && !url.searchParams.get('unidadeId')) return erro('Selecione uma unidade.', 422);
      const busca = (url.searchParams.get('busca') ?? '').toLowerCase();
      const filtrados = bens.filter((item) => {
        if (!veBem(item)) return false;
        const valores = {
          unidadeId: item.unidade.id, categoriaId: item.tipoEquipamento.categoriaId,
          tipoEquipamentoId: item.tipoEquipamentoId, status: item.status,
        };
        return Object.entries(valores).every(([filtro, valor]) => !url.searchParams.has(filtro) || url.searchParams.get(filtro) === valor)
          && [item.tombamento, item.descricao, item.nomenclaturaEpublica, item.tipoEquipamento.nome].join(' ').toLowerCase().includes(busca);
      });
      if (rota === '/equipamentos') return json(filtrados);
      if (gerencial) {
        const itens = filtrados.sort((a, b) => a.tombamento.localeCompare(b.tombamento)).slice(0, 5000)
          .map(({ id, tombamento, descricao, status, estadoConservacao, dataAquisicao, valorAquisicao, emendaParlamentar, setor, tipoEquipamento }) => ({
            id, tombamento, descricao, status, estadoConservacao, dataAquisicao, emendaParlamentar, setor,
            valorAquisicao: valorAquisicao == null ? null : Number(valorAquisicao),
            tipoEquipamento: { nome: tipoEquipamento.nome, categoria: { nome: tipoEquipamento.categoria?.nome ?? 'Sem Categoria' } },
          }));
        return json({ itens, truncado: filtrados.length > 5000 });
      }
      const agrupar = (obterGrupo) => {
        const totalPorGrupo = new Map();
        for (const item of filtrados) {
          const grupo = obterGrupo(item);
          if (grupo) totalPorGrupo.set(grupo.id, { id: grupo.id, nome: grupo.nome, quantidade: (totalPorGrupo.get(grupo.id)?.quantidade ?? 0) + 1 });
        }
        return [...totalPorGrupo.values()].sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome));
      };
      const porUnidade = agrupar((item) => item.unidade);
      const porCategoria = agrupar((item) => item.tipoEquipamento.categoria);
      const porFamilia = agrupar((item) => item.tipoEquipamento);
      return json({
        total: filtrados.length, ativos: filtrados.filter((item) => item.status === 'ATIVO').length,
        emManutencao: filtrados.filter((item) => item.status === 'EM_MANUTENCAO').length,
        unidades: porUnidade.length, categorias: porCategoria.length, familias: porFamilia.length,
        porUnidade, porCategoria, porFamilia, atualizadoEm: new Date().toISOString(),
      });
    }
    if (metodo === 'PATCH' && /^\/equipamentos\/[^/]+$/.test(rota)) {
      if (atual.perfil !== 'GALPAO' && !atual.permissoes.includes('INVENTARIO_GERENCIAR')) return erro('Acesso restrito.', 403);
      const item = bens.find((bem) => rota.endsWith('/' + bem.id));
      if (!item) return erro('Equipamento não encontrado.', 404);
      if (!veBem(item)) return erro('Este equipamento não pertence à sua unidade.', 403);
      const { valorAquisicao } = JSON.parse(opcoes.body);
      if (valorAquisicao !== null && (typeof valorAquisicao !== 'number' || valorAquisicao < 0 ||
        valorAquisicao > 9999999999.99 || Number(valorAquisicao.toFixed(2)) !== valorAquisicao)) {
        return erro('Informe um valor de aquisição válido.', 422);
      }
      const atualizado = { ...item, valorAquisicao };
      salvarInventario('bens', bens.map((bem) => bem.id === item.id ? atualizado : bem));
      return json(atualizado);
    }
    if (metodo === 'GET' && /^\/equipamentos\/[^/]+$/.test(rota)) {
      const item = bens.find((bem) => rota.endsWith('/' + bem.id) && veBem(bem));
      if (!item) return erro('Equipamento não encontrado.', 404);
      const manutencoes = carregar().filter((chamado) => chamado.equipamento?.id === item.id &&
        (atual.perfil === 'OPERADOR' || chamado.unidade.id === atual.unidadeId))
        .map(({ id, numero, titulo, descricaoProblema, status, criadoEm, dataConclusao, laudoBaixa }) =>
          ({ id, numero, titulo, descricaoProblema, status, criadoEm, dataConclusao, laudoBaixa }));
      const instalacoesLayout = atual.permissoes.includes('MANUTENCAO_TRIAR')
        ? carregarInventario('programacoes', []).filter((programacao) => programacao.equipamentoInstalacaoId === item.id) : [];
      return json({ ...item, manutencoes, fluxoPatrimonial: { origem: null, substituicoes: [], instalacoesLayout } });
    }
    const rotaCategoriaCivil = rota.match(/^\/categorias-civis(?:\/([^/]+))?$/);
    if (rotaCategoriaCivil) {
      const admin = atual.permissoes.includes('CONFIGURACOES_GERENCIAR');
      const id = rotaCategoriaCivil[1];
      if (metodo === 'GET' && !id) {
        const todas = url.searchParams.get('todas') === 'true' && admin;
        return json(todas ? categoriasCivisAtuais : categoriasCivisAtuais.filter((categoria) => categoria.ativo));
      }
      if ((metodo === 'POST' && !id) || (metodo === 'PATCH' && id)) {
        if (!admin) return erro('Acesso restrito.', 403);
        const antes = categoriasCivisAtuais.find((categoria) => categoria.id === id);
        if (id && !antes) return erro('Categoria não encontrada.', 404);
        const dados = JSON.parse(opcoes.body);
        const nome = (dados.nome ?? antes?.nome ?? '').trim();
        if (nome.length < 2) return erro('Informe o nome da categoria.', 422);
        if (categoriasCivisAtuais.some((categoria) => categoria.id !== id && categoria.nome.toLowerCase() === nome.toLowerCase())) {
          return erro('Já existe uma categoria com este nome.', 409);
        }
        const perguntas = dados.perguntas?.map((pergunta, ordem) => ({
          ...pergunta, id: pergunta.id ?? crypto.randomUUID(), ordem, ativo: true,
        })) ?? antes?.perguntas ?? [];
        const salva = { ativo: true, ordem: categoriasCivisAtuais.length + 1, ...antes, ...dados,
          id: id ?? crypto.randomUUID(), nome, perguntas };
        salvarInventario('categorias-civis', [...categoriasCivisAtuais.filter((categoria) => categoria.id !== id), salva]);
        return json(salva, id ? 200 : 201);
      }
    }
    if (metodo === 'GET' && rotasLista.has(rota)) return json(rotasLista.get(rota));

    if (metodo === 'GET' && rota === '/manutencoes/civil/abertos') {
      if (!permiteTriagem('CIVIL')) return erroSetor();
      return json(carregar().filter((m) => veManutencao(m) && abertos(m) && m.categoriaCivilId === url.searchParams.get('categoriaCivilId')));
    }
    if (metodo === 'GET' && rota === '/manutencoes') {
      const status = url.searchParams.get('status');
      const tipo = url.searchParams.get('tipo');
      if (tipo && !permiteTriagem(tipo)) return erroSetor();
      if (tipo && !permiteModalidade(tipo)) return outraModalidade();
      const unidadeFiltro = url.searchParams.get('unidadeId');
      const semInteracao = url.searchParams.get('semInteracao') === 'true';
      const busca = (url.searchParams.get('busca') ?? '').toLowerCase();
      return json(carregar().filter((m) => {
        const codigo = 'MAN-' + String(m.numero).padStart(4, '0');
        const texto = [codigo, m.numero, m.titulo, m.descricaoProblema, m.unidade.nome, m.localAfetado, m.categoriaCivil?.nome, m.equipamento?.tombamento, m.equipamento?.tipoEquipamento?.categoria?.nome].join(' ').toLowerCase();
        return veManutencao(m)
          && (!unidadeFiltro || m.unidade.id === unidadeFiltro)
          && (!semInteracao || m.status === 'PENDENTE_APROVACAO')
          && (!tipo || m.tipo === tipo) && (!status || m.status === status) && (!busca || texto.includes(busca));
      }).map((m) => {
        const preventiva = m.programacoesPreventivas?.[0];
        if (!atual.permissoes.includes('MANUTENCAO_TRIAR') || !['PENDENTE_APROVACAO', 'AVALIADO'].includes(m.status) ||
          (!categoriaDe(m) && !preventiva?.servicosLayout?.length)) return chamadoParaPerfil(m);
        const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
        const temCobertura = contratosCadastrados().some((c) => c.ativo && c.status !== 'EXPIRADO'
          && c.vigenciaInicio.slice(0, 10) <= hoje && c.vigenciaFim.slice(0, 10) >= hoje
          && c.itens.some((i) => i.modalidade === m.tipo && (preventiva ? i.preventiva === true : i.corretiva !== false)
            && (categoriaDe(m) ? (i.categoriaCivilId ?? i.categoriaEquipamentoId) === categoriaDe(m)
              : preventiva?.servicosLayout?.includes(categoriasCivisAtuais.find((cat) => cat.id === i.categoriaCivilId)?.nome))
            && (!i.tipoEquipamentoId || i.tipoEquipamentoId === m.equipamento?.tipoEquipamento?.id)));
        return { ...m, semCoberturaContrato: !temCobertura };
      }));
    }
    if (metodo === 'GET' && rota === '/manutencoes/contratos-abertura') {
      if (!atual.permissoes.some((p) => ['MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR'].includes(p))) return erro('Acesso restrito.', 403);
      const cadastrados = prestadoresCadastrados();
      return json(contratosCadastrados().flatMap(({ id, numero, ativo, status, vigenciaInicio, vigenciaFim, prestador, prestadorId, itens }) => {
        const empresa = prestador?.id ? prestador : cadastrados.find((p) => p.id === prestadorId);
        if (!empresa) return [];
        return [{ id, numero, ativo, status, vigenciaInicio, vigenciaFim, prestador: { id: empresa.id, nome: empresa.nome },
          itens: (itens ?? []).filter(item => permiteTriagem(item.modalidade)).map(({ valor, saldo, descontoPercentual, ...item }) => item) }];
      }).filter(contrato => !setorTriagem || contrato.itens.length));
    }
    if (metodo === 'GET' && rota === '/manutencoes/civil/modelo-placa') {
      if (atual.perfil !== 'UNIDADE' && !atual.permissoes.includes('MANUTENCAO_ESCREVER')) return erro('Acesso restrito.', 403);
      const id = atual.perfil === 'UNIDADE' ? atual.unidadeId : url.searchParams.get('unidadeId');
      if (!unidadesCadastradas.some((u) => u.id === id)) return erro('Unidade não encontrada.', 404);
      const ficha = carregarInventario('gestao-unidades', {})[id];
      return json({ vilaSaude: ficha?.dadosGestao?.vilaSaude ?? 'DESCONHECIDO' });
    }
    if (metodo === 'POST' && ['/manutencoes', '/manutencoes/civil'].includes(rota)) {
      const civil = rota.endsWith('/civil');
      if (!permiteTriagem(civil ? 'CIVIL' : 'EQUIPAMENTO')) return erroSetor();
      if (atual.perfil !== 'UNIDADE' && (atual.perfil !== 'OPERADOR' || !atual.permissoes.includes('MANUTENCAO_ESCREVER'))) return erro('Acesso restrito.', 403);
      if (civil && atual.perfil === 'UNIDADE' && preventivaAtiva(atual.unidadeId)) {
        return erro('Sua unidade está em preventiva civil. Comunique a necessidade pelo chat do chamado vinculado.', 409);
      }
      const multipart = opcoes.body instanceof FormData;
      const dados = multipart ? Object.fromEntries(opcoes.body.entries()) : JSON.parse(opcoes.body);
      if (multipart && dados.setorEsperadoId === '') dados.setorEsperadoId = null;
      const categoria = categoriasCivisAtuais.find((c) => c.id === dados.categoriaCivilId && c.ativo);
      const equipamento = bens.find((e) => e.id === dados.equipamentoId);
      if (!dados.titulo?.trim() || !dados.descricaoProblema?.trim() || (civil ? !categoria : !equipamento)) {
        return erro('Preencha os campos do chamado de demonstração.', 422);
      }
      if (!civil && (equipamento.status !== 'ATIVO' || equipamento.unidadeTemporaria)) {
        return erro('O equipamento não está disponível para abrir chamado.', 422);
      }
      if (!civil && ((dados.unidadeEsperadaId && dados.unidadeEsperadaId !== equipamento.unidade.id) ||
        (dados.setorEsperadoId !== undefined && dados.setorEsperadoId !== (equipamento.setor?.id ?? null)))) {
        return erro('A localização do equipamento mudou. Selecione o item novamente no inventário.', 409);
      }
      const fotosEnviadas = multipart ? opcoes.body.getAll('fotos').filter(f => typeof f.arrayBuffer === 'function' && f.size) : [];
      const placa = civil && categoria.nome.trim().toLowerCase() === 'confecção de placas';
      const entupimento = civil && !placa && /\bentup(?:imentos?|id[oa]s?|iu)\b/i.test(`${categoria?.nome} ${dados.descricaoProblema}`);
      if (!entupimento && !fotosEnviadas.length) return erro('Anexe pelo menos uma foto do problema.', 422);
      if (fotosEnviadas.length > 4) return erro('Envie até quatro fotos.', 422);
      for (const foto of fotosEnviadas) {
        if (foto.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(foto.type)) return erro('Envie fotos JPG, PNG ou WebP de até 5 MB.', 422);
        const b = new Uint8Array(await foto.slice(0, 12).arrayBuffer());
        const assinatura = foto.type === 'image/jpeg' ? b[0] === 255 && b[1] === 216 && b[2] === 255
          : foto.type === 'image/png' ? b.length >= 8 && [137,80,78,71,13,10,26,10].every((n,i) => b[i] === n)
          : String.fromCharCode(...b.slice(0,4)) === 'RIFF' && String.fromCharCode(...b.slice(8,12)) === 'WEBP';
        if (!assinatura) return erro('O conteúdo da foto não corresponde ao formato informado.', 422);
      }
      const unidadeChamado = atual.perfil === 'UNIDADE' ? unidadesCadastradas.find((item) => item.id === atual.unidadeId)
        : unidadesCadastradas.find((item) => item.id === dados.unidadeId) ?? equipamento?.unidade;
      if (!unidadeChamado || (equipamento && equipamento.unidade.id !== unidadeChamado.id)) return erro('Selecione um equipamento da unidade.', 422);
      if (unidadeChamado.ativo === false) return erro('Selecione uma unidade ativa.', 422);
      const setores = civil ? setoresCadastrados().filter((item) => item.unidadeId === unidadeChamado.id && item.ativo) : [];
      const idsSetores = civil ? [...new Set(opcoes.body.getAll('setorIds'))] : [];
      const escolhidos = civil ? setores.filter((item) => idsSetores.includes(item.id)) : equipamento?.setor ? [equipamento.setor] : [];
      if (civil && (idsSetores.length !== escolhidos.length || (setores.length > 0 && !escolhidos.length))) {
        return erro('Selecione um setor ativo da unidade do chamado.', 422);
      }
      const respostasCivis = civil ? JSON.parse(dados.respostas || '{}') : {};
      const respostas = (categoria?.perguntas ?? []).flatMap((pergunta) => respostasCivis[pergunta.id]
        ? [{ id: pergunta.id, perguntaTexto: pergunta.texto, resposta: respostasCivis[pergunta.id] }] : []);
      const perguntasEquipamento = catalogo.find((item) => item.id === equipamento?.tipoEquipamento.categoriaId)?.perguntasChamado ?? [];
      const respostasEquipamento = civil ? [] : multipart ? JSON.parse(dados.respostasEquipamento || '[]') : dados.respostasEquipamento ?? [];
      if (respostasEquipamento.some(({ pergunta }) => !perguntasEquipamento.includes(pergunta))) {
        return erro('Confira as perguntas da categoria do equipamento.', 422);
      }
      const contratoEscolhido = dados.contratoItemId && contratosCadastrados().find((c) => c.itens.some((i) => i.id === dados.contratoItemId));
      const itemEscolhido = contratoEscolhido && contratoEscolhido.itens.find((i) => i.id === dados.contratoItemId);
      if (dados.contratoItemId && (atual.perfil !== 'OPERADOR' || !itemEscolhido || contratoEscolhido.ativo === false ||
          contratoEscolhido.status === 'EXPIRADO' || itemEscolhido.categoriaManual || itemEscolhido.corretiva === false ||
          (itemEscolhido.modalidade && (civil ? itemEscolhido.modalidade !== 'CIVIL' || itemEscolhido.categoriaCivilId !== categoria.id
            : itemEscolhido.modalidade !== 'EQUIPAMENTO' || itemEscolhido.categoriaEquipamentoId !== equipamento.tipoEquipamento.categoriaId ||
              Boolean(itemEscolhido.tipoEquipamentoId && itemEscolhido.tipoEquipamentoId !== equipamento.tipoEquipamento.id))))) {
        return erro('Selecione um item de contrato elegível.', 422);
      }
      if (civil && dados.prioridadeCivil && (atual.perfil !== 'OPERADOR' || !['BAIXA', 'MEDIA', 'CRITICA'].includes(dados.prioridadeCivil))) {
        return erro('Selecione uma prioridade Civil válida.', 422);
      }
      const vistoriaInterna = civil && dados.vistoriaInterna === 'true';
      if (vistoriaInterna && (atual.perfil !== 'OPERADOR' || dados.contratoItemId || dados.prioridadeCivil)) {
        return erro('A vistoria do setor de manutenção segue pela agenda interna.', 422);
      }
      let arteUrl;
      const adequacaoPlaca = placa && dados.adequacaoPlaca ? JSON.parse(dados.adequacaoPlaca) : null;
      if (placa && (!adequacaoPlaca || !['SIM', 'NAO', 'NAO_SEI'].includes(adequacaoPlaca.mudouLayout) ||
        !['SIM', 'NAO', 'NAO_SEI'].includes(adequacaoPlaca.placaAntiga))) return erro('Informe se houve mudança de layout e se a placa está desatualizada.', 422);
      if (adequacaoPlaca?.nomeSolicitado && escolhidos.length !== 1) return erro('Selecione um único setor para solicitar novo nome.', 422);
      const arte = civil && opcoes.body.get('artePlaca');
      if (arte) {
        const extensao = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[arte.type];
        if (!extensao || arte.size > 5 * 1024 * 1024) return erro('Envie a arte em PDF ou imagem de até 5 MB.', 422);
        arteUrl = '/uploads/solicitacoes/arte-' + crypto.randomUUID() + '.' + extensao;
        try { await pbaLocal(arteUrl, arte); }
        catch { return erro('Não foi possível armazenar a arte neste navegador.', 422); }
      }
      const caminhosFotos = [];
      for (const foto of fotosEnviadas) {
        const extensao = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' }[foto.type];
        const caminho = '/uploads/solicitacoes/foto-' + crypto.randomUUID() + '.' + extensao;
        try { await pbaLocal(caminho, foto); caminhosFotos.push(caminho); }
        catch { return erro('Não foi possível guardar a foto neste navegador.', 422); }
      }
      const chamados = carregar();
      const chamado = {
        ...campos, unidade: unidadeChamado, id: crypto.randomUUID(), numero: Math.max(0, ...chamados.map((m) => m.numero)) + 1,
        tipo: civil ? 'CIVIL' : 'EQUIPAMENTO', status: vistoriaInterna ? 'AGUARDANDO_VISTORIA' : 'PENDENTE_APROVACAO', titulo: dados.titulo.trim(),
        ...(vistoriaInterna && { vistoriaResponsavel: 'Setor de Manutenção' }),
        descricaoProblema: [dados.descricaoProblema, ...respostasEquipamento.map(({ pergunta, resposta }) => `${pergunta} — ${resposta}`)].join('\n\n'),
        respostas,
        ...(adequacaoPlaca && { adequacaoPlaca }),
        ...(itemEscolhido && { contratoItem: itemEscolhido }),
        ...(civil && dados.prioridadeCivil && { prioridadeCivil: dados.prioridadeCivil }),
        ...((arteUrl || caminhosFotos.length) && { fotos: [...caminhosFotos, ...(arteUrl ? [arteUrl] : [])] }),
        solicitante: { id: atual.id, nome: atual.nome, perfil: atual.perfil }, solicitanteRegistro:registroSolicitanteDaSessao(atual, unidadeChamado),
        localAfetado: escolhidos.length ? escolhidos.map((item) => item.nome).join(', ') : dados.localAfetado,
        setores: escolhidos.map((setor) => ({ setor })),
        categoriaCivil: categoria ?? null, categoriaCivilId: categoria?.id ?? null,
        equipamento: equipamento ?? null, criadoEm: new Date().toISOString(),
      };
      salvar([...chamados, chamado]);
      return json(chamado, 201);
    }

    const detalhe = rota.match(/^\/manutencoes\/([^/]+)(?:\/(.+))?$/);
    if (detalhe) {
      const [, id, acao] = detalhe;
      const registro = carregar().find((m) => m.id === id);
      if (registro && !permiteTriagem(registro.tipo)) return erroSetor();
      const chamado = registro && veManutencao(registro) ? registro : null;
      const os = chamado?.ordemServico;

      if (metodo === 'GET' && acao?.startsWith('documentos/') && acao.endsWith('/arquivo')) {
        const documento = os?.documentos.find((item) => item.arquivo === '/manutencoes/' + id + '/' + acao);
        if (documento?.id === ordemFicticiaAnexada) return requisicaoOriginal('/os-simulada.pdf');
        const arquivo = documento && await pbaLocal('os-' + documento.id).catch(() => null);
        return arquivo ? new Response(arquivo, { headers: { 'Content-Type': 'application/pdf' } }) : erro('Documento não encontrado.', 404);
      }
      if (metodo === 'POST' && acao === 'conferir-os') {
        if (!chamado) return erro('Chamado não encontrado.', 404);
        if (!(atual.perfil === 'UNIDADE' || atual.perfil === 'OPERADOR' && atual.permissoes.includes('MANUTENCAO_CONSULTAR'))) return erro('Acesso restrito.', 403);
        const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
        if (!os || chamado.tipo !== 'CIVIL' || dados.ordemServicoId !== os.id) return erro('Esta OS não pertence ao chamado.', 422);
        const observacao = typeof dados.observacao === 'string' ? dados.observacao.trim() : '';
        if (typeof dados.concorda !== 'boolean' || observacao.length > 2000 || (!dados.concorda && observacao.length < 3)) return erro('Selecione a resposta e explique a discordância.', 422);
        const codigo = 'OS-' + String(os.numero).padStart(4, '0');
        const mensagem = (dados.concorda
          ? `Eu, ${atual.nome}, conectado ao sistema, confirmo que o serviço foi executado, revisei o serviço e a ${codigo} e concordo com a execução.`
          : `Eu, ${atual.nome}, conectado ao sistema, revisei o serviço e a ${codigo} e NÃO concordo com a execução.`) + (observacao ? ` Observação: ${observacao}` : '');
        const criadoEm = new Date().toISOString();
        const evento = { id: crypto.randomUUID(), acao: 'CONFERIR_EXECUCAO_OS', usuario: atual.nome, criadoEm, textoConfirmacao: mensagem };
        const mensagemChat = { id: evento.id, texto: mensagem, criadoEm, autor: { id: atual.id, nome: atual.nome, perfil: atual.perfil } };
        // Uma única gravação guarda a declaração; conversa e histórico a consultam daqui.
        atualizarChamado(id, { conferenciasOS: [...(chamado.conferenciasOS ?? []), { ...evento, mensagemChat }] });
        return json({ mensagem });
      }
      if (metodo === 'POST' && acao === 'confirmar-retorno' && atual.perfil === 'UNIDADE' &&
        chamado?.tipo === 'CIVIL' && chamado.status === 'AGUARDANDO_RETORNO') {
        return json(atualizarChamado(id, { confirmadoUnidade: true, status: 'AGUARDANDO_MEDICAO' }));
      }
      if (atual.perfil === 'TERCEIRIZADA' && doPrestador(chamado) && metodo !== 'GET') {
        const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
        const emExecucao = chamado.status === 'EM_EXECUCAO' && chamado.tipo === 'CIVIL' && os;
        const linhas = chamado.linhasRelatorio ?? [];
        if (acao === 'gerar-os' && metodo === 'POST') {
          if (chamado.tipo !== 'CIVIL' || !['AGUARDANDO_EXECUCAO', 'EM_EXECUCAO'].includes(chamado.status) || os) return erro('A OS já existe ou o chamado não está pronto.', 409);
          if (dados.equipe?.trim().length < 2 || !dados.dataPrevista || dados.escopo?.trim().length < 3 || !dados.equipe || !dados.escopo) {
            return erro('Informe equipe, data e escopo da OS.', 422);
          }
          const anotacaoEquipe = typeof dados.anotacaoEquipe === 'string' ? dados.anotacaoEquipe.trim() : '';
          if (anotacaoEquipe.length > 1000) return erro('A anotação pode ter até 1.000 caracteres.', 422);
          const numero = Math.max(0, ...carregar().map((m) => m.ordemServico?.numero ?? 0)) + 1;
          return json(chamadoParaPerfil(atualizarChamado(id, { status: 'EM_EXECUCAO', ordemServico: {
            id: crypto.randomUUID(), numero, equipe: dados.equipe, dataPrevista: dados.dataPrevista,
            escopo: dados.escopo, anotacaoEquipe: anotacaoEquipe || null, geradaEm: new Date().toISOString(), documentos: [],
          } })));
        }
        if (acao === 'preparar-os' && metodo === 'POST') {
          if (!emExecucao || os.executadaEm || os.documentos?.length) return erro('A identificação só pode ser ajustada antes da execução e dos documentos.', 422);
          if (typeof dados.equipe !== 'string' || dados.equipe.trim().length < 2 || dados.equipe.length > 200 ||
            typeof dados.anotacaoEquipe !== 'string' || dados.anotacaoEquipe.length > 1000) return erro('Confira a identificação e a observação.', 422);
          return json(chamadoParaPerfil(atualizarChamado(id, { ordemServico: { ...os, equipe: dados.equipe.trim(), anotacaoEquipe: dados.anotacaoEquipe.trim() || null } })));
        }
        if (acao === 'relatorio' && metodo === 'POST') {
          if (!emExecucao) return erro('Gere a OS antes de registrar itens executados.', 409);
          const tabela = tabelasDoContrato(chamado.contrato.id).find((cadastro) => arquivosSinapi[cadastro.id]
            ? typeof dados.itemSinapiId === 'string' && dados.itemSinapiId.startsWith(cadastro.id + '-')
            : cadastro.itens?.some((i) => i.id === dados.itemSinapiId));
          let item;
          try {
            item = (await itensDaTabela(tabela)).find((i) => i.id === dados.itemSinapiId) ?? itensTeste.find((i) => i.id === dados.itemSinapiId);
          } catch (falha) { return falha.regraContrato ? erro(falha.message,422) : erro('Não foi possível carregar os itens da tabela.', 503); }
          if (arquivosSinapi[tabela?.id]) {
            const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
            if (!tabela.ativo || hoje < tabela.dataBase.slice(0, 10) || hoje > tabela.validaAte.slice(0, 10)) return erro('A referência SINAPI não está vigente.', 422);
          }
          if (!item || !Number.isFinite(dados.quantidade) || dados.quantidade <= 0) return erro('Informe um item e uma quantidade válida.', 422);
          const desconto = Number(tabela?.descontoPercentual ?? chamado.contratoItem?.descontoPercentual ?? 0);
          const bdi = Number(tabela?.bdiPercentual ?? 0);
          const precoBase = Number(item.preco);
          const descontado = Math.round(precoBase * (1 - desconto / 100) * 100) / 100;
          const valorUnitario = Math.round(descontado * (1 + bdi / 100) * 100) / 100;
          const linha = { id: crypto.randomUUID(), tipo: item.tipo, descricao: item.descricao, unidadeMedida: item.unidadeMedida ?? item.unidade,
            quantidade: String(dados.quantidade), precoSinapi: precoBase, valorUnitario, descontoPercentual: desconto, bdiPercentual: bdi,
            origemPreco: tabela?.origem ?? item.origemPreco, codigoSinapi: item.codigo, criadoEm: new Date().toISOString() };
          atualizarChamado(id, { linhasRelatorio: [...linhas, linha] });
          return json({ id: linha.id, codigoSinapi: linha.codigoSinapi, descricao: linha.descricao, quantidade: linha.quantidade }, 201);
        }
        if (metodo === 'DELETE' && acao?.startsWith('relatorio/')) {
          if (!emExecucao) return erro('A OS não está em execução.', 409);
          atualizarChamado(id, { linhasRelatorio: linhas.filter((item) => item.id !== acao.split('/')[1]) });
          return new Response(null, { status: 204 });
        }
        if (acao === 'registrar-retorno' && metodo === 'POST') {
          if (!emExecucao) return erro('Gere a OS antes de marcar como executado.', 409);
          if (!(Date.parse(dados.saidaEm) > Date.parse(dados.entradaEm)) || !['TOTAL', 'PARCIAL'].includes(dados.resultado) ||
            (dados.observacao?.trim().length ?? 0) < 3) return erro('Informe entrada, saída e o resultado do atendimento.', 422);
          return json(chamadoParaPerfil(atualizarChamado(id, { status: 'EXECUTADO', ordemServico: { ...os, entradaEm: dados.entradaEm, saidaEm: dados.saidaEm,
            resultado: dados.resultado, observacaoExecucao: dados.observacao, executadaEm: new Date().toISOString() } })));
        }
        if (acao === 'documentos' && metodo === 'POST') {
          const tipo = opcoes.body?.get('tipo');
          const relatorio = tipo === 'RELATORIO';
          const aposExecucao = ['AGUARDANDO_RETORNO', 'AGUARDANDO_MEDICAO'].includes(chamado.status);
          const podeCompletarOS = tipo === 'OS_ASSINADA' && aposExecucao && Boolean(os?.executadaEm);
          if (!os || (chamado.status !== 'EXECUTADO' && !(relatorio && aposExecucao) && !podeCompletarOS)) {
            return erro('Registre a execução antes de anexar documentos.', 409);
          }
          if (relatorio && !os.documentos.some((doc) => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm)) {
            return erro('Anexe a OS assinada antes de enviar a medição.', 422);
          }
          if (os.documentos.some((item) => item.tipo === tipo && !item.recusadoEm)) return erro('Este documento já foi enviado.', 409);
          const arquivo = opcoes.body?.get('arquivo');
          if (!['OS_ASSINADA', 'RELATORIO'].includes(tipo) || !arquivo || arquivo.size > 2 * 1024 * 1024 ||
            !arquivo.text || !(await arquivo.slice(0, 5).text()).startsWith('%PDF-')) return erro('Anexe o documento assinado em PDF de até 2 MB.', 422);
          const documentoId = crypto.randomUUID();
          try { await pbaLocal('os-' + documentoId, arquivo); }
          catch { return erro('Não foi possível guardar o PDF neste navegador.', 422); }
          const documento = { id: documentoId, tipo, enviadoEm: new Date().toISOString(),
            arquivo: `/manutencoes/${id}/documentos/${documentoId}/arquivo`, recusadoEm: null, motivoRecusa: null };
          const total = linhas.reduce((soma, linha) => soma + Number(linha.quantidade) * Number(linha.valorUnitario), 0);
          atualizarChamado(id, { ...(!relatorio && chamado.status === 'EXECUTADO' ? { status: 'AGUARDANDO_RETORNO', custoFinal: total.toFixed(2) } : {}),
            ordemServico: { ...os, documentos: [...os.documentos, documento] } });
          return json(documento, 201);
        }
        if (acao === 'orcamento' && metodo === 'POST' && chamado.tipo === 'EQUIPAMENTO') {
          if (chamado.status !== 'AGUARDANDO_ORCAMENTO' || !Number.isFinite(dados.valor) || dados.valor <= 0) {
            return erro('Confira a situação do chamado e o valor do orçamento.', 422);
          }
          return json(atualizarChamado(id, { status: 'ORCAMENTO_REGISTRADO', orcamentoValor: dados.valor.toFixed(2), orcamentoDescricao: dados.descricao ?? null }));
        }
        if (acao === 'solicitar-reencaminhamento' && metodo === 'POST') {
          if (!['AGUARDANDO_EXECUCAO', 'EM_EXECUCAO', 'AGUARDANDO_ORCAMENTO'].includes(chamado.status)) return erro('O chamado não pode ser reencaminhado nesta etapa.', 409);
          if ((dados.motivo?.trim().length ?? 0) < 10) return erro('Explique por que o chamado precisa ser reencaminhado.', 422);
          return json(chamadoParaPerfil(atualizarChamado(id, { status: 'REENCAMINHAMENTO_SOLICITADO', motivoReencaminhamento: dados.motivo.trim() })));
        }
      }
    }
    if (detalhe && ['POST', 'PATCH'].includes(metodo) && atual.perfil === 'OPERADOR') {
      const [, id, acao] = detalhe;
      const chamado = carregar().find((m) => m.id === id);
      if (!chamado) return erro('Chamado não encontrado.', 404);
      const dados = typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : {};
      if (['validar-orcamento', 'aprovar-cotacao', 'rejeitar-cotacoes'].includes(acao) &&
        (!atual.permissoes.includes('ORCAMENTOS_EDITAR') || !permiteTriagem(chamado.tipo))) return erro('Acesso restrito.', 403);
      if (acao === 'validar-orcamento' && metodo === 'POST' && chamado.tipo === 'EQUIPAMENTO' && chamado.status === 'ORCAMENTO_REGISTRADO') {
        const aprovado = opcoes.body instanceof FormData ? opcoes.body.get('aprovado') === 'true' : dados.aprovado === true || dados.aprovado === 'true';
        return json(atualizarChamado(id, { status: aprovado ? 'AGUARDANDO_EXECUCAO' : 'AGUARDANDO_ORCAMENTO' }));
      }
      if (acao === 'conferencia-medicao/certificacao' && metodo === 'PATCH') {
        if (!['MANUTENCAO_MEDICAO_CONFERIR','MANUTENCAO_FISCALIZAR'].some(p => atual.permissoes.includes(p))) return erro('Acesso restrito.', 403);
        const registro = carregarInventario('medicoes-prestador-demo-20261207-' + chamado.contrato?.prestadorId, []).find(r => vinculaMedicao(r, id));
        if (!chamado.conferidoMedicaoEm || !registro || dados.medicaoId !== registro.id) return erro('Certifique a medição vigente após a conferência.', 409);
        const total = Math.round(Number(chamado.valorMedicaoAprovado ?? chamado.custoFinal) * 100);
        const { tipoDocumentoFiscal, documentoFiscal, dataEmissao, referenciaSei, empenhos } = dados;
        const textoValido = valor => typeof valor === 'string' && valor.trim().length > 0 && valor.length <= 160;
        if (![tipoDocumentoFiscal, documentoFiscal, referenciaSei].every(textoValido) || !/^\d{4}-\d{2}-\d{2}$/.test(dataEmissao) ||
            !Array.isArray(empenhos) || !empenhos.length || empenhos.length > 50 ||
            !empenhos.every(e => [e.notaEmpenho, e.dotacao, e.fonte].every(textoValido) && Number.isInteger(e.centavos) && e.centavos > 0) ||
            empenhos.reduce((soma, e) => soma + e.centavos, 0) !== total) return erro('Confira os dados fiscais e o total do rateio.', 422);
        atualizarChamado(id, { certificacaoMedicao: { tipoDocumentoFiscal, documentoFiscal, dataEmissao, referenciaSei, empenhos } });
        return new Response(null, { status: 204 });
      }
      if (['autorizar-medicao', 'conferencia-medicao/confirmar-equipamento'].includes(acao) && metodo === 'POST') {
        if (!atual.permissoes.includes('MANUTENCAO_CONSULTAR') ||
            !['MANUTENCAO_MEDICAO_CONFERIR','MANUTENCAO_FISCALIZAR'].some(p => atual.permissoes.includes(p))) return erro('Acesso restrito.', 403);
        const civil = acao === 'autorizar-medicao';
        if ((chamado.tipo === 'CIVIL') !== civil) return erro('Use a conferência da modalidade do chamado.', 422);
        if (chamado.conferidoMedicaoEm) return json({ conferidoMedicaoEm: chamado.conferidoMedicaoEm });
        const registro = carregarInventario('medicoes-prestador-demo-20261207-' + chamado.contrato?.prestadorId, []).find(r => vinculaMedicao(r, id));
        const os = chamado.ordemServico;
        const assinatura = os?.documentos?.find(doc => doc.tipo === 'OS_ASSINADA' && !doc.recusadoEm);
        if (!registro || registro.id !== dados.medicaoId || !assinatura || !os.relatorioExecucao?.trim() ||
            dados.revisaoDocumentos !== assinatura.id + ':' + os.relatorioExecucao ||
            !['AGUARDANDO_MEDICAO','CONCLUIDA'].includes(chamado.status)) return erro('Confira a medição emitida, a OS assinada e o relatório de execução.', 409);
        const linhas = registro.documento.chamados.find(c => c.id === id)?.linhas ?? [];
        const total = linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0);
        const custo = chamado.custoFinal == null ? null : Math.round(Number(chamado.custoFinal) * 100);
        if (custo !== total && !dados.justificativa?.trim()) return erro('Justifique a divergência entre o custo e a medição.', 422);
        const agora = new Date().toISOString();
        return json(atualizarChamado(id, { status: 'CONCLUIDA', confirmadoGestor: true, dataConclusao: agora,
          conferidoMedicaoEm: agora, valorMedicaoAprovado: (total / 100).toFixed(2) }));
      }
      const fluxos = {
        'aprovar': ['PENDENTE_APROVACAO', chamado.tipo === 'CIVIL' ? 'AGUARDANDO_EXECUCAO' : 'AGUARDANDO_ORCAMENTO', { contrato: contratoDemo }],
        'solicitar-avaliacao': ['PENDENTE_APROVACAO', 'AGUARDANDO_AVALIACAO_TECNICA', {}],
        'marcar-vistoria': ['AGUARDANDO_AVALIACAO_TECNICA', 'AGUARDANDO_VISTORIA', { vistoriaAgendadaEm: null, vistoriaResponsavel: null }],
        'registrar-vistoria': ['AGUARDANDO_VISTORIA', 'AGUARDANDO_AVALIACAO_TECNICA', { parecerVistoria: dados.parecer }],
        'devolver-avaliado': ['AGUARDANDO_AVALIACAO_TECNICA', 'AVALIADO', { parecerTecnico: dados.parecer }],
        'solicitar-informacoes': ['AGUARDANDO_AVALIACAO_TECNICA', 'PENDENTE_APROVACAO', { informacoesSolicitadas: dados.motivo }],
        'encerrar': ['AGUARDANDO_AVALIACAO_TECNICA', 'ENCERRADA', { tipoEncerramento: dados.tipo, motivoEncerramento: dados.motivo }],
        'encaminhar-avaliado': ['AVALIADO', chamado.tipo === 'CIVIL' ? 'AGUARDANDO_EXECUCAO' : 'AGUARDANDO_ORCAMENTO', { contrato: contratoDemo }],
        'solicitar-orcamento': ['AGUARDANDO_AVALIACAO_TECNICA', 'AGUARDANDO_ORCAMENTO', { contrato: contratoDemo, instrucoesOrcamento: dados.instrucoes, rodadaOrcamento: 1 }],
        'dispensar-orcamento': ['AGUARDANDO_AVALIACAO_TECNICA', 'AGUARDANDO_EXECUCAO', { contrato: contratoDemo, dispensaOrcamentoMotivo: dados.justificativa }],
        'concluir-avaliacao': ['AGUARDANDO_AVALIACAO_TECNICA', chamado.tipo === 'CIVIL' ? 'AGUARDANDO_EXECUCAO' : 'AGUARDANDO_ORCAMENTO', { contrato: contratoDemo, parecerTecnico: dados.parecer }],
      };
      if (acao === 'avaliacao' && metodo === 'PATCH') {
        if (chamado.status !== 'AGUARDANDO_AVALIACAO_TECNICA') return erro('O chamado não está em avaliação.', 409);
        const alteracao = { ...dados };
        if (dados.contratoItemId) alteracao.contratoItem = contratoDemo.itens.find((i) => i.id === dados.contratoItemId);
        if (dados.categoriaCivilId) alteracao.categoriaCivil = categoriasCivisAtuais.find((c) => c.id === dados.categoriaCivilId);
        if (dados.unidadeId) alteracao.unidade = unidadesCadastradas.find((u) => u.id === dados.unidadeId) ?? chamado.unidade;
        if (dados.equipamentoId) alteracao.equipamento = bens.find((e) => e.id === dados.equipamentoId) ?? chamado.equipamento;
        return json(atualizarChamado(id, alteracao));
      }
      if (metodo === 'POST' && Object.hasOwn(fluxos, acao)) {
        const permissao = ['solicitar-avaliacao', 'encaminhar-avaliado', 'aprovar'].includes(acao) ? 'MANUTENCAO_TRIAR' : 'MANUTENCAO_AVALIAR';
        if (!atual.permissoes.includes(permissao)) return erro('O perfil não possui permissão para esta operação.', 403);
        let [de, para, alteracao] = fluxos[acao];
        if (chamado.status !== de) return erro('O chamado já mudou de situação.', 409);
        if (alteracao.contrato || (acao === 'solicitar-avaliacao' && dados.contratoItemId)) {
          const contratoItemId = dados.contratoItemId ?? chamado.contratoItem?.id;
          const contratoSelecionado = contratosCadastrados().find((c) => c.itens.some((item) => item.id === contratoItemId));
          alteracao.contratoItem = contratoSelecionado?.itens.find((item) => item.id === contratoItemId);
          if (acao !== 'solicitar-avaliacao' && contratoSelecionado) alteracao.contrato = contratoSelecionado;
          if (acao === 'aprovar' && (alteracao.contratoItem?.servico.exigeAvaliacaoTecnica ||
              (chamado.tipo === 'CIVIL' && alteracao.contratoItem?.servico.exigeOrcamentoPrevio))) {
            para = 'AGUARDANDO_AVALIACAO_TECNICA';
            delete alteracao.contrato;
          }
          if (!alteracao.contratoItem) return erro('Selecione o item do contrato.', 422);
        }
        if (chamado.tipo === 'CIVIL' && dados.prioridadeCivil) {
          if (!['BAIXA', 'MEDIA', 'CRITICA'].includes(dados.prioridadeCivil)) return erro('Selecione uma prioridade Civil.', 422);
          alteracao.prioridadeCivil = dados.prioridadeCivil;
        }
        if (chamado.tipo === 'CIVIL' && ['AGUARDANDO_EXECUCAO', 'AGUARDANDO_ORCAMENTO'].includes(para) && !chamado.slaCivilIniciadoEm) {
          const prioridade = dados.prioridadeCivil ?? chamado.prioridadeCivil;
          if (!['BAIXA', 'MEDIA', 'CRITICA'].includes(prioridade)) return erro('Selecione uma prioridade Civil.', 422);
          alteracao.prioridadeCivil = prioridade;
          if (para === 'AGUARDANDO_EXECUCAO') {
            const inicio = new Date();
            alteracao.slaCivilIniciadoEm = inicio.toISOString();
            alteracao.slaCivilVenceEm = prioridade === 'BAIXA' ? null : new Date(inicio.getTime() + (prioridade === 'CRITICA' ? 2 : 48) * 3600000).toISOString();
          }
        }
        return json(atualizarChamado(id, { ...alteracao, status: para }));
      }
    }
    if (metodo === 'GET' && detalhe) {
      const [ , id, secao] = detalhe;
      const chamado = carregar().find((m) => m.id === id && veManutencao(m));
      if (!chamado) return erro('Chamado não encontrado.', 404);
      if (!secao) return json(chamadoParaPerfil(chamado));
      if (secao === 'historico') {
        const autorizadas = ['MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR', 'MANUTENCAO_FISCALIZAR', 'CONFIGURACOES_GERENCIAR'];
        const abertura = { id: 'abertura', acao: chamado.tipo === 'CIVIL' ? 'ABRIR_MANUTENCAO_CIVIL' : 'ABRIR_MANUTENCAO',
          criadoEm: chamado.criadoEm, usuario: chamado.solicitante?.nome ?? null };
        const podeVer = atual.perfil === 'OPERADOR' && atual.permissoes.includes('MANUTENCAO_CONSULTAR')
          && autorizadas.some((permissao) => atual.permissoes.includes(permissao));
        const notas = podeVer ? carregarInventario('anotacoes-tecnicas', {})[id] ?? [] : [];
        const preventivas = carregarInventario('programacoes', []).filter((p) => p.chamadoPreventiva?.id === id && p.iniciadaEm);
        const eventosPreventiva = preventivas.map((p) => ({ id: 'preventiva-' + p.id, acao: 'ATIVAR_PREVENTIVA_CIVIL', criadoEm: p.iniciadaEm }));
        const mensagensPreventiva = (carregarInventario('mensagens', {})[id] ?? []).filter((m) =>
          m.autor.perfil === 'UNIDADE' && preventivas.some((p) => m.criadoEm >= p.iniciadaEm && (!p.concluidaEm || m.criadoEm <= p.concluidaEm)))
          .map((m) => ({ id: 'mensagem-' + m.id, acao: 'MENSAGEM_UNIDADE_PREVENTIVA', criadoEm: m.criadoEm, usuario: m.autor.nome }));
        return json([abertura, ...(chamado.conferenciasOS ?? []), ...eventosPreventiva, ...mensagensPreventiva, ...notas.filter((nota) => nota.compartilhada && nota.arquivadaEm)
          .sort((a, b) => a.arquivadaEm.localeCompare(b.arquivadaEm))
          .map((nota) => ({ id: 'anotacao-' + nota.id, acao: 'ANOTACAO_TECNICA_ARQUIVADA',
            criadoEm: nota.arquivadaEm, usuario: nota.autor.nome, textoAnotacao: nota.texto }))]);
      }
      if (secao === 'historico-triagem') {
        return historicoRelacionados({ tipo: chamado.tipo, unidadeId: chamado.unidade.id, categoria: categoriaDe(chamado), excluir: id });
      }
      if (secao === 'similares') {
        return json(carregar().filter((m) => veManutencao(m) && abertos(m) && m.id !== id && m.categoriaCivilId === chamado.categoriaCivilId));
      }
      return json([]);
    }
    return erro('Esta ação está indisponível na prévia.', 404);
  };

  document.addEventListener('DOMContentLoaded', () => {
    const painel = document.createElement('details');
    if (!emSimulacaoMedicoes() && location.pathname !== '/monitoramento') {
      try { painel.open = localStorage.getItem('sgp-aviso-demo-recolhido') !== 'sim'; } catch { painel.open = true; }
    }
    painel.addEventListener('toggle',()=>{try {localStorage.setItem('sgp-aviso-demo-recolhido',painel.open?'nao':'sim')} catch { /* Preferência não disponível neste navegador. */ }});
    painel.className = 'sgp-previa';
    painel.innerHTML = '<summary title="Mostrar ou ocultar os dados da demonstração">Demonstração · dados fictícios</summary><span>Operador <code>demo@exemplo.org</code> · Unidade <code>unidade@exemplo.org</code> · Prestador <code>prestador@exemplo.org</code></span><span>Galpão CIAD/Branet <code>galpao-ciad@exemplo.org</code> · Galpão Guanabara <code>galpao-guanabara@exemplo.org</code></span><span>Triagem <code>triagem-patrimonio@example.invalid</code> · <code>triagem-civil@example.invalid</code> · <code>triagem-equipamentos@example.invalid</code></span><span>Prestadores <code>prestador-civil@example.invalid</code> · <code>prestador-equipamentos@example.invalid</code></span><span>Gestão Geral <code>gestao-geral@example.invalid</code> · Gerente de Manutenção <code>gestor-manutencao@example.invalid</code></span><span>Administrativo Geral <code>administrativo@example.invalid</code></span><span>Administração por Setor <code>administrativo-patrimonio@example.invalid</code> · <code>administrativo-civil@example.invalid</code> · <code>administrativo-equipamentos@example.invalid</code></span><span>Senha <code>triagem-demonstracao</code></span><span><a href="/gestao-medicoes/civil?simulacao=medicoes">Simular Medições de Civil</a> · <a href="/gestao-medicoes/equipamentos?simulacao=medicoes">Simular Medições de Equipamentos</a></span><span><a href="/atualizacoes.html">Acompanhamento das entregas</a></span>';
    document.body.prepend(painel);
  });
})();
