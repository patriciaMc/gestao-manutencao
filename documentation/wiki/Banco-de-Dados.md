# Banco de Dados do SGP

O SGP usa PostgreSQL. O modelo de aplicação está em [schema.prisma](../../backend/prisma/schema.prisma) e o histórico executável em [prisma/migrations](../../backend/prisma/migrations). As migrações também contêm índices parciais, gatilhos e restrições que o Prisma não representa integralmente. Para diagnosticar uma instalação, confira a revisão do código, a tabela `_prisma_migrations` e o catálogo do banco.

## Medição, Contrato e Certificação

```mermaid
erDiagram
  PRESTADOR_SERVICO ||--o{ CONTRATO : executa
  CONTRATO ||--o{ CONTRATO_ITEM : cobre
  CONTRATO ||--o{ TABELA_PRECO_CONTRATO : versiona
  TABELA_PRECO_CONTRATO o|--o{ ITEM_SINAPI : referencia
  CONTRATO ||--o{ PERIODO_MEDICAO : agenda
  CONTRATO o|--o{ MANUTENCAO : atende
  CONTRATO_ITEM o|--o{ MANUTENCAO : cobre
  UNIDADE ||--o{ MANUTENCAO : solicita
  MANUTENCAO ||--o| ORDEM_SERVICO : registra
  ORDEM_SERVICO ||--o{ DOCUMENTO_OS : anexa
  MANUTENCAO ||--o{ PESQUISA_ORCAMENTO : fundamenta
  PESQUISA_ORCAMENTO o|--o| TABELA_PRECO_CONTRATO : publica
  PRESTADOR_SERVICO ||--o{ MEDICAO_PRESTADOR : emite
  PERIODO_MEDICAO o|--o{ MEDICAO_PRESTADOR : agrupa
  MEDICAO_PRESTADOR ||--o{ MEDICAO_PRESTADOR_CHAMADO : vincula
  MANUTENCAO ||--o| MEDICAO_PRESTADOR_CHAMADO : vinculo_vigente
  MANUTENCAO ||--o| CERTIFICACAO_MEDICAO : certifica
```

- **Cobertura contratual.** `ContratoItem` indica o serviço ou a categoria atendida e vincula os chamados aos controles de saldo. `ItemSinapi` contém o código de preço, inclusive para itens licitados e orçamentos. O código sozinho é insuficiente para identificar um valor, pois pode existir em contratos e vigências diferentes.
- **Regimes.** `ATUAL` mantém os fluxos anteriores. `SINAPI_SC_ANUAL` consulta a referência catarinense vigente na execução e permite orçamento aprovado. `ITENS_LICITADOS` usa a revisão mais recente do código na data da execução. `ORCAMENTOS` restringe Civil a orçamentos e usa o catálogo de peças em Equipamentos. Consulte a vigência cadastrada a cada renovação.
- **Publicação de preço.** Uma pesquisa aprovada pode publicar um item vinculado ao contrato do chamado. A data de publicação no SEI conta como primeiro dos 90 dias. O registro usa transação, vínculo único por pesquisa e verificação de sobreposição do mesmo código naquele contrato. Propostas e valores publicados têm rastros distintos na auditoria.
- **Emissão.** A coluna `documento` de `MedicaoPrestador` guarda a fotografia dos preços, quantidades, códigos, descrições, referências e totais. O vínculo ativo por chamado é representado em `MedicaoPrestadorChamado`. Revisões e registros legados devem ser consultados pelo histórico, inclusive quando a linha vigente aponta para outra emissão. Valores emitidos são preservados em reajustes posteriores.
- **Conferência e saldo.** O setor confirma a versão da medição e dos documentos revisados. Civil e Equipamentos exigem OS assinada, medição emitida e relatório de execução no sistema. A aprovação grava o valor do chamado em `valor_medicao_aprovado`. Diferenças frente ao custo da execução exigem justificativa. Registros antigos que divergem do total emitido entram em conciliação.
- **Certificação e exportação.** `CertificacaoMedicao.dados` registra a emissão fiscal, o documento no SEI e as parcelas por empenho, dotação e fonte em centavos inteiros. O total precisa fechar com o valor aprovado. O painel oferece síntese, detalhamento e visão fiscal. Confira os valores antes do lançamento manual no CM.
- **Precisão.** Valores monetários persistidos em colunas usam `Decimal`. Comparações, rateios e agregações da conferência usam centavos inteiros. Preço unitário, quantidade contratada, desconto e BDI têm escalas próprias no schema. Preserve a ordem de arredondamento de cada regime.
- **Competência.** `PeriodoMedicao` define início, fechamento e número por contrato. Os meses podem ter datas diferentes. Dados de calendário devem seguir o calendário local de Joinville. Guarde instantes em UTC e converta ao exibir.

