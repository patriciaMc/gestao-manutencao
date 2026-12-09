(() => {
  const TIPO = 'COMUNICACAO_INTERSETORIAL';
  const finais = ['CONCLUIDA', 'NEGADA', 'ENCERRADA', 'BAIXADO'];

  function areas(usuario) {
    if (usuario.perfil !== 'OPERADOR') return [];
    const setor = {
      ADMINISTRATIVO_PATRIMONIO: 'PATRIMONIO', TRIAGEM_PATRIMONIO: 'PATRIMONIO',
      ADMINISTRATIVO_CIVIL: 'CIVIL', TRIAGEM_CIVIL: 'CIVIL',
      ADMINISTRATIVO_EQUIPAMENTOS: 'EQUIPAMENTO', TRIAGEM_EQUIPAMENTOS: 'EQUIPAMENTO',
    }[usuario.tipoConta];
    const permissoes = usuario.permissoes ?? [];
    const permitidas = [];
    if (permissoes.includes('INVENTARIO_GERENCIAR') || permissoes.includes('SOLICITACOES_GERENCIAR')
      || (usuario.tipoConta === 'ADMINISTRATIVO_PATRIMONIO' && permissoes.includes('ATAS_GERENCIAR'))) permitidas.push('PATRIMONIO');
    if (permissoes.includes('MANUTENCAO_CONSULTAR')) permitidas.push('CIVIL', 'EQUIPAMENTO');
    return setor ? permitidas.filter(area => area === setor) : permitidas;
  }

  const normalizar = valor => String(valor ?? '').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
  const corresponde = (termo, campos) => campos.some(valor => normalizar(valor).includes(normalizar(termo)));

  async function atender(contexto) {
    const { rota, metodo, url, opcoes, atual, perfis, carregar, salvar, carregarChamados, salvarChamados,
      bensIniciais, unidadesIniciais, categoriasIniciais, solicitacoesIniciais, guardarFoto, camposChamado, json, erro } = contexto;
    const partes = rota.split('/').filter(Boolean);
    const [recurso, id, acao] = partes;
    if (!['planejador', 'bens-integrados', 'gestao-bens', 'monitoramento-sla', 'comunicacao'].includes(recurso)) return null;
    const entrada = () => typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : Object.fromEntries(opcoes.body ?? []);
    const salvo = (dados, status = 200) => json(dados, status);
    const semCorpo = () => new Response(null, { status: 204 });

    if (recurso === 'comunicacao') {
      if (!areas(atual).length) return erro('A Central Interna é restrita às equipes autorizadas.', 403);
      const contas = [...new Map([...perfis.values()].map(p => [p.id, p])).values()].filter(p => areas(p).length && p.ativo !== false);
      const chave = 'conversas-internas';
      const topicos = carregar(chave, []);
      const privado = url.searchParams.get('canal') === 'privadas';
      const visivel = topico => Boolean(topico.destino) || topico.participantes.includes(atual.id);
      const publica = topico => topico.destino ? 'setores' : 'privadas';
      const destinoValido = destino => ['TODOS', 'PATRIMONIO', 'CIVIL', 'EQUIPAMENTO'].includes(destino);
      const href = topico => `/conversas?canal=${publica(topico)}&topico=${topico.id}`;
      const novaMensagem = texto => ({ id: crypto.randomUUID(), texto, criadoEm: new Date().toISOString(),
        autor: { id: atual.id, nome: atual.nome, perfil: atual.perfil } });
      function avisar(topico, criadoEm) {
        const avisos = carregar('avisos-chat', {});
        for (const pessoa of contas) {
          if (pessoa.id === atual.id) continue;
          const recebe = topico.destino
            ? topico.destino === 'TODOS' || areas(pessoa).includes(topico.destino) || pessoa.id === topico.autorId
            : topico.participantes.includes(pessoa.id);
          if (!recebe) continue;
          const aviso = { id: crypto.randomUUID(), tipo: TIPO, titulo: topico.destino ? 'Nova mensagem entre setores' : 'Nova mensagem privada',
            mensagem: topico.destino ? topico.assunto : 'Abra a conversa na Central de Comunicação.', href: href(topico), criadoEm, lidaEm: null };
          avisos[pessoa.id] = [aviso, ...(avisos[pessoa.id] ?? [])];
        }
        salvar('avisos-chat', avisos);
      }
      function referencia(ref) {
        if (!ref) return null;
        const { tipo, codigo, registroId } = ref;
        if (tipo === 'BEM') {
          const bem = carregar('bens', bensIniciais).find(b => registroId ? b.id === registroId : b.tombamento === codigo);
          return bem ? { tipo, id: bem.id, codigo: bem.tombamento, titulo: bem.descricao, unidade: bem.unidade?.nome,
            href: '/historico-do-bem/' + bem.id, status: null } : null;
        }
        if (!['MAN', 'SOL'].includes(tipo)) return null;
        const itens = tipo === 'MAN' ? carregarChamados() : carregar('solicitacoes-patrimoniais', solicitacoesIniciais);
        const numero = Number(codigo?.toUpperCase().replace(new RegExp('^' + tipo + '-?'), ''));
        const item = itens.find(c => registroId ? c.id === registroId : c.numero === numero);
        return item ? { tipo, id: item.id, codigo: tipo + '-' + String(item.numero).padStart(4, '0'),
          titulo: item.titulo, unidade: item.unidade?.nome ?? item.unidadeOrigem?.nome,
          href: (tipo === 'MAN' ? '/manutencoes/' : '/solicitacoes/') + item.id, status: item.status } : null;
      }
      if (metodo === 'GET' && id === 'pessoas') {
        const busca = (url.searchParams.get('busca') ?? '').trim();
        return salvo(busca.length < 2 ? [] : contas.filter(p => p.id !== atual.id && corresponde(busca, [p.nome, p.funcao]))
          .slice(0, 30).map(p => ({ id: p.id, nome: p.nome, funcao: p.funcao, tipoConta: p.tipoConta, areas: areas(p) })));
      }
      if (metodo === 'GET' && !id) {
        const pagina = Math.max(1, Number(url.searchParams.get('pagina')) || 1);
        const lista = topicos.filter(t => visivel(t) && privado === !t.destino).sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm));
        return salvo({ topicos: lista.slice((pagina - 1) * 20, pagina * 20).map(({ id, assunto, destino, atualizadaEm }) =>
          ({ id, assunto, destino, atualizadaEm })), total: lista.length });
      }
      if (metodo === 'POST' && !id) {
        const dados = entrada();
        const assunto = dados.assunto?.trim();
        const texto = dados.texto?.trim();
        if (!assunto || assunto.length < 3 || assunto.length > 120 || !texto || texto.length > 2000) {
          return erro('Informe um assunto e uma mensagem válidos.', 422);
        }
        const priv = dados.canal === 'privadas';
        const pessoas = Array.isArray(dados.pessoas) ? [...new Set(dados.pessoas.filter(p => p !== atual.id))] : [];
        if (priv ? !pessoas.length || pessoas.length > 15 || pessoas.some(p => !contas.some(c => c.id === p))
          : dados.canal !== 'setores' || !destinoValido(dados.destino)) return erro('Confira os destinatários.', 422);
        const ref = referencia(dados.referencia);
        if (dados.referencia && !ref) return erro('Referência não encontrada.', 422);
        const mensagem = novaMensagem(texto);
        const topico = { id: crypto.randomUUID(), assunto, autorId: atual.id, destino: priv ? null : dados.destino,
          participantes: priv ? [atual.id, ...pessoas] : [], referencia: ref && { tipo: ref.tipo, registroId: ref.id },
          atualizadaEm: mensagem.criadoEm, mensagens: [mensagem] };
        salvar(chave, [topico, ...topicos]);
        avisar(topico, mensagem.criadoEm);
        return salvo({ id: topico.id }, 201);
      }
      const topico = topicos.find(t => t.id === id && visivel(t));
      if (!topico) return erro('Conversa não encontrada.', 404);
      if (metodo === 'GET' && !acao) return salvo({ id, assunto: topico.assunto, destino: topico.destino,
        pessoas: contas.filter(p => topico.participantes.includes(p.id)).map(p => ({ id: p.id, nome: p.nome })),
        referencia: referencia(topico.referencia) });
      if (metodo === 'GET' && partes[3] === 'eventos') return erro('Atualização periódica na demonstração.', 501);
      if (metodo === 'GET' && acao === 'mensagens') {
        const depois = url.searchParams.get('depois') ?? '';
        return salvo(topico.mensagens.filter(m => m.criadoEm > depois).slice(-500));
      }
      if (metodo === 'POST' && partes[3] === 'lida') {
        const { ate } = entrada();
        const avisos = carregar('avisos-chat', {});
        avisos[atual.id] = (avisos[atual.id] ?? []).map(aviso =>
          aviso.href === href(topico) && !aviso.lidaEm && aviso.criadoEm <= ate ? { ...aviso, lidaEm: new Date().toISOString() } : aviso);
        salvar('avisos-chat', avisos);
        return semCorpo();
      }
      if (metodo === 'POST' && acao === 'mensagens') {
        const texto = entrada().texto?.trim();
        if (!texto || texto.length > 2000) return erro('Informe uma mensagem válida.', 422);
        const mensagem = novaMensagem(texto);
        salvar(chave, topicos.map(t => t.id === id
          ? { ...t, atualizadaEm: mensagem.criadoEm, mensagens: [...t.mensagens, mensagem] } : t));
        avisar(topico, mensagem.criadoEm);
        return salvo(mensagem, 201);
      }
      return erro('Operação indisponível.', 404);
    }

    if (recurso === 'planejador') {
      if (atual.perfil === 'SEM_ACESSO') return erro('Acesso restrito.', 403);
      const chave = 'planejador-' + atual.id;
      const tarefas = carregar(chave, []);
      if (metodo === 'GET' && !id) return salvo(tarefas);
      if (id && !tarefas.some(tarefa => tarefa.id === id)) return erro('Tarefa não encontrada.', 404);
      if (metodo === 'DELETE' && id) {
        salvar(chave, tarefas.filter(tarefa => tarefa.id !== id));
        return semCorpo();
      }
      const { titulo, descricao, estado, prazo } = entrada();
      const dados = { ...(titulo !== undefined && { titulo: titulo.trim() }), ...(descricao !== undefined && { descricao }),
        ...(prazo !== undefined && { prazo }), ...(estado !== undefined && { estado }) };
      if (metodo === 'POST' && !id && dados.titulo) {
        const tarefa = { id: crypto.randomUUID(), estado: 'A_FAZER', ...dados };
        salvar(chave, [tarefa, ...tarefas]);
        return salvo(tarefa, 201);
      }
      if (metodo === 'PATCH' && id) {
        const tarefa = { ...tarefas.find(t => t.id === id), ...dados };
        salvar(chave, tarefas.map(t => t.id === id ? tarefa : t));
        return salvo(tarefa);
      }
      return erro('Confira os dados da tarefa.', 422);
    }

    const grupos = areas(atual);
    if (!grupos.length) return erro('A equipe interna tem acesso a esta área.', 403);

    if (recurso === 'monitoramento-sla') {
      const lista = carregarChamados();
      if (metodo === 'GET' && !id) {
        const tipo = url.searchParams.get('tipo');
        if (!['CIVIL', 'EQUIPAMENTO'].includes(tipo) || !grupos.includes(tipo)) return erro('Painel de outro setor.', 403);
        const busca = url.searchParams.get('busca') ?? '';
        const itens = lista.filter(m => m.tipo === tipo && corresponde(busca,
          [m.titulo, m.descricaoProblema, m.unidade?.nome, m.contrato?.prestador?.nome, m.tombamentoReferencia,
            m.equipamento?.tombamento, 'MAN-' + String(m.numero).padStart(4, '0')]))
          .sort((a, b) => b.numero - a.numero);
        return salvo({ itens: itens.slice(0, 500), total: itens.length });
      }
      if (metodo === 'PATCH' && acao === 'prazo') {
        if (!grupos.includes('EQUIPAMENTO') || !atual.permissoes.some(p => ['MANUTENCAO_TRIAR', 'MANUTENCAO_FISCALIZAR'].includes(p))) return erro('Acesso restrito.', 403);
        const chamado = lista.find(m => m.id === id && m.tipo === 'EQUIPAMENTO' && !finais.includes(m.status));
        if (!chamado) return erro('Chamado de equipamentos indisponível.', 404);
        const { prazo } = entrada();
        if (prazo && prazo < chamado.criadoEm) return erro('O prazo deve ser posterior à abertura.', 422);
        salvarChamados(lista.map(m => m.id === id ? { ...m, slaEquipamentoVenceEm: prazo } : m));
        return semCorpo();
      }
    }

    const bens = carregar('bens', bensIniciais);
    const controle = carregar('controle-bens-operacao', {});
    const busca = url.searchParams.get('busca') ?? '';
    const bem = bens.find(b => b.id === id);
    const ficha = b => ({ ...b, controle: controle[b.id] ?? null });
    const encontra = b => corresponde(busca, [b.tombamento, b.descricao, b.unidade?.nome, controle[b.id]?.numeroEmenda]);

    if (recurso === 'gestao-bens') {
      if (!grupos.includes('PATRIMONIO') || !atual.permissoes.some(p => ['INVENTARIO_GERENCIAR', 'ATAS_GERENCIAR'].includes(p))) return erro('Acesso restrito.', 403);
      if (metodo === 'GET' && !id) {
        const modulo = url.searchParams.get('modulo');
        const inicio = (Math.max(1, Number(url.searchParams.get('pagina')) || 1) - 1) * 30;
        const itens = bens.filter(b => encontra(b) && (modulo !== 'emendas' || url.searchParams.has('incluirTodos') || b.emendaParlamentar));
        return salvo({ itens: itens.slice(inicio, inicio + 30).map(ficha), mais: itens.length > inicio + 30 });
      }
      if (metodo === 'PATCH' && bem) {
        if (!atual.permissoes.includes('INVENTARIO_GERENCIAR')) return erro('Acesso restrito.', 403);
        const dados = entrada();
        if (acao === 'depreciacao') {
          if (bem.valorAquisicao == null || Number(bem.valorAquisicao) < dados.valorResidual
            || dados.vidaUtilMeses < 1) return erro('Confira o valor de aquisição, o residual e a vida útil.', 422);
          const registro = { ...controle[id], ...dados };
          salvar('controle-bens-operacao', { ...controle, [id]: registro });
          return salvo(registro);
        }
        if (acao === 'emenda') {
          const { emendaParlamentar, ...referencia } = dados;
          if (emendaParlamentar && !referencia.numeroEmenda) return erro('Informe o número da emenda.', 422);
          const registro = { ...controle[id], ...(emendaParlamentar ? referencia : { numeroEmenda: null, autorEmenda: null, processoSeiEmenda: null }) };
          salvar('controle-bens-operacao', { ...controle, [id]: registro });
          const atualizado = { ...bem, emendaParlamentar };
          salvar('bens', bens.map(b => b.id === id ? atualizado : b));
          return salvo({ ...atualizado, controle: registro });
        }
      }
    }

    if (recurso === 'bens-integrados') {
      if (metodo === 'GET' && !id) return salvo(bens.filter(encontra).slice(0, 40));
      const categorias = carregar('categorias-civis', categoriasIniciais).filter(c => c.ativo !== false);
      if (metodo === 'GET' && id === 'categorias-civis') return salvo(categorias);
      if (!bem) return erro('Bem não encontrado.', 404);
      const chave = 'recados-bem-' + id;
      const recados = carregar(chave, []);
      const manutencoes = carregarChamados();
      if (metodo === 'GET' && !acao) {
        const patrimoniais = carregar('solicitacoes-patrimoniais', solicitacoesIniciais);
        return salvo({ bem, setor: grupos.length === 1 ? grupos[0] : null, recados,
          manutencoes: manutencoes.filter(m => m.infraestruturaBemId === id || m.equipamento?.id === id || m.equipamentoId === id || m.tombamentoReferencia === bem.tombamento)
            .map(m => ({ ...m, tombamentoReferencia: m.tombamentoReferencia ?? m.equipamento?.tombamento })),
          solicitacoes: patrimoniais.filter(s => s.equipamento?.id === id || s.equipamentoId === id || s.numerosPatrimonio?.includes(bem.tombamento)),
        });
      }
      function registrar(assunto, destino, texto, titulo) {
        const criadoEm = new Date().toISOString();
        const recado = { id: crypto.randomUUID(), assunto, destino, texto, tombamento: bem.tombamento, criadoEm, autor: { nome: atual.nome } };
        salvar(chave, [recado, ...recados]);
        const avisos = carregar('avisos-chat', {});
        for (const pessoa of new Map([...perfis.values()].map(u => [u.id, u])).values()) {
          if (pessoa.id === atual.id || (destino === 'TODOS' ? !areas(pessoa).length : !areas(pessoa).includes(destino))) continue;
          const aviso = { id: crypto.randomUUID(), tipo: TIPO, titulo, mensagem: 'Patrimônio ' + bem.tombamento,
            href: '/historico-do-bem/' + id, criadoEm, lidaEm: null };
          avisos[pessoa.id] = [aviso, ...(avisos[pessoa.id] ?? [])];
        }
        salvar('avisos-chat', avisos);
        return recado;
      }
      if (metodo === 'POST' && acao === 'recados') {
        const { assunto, destino, texto } = entrada();
        if (!texto || texto.trim().length < 3 || (assunto === 'AVALIAR_BAIXA' && destino !== 'PATRIMONIO')) return erro('Confira o recado e o destino.', 422);
        return salvo(registrar(assunto, destino, texto.trim(), assunto === 'AVALIAR_BAIXA' ? 'Solicitação de avaliação de baixa' : 'Novo recado entre setores'), 201);
      }
      if (metodo === 'POST' && acao === 'infraestrutura') {
        if (!grupos.includes('PATRIMONIO') || bem.status === 'BAIXADO') return erro('O Patrimônio abre a solicitação de infraestrutura.', 403);
        const { unidadeId, categoriaCivilId, localAfetado, descricao } = entrada();
        const unidade = carregar('unidades', unidadesIniciais).find(u => u.id === unidadeId && u.ativo !== false);
        const categoria = categorias.find(c => c.id === categoriaCivilId);
        const arquivos = opcoes.body?.getAll('fotos') ?? [];
        if (!unidade || !categoria || !localAfetado || !descricao || !arquivos.some(f => f.size)) return erro('Informe o local e anexe uma foto.', 422);
        const fotos = [];
        for (const arquivo of arquivos) {
          const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[arquivo.type];
          if (!ext || arquivo.size > 5 * 1024 * 1024 || arquivos.length > 4) return erro('Envie até quatro fotos JPG, PNG ou WebP de até 5 MB.', 422);
          const caminho = '/uploads/solicitacoes/foto-' + crypto.randomUUID() + '.' + ext;
          await guardarFoto(caminho, arquivo);
          fotos.push(caminho);
        }
        const chamado = { ...camposChamado, id: crypto.randomUUID(), numero: Math.max(0, ...manutencoes.map(m => m.numero)) + 1,
          tipo: 'CIVIL', titulo: 'Infraestrutura para instalação · ' + bem.tombamento, tombamentoReferencia: bem.tombamento,
          infraestruturaBemId: id, descricaoProblema: descricao, unidade, localAfetado, categoriaCivil: categoria, categoriaCivilId, fotos,
          criadoEm: new Date().toISOString(), status: 'PENDENTE_APROVACAO', solicitante: { id: atual.id, nome: atual.nome } };
        salvarChamados([chamado, ...manutencoes]);
        registrar('INFRAESTRUTURA', 'CIVIL', chamado.titulo + ' · ' + unidade.nome + '\n' + descricao, 'Infraestrutura para instalação');
        return salvo(chamado, 201);
      }
      if (metodo === 'PATCH' && acao === 'vincular-civil') {
        if (!grupos.includes('CIVIL') || !atual.permissoes.some(p => ['MANUTENCAO_ESCREVER', 'MANUTENCAO_TRIAR', 'MANUTENCAO_AVALIAR'].includes(p))) return erro('A vinculação é feita pela equipe de Civil.', 403);
        const chamado = manutencoes.find(m => m.numero === entrada().numero && m.tipo === 'CIVIL' && m.unidade.id === bem.unidade.id);
        if (!chamado) return erro('Chamado civil não encontrado na unidade do bem.', 404);
        if (chamado.infraestruturaBemId && chamado.infraestruturaBemId !== id) return erro('Chamado já vinculado a outro patrimônio.', 409);
        salvarChamados(manutencoes.map(m => m.id === chamado.id ? { ...m, infraestruturaBemId: id, tombamentoReferencia: bem.tombamento } : m));
        return semCorpo();
      }
    }
    return erro('Ação indisponível.', 404);
  }

  window.sgpOperacaoDemo = { atender, areas, TIPO };
})();
