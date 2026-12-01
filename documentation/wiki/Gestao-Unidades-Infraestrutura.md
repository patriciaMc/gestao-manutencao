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