## Unidades, Inventário e Projetos

```mermaid
erDiagram
  PREDIO_COMPARTILHADO o|--o{ UNIDADE : abriga
  UNIDADE o|--o{ UNIDADE : unidade_principal
  UNIDADE ||--o{ SETOR : organiza
  UNIDADE ||--o{ DOCUMENTO_GESTAO_UNIDADE : documenta
  UNIDADE ||--o| PADRAO_PBA_UNIDADE : planta_aprovada
  UNIDADE ||--o| PADRONIZACAO_PATRIMONIAL : padrao
  UNIDADE ||--o{ ITEM_PADRONIZACAO_PATRIMONIAL : minimo_e_maximo
  TIPO_EQUIPAMENTO ||--o{ ITEM_PADRONIZACAO_PATRIMONIAL : identifica
  UNIDADE ||--o{ QUANTITATIVO_PBA : quantidade_na_planta
  SETOR ||--o{ QUANTITATIVO_PBA_SETOR : quantidade_na_planta
  CATEGORIA ||--o{ TIPO_EQUIPAMENTO : classifica
  TIPO_EQUIPAMENTO ||--o{ EQUIPAMENTO : cataloga
  UNIDADE ||--o{ EQUIPAMENTO : inventaria
  SETOR o|--o{ EQUIPAMENTO : localiza
```

- Separe **quantidade da PBA**, **quantidade física** e **faixa patrimonial**. Projetos registra planta/setores e seus quantitativos. Patrimônio define e confere seu padrão conforme as permissões. O excedente é sinalizado em relatório. Uma movimentação exige seu próprio trâmite.
- Use os IDs do catálogo e do setor. A descrição histórica do bem e o nome oficial de um setor são informações diferentes. Preserve o vínculo ao oficializar o nome pela PBA. A alteração posterior do nome oficial segue o fluxo aprovado de Projetos com referência ao SEI.
- `Equipamento.tombamento` identifica o bem para inventário e QR. `EstoqueGalpao` trabalha com quantidade por tipo e galpão. Movimentação de bens tombados e movimento de saldo do galpão têm trilhas próprias.
- Usuários da unidade têm acesso pelo vínculo com a unidade. Prestadores têm acesso pelo vínculo do contrato. O catálogo de permissões de operadores e seus modelos fica no código e no banco. Registre importações e alterações de escopo na auditoria.

## Inventário de Tabelas

A coluna «Chave no Prisma» usa os nomes do schema. O mapeamento `@map` no campo identifica o nome correspondente no SQL.

