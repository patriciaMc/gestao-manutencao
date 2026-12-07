# Conferência da execução pela OS

A implementação inclui frontend, API e adaptação da demonstração estática. O QR abre o detalhe autenticado com a referência da OS; a resposta só é gravada mediante envio explícito. A identidade vem do token, a OS é conferida contra o chamado e unidade/prestador seguem as regras de acesso existentes. Prestadores não atestam sua própria execução. Mensagem e auditoria são inseridas na mesma transação; não há alteração de status na declaração. Não houve alteração de schema ou migração.

## Validação

- Builds TypeScript/Vite do frontend e TypeScript do backend concluídos.
- Testes novos de conferência API: 4 aprovados (identidade, discordância, autenticação/perfis e isolamento por unidade/OS).
- Testes novos do formulário e QR: 3 aprovados; dois cenários atualizados da página também aprovados.
- Fluxo no Chrome em 1440 px e 390 px: gerar OS, executar sem itens, abrir QR, responder Não com observação, recarregar, consultar histórico e conversa. Sem erros JavaScript ou rolagem horizontal.
- Lint dos arquivos desta mudança aprovado. Lint geral ainda acusa erros fora desses arquivos (importação, Layout e VistoriaUnidade).
- Suíte completa executada: falhas em cadastros, planejamento, numeração e outras telas; não foi reduzida cobertura. Após atualização da regra de itens, as suítes de manutenção Civil e de conferência passaram; a suíte de OS mantém uma falha na aceitação de RELATORIO durante EXECUTADO, fora da alteração da conferência.
- Audit de produção: backend sem vulnerabilidades; frontend mantém 2 alertas altos em react-router/react-router-dom já instalados. Nenhuma dependência foi adicionada ou atualizada.

## Limite da hospedagem de teste

O endereço sgp-teste-60487.web.app executa API simulada com armazenamento do navegador. A OS e as respostas criadas num navegador não são compartilhadas com outro celular. O endpoint real está implementado no backend deste repositório; o fluxo entre dispositivos exige publicar/conectar essa API e seu banco. A publicação Firebase desta entrega é da demonstração estática, não do backend.

## Download da OS

O botão Gerar Ordem de Serviço baixa PDF com identificação da OS e do chamado, prestador, local, equipe, data prevista, escopo, anotações e QR Code de conferência. Não abre window.print nem cria outra OS quando o registro já existe. Dois testes do gerador, build, lint dos arquivos alterados e download real no Chrome aprovados. A data de visita é tratada como dia de calendário, sem deslocamento de fuso.

## OS em uma folha

Removido Escopo do serviço do PDF e da versão antiga para impressão. O PDF tem uma única página A4, reservando QR Code, dados do chamado, preenchimento e assinaturas. Fonte ajusta de 10 até 8 pontos; texto que ainda exceder é resumido com aviso explícito de consulta integral pelo QR, sem alterar o cadastro. Teste de texto extenso confirma uma página; PDF baixado validado por pdfinfo/pdftotext e inspeção visual. Build, testes do gerador/QR e lint dos arquivos alterados aprovados.

## Fotos na OS

O PDF incorpora fotos únicas do chamado e dos problemas adicionais em grade numerada, mantendo a proporção e a folha A4. PDFs anexos não são tratados como fotografias. A leitura usa o download autenticado existente; PNG/JPEG são incorporados diretamente, WebP é convertido no navegador, URLs temporárias são liberadas e falhas impedem gerar um documento incompleto. A demonstração também passou a aceitar até quatro fotos na abertura, com limites de tamanho/tipo/assinatura do arquivo e leitura restrita à unidade/prestador do chamado.

Cinco testes do gerador e carregamento protegido aprovados; build e lint dos arquivos alterados aprovados. Teste Chrome: quatro imagens PNG/WebP, inclusive problemas adicionais, duplicatas eliminadas, PDF baixado com uma página A4, quatro fotos e QR incorporados (pdfimages/pdfinfo).

## Equipe, observação e verso — 05/12/2026

Nova preparação da OS antes do download, com identificação de equipe e observação persistidas na mesma ordem. Rota do prestador com validação Zod, permissão explícita na allowlist, isolamento pelo contrato e bloqueio sob lock após execução ou documentos, com auditoria. Nenhuma migração. PDF com duas páginas A4: frente preserva dados/fotos/QR e verso traz 14 linhas para materiais e serviços por sala/setor, observações e resultado.

Builds frontend/backend e lint dos arquivos alterados aprovados. Sete testes frontend (formulário, PDF, fotos protegidas) e nove backend (preparação e conferência) aprovados. Chrome desktop/celular: criação já baixa o arquivo; reemissão grava equipe/observação na mesma OS; PDF de duas páginas validado por pdfinfo/pdftotext e inspeção visual do verso. A hospedagem continua sendo demonstração local de navegador; o endpoint real está no código do backend.

