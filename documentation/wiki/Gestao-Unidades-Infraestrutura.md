# Gestão de Unidades e Infraestrutura — etapa inicial

Base: integracao-inventario. A tela Minha unidade expõe identificação, endereço, e-mail, responsável, setores, telefone, coordenação, apoio, Vila da Saúde, splash, elevador, plataforma elevatória, escada rolante e PBA. Endereço e e-mail são lidos do cadastro central. O usuário Unidade pode atualizar somente campos simples e anexar PBA. O backend filtra dados técnicos e laudos e rejeita alterações de campos técnicos. Operadores com CONFIGURACOES_GERENCIAR ou MANUTENCAO_TRIAR mantêm a visão completa.

SCI inicial: cadastro por edificação, existência PPCI/RPCI/Habite-se/atestado/reforma, órgão emissor, processo, RE, aprovação, emissão, validade, documentação histórica CBVJ, migração e-SCI e quantitativos. Não presumir irregularidade pela ausência de PPCI. Não presumir quantitativo zero.

Armazenamento: usa o JSON dadosGestao existente, sem migração destrutiva; atualização parcial com bloqueio de linha preserva campos não editados. Auditoria existente. Não há exclusão de edificações na interface inicial.

## Pendências antes de produção

- Rodar npm ci, prisma generate, lint, build e testes nos dois projetos. Testar API com tokens Unidade e Operador (GET/PATCH e anexos), incluindo tentativas de acesso a outra unidade.
- Rever permissões SCI específicas, histórico/versionamento documental, anexos SCI protegidos, inventário individual, brigada individualizada, inspeções, vistorias, pendências, alertas, relatórios, integração chamados/PCI e cadastro de imóveis/áreas/roçada. Esta etapa não implementa esses fluxos completos.
- Validar concorrência e conservação de registros antigos; a presença legada de hidrantes/bombas/sprinklers não é automaticamente convertida para edificações.
- Validar data, justificativa e referência documental com responsável técnico; nenhum prazo normativo é presumido.
- Não publicar nem mesclar antes de revisão e testes.