| Modelo | Tabela SQL | Chave no Prisma | Finalidade |
|---|---|---|---|
| `ModeloPermissoes` | `modelo_permissoes` | `id` | Modelo reutilizável de permissões |
| `Usuario` | `usuario` | `id` | Identidade, perfil, vínculos e credenciais |
| `Setor` | `setor` | `id` | Sala ou setor da unidade |
| `PredioCompartilhado` | `predio_compartilhado` | `id` | Edificação que abriga uma ou mais unidades |
| `Unidade` | `unidade` | `id` | Unidade, vínculo organizacional e distrito |
| `DocumentoGestaoUnidade` | `documento_gestao_unidade` | `id` | Documentos e registros da gestão da unidade |
| `PadraoPbaUnidade` | `padrao_pba_unidade` | `unidadeId` | Referência e revisão da PBA aprovada |
| `QuantitativoPba` | `quantitativo_pba` | `unidadeId`, `tipoEquipamentoId` | Quantitativo consolidado da planta por tipo de bem |
| `PadronizacaoPatrimonial` | `padronizacao_patrimonial` | `unidadeId` | Revisão do padrão patrimonial |
| `ItemPadronizacaoPatrimonial` | `item_padronizacao_patrimonial` | `unidadeId`, `tipoEquipamentoId` | Faixa patrimonial por unidade e tipo |
| `QuantitativoPbaSetor` | `quantitativo_pba_setor` | `setorId`, `tipoEquipamentoId` | Quantitativo da planta por setor e tipo |
| `RegistroLayoutProjeto` | `registro_layout_projeto` | `id` | Trâmite e registro de alteração de layout |
| `ModeloPlacaProjeto` | `modelo_placa_projeto` | `id` | Modelos e manuais de sinalização |
| `Categoria` | `categoria` | `id` | Família do catálogo de bens |
| `TipoEquipamento` | `tipo_equipamento` | `id` | Identidade e nomenclatura técnica do item |
| `Equipamento` | `equipamento` | `id` | Bem patrimonial identificado |
| `Movimentacao` | `movimentacao` | `id` | Histórico de mudanças do bem |
| `Manutencao` | `manutencao` | `id` | Chamado Civil ou de Equipamentos e estado do fluxo |
| `ManutencaoSetor` | `manutencao_setor` | `manutencaoId`, `setorId` | Setores abrangidos pelo chamado |
| `LinhaRelatorioManutencao` | `linha_relatorio_manutencao` | `id` | Serviço ou material lançado na execução |
| `TabelaPrecoContrato` | `tabela_preco_contrato` | `id` | Fonte, vigência e referência de preços |
| `ItemSinapi` | `item_sinapi` | `id` | Código, unidade, categoria e preço de referência |
| `Solicitacao` | `solicitacao` | `id` | Solicitação patrimonial e suas decisões |
| `PrestadorServico` | `prestador_servico` | `id` | Empresa vinculada a contas e contratos |
| `MedicaoPrestador` | `medicao_prestador` | `id` | Emissão, fotografia da planilha e PDF original quando anexado |
| `MedicaoPrestadorChamado` | `medicao_prestador_chamado` | `manutencaoId` | Vínculo vigente da emissão por chamado |
| `CertificacaoMedicao` | `certificacao_medicao` | `manutencaoId` | Documento fiscal e rateio por chamado |
| `ServicoContrato` | `servico_contrato` | `id` | Tipos e regras de serviço |
| `Contrato` | `contrato` | `id` | Instrumento, regime de medição e prestador |
| `CodigoSinapiFavorito` | `codigo_sinapi_favorito` | `prestadorId`, `contratoId`, `codigo` | Códigos salvos por prestador e contrato |
| `PeriodoMedicao` | `periodo_medicao` | `id` | Cronograma de abertura e fechamento |
| `ContratoMovimento` | `contrato_movimento` | `id` | Eventos financeiros do instrumento |
| `ContratoItem` | `contrato_item` | `id` | Cobertura, serviço e controles de saldo por item |
| `Ata` | `ata` | `id` | Instrumento de registro de preços |
| `MonitoramentoInstrumento` | `monitoramento_instrumento` | `id` | Registros versionados de acompanhamento de contratos e atas |
| `EstoqueGalpao` | `estoque_galpao` | `id` | Saldo por galpão e tipo |
| `MovimentacaoEstoque` | `movimentacao_estoque` | `id` | Entrada e saída do estoque |
| `LogAuditoria` | `log_auditoria` | `id` | Registro de alterações com autor e valores anteriores e posteriores |
| `MensagemChat` | `mensagem_chat` | `id` | Mensagens por conversa e canal |
| `LeituraConversa` | `conversa_leitura` | `id` | Última leitura por pessoa e canal |
| `ConfiguracaoSistema` | `configuracao_sistema` | `chave` | Parâmetros persistidos da aplicação |
| `Notificacao` | `notificacao` | `id` | Registro de notificações enviadas ou enfileiradas |
| `AvisoUsuario` | `aviso_usuario` | `id` | Avisos e situação de leitura |
| `CategoriaCivil` | `categoria_civil` | `id` | Categorias de manutenção Civil |
| `PerguntaCategoria` | `pergunta_categoria` | `id` | Campos parametrizados da abertura |
| `RespostaChamado` | `resposta_chamado` | `id` | Resposta a pergunta da categoria |
| `ManutencaoProblema` | `manutencao_problema` | `id` | Ocorrências vinculadas ao chamado |
| `OrdemServico` | `ordem_servico` | `id` | Identificação, período e relato da execução |
| `DocumentoOS` | `documento_os` | `id` | Metadados e estado dos anexos da OS |
| `CotacaoOrcamento` | `cotacao_orcamento` | `id` | Cotações do fluxo de orçamento prévio |
| `RelatoProblema` | `relato_problema` | `id` | Ocorrências registradas no atendimento |
| `AnotacaoTecnica` | `anotacao_tecnica` | `id` | Notas, autoria e compartilhamento |
| `ProgramacaoManutencao` | `programacao_manutencao` | `id` | Agenda, preventiva, limpeza de reservatórios e alteração de layout |
| `PedidoAcesso` | `pedido_acesso` | `id` | Solicitação de conta e decisão da administração |
| `PesquisaOrcamento` | `pesquisa_orcamento` | `id` | Pesquisa com três propostas e publicação do preço |