## Data/hora e encaminhamento à medição — 06/12/2026

Quatro campos de data/hora substituem os datetime-local. O envio mantém o contrato da API (instantes ISO); navegação só ocorre após sucesso. Rótulo de EXECUTADO corrigido para Executado. A fila de medição mostra confirmação de chegada e permite preparar chamados sem itens/assinatura, com emissão bloqueada até a OS assinada. Nenhuma alteração no backend ou nas regras financeiras.

Build aprovado; dez testes de interface aprovados (datas/horas, preparação da OS e medição). Lint dos arquivos alterados sem erros, com aviso pré-existente de regex na medição. Chrome computador/celular aprovados: registrar execução, confirmar status na API, navegar à fila, preparar medição e manter assinatura obrigatória.

## Código clicável em todo o sistema — 06/12/2026

NumeroChamado aceita destino e renderiza link real com foco de teclado; em relatórios estáticos sem Router usa âncora normal. Referências que já estavam no link do detalhe não geram link aninhado. Listas, detalhes, medições, relatórios, cronogramas, conversas, início e sino foram ajustados. Nas conversas o código abre o detalhe, com atalho de conversa preservado separadamente. Corrigida a sobreposição do link estendido do cartão no celular sobre o código. Nenhuma mudança de permissão ou backend.

Build aprovado; onze testes do componente e layout da medição aprovados, cobrindo teclado, navegação, HTML estático, separação de conversa/detalhe e ausência de âncoras aninhadas. Chrome desktop/celular: código da lista abre MAN-0010; códigos no cabeçalho, conversas e medições têm destino correto. Lint geral frontend sem erros, com avisos conhecidos de regex.


### OS — descrição e impressão (06/12/2026)
A geração utiliza a descrição original do chamado, sem campo editável de escopo. Informações da manutenção destacadas, com o problema no mesmo bloco. Após gerar, abre visualização do PDF com impressão automática, botão Imprimir OS e download alternativo. Frente, verso, fotos e QR preservados.


### Fotos e apresentação da OS — 06/12/2026
Imagens do chamado aparecem em galeria aberta, fora dos blocos recolhíveis, inclusive no perfil prestador e na medição. OS com cabeçalho destacado, identificação em duas colunas, descrição e fotos incorporadas. Verso manual preservado. Verificação: build; cinco testes PDF/fotos; navegador com quatro imagens PNG/WebP, sem duplicações, tela móvel sem transbordamento; PDF renderizado e inspecionado.


### Correção de inclusão ao refazer medição — 06/12/2026
A API simulada negava precificação para qualquer chamado com medição emitida, bloqueando novos itens na revisão. A consulta agora aceita chamado executado do próprio prestador e ainda não conferido. Não grava nem substitui a emissão; assinatura, numeração e vínculo da versão anterior continuam validados ao finalizar. O backend já aceita a consulta com vínculo anterior. Oito testes de tela passaram; navegador confirmou seleção de item e quantidade 444 no MAN-0015 previamente medido, preservando a linha original.


### Orçamentos comparativos vinculados ao chamado — 06/12/2026
Menu Civil › Orçamentos, para prestador e operadores com consulta de manutenção. O prestador seleciona um chamado Civil do próprio contrato e informa um item comum (descrição, unidade e quantidade), justificativa e três lojas. Cada loja registra razão social, CNPJ numérico/alfanumérico, endereço, contatos, vendedor, identificação da assinatura no PDF, datas, preço, frete, grupo/controlador, sócios e consulta cadastral. Total calculado por quantidade × preço + frete. Exatamente três PDFs distintos de até 8 MB; tipo verificado por conteúdo.

Bloqueios: CNPJ inválido, mesma raiz matriz/filial, grupo comercial informado igual, dados incompletos e ausência das declarações. O sistema não garante atividade cadastral, independência ou assinatura por algoritmo: o prestador registra evidências e declara, a fiscalização verifica. Estados EM_ANALISE, APROVADO, DEVOLVIDO; decisão condicionada ao estado anterior e auditada. Aprovar exige quatro conferências e parecer; registra a proposta escolhida, sem modificar execução, SLA, tabela SINAPI ou pagamento. Nova entrega corrigida mantém o histórico.

API `/orcamentos`: isolamento por prestador e vínculo atual do chamado, arquivos autenticados, aprovação com MANUTENCAO_FISCALIZAR. Persistência PostgreSQL em pesquisa_orcamento; migração `20261206010000_pesquisa_orcamento` preparada, não aplicada ao banco remoto. Primeiro executar `npm --prefix backend run prisma:migrate`, gerar cliente e implantar API no ambiente real, após os procedimentos normais do ambiente. Não executar migrações sobre base desconhecida.

