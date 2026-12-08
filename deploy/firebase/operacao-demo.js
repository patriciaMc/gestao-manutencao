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
    if (!['planejador', 'bens-integrados', 'gestao-bens', 'monitoramento-sla'].includes(recurso)) return null;
    const entrada = () => typeof opcoes.body === 'string' ? JSON.parse(opcoes.body) : Object.fromEntries(opcoes.body ?? []);
    const salvo = (dados, status = 200) => json(dados, status);
    const semCorpo = () => new Response(null, { status: 204 });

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
