(() => {
  // Códigos, preços e documentos deste cenário são fictícios.
  const cenarios = [
    {
      id: 'predial', numero: 'SIM-SINAPI-SC', empresa: 'civil', servico: 'Manutenção Hidráulica Predial',
      regime: 'SINAPI_SC_ANUAL', categoria: 'categoria-1',
      itens: [['SIM-SC-01', 'Substituição de torneira de bancada', 'un', 12450]],
      lotes: [
        ['3', '2026-10', '2026-09-16', '2026-10-15', [[0, 'Consultório', 'Vazamento na torneira', [[0, 2]]]]],
        ['4', '2026-11', '2026-10-16', '2026-11-17', [
          [0, 'Consultório', 'Vazamento na torneira', [[0, 1]]],
          [1, 'Sala de Procedimentos', 'Vazamento na torneira', [[0, 2]]],
        ]],
      ],
    },
    {
      id: 'frota', numero: 'SIM-FROTA', empresa: 'frota', servico: 'Manutenção da Frota', categoria: 'categoria-8',
      itens: [['SIM-FROTA-01', 'Revisão preventiva de veículo leve', 'sv', 45000, 49500]],
      lotes: [
        ['3', '2026-10', '2026-09-13', '2026-10-13', [[1, 'Transporte', 'Revisão por quilometragem', [[0, 1]]]]],
        ['4', '2026-11', '2026-10-14', '2026-11-13', [[1, 'Transporte', 'Revisão por quilometragem', [[0, 1]]]]],
      ],
    },
    {
      id: 'placas', numero: 'SIM-PLACAS', empresa: 'placas', servico: 'Confecção de Placas', categoria: 'categoria-40',
      itens: [['SIM-PL-01', 'Placa em PVC 30 × 12 cm', 'un', 6850], ['SIM-PL-02', 'Placa direcional em PVC 45 × 20 cm', 'un', 9600]],
      lotes: [['2', '2026-11', '2026-10-21', '2026-11-20', [[0, 'Recepção', 'Adequação da sinalização dos setores', [[0, 3], [1, 2]]]]]],
    },
    {
      id: 'medicos', numero: 'SIM-MEDICOS', empresa: 'equipamentos', servico: 'Manutenção de Equipamentos Médicos',
      equipamento: true, itens: [['SIM-MED-01', 'Revisão de monitor multiparamétrico', 'sv', 34000]],
      lotes: [
        ['1', '2026-10', '2026-09-16', '2026-10-15', [[2, 'Observação', 'Alarme intermitente no monitor', [[0, 1]]]]],
        ['2', '2026-11', '2026-10-16', '2026-11-17', [[2, 'Observação', 'Alarme intermitente no monitor', [[0, 1]]]]],
      ],
    },
  ];
  const dinheiro = centavos => centavos / 100;
  const instante = (dia, hora) => dia + 'T' + hora + ':00:00-03:00';
  const precoNaEmissao = (item, quantidade) => ({
    codigo: item.codigo, descricao: item.descricao, quantidade, unidade: item.unidade,
    origem: item.tabelaPreco.origem, precoBase: item.preco, desconto: null, unitario: item.preco,
    total: dinheiro(Math.round(item.preco * 100) * quantidade),
    quantidadeContratada: item.quantidadeContratada, referenciaPreco: item.tabelaPreco.referenciaSei,
    vigenciaPreco: item.tabelaPreco.dataBase,
  });

  window.criarSimulacaoMedicoes = ({ unidades, categorias, campos, contratoBase, empresas, ultimoNumero }) => {
    const contratos = [], chamados = [], emissoes = [], licitados = [], tabelas = [];
    let numeroChamado = ultimoNumero;
    for (const cenario of cenarios) {
      const { id, numero, empresa, servico, categoria, equipamento, itens, lotes } = cenario;
      const prestador = empresas[empresa];
      const contratoId = 'sim-medicao-' + id;
      const processoSei = 'SIM-SEI-' + id.toUpperCase();
      const regime = cenario.regime ?? 'ITENS_LICITADOS';
      const catCivil = categorias.find(c => c.id === categoria);
      const catEquip = { id: 'sim-equip-medico', nome: 'Equipamentos Médicos' };
      const servicoContrato = { ...contratoBase.itens[0].servico, id: contratoId + '-servico', nome: servico };
      const cobertura = {
        ...contratoBase.itens[0], id: contratoId + '-item', modalidade: equipamento ? 'EQUIPAMENTO' : 'CIVIL',
        servicoId: servicoContrato.id, servico: servicoContrato, categoriaCivilId: catCivil?.id,
        categoriaCivil: catCivil, categoriaEquipamentoId: equipamento ? catEquip.id : undefined,
      };
      const contrato = {
        ...contratoBase, id: contratoId, numero, prestadorId: prestador.id, prestador, objeto: servico,
        processoSei, regimeMedicao: regime, itens: [cobertura], simulacaoMedicoes: true,
      };
      contratos.push(contrato);
      const sinapi = regime === 'SINAPI_SC_ANUAL';
      const referencia = { id: contratoId + '-ref', contratoId, nome: 'SINAPI SC · Referência Fictícia', origem: 'SINAPI',
        dataBase: '2026-08-01', validaAte: '2027-07-31', localidade: 'Santa Catarina', ativo: true,
        descontoPercentual: 0, bdiPercentual: 0 };
      const revisoes = itens.map(([codigo, descricao, unidade, original, reajustado]) => {
        const base = { codigo, descricao, unidade, tipo: sinapi ? 'COMPOSICAO' : 'SERVICO', quantidadeContratada: sinapi ? null : 60 };
        if (sinapi) return [{ ...base, id: contratoId + '-' + codigo, preco: dinheiro(original), tabelaPreco: { ...referencia, referenciaSei: 'SIM-SC-2026' } }];
        const precoInicial = { ...base, id: contratoId + '-' + codigo + '-original', preco: dinheiro(original),
          tabelaPreco: { dataBase: '2026-01-01', origem: 'LICITACAO', referenciaSei: processoSei + '-EDITAL' } };
        if (reajustado == null) return [precoInicial];
        return [precoInicial, { ...base, id: contratoId + '-' + codigo + '-reajuste', preco: dinheiro(reajustado),
          tabelaPreco: { dataBase: '2026-11-01', origem: 'LICITACAO', referenciaSei: processoSei + '-REAJUSTE' } }];
      });
      if (sinapi) tabelas.push([contratoId, [{ ...referencia, _count: { itens: itens.length }, itens: revisoes.flat() }]]);
      else licitados.push([contratoId, revisoes.flat()]);
      for (const [numero, competencia, inicio, fechamento, registros] of lotes) {
        const loteId = contratoId + '-' + competencia;
        const periodo = { id: loteId, competencia, inicio, fechamento };
        const reemitida = id === 'predial' && competencia === '2026-11';
        const emissao = reemitida ? 2 : 1;
        const registroId = loteId + '-' + emissao;
        const diaExecucao = competencia + '-08';
        const conclusao = instante(diaExecucao, '14');
        const emitidaEm = instante(fechamento, '16');
        const medidos = [];
        for (const [indice, setor, problema, quantidades] of registros) {
          const unidade = unidades[indice];
          const numero = ++numeroChamado;
          const chamadoId = loteId + '-' + medidos.length;
          const linhas = quantidades.map(([item, quantidade]) => {
            const vigentes = revisoes[item].filter(preco => preco.tabelaPreco.dataBase <= diaExecucao);
            return precoNaEmissao(vigentes.at(-1), quantidade);
          });
          const centavos = linhas.reduce((soma, linha) => soma + Math.round(linha.total * 100), 0);
          const relatorioExecucao = 'Relatório fictício. Serviço concluído e conferido no cenário de demonstração.';
          const ordemServico = { id: 'os-' + chamadoId, numero, escopo: servico, executadaEm: conclusao, saidaEm: conclusao,
            relatorioExecucao, documentos: [] };
          const valoresRateio = id === 'placas' ? [Math.floor(centavos * 0.6), centavos - Math.floor(centavos * 0.6)] : [centavos];
          const certificacaoMedicao = {
            tipoDocumentoFiscal: 'Nota Fiscal', documentoFiscal: 'SIM-NF-' + id.toUpperCase() + '-' + competencia,
            dataEmissao: fechamento, referenciaSei: 'SIM-CERT-' + numero,
            empenhos: valoresRateio.map((valor, i) => ({ notaEmpenho: 'SIM-EMP-' + id.toUpperCase() + '-' + (i + 1),
              dotacao: 'SIM-DOT-' + (i + 1), fonte: 'SIM-FONTE-' + (i + 1), centavos: valor })),
          };
          const tipo = equipamento ? 'EQUIPAMENTO' : 'CIVIL';
          const bem = equipamento ? { id: 'sim-monitor-' + unidade.id, tombamento: 'SIM-MON-01', descricao: 'Monitor multiparamétrico',
            unidade, setor: { nome: setor }, tipoEquipamento: { nome: 'Monitor Multiparamétrico', categoria: catEquip, categoriaId: catEquip.id } } : null;
          chamados.push({
            ...campos, id: chamadoId, numero, tipo, titulo: problema, descricaoProblema: problema,
            criadoEm: instante(diaExecucao, '08'), status: 'CONCLUIDA', localAfetado: setor, unidade,
            contrato, contratoItem: cobertura, categoriaCivilId: catCivil?.id, categoriaCivil: catCivil, equipamento: bem,
            ordemServico, dataConclusao: conclusao, conferidoMedicaoEm: instante(fechamento, '17'), confirmadoUnidade: true,
            confirmadoGestor: true, custoFinal: dinheiro(centavos), valorMedicaoAprovado: dinheiro(centavos),
            certificacaoMedicao, simulacaoMedicoes: true,
          });
          medidos.push({ id: chamadoId, numero, tipo, titulo: problema, unidade: unidade.nome, contrato: contrato.numero, contratoId,
            local: setor, os: numero, osExecutada: true, relatorioExecucao, encerradoEm: conclusao, linhas });
        }
        const documento = {
          numero, periodo, emissao, empresa: prestador, chamados: medidos, emitidaEm, emitidoPor: prestador.nome,
          total: dinheiro(medidos.flatMap(m => m.linhas).reduce((soma, l) => soma + Math.round(l.total * 100), 0)),
        };
        emissoes.push({ prestadorId: prestador.id, id: registroId, documento });
        if (reemitida) {
          const primeiroChamado = medidos[0];
          const linhaAnterior = { ...primeiroChamado.linhas[0], quantidade: 2, total: primeiroChamado.linhas[0].unitario * 2 };
          const anteriores = [{ ...primeiroChamado, linhas: [linhaAnterior] }, ...medidos.slice(1)];
          emissoes.push({ prestadorId: prestador.id, id: loteId + '-1', substituidaPor: registroId,
            documento: { ...documento, emissao: 1, emitidaEm: instante(fechamento, '10'), chamados: anteriores,
              total: dinheiro(anteriores.flatMap(m => m.linhas).reduce((soma, l) => soma + Math.round(l.total * 100), 0)) } });
        }
      }
    }
    return { contratos, chamados, emissoes, licitados, tabelas };
  };
})();
