(() => {
  const setores = ['CIVIL', 'EQUIPAMENTO', 'PATRIMONIO'];
  const gerir = 'GOVERNANCA_GERIR';
  const atestar = 'GOVERNANCA_ATESTAR';
  const validar = 'GOVERNANCA_VALIDAR';
  const autorizar = 'GOVERNANCA_AUTORIZAR';
  const regras = {
    DIAGNOSTICO: ['ATESTAR', 'ATESTAR', atestar], ATESTAR: ['ATESTAR', 'VALIDAR', atestar],
    VALIDAR: ['VALIDAR', 'AUTORIZAR', validar], AUTORIZAR: ['AUTORIZAR', 'EXECUTAR', autorizar],
    EXECUTAR: ['EXECUTAR', 'VERIFICAR', gerir], VERIFICAR: ['VERIFICAR', 'PADRONIZAR', gerir],
    PADRONIZAR: ['PADRONIZAR', 'CONCLUIDO', gerir], REABRIR: ['EXECUTAR', 'ATESTAR', gerir],
  };
  const acoesFormais = ['ATESTAR', 'VALIDAR', 'AUTORIZAR'];
  const escopo = {
    GESTOR_MANUTENCAO: setores.slice(0, 2), TECNICO: setores.slice(0, 2),
    GESTOR_PATRIMONIO: ['PATRIMONIO'], TRIAGEM_PATRIMONIO: ['PATRIMONIO'], ADMINISTRATIVO_PATRIMONIO: ['PATRIMONIO'],
    TRIAGEM_CIVIL: ['CIVIL'], ADMINISTRATIVO_CIVIL: ['CIVIL'],
    TRIAGEM_EQUIPAMENTOS: ['EQUIPAMENTO'], ADMINISTRATIVO_EQUIPAMENTOS: ['EQUIPAMENTO'],
  };
  const possui = (conta, p) => conta.perfil === 'OPERADOR' && conta.permissoes.includes(p);
  const resumir = ({ eventos: _eventos, ...caso }) => caso;
  const evento = (acao, ator, texto, ordem, rodada = 1, criadoEm = new Date().toISOString()) =>
    ({ id: 'pdca-evento-' + ordem, ordem, rodada, acao, atorId: ator.id, atorNome: ator.nome, texto, criadoEm });
  const codigo = (prefixo, numero) => prefixo + '-' + String(numero).padStart(4, '0');

  function registros(chamados, solicitacoes, bens) {
    return [
      ...chamados.map(m => ({ setor: m.tipo, tipo: 'OS', alvoId: m.id, referencia: codigo('MAN', m.numero),
        unidadeNome: m.unidade?.nome, titulo: m.titulo || m.descricaoProblema,
        encerrado: !!m.ordemServico || ['NEGADA', 'ENCERRADA', 'BAIXADO', 'CONCLUIDA'].includes(m.status) })),
      ...solicitacoes.filter(s => ['AMPLIACAO', 'SUBSTITUICAO', 'EMPRESTIMO', 'CESSAO_USO', 'RECOLHA'].includes(s.tipo))
        .map(s => ({ setor: 'PATRIMONIO', tipo: ['AMPLIACAO', 'SUBSTITUICAO'].includes(s.tipo) ? 'COMPRA' : 'MOVIMENTACAO',
          alvoId: s.id, referencia: codigo('SOL', s.numero), unidadeNome: s.unidadeOrigem?.nome, titulo: s.titulo || s.justificativa,
          encerrado: ['NEGADA', 'CONCLUIDA', 'CANCELADA'].includes(s.status) })),
      ...bens.map(b => ({ setor: 'PATRIMONIO', tipo: 'BAIXA', alvoId: b.id, referencia: b.tombamento,
        unidadeNome: b.unidade?.nome, titulo: b.descricao, encerrado: b.status === 'BAIXADO' })),
    ].filter(r => r.unidadeNome && r.titulo && r.referencia);
  }

  function exemplos(alvos) {
    const unidades = ['UBSF Jardim Âmbar', 'UBSF Vila do Ipê', 'UPA Horizonte de Papel'];
    const etapas = ['ATESTAR', 'VALIDAR', 'AUTORIZAR', 'EXECUTAR', 'VERIFICAR', 'PADRONIZAR', 'CONCLUIDO'];
    const equipe = [
      { id: 'pdca-gestor-exemplo', nome: 'Coordenação · Exemplo' },
      { id: 'pdca-tecnico-exemplo', nome: 'Equipe Técnica · Exemplo' },
      { id: 'pdca-administrativo-exemplo', nome: 'Administrativo · Exemplo' },
    ];
    const historico = [
      ['ABRIR', equipe[0], 'Definir e acompanhar a disponibilidade após a intervenção.'],
      ['ATESTAR', equipe[1], 'Problema conferido em vistoria e registrado no chamado de demonstração.'],
      ['VALIDAR', equipe[2], 'Referência e condições conferidas para o cenário fictício.'],
      ['AUTORIZAR', equipe[0], 'Intervenção autorizada conforme as condições registradas.'],
      ['EXECUTAR', equipe[1], 'Execução registrada no cenário de demonstração.'],
      ['VERIFICAR', equipe[1], 'Resultado acompanhado durante o mês da intervenção.'],
      ['PADRONIZAR', equipe[0], 'Orientação incorporada ao procedimento do cenário de demonstração.'],
    ];
    return setores.flatMap(setor => etapas.map((etapa, i) => {
      const { encerrado: _encerrado, ...alvo } = alvos.filter(c => c.setor === setor)[0] ?? {};
      const criadoEm = '2026-' + (i < 2 ? '10' : i < 5 ? '11' : '12') + '-04T12:00:00.000Z';
      return { ...alvo, setor, id: 'pdca-exemplo-' + setor + '-' + i,
        referencia: 'PDCA-DEMO-' + (i + 1), unidadeNome: unidades[i % unidades.length],
        titulo: [
          'Diagnóstico em andamento', 'Conferência do orçamento', 'Decisão da gerência',
          'Intervenção autorizada', 'Medição do resultado', 'Revisão do procedimento', 'Plano concluído',
        ][i],
        plano: 'Definir e acompanhar a disponibilidade após a intervenção.', indicador: 'Dias de indisponibilidade por mês',
        meta: 'Até dois dias de indisponibilidade', prazo: '2026-12-22T00:00:00.000Z', etapa,
        rodada: 1, revisao: i + 1, criadoEm,
        eventos: historico.slice(0, i + 1).map(([acao, ator, texto], j) => evento(acao, ator, texto, j + 1, 1, criadoEm)),
      };
    }));
  }

  window.sgpPainelExecutivoDemo = function painelExecutivo({ rota, url, atual, unidades, json, erro }) {
    const area = url.searchParams.get('area');
    const chamados = rota.startsWith('/painel-executivo/chamados');
    const detalhe = chamados && rota.split('/')[3];
    const criterio = url.searchParams.get('criterio');
    const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()).slice(0, 7);
    const fim = criterio === 'historico' || detalhe ? hoje : url.searchParams.get('fim');
    const meses = criterio === 'historico' ? 12 : Number(url.searchParams.get('meses') || '6');
    const patrimonio = area === 'PATRIMONIO';
    if (!['PATRIMONIO', 'CIVIL', 'EQUIPAMENTO'].includes(area) || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(fim ?? '') ||
      !(chamados ? [1, 3, 6, 12] : [3, 6, 12]).includes(meses) || (chamados && patrimonio)) return erro('Selecione uma área e um período válidos.', 422);
    const tem = (...permissoes) => permissoes.every(p => atual.permissoes?.includes(p));
    const geral = ['GESTOR', 'DESENVOLVEDOR', 'ADMINISTRADOR'].includes(atual.tipoConta) || (!atual.tipoConta && tem('USUARIOS_ADMINISTRAR'));
    const autorizado = patrimonio
      ? (geral || atual.tipoConta === 'GESTOR_PATRIMONIO') && tem('INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR')
      : (geral || atual.tipoConta === 'GESTOR_MANUTENCAO') && tem('MANUTENCAO_CONSULTAR', 'RELATORIOS_VISUALIZAR');
    if (atual.perfil !== 'OPERADOR' || !autorizado) return erro('Seu perfil não tem acesso ao painel executivo deste setor.', 403);

    const [ano, mesFinal] = fim.split('-').map(Number);
    const referencia = hoje;
    const mesesDoRecorte = Array.from({ length: meses }, (_, i) =>
      new Date(Date.UTC(ano, mesFinal - meses + i, 1)).toISOString().slice(0, 7));
    const unidadesDoCenario = unidades.filter(unidade => unidade.ativo !== false && !unidade.tipo?.includes('GALPAO')).slice(0, 4);
    const fatores = { PATRIMONIO: 2, CIVIL: 5, EQUIPAMENTO: 3 };
    function movimentoDemo(id, indice, mes) {
      const sazonalidade = Number(mes.slice(5, 7));
      const aberturas = (5 - indice) * fatores[area] + (sazonalidade * (indice + 2)) % 9;
      const pendentes = (sazonalidade + indice) % 5;
      const concluidos = aberturas - pendentes - 1;
      const medicoes = patrimonio ? 0 : Math.max(0, concluidos - 2);
      const valor = medicoes * (area === 'CIVIL' ? 742.35 : 486.25) + (medicoes ? sazonalidade * 42.5 : 0);
      return { unidadeId: id, mes, aberturas, pendentes, concluidos, medicoes, valor };
    }
    // Série ilustrativa exclusiva da demonstração, sem gravar chamados ou medições fictícias.
    const movimentos = unidadesDoCenario.flatMap(({ id }, indice) => mesesDoRecorte.filter(mes => mes <= referencia)
      .map(mes => movimentoDemo(id, indice, mes)));
    if (chamados) {
      const unidadeId = url.searchParams.get('unidadeId');
      const unidadeIndice = unidadesDoCenario.findIndex(unidade => unidade.id === unidadeId);
      if (unidadeIndice < 0) return erro('Unidade não encontrada.', 404);
      const exemplos = area === 'CIVIL' ? [
        ['Vazamento na sala de procedimentos', 'Substituir conexão e testar estanqueidade.', 'Conexão PVC e reparo de tubulação', 'Sala de procedimentos'],
        ['Iluminação intermitente', 'Verificar circuito, conexões e luminárias.', 'Reparo de circuito e troca de luminária', 'Corredor'],
        ['Infiltração na cobertura', 'Revisar telhas, vedação e pontos de entrada de água.', 'Vedação e reparo de cobertura', 'Área de apoio'],
      ] : [
        ['Ar-condicionado sem refrigeração', 'Inspecionar o circuito elétrico e testar a refrigeração.', 'Substituição de capacitor e teste funcional', 'Recepção'],
        ['Autoclave com falha de vedação', 'Conferir guarnição da porta e executar ciclo de teste.', 'Guarnição e teste de vedação', 'Esterilização'],
        ['Falha na inicialização do monitor', 'Testar a alimentação e verificar a fonte.', 'Reparo de alimentação e teste funcional', 'Sala de atendimento'],
      ];
      function gerar(movimento) {
        return Array.from({ length: movimento.aberturas }, (_, i) => {
          const [titulo, descricaoProblema, servico, localAfetado] = exemplos[i % exemplos.length];
          const aprovado = i < movimento.medicoes;
          const centavos = Math.round(movimento.valor * 100);
          const valorMedicaoAprovado = aprovado
            ? (Math.floor(centavos / movimento.medicoes) + Number(i < centavos % movimento.medicoes)) / 100 : null;
          const status = i < movimento.concluidos ? 'CONCLUIDA' : i < movimento.concluidos + movimento.pendentes ? 'AGUARDANDO_EXECUCAO' : 'ENCERRADA';
          return {
            id: `ilustrativo-${movimento.mes}-${i}`, numero: Number(movimento.mes.replace('-', '')) * 1000 + unidadeIndice * 100 + i,
            titulo, descricaoProblema, servico, localAfetado, status, setores: [],
            criadoEm: `${movimento.mes}-03T12:00:00Z`, conferidoMedicaoEm: aprovado ? `${movimento.mes}-19T12:00:00Z` : null,
            custoFinal: valorMedicaoAprovado, valorMedicaoAprovado,
            contrato: { numero: area === 'CIVIL' ? 'DEMO-PREDIAL' : 'DEMO-CLIMATIZACAO',
              prestador: { nome: area === 'CIVIL' ? 'Aurora Manutenção Predial' : 'Horizonte Equipamentos' } },
            contratoItem: { servico: { nome: servico } },
          };
        });
      }
      if (detalhe) {
        const identificador = /^ilustrativo-(20\d{2}-\d{2})-(\d+)$/.exec(detalhe);
        if (!identificador || identificador[1] > hoje) return erro('Chamado não encontrado.', 404);
        const [, mes, indice] = identificador;
        const item = gerar(movimentoDemo(unidadeId, unidadeIndice, mes))[Number(indice)];
        if (!item) return erro('Chamado não encontrado.', 404);
        return json({ escopo: item.descricaoProblema,
          relatorio: item.status === 'CONCLUIDA' ? item.servico + '. Teste funcional e conferência no local.' : null,
          fonte: 'Medição Emitida', linhas: item.valorMedicaoAprovado === null ? [] : [{
            descricao: item.servico, codigo: 'DEMO-01', unidade: 'serviço', quantidade: 1,
            unitario: item.valorMedicaoAprovado, total: item.valorMedicaoAprovado,
          }] });
      }
      const pagina = Number(url.searchParams.get('pagina') || 1);
      if (!['historico', 'abertura', 'aprovacao'].includes(criterio) || !Number.isInteger(pagina) || pagina < 1) {
        return erro('Selecione um recorte válido.', 422);
      }
      const itens = movimentos.filter(linha => linha.unidadeId === unidadeId).slice().reverse().flatMap(gerar)
        .filter(item => criterio !== 'aprovacao' || item.valorMedicaoAprovado !== null);
      const porPagina = 15;
      return json({ chamados: itens.slice((pagina - 1) * porPagina, pagina * porPagina), total: itens.length, porPagina, simulacao: true });
    }
    const inventario = patrimonio ? unidadesDoCenario.map(({ id }, indice) => {
      const bens = 245 - 41 * indice;
      const comValor = bens - 14 + indice;
      return { unidadeId: id, bens, comValor, valor: comValor * (1235 + 135 * indice) };
    }) : [];
    return json({ simulacao: true, unidades: unidadesDoCenario.map(({ id, nome }) => ({ id, nome })), movimentos, inventario });
  };

  window.sgpGovernancaDemo = function atender({ rota, metodo, url, opcoes, atual, chamados, solicitacoes, bens, carregar, salvar, json, erro }) {
    const autorizados = [gerir, atestar, validar, autorizar].some(p => possui(atual, p)) ? escopo[atual.tipoConta] ?? setores : [];
    if (!autorizados.length) return erro('A Gestão PDCA é restrita à equipe autorizada.', 403);
    const setorSolicitado = url.searchParams.get('setor') ?? autorizados[0];
    const alvos = registros(chamados, solicitacoes, bens);
    const casos = carregar('pdca-v1', exemplos(alvos));
    const politicas = carregar('pdca-politicas-v1', {});
    const dados = opcoes.body ? JSON.parse(opcoes.body) : {};

    if (rota === '/governanca' && metodo === 'GET') {
      if (!autorizados.includes(setorSolicitado)) return erro('Setor fora do seu acesso.', 403);
      return json({ simulacao: true, setor: setorSolicitado, setores: autorizados,
        casos: casos.filter(c => c.setor === setorSolicitado).map(resumir), obrigatoria: !!politicas[setorSolicitado], truncado: false });
    }
    if (rota === '/governanca/politica' && metodo === 'PATCH') {
      if (!possui(atual, gerir) || !autorizados.includes(dados.setor)) return erro('Ação restrita à gerência do setor.', 403);
      politicas[dados.setor] = dados.obrigatoria === true;
      salvar('pdca-politicas-v1', politicas);
      return json(dados);
    }
    if (rota === '/governanca' && metodo === 'POST') {
      if (!possui(atual, gerir) || !autorizados.includes(dados.setor)) return erro('Ação restrita à gerência do setor.', 403);
      const alvo = alvos.find(a => a.tipo === dados.tipo && a.setor === dados.setor &&
        a.referencia?.toUpperCase() === dados.referencia?.trim().toUpperCase());
      if (!alvo) return erro('Referência não encontrada neste setor.', 404);
      if (alvo.encerrado || casos.some(c => !c.id.startsWith('pdca-exemplo-') && c.tipo === alvo.tipo && c.alvoId === alvo.alvoId)) {
        return erro('A referência está encerrada ou já tem um caso Ringi.', 409);
      }
      const { plano, indicador, meta, prazo } = dados;
      const caso = { ...alvo, id: crypto.randomUUID(), plano, indicador, meta, prazo, etapa: 'ATESTAR', rodada: 1, revisao: 1,
        criadoEm: new Date().toISOString(), eventos: [evento('ABRIR', atual, plano, 1)] };
      casos.unshift(caso);
      salvar('pdca-v1', casos);
      return json(resumir(caso), 201);
    }

    const caso = casos.find(c => c.id === rota.split('/')[2]);
    if (!caso) return erro('Caso não encontrado.', 404);
    if (!autorizados.includes(caso.setor)) return erro('Setor fora do seu acesso.', 403);
    if (metodo === 'GET') return json({ ...caso, simulacao: true });
    if (metodo !== 'POST' || !rota.endsWith('/eventos')) return erro('Operação indisponível.', 404);
    const { acao, texto, revisao } = dados;
    const regra = acao === 'DEVOLVER'
      ? caso.etapa === 'VALIDAR' ? ['VALIDAR', 'ATESTAR', validar] : ['AUTORIZAR', 'ATESTAR', autorizar]
      : regras[acao];
    if (!regra || !possui(atual, regra[2])) return erro('Seu perfil não tem permissão para esta ação.', 403);
    if (regra[0] !== caso.etapa || revisao !== caso.revisao) return erro('Atualize o caso antes de continuar.', 409);
    if (acoesFormais.includes(acao) && caso.eventos.some(e =>
      e.rodada === caso.rodada && e.atorId === atual.id && acoesFormais.includes(e.acao))) {
      return erro('O Ringi exige três pessoas diferentes na mesma rodada.', 409);
    }
    if (typeof texto !== 'string' || texto.trim().length < 3 || texto.length > 3000) return erro('Informe o registro da ação.', 422);
    caso.eventos.push(evento(acao, atual, texto.trim(), ++caso.revisao, caso.rodada));
    caso.etapa = regra[1];
    if (acao === 'DEVOLVER' || acao === 'REABRIR') caso.rodada++;
    salvar('pdca-v1', casos);
    return json({ ...caso, simulacao: true });
  };
})();
