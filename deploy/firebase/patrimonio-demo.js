// Persistência da demonstração no navegador. As permissões reais ficam na API Express.
(() => {
  const vinculada = (unidade, unidades) => {
    if (unidade.predioCompartilhado) {
      const { nome, distrito, endereco } = unidade.predioCompartilhado;
      return { ...unidade, distrito, predio: nome, endereco: unidade.endereco ?? endereco };
    }
    const principal = unidades.find(item => item.id === unidade.unidadePrincipalId);
    if (!principal) return unidade;
    const { id, nome, distrito, predio } = principal;
    return { ...unidade, distrito, predio, unidadePrincipal: { id, nome } };
  };

  function validarVinculo(unidade, unidades) {
    const filhas = unidades.some(item => item.unidadePrincipalId === unidade.id);
    if (!unidade.unidadePrincipalId) {
      return filhas && !unidade.predio && !unidade.predioCompartilhadoId ? 'Informe o prédio da unidade principal.' : null;
    }
    const principal = unidades.find(item => item.id === unidade.unidadePrincipalId);
    if (!principal?.ativo || !principal.predio || principal.unidadePrincipalId || principal.id === unidade.id || filhas) {
      return 'Selecione uma unidade principal ativa com prédio cadastrado.';
    }
    unidade.distrito = null;
    unidade.predio = null;
    return null;
  }

  function resolverPredio(dados, predios, anterior) {
    const { novoPredio, predioCompartilhadoId } = dados;
    if (novoPredio && (predioCompartilhadoId || dados.unidadePrincipalId) ||
      predioCompartilhadoId && dados.unidadePrincipalId) throw new Error('Escolha apenas um vínculo com prédio.');
    if (novoPredio) {
      const nome = novoPredio.nome?.trim();
      const endereco = novoPredio.endereco?.trim();
      const distrito = novoPredio.distrito?.trim() || null;
      if (!nome || nome.length < 2 || nome.length > 160 || !endereco || endereco.length > 300 || distrito?.length > 120) {
        throw new Error('Confira o nome, o distrito e o endereço do prédio.');
      }
      return { id: crypto.randomUUID(), nome, distrito, endereco };
    }
    if (predioCompartilhadoId === null) return null;
    if (predioCompartilhadoId === undefined) return anterior?.predioCompartilhado;
    const predio = predios.find(item => item.id === predioCompartilhadoId);
    if (!predio) throw new Error('Prédio compartilhado não encontrado.');
    return predio;
  }

  async function atender(ctx) {
    const { atual, rota, metodo, opcoes, url, carregar, salvar, arquivoLocal, json, erro,
      unidades, categorias, bens, setores, chamados, salvarChamados, exemplo } = ctx;
    const pode = permissao => atual.perfil === 'OPERADOR' && atual.permissoes.includes(permissao);
    const projetos = pode('PROJETOS_GERENCIAR');
    const confereItensPba = pode('PBA_CONFERIR_ITENS');
    const editaPadrao = pode('PADRONIZACAO_GERENCIAR');
    const patrimonio = pode('SOLICITACOES_GERENCIAR');
    const agora = () => new Date().toISOString();
    const selecao = new Map(unidades.map(item => [item.id, vinculada(item, unidades)]));
    const catalogo = categorias.flatMap(categoria => categoria.tipos.map(tipo =>
      ({ ...tipo, categoria: { id: categoria.id, nome: categoria.nome } })));
    const pedidos = carregar('solicitacoes-patrimoniais', [exemplo]);
    const envolveUnidade = pedido => Boolean(atual.unidadeId) &&
      [pedido.unidadeOrigem.id, pedido.unidadeDestino?.id].includes(atual.unidadeId);
    const padroes = carregar('padroes-pba', {});
    const padronizacoes = carregar('padronizacao-patrimonial', {});
    const fichas = carregar('gestao-unidades', {});
    const pbasAprovadas = id => (fichas[id]?.documentosGestao ?? [])
      .filter(doc => doc.tipo === 'PBA' && doc.referencia?.trim()).sort((a, b) => b.data.localeCompare(a.data));
    const setoresAtivos = id => setores.filter(item => item.unidadeId === id && item.ativo);
    function consolidarPlanta(id) {
      const anterior = padroes[id];
      const documento = pbasAprovadas(id)[0] ?? anterior?.documento ?? null;
      const salas = setoresAtivos(id);
      const conferidos = documento ? salas.filter(sala => sala.pbaOficialId === documento.id && sala.foraPbaDocumentoId !== documento.id) : [];
      const setoresFora = documento ? salas.filter(sala => sala.foraPbaDocumentoId === documento.id).length : 0;
      const legado = Boolean(anterior && !setoresFora && !conferidos.length && documento?.id === anterior.documento.id);
      const itens = new Map();
      for (const item of conferidos.flatMap(sala => sala.itensPba ?? [])) {
        itens.set(item.tipoEquipamento.id, (itens.get(item.tipoEquipamento.id) ?? 0) + item.quantidade);
      }
      if (legado) anterior.itens.forEach(item => itens.set(item.tipoEquipamento.id, item.aprovado));
      return { documento, itens, totalSetores: salas.length, setoresConferidos: conferidos.length, setoresFora,
        completo: legado || (conferidos.length > 0 && conferidos.length + setoresFora === salas.length), legado };
    }

    const layouts = carregar('layouts-projetos', []);
    const cronogramas = carregar('programacoes', []);
    const normSei = valor => valor.replace(/[.\-/\s]/g, '');
    function alteracoes(id) {
      return [
        ...layouts.filter(item => item.unidadeId === id).map(item => ({ ...item, origem: 'PROJETOS' })),
        ...cronogramas.filter(item => item.unidadeId === id && item.tipo === 'ALTERACAO_LAYOUT' && !item.canceladaEm)
          .map(item => ({ ...item, origem: 'CRONOGRAMAS' })),
      ];
    }
    function inventario(id, tipo) {
      return bens.filter(bem => (!tipo || bem.tipoEquipamento.id === tipo) && (
        (bem.unidade.id === id && ['ATIVO', 'EM_MANUTENCAO'].includes(bem.status))
        || (bem.status === 'EMPRESTADO' && bem.unidadeTemporaria?.id === id)));
    }
    function conferir(pedido) {
      if (!pedido.layoutProjetoId && !pedido.programacaoLayoutId) return null;
      const id = pedido.unidadeOrigem.id;
      const layout = alteracoes(id).find(item => item.id === (pedido.layoutProjetoId ?? pedido.programacaoLayoutId));
      if (!layout) return { indisponivel: true };
      const tipo = pedido.tipoEquipamento.id;
      const existentes = inventario(id, tipo);
      const substituido = pedido.tipo === 'SUBSTITUICAO' && existentes.some(bem => bem.id === pedido.equipamento?.id) ? 1 : 0;
      const comprometido = pedidos.filter(item => item.id !== pedido.id && item.unidadeOrigem.id === id
        && item.tipoEquipamento?.id === tipo && ['RESERVADO', 'AGUARDANDO_DISPONIBILIDADE'].includes(item.status))
        .reduce((total, item) => total + item.quantidade, 0);
      const planta = consolidarPlanta(id);
      const aprovado = planta.completo ? planta.itens.get(tipo) ?? null : null;
      const projetado = existentes.length + comprometido + pedido.quantidade - substituido;
      return { layout, aprovado, inventario: existentes.length, comprometido, projetado, temPba: Boolean(planta.documento),
        exigeExcecao: aprovado === null || (projetado > aprovado && pedido.quantidade > substituido) };
    }

    if (rota === '/solicitacoes/layouts-elegiveis' && metodo === 'GET') {
      return atual.perfil === 'UNIDADE' || patrimonio ? json(alteracoes(patrimonio ? url.searchParams.get('unidadeId') || atual.unidadeId : atual.unidadeId)) : erro('Acesso restrito.', 403);
    }
    if (rota === '/solicitacoes/triagem' && metodo === 'GET') {
      if (!patrimonio) return erro('Acesso restrito.', 403);
      return json(pedidos.filter(item => item.status === 'PENDENTE_APROVACAO')
        .map(item => ({ ...item, unidadeOrigem: selecao.get(item.unidadeOrigem.id) ?? item.unidadeOrigem }))
        .sort((a, b) => (a.prioridadeTriagem ?? 4) - (b.prioridadeTriagem ?? 4) || a.numero - b.numero));
    }
    if (rota === '/solicitacoes') {
      if (metodo === 'GET') {
        const tipo = url.searchParams.get('tipo');
        const status = url.searchParams.get('status');
        return json(pedidos.filter(item => (!tipo || item.tipo === tipo) && (!status || item.status === status)
          && (patrimonio || envolveUnidade(item))));
      }
      if (metodo !== 'POST' || (!patrimonio && atual.perfil !== 'UNIDADE')) return erro('Acesso restrito.', 403);
      const multipart = opcoes.body instanceof FormData;
      const dados = multipart ? JSON.parse(opcoes.body.get('dados')) : JSON.parse(opcoes.body);
      if (!patrimonio && dados.unidadeOrigemId && dados.unidadeOrigemId !== atual.unidadeId) return erro('A solicitação deve usar a unidade vinculada ao usuário.', 403);
      const origem = selecao.get(patrimonio && dados.unidadeOrigemId ? dados.unidadeOrigemId : atual.unidadeId);
      if (!origem || origem.ativo === false) return erro('Selecione uma unidade ativa cadastrada.', 422);
      const { tipo, ambienteUso, impactoAtendimento, finalidadePatrimonial, exigenciaLegal } = dados;
      const tiposSei = ['AMPLIACAO', 'SUBSTITUICAO', 'EMPRESTIMO'];
      const processoSei = dados.processoSei?.trim();
      if (!dados.titulo?.trim() || !dados.itens?.length) return erro('Informe o título e os itens.', 422);
      if (!['AMPLIACAO', 'SUBSTITUICAO', 'EMPRESTIMO', 'RECOLHA'].includes(tipo)) return erro('Tipo indisponível na demonstração.', 422);
      if (!ambienteUso || !impactoAtendimento) return erro('Informe ambiente de uso e impacto.', 422);
      if (tiposSei.includes(tipo) && !processoSei) return erro('Informe o número do processo SEI.', 422);
      const layout = dados.layout && alteracoes(origem.id).find(item => item.id === dados.layout.id && item.origem === dados.layout.origem);
      if (dados.layout && (!layout || !['AMPLIACAO', 'SUBSTITUICAO'].includes(tipo))) return erro('Selecione uma alteração de layout da unidade.', 422);
      if (layout?.processoSei && normSei(layout.processoSei) !== normSei(processoSei)) return erro('Informe o mesmo SEI da alteração de layout.', 422);
      const documento = multipart && opcoes.body.get('documento');
      if (exigenciaLegal) {
        if (!(documento instanceof File) || !documento.size || documento.size > 5 * 1024 * 1024) {
          return erro('Anexe o comprovante de até 5 MB.', 422);
        }
        const assinatura = [...new Uint8Array(await documento.slice(0, 12).arrayBuffer())];
        const inicio = String.fromCharCode(...assinatura);
        const valido = inicio.startsWith('%PDF-') || inicio.startsWith('RIFF') && inicio.slice(8) === 'WEBP'
          || assinatura.slice(0, 3).join(',') === '255,216,255'
          || assinatura.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
        if (!valido) return erro('Anexe um PDF, PNG, JPG ou WebP válido.', 422);
      }
      const unidadeDestino = selecao.get(dados.unidadeDestinoId);
      if (tipo === 'EMPRESTIMO' && (!unidadeDestino || unidadeDestino.id === origem.id || !dados.dataRetornoPrevista)) {
        return erro('Informe a outra unidade e a data de retorno.', 422);
      }
      const itens = dados.itens.map(item => ({
        ...item,
        equipamento: bens.find(bem => bem.id === item.equipamentoId && bem.unidade.id === origem.id),
        tipoEquipamento: catalogo.find(cadastro => cadastro.id === item.tipoEquipamentoId),
      }));
      if (itens.some(item => (tipo !== 'AMPLIACAO' && !item.equipamento) ||
        (['AMPLIACAO', 'SUBSTITUICAO'].includes(tipo) && (!item.tipoEquipamento || !Number.isInteger(item.quantidade) || item.quantidade < 1)) ||
        !(item.justificativa ?? dados.justificativa)?.trim())) return erro('Confira os itens e a justificativa.', 422);
      let numero = Math.max(0, ...pedidos.map(item => item.numero));
      const referencia = exigenciaLegal ? crypto.randomUUID() : null;
      if (referencia) await arquivoLocal(referencia, documento);
      const criados = itens.map(item => ({
        id: crypto.randomUUID(), numero: ++numero, criadoEm: agora(), criadoPor: { nome: atual.nome },
        status: 'PENDENTE_APROVACAO', tipo, titulo: dados.titulo.trim(), processoSei, unidadeOrigem: origem, unidadeDestino,
        equipamento: item.equipamento, tipoEquipamento: item.tipoEquipamento, quantidade: item.quantidade,
        justificativa: item.justificativa ?? dados.justificativa, ambienteUso, impactoAtendimento, finalidadePatrimonial,
        documentoExigenciaUrl: referencia && `/projetos/arquivo-demo/${referencia}`,
        prioridadeTriagem: exigenciaLegal || (impactoAtendimento === 'PARALISA' && ambienteUso !== 'ADMINISTRATIVO') ? 1
          : impactoAtendimento === 'REDUZ' || finalidadePatrimonial ? 2 : 3,
        dataRetornoPrevista: dados.dataRetornoPrevista, itensGerados: [],
        ...(layout?.origem === 'PROJETOS' && { layoutProjetoId: layout.id, layoutProjeto: layout }),
        ...(layout?.origem === 'CRONOGRAMAS' && { programacaoLayoutId: layout.id, programacaoLayout: layout }),
      }));
      salvar('solicitacoes-patrimoniais', [...pedidos, ...criados]);
      return json({ ids: criados.map(item => item.id) }, 201);
    }
    const pedidoRota = /^\/solicitacoes\/([^/]+)(?:\/(historico|conferencia-layout|aprovar|negar|anexo))?$/.exec(rota);
    if (pedidoRota) {
      const [, id, acao] = pedidoRota;
      const pedido = pedidos.find(item => item.id === id);
      if (!pedido || (!patrimonio && !envolveUnidade(pedido))) return erro('Solicitação não encontrada.', 404);
      if (metodo === 'GET' && !acao) return json(pedido);
      if (metodo === 'GET' && acao === 'historico') return json([
        { id: 'abertura', acao: 'ABRIR_SOLICITACAO', usuario: pedido.criadoPor?.nome, criadoEm: pedido.criadoEm }, ...(pedido.historico ?? []),
      ]);
      if (metodo === 'POST' && acao === 'anexo') {
        const arquivo = opcoes.body.get('anexo');
        if (!(arquivo instanceof File) || !arquivo.size || arquivo.size > 5 * 1024 * 1024) return erro('Selecione um anexo de até 5 MB.', 422);
        const referencia = crypto.randomUUID();
        await arquivoLocal(referencia, arquivo);
        pedido.anexoUrl = `/projetos/arquivo-demo/${referencia}`;
        salvar('solicitacoes-patrimoniais', pedidos);
        return json(pedido);
      }
      if (!patrimonio) return erro('Acesso restrito.', 403);
      const conferencia = conferir(pedido);
      if (metodo === 'GET' && acao === 'conferencia-layout') return json(conferencia);
      if (metodo !== 'POST' || !['aprovar', 'negar'].includes(acao)) return erro('Ação indisponível.', 404);
      if (pedido.status !== 'PENDENTE_APROVACAO') return erro('A solicitação já foi analisada.', 409);
      const dados = JSON.parse(opcoes.body);
      const historico = (acao) => ({ id: crypto.randomUUID(), acao, usuario: atual.nome, criadoEm: agora() });
      pedido.historico ??= [];
      if (acao === 'aprovar') {
        if (conferencia?.indisponivel) return erro('Alteração de layout indisponível.', 422);
        if (conferencia?.exigeExcecao) {
          const motivo = dados.motivoExcecaoLayout?.trim();
          if (!motivo || motivo.length < 5) return erro('Autorize a inclusão fora do padrão e justifique.', 422);
          pedido.motivoExcecaoLayout = motivo;
          pedido.historico.push(historico('AUTORIZAR_EXCECAO_LAYOUT'));
        }
        pedido.status = { EMPRESTIMO: 'AGUARDANDO_SAIDA', RECOLHA: 'AGUARDANDO_ENTREGA' }[pedido.tipo] ?? 'AGUARDANDO_DISPONIBILIDADE';
        pedido.historico.push(historico('APROVAR_SOLICITACAO'));
      } else {
        if (!dados.motivo?.trim()) return erro('Informe o motivo da negativa.', 422);
        pedido.status = 'NEGADA';
        pedido.motivoNegacao = dados.motivo.trim();
        pedido.historico.push(historico('NEGAR_SOLICITACAO'));
      }
      salvar('solicitacoes-patrimoniais', pedidos);
      return json(pedido);
    }

    const arquivoRota = /^\/projetos\/arquivo-demo\/([^/]+)$/.exec(rota);
    if (arquivoRota && metodo === 'GET') {
      const arquivo = await arquivoLocal(arquivoRota[1]);
      return arquivo ? new Response(arquivo, { headers: { 'Content-Type': arquivo.type } }) : erro('Arquivo não encontrado.', 404);
    }
    if (rota === '/projetos/catalogo' && metodo === 'GET') return projetos || editaPadrao || confereItensPba ? json(catalogo) : erro('Acesso restrito.', 403);
    if (rota === '/projetos/conferencia-unidades' && metodo === 'GET') {
      if (!projetos) return erro('Acesso restrito.', 403);
      return json([...selecao.values()].filter(unidade => unidade.ativo).map(({ id, nome, tipo, distrito }) => {
        const { totalSetores, setoresConferidos, setoresFora, documento } = consolidarPlanta(id);
        return { id, nome, tipo, distrito, setores: totalSetores, conferidos: setoresConferidos, fora: setoresFora, temPba: Boolean(documento) };
      }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    }
    const setoresForaPba = /^\/projetos\/unidades\/([^/]+)\/setores-fora-pba$/.exec(rota);
    if (setoresForaPba && metodo === 'PUT') {
      if (!projetos) return erro('Acesso restrito.', 403);
      const [, id] = setoresForaPba;
      const { documentoId, setores: selecionados } = JSON.parse(opcoes.body);
      if (documentoId !== pbasAprovadas(id)[0]?.id || !documentoId) return erro('A PBA atual mudou. Recarregue a unidade.', 409);
      if (!Array.isArray(selecionados) || !selecionados.length || selecionados.length > 100 ||
        new Set(selecionados.map(item => item.id)).size !== selecionados.length) return erro('Confira os setores selecionados.', 422);
      const salas = setoresAtivos(id);
      if (selecionados.some(item => !salas.some(sala => sala.id === item.id))) return erro('Selecione setores da unidade.', 422);
      if (selecionados.some(item => {
        const sala = salas.find(local => local.id === item.id);
        return (sala.versaoPba ?? 0) !== item.versao || sala.pbaOficialId === documentoId || sala.foraPbaDocumentoId === documentoId;
      })) return erro('A conferência mudou. Recarregue a unidade.', 409);
      const ids = new Set(selecionados.map(item => item.id));
      salvar('setores-demo', setores.map(sala => ids.has(sala.id)
        ? { ...sala, foraPbaDocumentoId: documentoId, versaoPba: (sala.versaoPba ?? 0) + 1 } : sala));
      return new Response(null, { status: 204 });
    }
    const conferencia = /^\/projetos\/unidades\/([^/]+)\/(?:conferencia-setores|setores\/([^/]+)\/pba)$/.exec(rota);
    if (conferencia) {
      const [, id, setorId] = conferencia;
      if (!projetos && !confereItensPba && !(metodo === 'GET' && ['INVENTARIO_GERENCIAR', 'PADRONIZACAO_GERENCIAR', 'CONFIGURACOES_GERENCIAR', 'MANUTENCAO_TRIAR'].some(pode))) {
        return erro('Acesso restrito.', 403);
      }
      const unidade = selecao.get(id);
      if (!unidade) return erro('Unidade não encontrada.', 404);
      const documentosGestao = pbasAprovadas(id);
      const salas = setoresAtivos(id);
      const doChamado = projetos ? chamados.filter(item => item.tipo === 'CIVIL' && item.unidade.id === id &&
        item.adequacaoPlaca?.nomeSolicitado && !item.adequacaoPlaca.conferidaEm &&
        !['ENCERRADA', 'NEGADA'].includes(item.status)).map(item => ({
        id: item.id, numero: item.numero, adequacaoPlaca: item.adequacaoPlaca,
        setores: item.setores.map(local => ({ setorId: local.setor.id })),
        fotos: (item.fotos ?? []).filter(foto => !foto.split('/').at(-1).startsWith('arte-')),
      })) : [];
      if (metodo === 'GET' && !setorId) {
        const contagem = new Map();
        for (const bem of inventario(id)) {
          const setorIdDoBem = salas.some(sala => sala.id === bem.setor?.id) ? bem.setor.id : null;
          const chave = `${setorIdDoBem ?? ''}:${bem.tipoEquipamento.id}`;
          contagem.set(chave, { setorId: setorIdDoBem, tipoEquipamento: bem.tipoEquipamento,
            quantidade: (contagem.get(chave)?.quantidade ?? 0) + 1 });
        }
        return json({ ...unidade, setores: salas.map(sala => ({ ...sala, versaoPba: sala.versaoPba ?? 0,
          pbaOficial: documentosGestao.find(doc => doc.id === sala.pbaOficialId) ?? null, itensPba: sala.itensPba ?? [],
        })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), documentosGestao, inventario: [...contagem.values()], chamados: doChamado });
      }
      if (metodo === 'PUT' && setorId) {
        const sala = salas.find(item => item.id === setorId);
        if (!sala) return erro('Setor ativo não encontrado nesta unidade.', 404);
        const dados = JSON.parse(opcoes.body);
        const nome = dados.nome?.trim();
        if (!nome || nome.length < 2 || nome.length > 80 || !documentosGestao.some(doc => doc.id === dados.documentoId)) {
          return erro('Informe o nome oficial e selecione a PBA aprovada desta unidade.', 422);
        }
        if ((sala.versaoPba ?? 0) !== dados.versao || setores.some(outro => outro.unidadeId === id && outro.id !== setorId &&
          outro.nome.toLowerCase() === nome.toLowerCase())) return erro('O setor foi atualizado ou este nome já está em uso.', 409);
        if (!projetos) {
          if (nome !== sala.nome || dados.chamadoId || dados.processoSei || dados.confirmouAprovacao) {
            return erro('A validação e a alteração do nome oficial são feitas em Projetos.', 403);
          }
          if (documentosGestao[0]?.id !== dados.documentoId) return erro('A PBA atual mudou. Recarregue a unidade.', 409);
          if (sala.foraPbaDocumentoId === dados.documentoId) return erro('Projetos precisa revisar este setor marcado como fora da planta.', 409);
        }
        const mudouNome = sala.pbaOficialId && !sala.nomePbaPendente && sala.nome !== nome;
        const chamado = doChamado.find(item => item.id === dados.chamadoId && item.adequacaoPlaca.nomeSolicitado === nome &&
          item.fotos.length && item.setores.some(local => local.setorId === setorId));
        if (mudouNome && (!chamado || !dados.confirmouAprovacao || (dados.processoSei?.trim().length ?? 0) < 5)) {
          return erro('Vincule o chamado com foto e confirme a aprovação no SEI.', 422);
        }
        if (!Array.isArray(dados.itens) || dados.itens.length > 500 || Boolean(dados.semItensNaPlanta) === Boolean(dados.itens.length) || new Set(dados.itens.map(item => item.tipoEquipamentoId)).size !== dados.itens.length ||
          dados.itens.some(item => !catalogo.some(tipo => tipo.id === item.tipoEquipamentoId) || !Number.isInteger(item.quantidade) ||
            item.quantidade < 0 || item.quantidade > 1000000)) return erro('Confira os itens e as quantidades.', 422);
        const atualizada = { ...sala,
          ...(projetos && { nome, nomeLevantamento: sala.nomeLevantamento ?? sala.nome }),
          nomePbaPendente: !projetos && (!sala.pbaOficialId || Boolean(sala.nomePbaPendente)),
          pbaOficialId: dados.documentoId, versaoPba: dados.versao + 1,
          ...(sala.foraPbaDocumentoId === dados.documentoId && { foraPbaDocumentoId: null }), ambienteReferencia: dados.ambienteReferencia,
          ...(mudouNome && { processoSeiPba: dados.processoSei.trim(), chamadoPlacaPbaId: chamado.id }),
          itensPba: dados.itens.map(item => ({ quantidade: item.quantidade, itemReferencia: item.itemReferencia,
            tipoEquipamento: catalogo.find(tipo => tipo.id === item.tipoEquipamentoId) })),
        };
        salvar('setores-demo', setores.map(item => item.id === setorId ? atualizada : item));
        if (mudouNome) salvarChamados(chamados.map(item => item.id === chamado.id
          ? { ...item, adequacaoPlaca: { ...item.adequacaoPlaca, conferidaEm: agora() } } : item));
        return new Response(null, { status: 204 });
      }
    }
    const unidadeRota = /^\/projetos\/unidades\/([^/]+)(?:\/(layout|padronizacao)(?:\/([^/]+))?)?$/.exec(rota);
    if (unidadeRota) {
      const [, id, acao, registro] = unidadeRota;
      const unidade = selecao.get(id);
      if (!unidade) return erro('Unidade não encontrada.', 404);
      const editandoPadrao = metodo === 'PUT' && acao === 'padronizacao' && !registro;
      const consultando = metodo === 'GET' && !acao;
      if (editandoPadrao ? !editaPadrao : !(projetos || (consultando && (editaPadrao || pode('INVENTARIO_GERENCIAR'))))) {
        return erro('Acesso restrito.', 403);
      }
      const documentosGestao = (fichas[id]?.documentosGestao ?? []).filter(doc => doc.tipo === 'PBA');
      const legado = padroes[id];
      const padrao = padronizacoes[id] ?? (legado ? { versao: 1, itens: legado.itens.map(({ tipoEquipamento, minimo }) => ({
        tipoEquipamento, minimo, maximo: null,
      })) } : null);
      if (consultando) {
        const { itens: planta, ...pba } = consolidarPlanta(id);
        const inventarioLocal = new Map();
        for (const bem of inventario(id)) {
          const tipo = bem.tipoEquipamento.id;
          inventarioLocal.set(tipo, (inventarioLocal.get(tipo) ?? 0) + 1);
        }
        const itensPadrao = new Map(padrao?.itens.map(item => [item.tipoEquipamento.id, item]));
        const comparacao = catalogo.filter(tipo => inventarioLocal.has(tipo.id) || planta.has(tipo.id) || itensPadrao.has(tipo.id))
          .map(tipoEquipamento => ({ tipoEquipamento, minimo: itensPadrao.get(tipoEquipamento.id)?.minimo ?? null,
            maximo: itensPadrao.get(tipoEquipamento.id)?.maximo ?? null, planta: planta.get(tipoEquipamento.id) ?? null,
            inventario: inventarioLocal.get(tipoEquipamento.id) ?? 0 }))
          .sort((a, b) => a.tipoEquipamento.nome.localeCompare(b.tipoEquipamento.nome, 'pt-BR'));
        return json({ ...unidade, documentosGestao, padronizacaoPatrimonial: padrao, pba, comparacao, padraoPba: legado ?? null,
          ...(projetos && { registrosLayout: layouts.filter(item => item.unidadeId === id),
            programacoesManutencao: cronogramas.filter(item => item.unidadeId === id && item.tipo === 'ALTERACAO_LAYOUT') }),
          tiposSemPadrao: comparacao.filter(item => item.inventario && item.minimo === null).length });
      }
      const dados = JSON.parse(opcoes.body || '{}');
      if (editandoPadrao) {
        if (!Array.isArray(dados.itens) || !dados.itens.length || dados.itens.length > 1000 ||
          new Set(dados.itens.map(item => item.tipoEquipamentoId)).size !== dados.itens.length ||
          dados.itens.some(item => !catalogo.some(tipo => tipo.id === item.tipoEquipamentoId) ||
            !Number.isInteger(item.minimo) || item.minimo < 0 || item.minimo > 1000000 ||
            (item.maximo !== null && (!Number.isInteger(item.maximo) || item.maximo < item.minimo || item.maximo > 1000000)) ||
            'aprovado' in item) || 'documentoId' in dados) return erro('Confira os itens e os limites patrimoniais.', 422);
        if (dados.versao !== (padrao?.versao ?? 0)) return erro('O padrão foi atualizado. Recarregue o cadastro.', 409);
        const atualizado = { versao: dados.versao + 1, itens: dados.itens.map(({ minimo, maximo, tipoEquipamentoId }) =>
          ({ minimo, maximo, tipoEquipamento: catalogo.find(tipo => tipo.id === tipoEquipamentoId) })) };
        salvar('padronizacao-patrimonial', { ...padronizacoes, [id]: atualizado });
        return new Response(null, { status: 204 });
      }
      if (acao === 'layout' && ['POST', 'PATCH'].includes(metodo)) {
        const anterior = layouts.find(item => item.id === registro && item.unidadeId === id);
        const pba = documentosGestao.find(doc => doc.id === dados.pbaId);
        if (registro && !anterior) return erro('Registro não encontrado.', 404);
        if (!dados.titulo?.trim() || !dados.descricao?.trim() || (dados.pbaId && !pba)) return erro('Confira os dados da alteração.', 422);
        const novo = { ...dados, id: anterior?.id ?? crypto.randomUUID(), unidadeId: id, criadoEm: anterior?.criadoEm ?? agora(), pba };
        salvar('layouts-projetos', [novo, ...layouts.filter(item => item.id !== novo.id)]);
        return json(novo, anterior ? 200 : 201);
      }
      return erro('Ação indisponível.', 404);
    }

    const placaRota = /^\/projetos\/placas(?:\/([^/]+)\/pdf)?$/.exec(rota);
    if (placaRota) {
      const modelos = carregar('modelos-placa', []);
      if (metodo === 'GET' && !placaRota[1]) {
        if (projetos && url.searchParams.get('vigentes') !== '1') return json(modelos);
        const chaves = new Set();
        return json(modelos.filter(modelo => {
          const chave = `${modelo.titulo}:${modelo.aplicacao}`;
          if (chaves.has(chave)) return false;
          chaves.add(chave);
          return true;
        }));
      }
      if (metodo === 'GET' && modelos.some(modelo => modelo.id === placaRota[1])) {
        const pdf = await arquivoLocal(placaRota[1]);
        if (pdf) return new Response(pdf, { headers: { 'Content-Type': 'application/pdf' } });
      }
      if (metodo !== 'POST' || !projetos) return erro('Ação indisponível.', 404);
      const { arquivo, titulo, revisao, aplicacao } = Object.fromEntries(opcoes.body);
      if (!titulo?.trim() || !revisao?.trim() || arquivo?.type !== 'application/pdf' || !arquivo.size || arquivo.size > 5 * 1024 * 1024
          || await arquivo.slice(0, 5).text() !== '%PDF-') return erro('Informe os dados do manual e selecione um PDF de até 5 MB.', 422);
      const modelo = { id: crypto.randomUUID(), titulo, revisao, aplicacao, criadoEm: agora() };
      await arquivoLocal(modelo.id, arquivo);
      salvar('modelos-placa', [modelo, ...modelos]);
      return json(modelo, 201);
    }
    return null;
  }

  window.sgpPatrimonioDemo = { atender, vinculada, validarVinculo, resolverPredio };
})();