Em limpeza de reservatórios, cada chamado de um ciclo aponta para seu registro de programação. A coluna `data_prevista` guarda a data programada e `ciclo_reservatorios` guarda o turno e, quando importada no primeiro ciclo, a referência da limpeza anterior. A grade consulta as programações por unidade e exclui as canceladas ao identificar o ciclo atual. Nos registros antigos, o turno pode ser recuperado das observações padronizadas.

## Consultas de Diagnóstico

Execute com uma conta de leitura em uma cópia de trabalho autorizada. O primeiro exemplo confere a versão do esquema. O segundo agrega somente valores aprovados e usa competência quando há período vinculado.

```sql
SELECT migration_name, finished_at, rolled_back_at
FROM _prisma_migrations
ORDER BY started_at DESC;
```

```sql
SELECT c.numero AS contrato,
       u.nome AS unidade,
       COALESCE(p.competencia, to_char(m.conferido_medicao_em, 'YYYY-MM')) AS competencia,
       count(*) AS chamados,
       sum(m.valor_medicao_aprovado) AS valor_aprovado
FROM manutencao AS m
JOIN unidade AS u ON u.id = m.unidade_id
LEFT JOIN contrato AS c ON c.id = m.contrato_id
LEFT JOIN medicao_prestador_chamado AS v ON v.manutencao_id = m.id
LEFT JOIN medicao_prestador AS mp ON mp.id = v.medicao_id
LEFT JOIN periodo_medicao AS p ON p.id = mp.periodo_id
WHERE m.conferido_medicao_em IS NOT NULL
  AND m.valor_medicao_aprovado IS NOT NULL
GROUP BY 1, 2, 3
ORDER BY 3 DESC, 5 DESC;
```

## Alterar o Esquema

1. Crie a migração em um banco descartável com as versões anteriores aplicadas. Inspecione e revise o SQL antes de abrir a revisão.
2. Teste a instalação vazia e a atualização de uma cópia com registros anteriores. Inclua concorrência quando houver chaves únicas, mudanças de vigência ou transições financeiras.
3. Em implantação, faça cópia do banco e do volume de anexos e confirme que a restauração funciona. O roteiro de validação e os comandos de inicialização estão no [Guia do Desenvolvedor](../Guia-do-Desenvolvedor.md).
