# Gestão de Unidades e Infraestrutura — etapa inicial

Base: integracao-inventario. A tela Minha unidade expõe identificação, endereço, e-mail, responsável, setores, telefone, coordenação, apoio, Vila da Saúde, splash, elevador, plataforma elevatória, escada rolante e PBA. Endereço e e-mail são lidos do cadastro central. O perfil Unidade pode atualizar os dados cadastrais e salvar os resíduos em um formulário próprio. A unidade pode anexar laudos e PBA aprovado em sua ficha. A API oculta o cadastro técnico de SCI e recusa alterações técnicas pelo perfil Unidade. Operadores com CONFIGURACOES_GERENCIAR ou MANUTENCAO_TRIAR mantêm a visão completa.

SCI inicial: cadastro por edificação, existência PPCI/RPCI/Habite-se/atestado/reforma, órgão emissor, processo, RE, aprovação, emissão, validade, documentação histórica CBVJ, migração e-SCI e quantitativos. Não presumir irregularidade pela ausência de PPCI. Não presumir quantitativo zero.

Armazenamento: usa o JSON dadosGestao existente, sem migração destrutiva; atualização parcial com bloqueio de linha preserva campos não editados. Auditoria existente. Não há exclusão de edificações na interface inicial.

## Pendências antes de produção

- Rodar npm ci, prisma generate, lint, build e testes nos dois projetos. Testar API com tokens Unidade e Operador (GET/PATCH e anexos), incluindo tentativas de acesso a outra unidade.
- Rever permissões SCI específicas, histórico/versionamento documental, anexos SCI protegidos, inventário individual, brigada individualizada, inspeções, vistorias, pendências, alertas, relatórios, integração chamados/PCI e cadastro de imóveis/áreas/roçada. Esta etapa não implementa esses fluxos completos.
- Validar concorrência e conservação de registros antigos; a presença legada de hidrantes/bombas/sprinklers não é automaticamente convertida para edificações.
- Validar data, justificativa e referência documental com responsável técnico; nenhum prazo normativo é presumido.
- Não publicar nem mesclar antes de revisão e testes.

## Importação SCI e layout
Importação exclusiva das três abas SCI exportadas como CSV UTF-8 (não XLSX direto). Administrador com CONFIGURACOES_GERENCIAR; prévia sem gravação, confirmação com verificação da versão dos dados, transação e auditoria. Nome exato da unidade ativa e nome de edificação único por unidade; referência da edificação vincula as três tabelas dentro do lote. Campos vazios/DESCONHECIDO preservam valores, zero explícito é aceito. Sem upload de documentos. Elevador de passageiros e plataforma elevatória de acessibilidade permanecem campos independentes no JSON existente. Testes unitários adicionados; executar build, lint, cobertura e testes reais de RBAC e concorrência antes de merge. A importação utiliza arquivos CSV, inclusive exportados do modelo Excel já entregue.

## Local da importação em massa
A importação SCI fica exclusivamente na página inicial Gestão das unidades (sem unidade selecionada), para operador com CONFIGURACOES_GERENCIAR. A seleção de unidade abre apenas o cadastro individual; voltar à gestão retorna à importação. O resultado do lote permanece visível sem recarregar a página. A API de importação e suas permissões permanecem inalteradas.

## Projetos e padronização patrimonial

A permissão **Gerenciar projetos, PBAs e modelos de placas**, atribuída em Configurações → Usuários, habilita a área **Projetos**. A equipe seleciona a unidade, reaproveita ou anexa uma PBA na ficha existente e informa a referência e a data da aprovação. O cadastro de cada tipo de item usa o catálogo patrimonial e registra o mínimo e a quantidade aprovada. Com o mínimo em branco na edição, vale a quantidade aprovada.

Em **Patrimônio → Inventário → Padronização por unidade**, quem gerencia o inventário pode consultar a comparação. O saldo compara os tombamentos ativos e em manutenção atribuídos à unidade, mais os empréstimos recebidos sob guarda temporária. Exclui baixas, cessões e empréstimos enviados. Quantidade acima do aprovado gera sinalização de sobra. Quantidade abaixo do mínimo gera sinalização de falta. Tipos sem parâmetro ficam identificados em uma contagem separada. A comparação é informativa e as quantidades são apuradas no inventário registrado.

A aba **Alterações de layout** registra estudos da unidade, descrição, situação, processo SEI e vínculo opcional à PBA. Ela também consulta as alterações já registradas no cronograma de Manutenção para a unidade. Estudos cadastrados em Projetos são registros do setor.

A aba **Placas e manuais** aceita PDF de até 5 MB com título, revisão e aplicação. Pode ser usado por todas as unidades, apenas na Vila da Saúde ou nas demais unidades com identidade padrão. A abertura da solicitação de placas oferece os PDFs das revisões mais recentes compatíveis com o vínculo da unidade. Projetos mantém as revisões cadastradas disponíveis para consulta.

## Ficha Técnica para Manutenção Civil

Em **Gestão de Informações das Unidades → Dados das Unidades**, a ficha técnica tem três níveis. A visão geral registra a área ocupada pela unidade. Prédios e blocos reaproveitam as edificações cadastradas em Segurança contra Incêndio. Salas e setores usam o cadastro oficial de ambientes da unidade. A ficha recebe dimensões, acabamentos, informação de cobertura, drenagem, acesso e observações conforme o nível. Todos os campos são opcionais. Registre a fonte e a data quando disponíveis.

Os registros técnicos ficam em `Unidade.dadosGestao.fichaCivil`, com as edições auditadas pelo fluxo da ficha de gestão. Cada salvamento substitui os campos do local selecionado e preserva os demais locais. As informações preenchidas saem no caderno de vistoria interno. As referências da PBA e de regularização continuam nos respectivos cadastros.
