# Relatório de Validação do SGP

**8 de dezembro de 2026 · Branch `integracao-inventario` · Entrega para estudo e homologação**

## Resultado da Entrega

Foram revisados o cadastro da fonte de preços por contrato, o registro de orçamento aprovado, a medição pelo prestador, a conferência do valor, a certificação fiscal e a extração para planilha. A demonstração usa registros fictícios no navegador. A instalação com API e PostgreSQL depende da infraestrutura institucional e da homologação pelos responsáveis.

| Verificação | Resultado observado |
|---|---|
| Backend sem banco | 748 testes aprovados, 0 falhas, 54 testes de banco executados à parte. Cobertura de linhas de 78,19%, meta de 75% |
| Integração com PostgreSQL 17, fuso de São Paulo | 54 testes aprovados em 13 suítes isoladas. A instalação vazia recebeu as 115 migrações, incluindo a ligação da pesquisa ao preço publicado |
| Interface dos fluxos de medição e orçamentos | 28 testes aprovados em 6 arquivos, incluindo o registro de publicação e a consulta pelo prestador |
| Suíte completa do frontend | 313 testes aprovados e 92 falhas. A suíte completa fica como pendência de homologação |
| Build e lint | Frontend e backend compilados. Lint sem erros, com 7 avisos no frontend e 6 no backend |
| Dependências de produção | `npm audit --omit=dev` reportou zero vulnerabilidades em ambos os pacotes no momento da consulta |
| Navegador | Conferência local em 1440 × 900 e 390 × 844. Registro de preço, importação de item, emissão, aprovação, rateio fiscal, visualização de consumo, CSV e consulta por código |

Foram corrigidos dois erros que podiam impedir a renderização diante de respostas incompletas, envolvendo a cobertura contratual e a lista de períodos de medição. A verificação com PostgreSQL em fuso de São Paulo também identificou e corrigiu a conversão do horário de leitura das conversas. O cálculo de validade de orçamento foi testado no primeiro registro e no limite de 90 dias, incluindo requisições concorrentes para a mesma pesquisa.

## Campos Conferidos nos Modelos Recebidos

Foram consultadas quatro planilhas de medição em PDF, duas certificações fiscais em PDF e a planilha de conferência de placas. A revisão de estrutura conferiu os dados de contrato, medição e período, estabelecimento, descrição e unidade do item, valores, identificação do documento fiscal, referência no SEI e parcelas por empenho, dotação e fonte. Os arquivos e valores identificáveis dos documentos recebidos permaneceram fora do repositório e da demonstração.

| Processo | Onde reproduzir |
|---|---|
| Consultar o valor licitado em vigor | Configuração da Medição do Contrato, histórico por código e data, consulta do mesmo código no chamado |
| Registrar reajuste | Nova revisão com referência no SEI e início de vigência. Conferir a medição anterior pelo histórico |
| Usar SINAPI de Santa Catarina | Regime anual do contrato Civil, com referência de SC válida na execução |
| Incluir orçamento aprovado | Orçamentos, aprovar a pesquisa e registrar código, descrição, unidade, preço e comunicado no SEI. Validade de 90 dias a partir da publicação registrada |
| Conferir um chamado | Medição do Serviço, OS assinada, medição emitida e relatório preenchido no sistema |
| Certificar e preparar dados para o CM | Certificação Fiscal, conferir o rateio e abrir Gestão de Medição para copiar ou exportar em CSV |
| Analisar consumo | Gestão de Medição, Consumo e Recorrência, escolher unidade, setor, categoria, item do contrato ou problema e consultar as competências |

## Simulação de Medição e Cópia para o SEI

Os cenários fictícios reúnem seis chamados de Civil, frota e placas, que somam R$ 1.965,00, e dois chamados de equipamentos médicos, que somam R$ 680,00. As competências são outubro e novembro de 2026. Os valores servem exclusivamente para exercitar as telas.

| Verificação complementar | Resultado observado |
|---|---|
| Acúmulo por contrato e competência | Os filtros mostram os chamados conferidos. O chamado reemitido preserva a emissão anterior no histórico e contribui uma única vez para o total. |
| Preço licitado em vigor | A frota mantém R$ 450,00 em outubro e usa R$ 495,00 em novembro. O CSV inclui código, unidade, quantidade, valor e vigência. |
| Certificação de placas | R$ 397,50 divididos em R$ 238,50 e R$ 159,00, com empenho, dotação, fonte e referência da certificação. |
| Cópia formatada e texto tabulado | Colagem conferida em um editor de teste do Chrome com tabela HTML, títulos, valores e cabeçalhos. Testes de interface cobrem a alternativa em texto e a exibição segura de campos que contenham caracteres HTML. A compatibilidade com o editor institucional do SEI permanece para homologação. |
| Compatibilidade e isolamento | Desktop de 1440 px e celular de 390 e 320 px. A ativação conserva os dados existentes no navegador e pode ser aberta novamente sem duplicar os chamados. |
| Suítes completas | 750 testes de backend e 56 de integração com PostgreSQL passaram. No frontend, 315 testes passaram e ocorreram as mesmas 92 falhas da linha de base. Os cinco testes de Gestão de Medição passaram e o frontend compilou. |

Esta entrega usa o modelo atual de dados e dispensa migração própria. Os cenários no Firebase são carregados no navegador. O CSV detalhado serve para conferência e transcrição ao CM até que o formato institucional seja conhecido. [Guia do Desenvolvedor](Guia-do-Desenvolvedor.md#reproduzir-a-simulação-de-medições) · [Estrutura e dicionário do banco de dados](wiki/Banco-de-Dados.md)

## Pendências de Homologação

| Pendente | Critério de encerramento |
|---|---|
| 92 falhas na suíte geral de interface | Reconciliar os testes e os comportamentos atuais. Começar pelos 42 casos dos arquivos de Manutenção Civil e Manutenções. Revisar também Configurações, Relatórios, Conversas, Inventário e Solicitações. A suíte contém expectativas antigas sobre rótulos, rotas e permissões, além de falhas que ainda precisam de diagnóstico individual |
| Verificação operacional de contratos reais | Validar com dados autorizados os itens oficiais, aditivos, reajustes, cronograma e saldos de cada contrato em uma instalação de homologação |
| Layout de importação do CM | Receber o modelo de importação do CM e conferir coluna por coluna em homologação. Até lá, a planilha é apoio ao lançamento manual |
| Implantação institucional | Configurar servidor, PostgreSQL, anexos, rede, conta inicial da SAP e SMTP. Validar restauração, acesso por perfil e publicação de documentos com os setores responsáveis |
| Recursos da demonstração | Guardar as fontes e os hashes dos arquivos usados pelo empacotador do Firebase para que outro desenvolvedor consiga montar a mesma prévia |

A publicação da demonstração e do código permite estudo e revisão. A liberação para uso institucional requer encerramento das pendências acima.

## Referências para Continuidade

- [Guia do Desenvolvedor](Guia-do-Desenvolvedor.md)
- [Estrutura e dicionário do banco de dados](wiki/Banco-de-Dados.md)
- [Requisitos Funcionais](wiki/Requisitos-Funcionais.md)
- [Painel da Auditoria](auditoria-sgp.html)