Publicação sgp-teste-60487 é demonstração: dados em localStorage e PDFs no IndexedDB, no mesmo navegador. Não há comunicação entre contas em computadores diferentes. O usuário administrativo de demonstração recebeu a permissão fictícia de fiscalização para testar o fluxo; permissões de usuários reais permanecem inalteradas.

Manual em `/manual-orcamentos.html` e na tela. Fontes oficiais: Lei 14.133/2021 art.23 (Planalto); IN SEGES/ME65/2021 (Compras.gov.br), com limites de aplicação e exclusão de obras/serviços de engenharia; Receita Federal CNPJ/QSA e manual de DV alfanumérico; VALIDAR/ITI. Exigência de três empresas independentes é regra operacional solicitada, sem apresentá-la como requisito legal universal. Normas municipais e contrato devem orientar o enquadramento.

Verificação: builds frontend/backend; seis testes de validação de CNPJ, raízes, grupos, totais e declarações; dez testes da API incluindo uploads, isolamento, permissões e decisão sem liberação financeira; fluxo no navegador com PDFs, recarga e decisão do operador. Sem testes de banco real, de consulta à Receita ou validação criptográfica automática.


### Mais Usados SINAPI e Regra Contratual — 06/12/2026
A medição oferece cadastro manual de atalhos de códigos SINAPI selecionados e inclui automaticamente o código após inclusão/edição bem-sucedida. Usos acumulam sem duplicar código e ordenam o ranking; remoção tira somente a preferência. Dados locais por prestador + número de contrato, sem armazenar preços ou quantidades. Reabrir um atalho faz consulta autorizada à tabela atual; código expirado/incompatível não é reutilizado silenciosamente. Cadastro não cria código SINAPI no catálogo oficial.

Contrato tem regraSinapi (CONFORME_CONTRATO, COMPOSICOES, ITENS_SEPARADOS) e orientacaoSinapi; editáveis somente na administração de contratos. Default CONFORME_CONTRATO não presume cláusula nem certifica legalidade do lançamento: exige conferência do prestador. Modos restritos filtram catálogo e rejeitam na precificação/fechamento novos itens contrários ao contrato; orçamentos cadastrados na tabela do contrato continuam separados da classificação SINAPI. Mudança de regra auditada. Confirmação do contrato e não duplicação é exigida na tela antes de incluir/finalizar e na API ao emitir com novos itens de catálogo. Sem mapa de componentes das composições, não há detecção automática de duplicidade técnica: depende da conferência e fiscalização.

Migração 20261206020000_regra_sinapi_contrato preparada e não executada sobre banco remoto. Demonstração em Firebase usa API simulada e configurações locais; preferências e alterações deste site não sincronizam navegadores. Backend real: executar migrações e implantar API conforme o ambiente. Não trocar regras dos contratos existentes com base em inferência do programa.

Verificações: builds frontend/backend; 13 testes frontend de revisão e preferências; 17 testes backend de busca SINAPI, regra/preço e preservação das revisões; navegador validou cadastro manual, uso automático, ranking, recarga, consulta atualizada e bloqueio 422 após regra restritiva. Orçamentos conferido no desktop e formulário móvel sem overflow. Lint sem erros, advertências de regex existentes/documentadas.


### Informações da Manutenção e Autoria — 06/12/2026
Tipo de Problema destacado no topo do cartão, seguido da Descrição do Chamado como campo do mesmo bloco. Sem subcartão “Sobre o Problema” e sem campo de leitura “Item do Contrato”. Dados da autoria exibem o nome registrado e a origem: Setor de Manutenção ou Unidade, com identificação da unidade. A conta que está consultando nunca substitui o autor.

Manutencao.solicitanteRegistro guarda uma fotografia da sessão autenticada na criação: id, nome, perfil, origem e unidade. A fonte é o token validado e o cadastro da unidade, não campos de autoria enviados pelo cliente. Aberturas Civil, Equipamentos e programações registram o contexto. Dados pessoais expostos limitados ao nome e à identificação institucional; não incluir e-mail. Para registros antigos, usa o solicitante vinculado; origem ausente aparece como “Origem Não Registrada”. Sem atribuir retrospectivamente autores desconhecidos.

Migração 20261206030000_registro_solicitante preparada, sem execução no banco remoto. A demonstração corrige somente os exemplos fictícios conhecidos com nome genérico “Equipe de demonstração”, atribuindo o autor fictício fixo do exemplo; chamados criados pelas sessões reais da demonstração preservam sua autoria. A troca de perfil não altera os dados do registro.

Validação: builds frontend/backend, três testes da apresentação e snapshot, 49 testes backend (registro e manutenção Civil), navegador confirmou descrição integrada, ausência do Item do Contrato, autoria de Unidade preservada ao consultar como Operador e layout móvel sem transbordamento. Fotos visíveis e fluxos de OS/medição preservados.
