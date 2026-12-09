# Requisitos Funcionais

Extraído da seção 2.3–2.5 do [RFC v1.0](https://github.com/victor-moy/gestao-patrimonio/blob/main/documentation/RFC.pdf). Veja também [Casos de Uso](Casos-de-Uso) para os fluxos operacionais correspondentes.

## Autenticação e Controle de Acesso

| ID | Requisito |
|---|---|
| RF01 | O usuário entra com e-mail e senha de uma conta ativa cadastrada no SGP. A conta mantém o perfil, as permissões e o vínculo definidos pela administração. |
| RF02 | Em Configurações › Usuários, quem pode administrar usuários escolhe o perfil da conta. Para Operador, Técnico, Gestor, Administrador e SAP, a seção **Módulos e Funções** permite selecionar os módulos e marcar as funções de cada um. As sugestões para Técnico, Gestor, Administrador e SAP são aplicadas por ação explícita e podem ser ajustadas. Mudar o tipo de uma conta interna preserva as permissões já selecionadas. Desmarcar um módulo remove da seleção as permissões dele. Na edição, os módulos com permissões existentes já aparecem selecionados. Unidade, Galpão e Prestador mantêm seus acessos definidos pelo perfil e pelo vínculo. As permissões são auditadas e valem a partir do próximo login. A administração de usuários é conferida no banco a cada acesso, e o sistema preserva pelo menos um operador ativo com essa permissão. |
| RF03 | O sistema deve restringir o acesso a funcionalidades de acordo com o perfil do usuário autenticado. |
| RF04 | A sessão autenticada expira automaticamente após o prazo configurado, de 12 horas por padrão. O sistema apresenta o formulário de login na ausência de uma sessão válida. |

O cadastro de usuários vincula **Unidade** à unidade do Patrimônio e **Prestador** à empresa contratada. Para **Operador**, os atalhos de Triagem, Avaliação técnica, Preparar medição e Conferir medição acrescentam as permissões da função ao cadastro.

Os modelos internos incluem **Triagem Civil**, **Triagem de Equipamentos**, **Gestor do Setor de Manutenção**, **Gestor de Patrimônio**, **Triagem Patrimonial** e **Administrativo**. Use **Adicionar Sugestões** para preencher as funções e revise as permissões antes de salvar. Cada modelo de triagem abre a fila do seu setor. Para **Operador de Galpão**, selecione um galpão ativo cadastrado no sistema.

Em **Configurações → Usuários → Nível de Acesso por Área**, selecione **Sem Acesso**, **Somente Leitura** ou **Editar** para Planejamento, Orçamentos, Contratos, Atas e Monitoramento. A seleção pode ser salva e reaplicada como modelo. A edição inclui consulta, e os perfis de Triagem começam apenas com as funções de seus chamados ou solicitações. Os acessos adicionais precisam ser atribuídos explicitamente, respeitam o setor e entram em vigor após um novo login. As permissões anteriores permanecem nos cadastros. Para continuar consultando ou editando áreas cujo acesso passou a ser independente, atribua o nível desejado à conta existente ou aplique um modelo. Nos contratos, o cadastro permanece na área geral. Relatórios, conferência para pagamento e consulta financeira seguem suas permissões próprias.

Uma pessoa com conta autenticada, inclusive sem perfil liberado, pode solicitar acesso e acompanhar a decisão. O formulário oferece Apoio e Coordenação de Unidade, Prestador, as funções de Patrimônio, Triagem, Técnico, Administrador e Gestor em cada modalidade de manutenção, e Desenvolvedor. Solicitações de prestador registram a empresa e o número do contrato. Quem administra usuários analisa a solicitação, atribui as permissões no cadastro existente e registra uma devolutiva. A solicitação, por si só, não concede acesso nem altera os perfis configurados. A lista de contratos do prestador apresenta somente os contratos vinculados à sua empresa.


Patrimônio e Manutenção usam o mesmo cadastro de unidades e setores. Os setores comuns são cadastrados nas unidades existentes e incluídos na criação de novas unidades. No chamado civil, o usuário escolhe os setores afetados. No chamado de equipamentos, o setor filtra os bens ativos da unidade pelo local registrado no Inventário. A opção de consultar todos os setores também permite localizar bens cujo setor ainda precisa ser cadastrado.


## Gestão de Patrimônio

Em **Patrimônio → Inventário → Padronização**, a permissão **Definir Padronização Patrimonial** permite à equipe de Patrimônio e aos gestores autorizados definir o mínimo e, quando aplicável, o máximo por tipo de item da unidade. A equipe pode começar pelos tipos já registrados na planta ou buscar no catálogo. Os limites podem ser cadastrados antes do recebimento da PBA. **Gerenciar Inventário** permite consultar a comparação. Os mínimos da tabela anterior são preservados na migração e os valores anteriormente aprovados continuam vinculados ao respectivo documento.

Em **Gestão de Informações das Unidades → Projetos → Itens da PBA por Setor**, o perfil **Projetos e PBA** aplica a permissão de Projetos. Em **Configurações → Usuários → Projetos**, atribua **Conferir Itens da PBA por Setor** à pessoa da Manutenção que fará a conferência. Após novo login, ela pode preencher itens do catálogo e quantidades na ficha da unidade com a PBA aprovada mais recente. Projetos anexa a planta, valida o nome oficial e revisa setores marcados fora da planta. A conferência de itens registra o responsável na auditoria e sinaliza quando o nome oficial ainda precisa ser validado. A equipe anexa a PBA aprovada, seleciona o setor do levantamento, informa o nome oficial e registra as quantidades da planta. A opção **Trazer Itens do Inventário do Setor** recupera os tipos cadastrados e deixa as quantidades em branco para preenchimento conforme o documento. **Salvar e Conferir Próximo** leva ao próximo setor pendente. Se a planta confirmar que uma sala não prevê bens, a equipe registra isso na conferência. Para setores que não constam no documento, a equipe pode marcá-los em lote como fora da PBA atual. A marcação preserva o cadastro das salas e os bens vinculados.

A **Comparação com o Inventário** mostra os limites patrimoniais, a quantidade da planta e os bens em guarda. A soma da planta usa os setores da PBA aprovada mais recente. Enquanto houver setores pendentes, o total recebe a indicação **Parcial** e segue disponível para consulta. O excedente unitário em relação à PBA é calculado com a conferência concluída. A comparação por setor já permite sinalizar excedentes para cada setor conferido na planta atual. O inventário conta bens ativos ou em manutenção e empréstimos recebidos. A **Referência da Proposta** continua disponível para consulta por ambiente e item.

Os CSVs de conferência identificam a unidade, o setor, a referência da PBA, a quantidade da planta, a guarda no inventário, as sugestões do manual e os setores fora da planta. A atualização de uma planta começa uma nova conferência.

Após a conferência, a edição comum não altera o nome oficial. Para registrar novo nome, Projetos vincula um chamado civil de Confecção de Placas da própria unidade e do mesmo setor, com o nome solicitado e foto, informa o processo SEI e declara ter conferido a aprovação da Vigilância Sanitária. A ação fica no histórico de auditoria. A Unidade recebe a orientação de pedir adequação de placa e consultar Manutenção. O formulário registra se houve mudança de layout e se a placa está desatualizada. Fotos são obrigatórias na abertura de chamados civis e de equipamentos, com exceção de ocorrências civis de entupimento. Anexar a arte da placa não cumpre a exigência de foto.

Em **Patrimônio › Inventário › Importar em Lote**, quem tem `INVENTARIO_GERENCIAR` pode baixar um modelo CSV e conferir uma planilha CSV ou TSV antes de gravar. Cada linha representa um bem. A confirmação cadastra os bens novos e reutiliza ou cadastra as unidades, setores, famílias e tipos na mesma transação. A família é a categoria do catálogo. O grupo do tipo pode ser equipamento ou periférico. Tombamentos já cadastrados aparecem na conferência e são ignorados. A importação original do e-Pública fica na lista de equipamentos e está disponível ao Galpão e aos operadores autorizados.

| ID | Requisito |
|---|---|
| RF05 | O sistema deve permitir que o Galpão importe equipamentos via arquivo CSV no formato exportado pelo e-Pública. |
| RF06 | O sistema deve permitir que o Galpão cadastre um equipamento manualmente, informando: número de tombamento, descrição, unidade de localização, estado de conservação e flag de emenda parlamentar. |
| RF07 | O sistema deve garantir que o número de tombamento seja único e imutável após o cadastro. |
| RF08 | O sistema deve permitir que a Unidade consulte o inventário dos equipamentos sob sua responsabilidade. |
| RF09 | O sistema deve permitir que o Administrador consulte o inventário completo da rede, com filtros por unidade, tipo de equipamento, estado de conservação e status. |
| RF09a | O inventário deve oferecer painel gerencial com filtros combinados por unidade proprietária, categoria e família/tipo de item (TipoEquipamento), busca rápida e situação; indicadores e distribuições quantitativas por unidade, categoria e tipo sobre todo o resultado, independentes da página da lista. Os mesmos limites de acesso do inventário devem restringir os indicadores; empréstimos não duplicam tombamentos. |
| RF10 | O sistema deve registrar e exibir o histórico completo de movimentações e eventos de cada equipamento. |

## Manutenção

O prestador civil encontra suas ordens em **Medição**, com busca por número do chamado ou da OS. Após registrar a execução, pode emitir a medição física em PDF (pela impressão do navegador) ou CSV, identificada com a empresa do contrato. Pode anexar separadamente a OS e a medição assinadas em PDF. A medição assinada pode chegar até a conferência, enquanto o chamado não estiver concluído.


Na manutenção civil, o prestador pode incluir uma anotação para a equipe ao gerar a OS. A anotação fica registrada na ordem e sai na impressão. A OS também reserva espaço para anotações manuscritas em campo.

| ID | Requisito |
|---|---|
| RF11 | O sistema deve permitir que a Unidade abra uma solicitação de manutenção para um equipamento, informando apenas a descrição do problema (sem justificativa). |
| RF12 | O sistema deve permitir que o Administrador aprove ou negue uma solicitação de manutenção, com registro de justificativa. Depois da aprovação o Administrador não nega nem troca o item de contrato: o chamado segue com a terceirizada. |
| RF13 | O sistema deve alterar o status do equipamento para "em manutenção" após aprovação da solicitação. |
| RF14 | O sistema deve permitir que a empresa terceirizada (perfil Terceirizada) registre o orçamento da manutenção; o Administrador não registra orçamento. |
| RF15 | O sistema deve permitir que o Administrador aprove ou rejeite o orçamento registrado. |
| RF16 | O sistema deve permitir que o Administrador emita um laudo de baixa quando rejeitar o orçamento por o equipamento ser irrecuperável. Com a manutenção em execução, o Administrador não emite baixa nem marca retorno: quem confirma que o reparo terminou é a terceirizada. |
| RF17 | O sistema deve abrir automaticamente uma solicitação de novo item ao Administrador quando um laudo de baixa for emitido. |
| RF18 | O sistema deve permitir que a Unidade e o Administrador confirmem o retorno do equipamento após a manutenção, registrando o estado pós-serviço. |
| RF19 | O sistema deve registrar o custo e a data de cada manutenção no histórico do equipamento. |
| RF47 | O sistema deve permitir que a Unidade abra um chamado de **manutenção civil** (problema em unidade, sala ou instalação, como vazamento, infiltração ou problema elétrico), sem equipamento com patrimônio, informando título, local afetado, tipo de problema, descrição e até 4 fotos opcionais. A manutenção civil usa a mesma numeração (MAN-0001), a mesma conversa e o mesmo histórico da manutenção de equipamento. |
| RF48 | Na triagem do chamado civil, o Administrador deve ver os chamados em aberto da mesma unidade e do mesmo tipo de problema (para evitar atendimento duplicado), conferir se o serviço é manutenção (e não alteração de estrutura ou layout, que pode ter outra cobertura) e **aprová-lo** escolhendo um item de contrato com vigência, ou **negá-lo** com motivo. O saldo do item **não bloqueia a triagem**: ele só é conferido quando o valor aparece (orçamento ou custo final). Se o serviço do item exigir avaliação técnica (campo do tipo de serviço), o chamado aprovado, civil ou de equipamento, fica **aguardando avaliação técnica**: o item fica reservado, o prestador ainda não o enxerga, e quem tem `MANUTENCAO_AVALIAR` confere o chamado e pode corrigir qualquer campo (título, descrição, unidade, **setor** (cadastrado no detalhe da unidade, em Configurações › Unidades), equipamento, local, tipo de problema, item de contrato, que define o prestador), prever **materiais da tabela SINAPI** (chamado civil; entram já lançados no relatório e o prestador os ajusta) e escrever **orientações para a terceirizada**. Depois decide o destino: **seguir em análise** (salva e continua), **encaminhar ao prestador** (exige parecer) ou **encerrar** como encerrado, duplicado ou unificado (os dois últimos apontam para o chamado original; o chamado fica *Encerrada* e libera equipamento e saldo). Serviço sem essa exigência vai direto ao prestador. |
| RF49 | O sistema deve informar a Unidade quando o chamado civil for encaminhado, indicando o prestador e o contrato responsáveis. |
| RF55 | O sistema deve permitir que a Terceirizada do contrato, enquanto ele está aguardando orçamento, com orçamento registrado, ou aguardando execução (só até antes de iniciar o serviço), **solicite o reencaminhamento** informando apenas o motivo em texto (10 a 500 caracteres). O chamado passa ao status **Reencaminhamento Solicitado** e entra nas Pendências do Administrador, que só age sobre o chamado depois desse pedido. |
| RF56 | O sistema deve permitir que o Administrador **confirme** o reencaminhamento e, só então, **decida o destino**: (a) abrir um **novo chamado de manutenção** (equipamento ou civil), que nasce em `PENDENTE_APROVACAO` na triagem de sempre, sem contrato, prestador, orçamento ou responsável do atendimento anterior; ou (b) **baixar o equipamento** pelo fluxo de baixa já existente (laudo em PDF e substituição automática). Ao decidir, o atendimento anterior fecha como **Concluída** (ou **Baixado**, no caso da baixa) e permanece intacto. |
| RF57 | O sistema deve ligar os atendimentos de um mesmo caso: cada novo chamado guarda o atendimento de origem e a raiz do caso, e a substituição gerada pela baixa guarda o chamado que a originou. O detalhe da manutenção exibe a **Trajetória do caso** (todos os atendimentos, em ordem, com situação, prestador e motivo do reencaminhamento), disponível a quem já enxerga o chamado: a Unidade vê as etapas da própria unidade e a Terceirizada identifica e abre apenas os chamados do próprio prestador, sem ver prestadores de outros contratos nem a baixa. |
| RF58 | O cadastro de **tipo de serviço** (Configurações › Prestadores de serviço › Tipos de serviço) deve indicar se o serviço **necessita avaliação técnica** (Sim/Não; padrão Não), com a informação exibida na lista e a mudança auditada. Por enquanto a marcação é apenas guardada: o fluxo de manutenção ainda não tem a etapa de avaliação técnica e só passará a usá-la quando ela for criada. |
| RF60 | O **tipo de problema** do chamado civil é cadastrado pelo Administrador (Configurações › Chamados civis), cada um com **perguntas** que o solicitante responde ao abrir o chamado, em lista de opções pré-definidas ou em texto corrido, obrigatórias ou não. As respostas ficam no chamado com o texto da pergunta da época; perguntas retiradas deixam de ser feitas, mas não somem dos chamados antigos. |
| RF61 | Ao abrir um chamado civil, o sistema mostra os chamados em aberto da mesma unidade e do mesmo tipo de problema e permite **acrescentar** o problema a um deles (enquanto ainda está na triagem ou na avaliação técnica) em vez de abrir outro. Um chamado também pode reunir **vários problemas** do mesmo tipo, cada um com descrição e fotos. Ao abrir manutenção de equipamento, o solicitante confirma que o item está mesmo na unidade. |
| RF62 | Na avaliação técnica, além de seguir em análise, encaminhar ao prestador e encerrar, o avaliador pode **pedir informações** (o chamado volta à triagem com o motivo, que fala com o solicitante pelo chat e escolhe o item de contrato de novo), **marcar uma vistoria** (o chamado fica *Aguardando Vistoria*, sem ir ao prestador; depois da visita registra-se o parecer e o chamado volta à avaliação, que decide de novo) ou **aprovar e devolver à triagem**: o chamado entra na fila *Avaliado, a encaminhar*, de onde o triador o atribui ao prestador, podendo trocar o item de contrato. A opção **Devolutivas da Avaliação Técnica** reúne os chamados avaliados e os que voltaram com pedido de informações na fila Civil ou de Equipamentos correspondente. |
| RF63 | No chamado civil, o prestador **gera a ordem de serviço** (equipe, dia e escopo; uma por chamado, com número próprio e versão para imprimir e assinar em papel) e o chamado passa a “em rota”. Terminado o serviço, marca **executado** informando entrada, saída, resultado (total ou parcial) e observação, e o chamado fica com a **documentação pendente** (status *Doc. pendente*). O chamado aparece como **Doc. pendente** até o prestador enviar a **OS assinada** em PDF (o relatório de execução para a medição é preenchido no SGP); depois de enviado o documento não se altera. O fiscal pode recusar o documento com motivo e o prestador envia outro. Com a OS assinada válida o chamado segue para a confirmação da Unidade. |
| RF64 | O prestador lança serviços e materiais (tabela SINAPI) apenas com a quantidade e **não vê nem altera valores** do chamado civil: preço, desconto do contrato, saldo e custo ficam restritos ao administrativo e ao fiscal. |
| RF65 | O **tipo de serviço** pode exigir **orçamento prévio** (serviço fora da SINAPI ou que o contrato exige aprovar antes). Nesse caso o chamado civil passa pela avaliação técnica, que **solicita o orçamento** com instruções; o prestador envia o orçamento em **PDF** (até 5 arquivos numa única entrega por rodada, sem alterar depois de enviado); o fiscal **aprova, informando o valor aprovado** (conferido contra o saldo do item; libera o prestador a gerar a OS) ou **rejeita com motivo**, abrindo outra rodada de envio. A publicação no Diário Oficial é feita fora do sistema. Em **risco à vida** a avaliação técnica pode dispensar o orçamento, registrando a justificativa, e o chamado segue ao prestador. Os arquivos e valores não aparecem para a Unidade. |
| RF59 | Quem tem `MANUTENCAO_TRIAR` pode **bloquear** um chamado antes da execução, informando o motivo, e **desbloqueá-lo** depois: ele volta ao status em que estava. Enquanto bloqueado, equipamento e saldo continuam reservados e o prestador não age sobre o chamado. O sistema guarda o tempo parado para que o prazo (SLA, a implementar) o desconte. A lista de chamados tem o filtro **sem interação** (nenhuma mensagem no chat nem mudança de status desde a abertura). |
| RF50 | Na execução civil, o prestador gera a OS e registra os dados da execução. Quando o contrato exige orçamento prévio, aplica-se o RF65. Os serviços e materiais são lançados na medição. Para itens SINAPI, quantidade, preço de tabela e desconto contratual compõem o valor da linha. O [valor aprovado na conferência final](#conferencia-final-da-medicao) determina o consumo contratual definitivo. |
| RF51 | Depois que a Unidade confirma que o problema foi resolvido (ou contesta, o que encerra o atendimento e abre um subchamado na triagem), o Administrador dá a **aprovação final**, que autoriza a medição e conclui o chamado, ou **solicita ajustes** com motivo: o chamado volta à execução, o valor deixa de ocupar o saldo, o prestador é avisado e corrige os itens; ao finalizar de novo, o chamado volta **direto ao Administrador** (sem nova confirmação da Unidade). |
| RF52 | Terminado o reparo, o prestador confirma a conclusão e a Unidade confirma que o problema foi resolvido (ou contesta; o motivo fica registrado, o atendimento se encerra e um subchamado é aberto na triagem, ligado ao caso e sem o prestador anterior; ele aparece como **Contestado**, para todos os perfis, até a triagem decidir). Se a Unidade não responder em **7 dias corridos**, o chamado é dado como resolvido automaticamente e segue para a aprovação final do Administrador (no chamado de equipamento a confirmação dupla do retorno continua obrigatória). Depois da confirmação da Unidade, a fiscalização **autoriza a medição** conforme a [regra de conferência final](#conferencia-final-da-medicao). A aprovação conclui o chamado civil e fixa no saldo contratual o valor aprovado na medição. |

## Cessão de Uso

| ID | Requisito |
|---|---|
| RF20 | O sistema deve permitir que a Unidade solicite a cessão de uso de um equipamento para outra unidade, informando justificativa e unidade de destino. |
| RF21 | O sistema deve permitir que o Administrador aprove ou negue uma solicitação de cessão de uso. |
| RF22 | O sistema deve permitir que a unidade de origem confirme a saída do equipamento. |
| RF23 | O sistema deve permitir que a unidade de destino confirme o recebimento e atualize automaticamente a localização do tombamento. |

## Unidades por distrito e prédio

Em **Configurações → Unidades → Nova Unidade**, informe o nome do serviço ou setor em **Dados da Unidade**. Em **Prédio e Localização**, selecione **Cadastrar Prédio Compartilhado** para registrar o nome do prédio, o distrito e o endereço junto com a primeira unidade. Selecione o mesmo prédio ao cadastrar as demais unidades. O prédio é um cadastro físico, e cada unidade tem seu próprio cadastro, inventário, PBA e usuários. A lista pode ser filtrada por distrito ou prédio.

Em **Configurações → Usuários**, vincule uma conta do tipo **Coordenação** a cada unidade. O atalho **Cadastrar Coordenação** abre esse formulário com a unidade preenchida. Ao voltar ao cadastro da unidade, escolha o **Coordenador Responsável**. O vínculo com o prédio mantém o acesso restrito à própria unidade. Os agrupamentos cadastrados pelo vínculo antigo são aproveitados na migração.

As etiquetas de inventário, individuais e em lote, exibem o número do patrimônio. O endereço do QR Code inclui o tombamento para identificação na leitura. O detalhe continua sujeito às permissões de inventário.

## Empréstimo

| ID | Requisito |
|---|---|
| RF24 | O sistema deve permitir que a Unidade A registre um empréstimo de equipamento para a Unidade B, informando a data prevista de retorno. |
| RF25 | O sistema deve manter o tombamento do equipamento vinculado à Unidade A durante o período de empréstimo, sinalizando a localização temporária. |
| RF26 | O sistema deve permitir que a Unidade B registre a avaliação do estado do equipamento no recebimento. |
| RF27 | O sistema deve permitir que a Unidade A confirme o retorno do equipamento, encerrando o empréstimo e atualizando o histórico. |

## Solicitação de Novos Itens

| ID | Requisito |
|---|---|
| RF28 | O sistema deve permitir que a Unidade solicite a aquisição de um novo equipamento, informando tipo, quantidade, justificativa e origem do recurso (regular ou emenda parlamentar). |
| RF29 | O sistema deve permitir que o Administrador aprove ou negue a solicitação, vinculando a aprovação a uma ata de registro de preços. |
| RF30 | O sistema deve permitir que o Galpão registre a entrada física do novo equipamento e realize o cadastro com tombamento. |
| RF36 | O sistema deve distinguir dois tipos de estoque no Galpão: estoque interno (equipamentos sob guarda física do galpão) e estoque Branet (registro oficial de saída). O Galpão deve poder visualizar e atualizar cada estoque separadamente. |
| RF37 | O sistema deve permitir que o Galpão confirme o despacho físico de um equipamento para uma unidade de destino, atualizando o estoque interno. |

### Triagem patrimonial

A abertura de Ampliação, Substituição, Recolha ou Empréstimo exige ambiente de uso e impacto no atendimento. Inauguração e Reforma são finalidades opcionais, pois o tipo continua identificando o fluxo patrimonial. Se a solicitação decorrer de notificação sanitária ou determinação judicial, o comprovante deve ser enviado junto com a abertura, em PDF, JPEG, PNG ou WebP de até 5 MB. O comprovante é selecionado no campo Anexo do formulário. Em Substituição, basta anexá-lo a um dos itens enviados juntos para liberar o envio. A unidade solicitante e os operadores com permissão de gerenciar solicitações podem abrir o documento. A cessão de uso realizada pelo operador e os pedidos automáticos de baixa seguem seus fluxos próprios.

| Prioridade | Regra, em ordem de aplicação | Orientação na fila |
|---|---|---|
| P1 | Exigência legal comprovada ou paralisação de serviço essencial em ambiente assistencial | Reserva técnica, 24–48 h |
| P2 | Redução da capacidade de atendimento ou finalidade Inauguração/Reforma | Próxima rota logística, 5–7 dias úteis |
| P3 | Demais casos | Fila ordinária agrupada por distrito, com unidade e endereço para organizar a rota |

**Patrimônio → Solicitações → Triagem** fica disponível a operadores com a permissão de gerenciar solicitações. A fila mostra pendências de aprovação, ordenadas por prioridade, com busca por número, título, unidade, distrito, endereço e tombamento. Os chamados antigos ou automáticos sem dados de impacto aparecem como **Sem classificação**. Na aprovação de Ampliação ou Substituição, a classificação automática também define a prioridade de estoque. Para pedidos legados nesses dois fluxos, a prioridade continua sendo informada na aprovação.

Em **Patrimônio → Solicitações → Solicitações da Unidade**, o perfil Unidade pode filtrar as solicitações pelos cartões **P1**, **P2**, **P3** e **Sem Classificação**. As contagens incluem as solicitações visíveis em que a unidade vinculada é a origem ou o destino. A prioridade aparece na lista e no detalhe. A triagem e suas decisões continuam sob responsabilidade da equipe de Patrimônio.

### Processo SEI e inclusão patrimonial em alteração de layout

Informe o número do processo SEI nos novos pedidos manuais de Ampliação, Substituição ou Empréstimo. Em Ampliação ou Substituição, é possível vincular uma alteração da própria unidade cadastrada em Projetos ou Cronogramas. Se o cadastro já tem SEI, o formulário propõe o número e a API verifica a correspondência.

Ao aprovar, o Patrimônio confere o inventário, os pedidos aprovados ainda aguardando incorporação e a quantidade solicitada. O limite de referência é o quantitativo aprovado na PBA consolidada. Durante a conferência parcial, a inclusão segue pelo fluxo de exceção. Se o item vinculado a uma alteração de layout não estiver previsto ou se a inclusão exceder esse limite, o responsável autoriza a exceção e informa a justificativa. Sem padrão cadastrado, o sistema também pede autorização explícita. O histórico registra autor, processo, alteração de layout, quantidade, versão da PBA quando disponível e justificativa. A autorização vale para o pedido e o envio continua no fluxo patrimonial. A PBA permanece com os valores aprovados.


## Controle de Atas

O menu de cada área lista suas próprias atas. O cadastro iniciado em Civil ou Equipamentos já sugere a área correspondente. As atas anteriores à classificação são exibidas em Patrimônio e podem ser reclassificadas na edição.

| ID | Requisito |
|---|---|
| RF31 | O sistema deve permitir que o Administrador cadastre atas de registro de preços, informando valor total, saldo disponível e data de vencimento. |
| RF32 | O sistema deve atualizar automaticamente o saldo da ata quando o pedido da solicitação vinculada é lançado no Branet. Ao vincular, o saldo disponível já desconta os valores comprometidos em outras solicitações reservadas, e o saldo nunca fica negativo. |
| RF33 | O sistema deve alertar o Administrador quando uma ata estiver com vencimento em até 30 dias, vencida ou com saldo inferior a 10% do valor total. O mesmo critério de vencimento (até 30 dias / expirado) e de saldo inferior a 10% aplica-se aos contratos ativos do Administrador; a Terceirizada vê esses riscos só nos contratos do próprio prestador. |
| RF53 | Na Home, o sistema deve exibir as **Pendências** do perfil autenticado (ações que dependem dele), com contagem e link para a lista filtrada: Administrador (filas de decisão, orçamento, medição, Branet, validação, estoque, retorno e empréstimo atrasado, além dos riscos de ata/contrato); Unidade (recebimento, recolha, saída/retorno de empréstimo e retorno de manutenção); Galpão (estoque baixo ou zero do próprio galpão); Terceirizada (orçamento, início e execução das manutenções do prestador, além dos riscos dos próprios contratos). |
| RF54 | Na Home, o sistema deve exibir **Atualizações** in-app por usuário (aprovação, negação, avanços e retornos de solicitação/manutenção), com leitura própria. O e-mail institucional continua; o aviso in-app é criado após a transação. O Administrador também recebe atualizações quando Unidade ou Terceirizada devolvem trabalho à sua fila. Motivos longos aparecem truncados no aviso (texto completo no chamado). Avisos lidos há mais de 90 dias são removidos. Mensagens de chat não entram neste painel. |

## Conversa

| ID | Requisito |
|---|---|
| RF38 | O sistema deve permitir que os participantes de uma solicitação ou de uma manutenção conversem dentro dela por mensagens de texto (até 2.000 caracteres), em ordem cronológica, sem edição ou exclusão. Participam os perfis que já enxergam o registro (solicitação: Administrador, Unidade e Galpão; manutenção: Administrador, Unidade e Terceirizada do contrato), e a Unidade só vê conversas da própria unidade. |
| RF39 | Quando uma mensagem é enviada por quem não é da unidade, o sistema deve avisar a unidade por e-mail, sem incluir o conteúdo da mensagem. |
| RF40 | O sistema deve oferecer o menu Conversas, com a lista das conversas que o usuário pode ver (ordenadas pela mensagem mais recente) e uma tela dedicada para cada conversa. Os Gestores veem na lista só as conversas em que estão envolvidos (escreveram, criaram ou decidiram o pedido) e a fila dos pedidos pendentes sem decisão; Unidade e Galpão veem as da sua unidade e as solicitações, respectivamente. |
| RF41 | O sistema deve atribuir a cada solicitação e a cada manutenção um número sequencial legível e imutável (formato SOL-0001 e MAN-0001), exibi-lo nas listas, nos detalhes e nas conversas e permitir buscar por ele. |
| RF42 | O sistema deve gerar para cada equipamento um QR Code que leva direto à sua tela de detalhes (impresso como etiqueta, por um ícone ao lado do tombamento, com tombamento, descrição e unidade). O QR contém apenas o endereço; quem o lê precisa estar autenticado e ter permissão para ver o equipamento. |
| RF43 | O detalhe do equipamento deve oferecer à unidade dona, enquanto o item está ativo, os botões "Abrir manutenção" e "Abrir solicitação", que levam aos respectivos formulários com o equipamento já escolhido. |
| RF44 | Ao abrir manutenção ou solicitação, quem não encontrar o equipamento na lista deve ter um link "Fale com o atendimento" que abre o WhatsApp do atendimento com a mensagem pré-escrita; o número é configurado pelo Administrador em Configurações › Atendimento e o link some se não houver número. |
| RF45 | O sistema deve indicar ao usuário as mensagens não lidas: contador no menu Conversas, conversas não lidas em destaque, contador no título da aba e, no Início, a lista das conversas com mensagens novas. A leitura é individual: uma mensagem é lida quando a pessoa abre a conversa com a aba visível. Os indicadores se atualizam sozinhos (a cada 30 s e ao ler ou enviar). |
| RF46 | O sistema deve exigir um título (até 80 caracteres) ao abrir cada solicitação e cada manutenção, para reconhecê-las nas listas, no detalhe, nas conversas, nos relatórios de empréstimos e cessões e na busca; nas listas aparecem o número do pedido e, embaixo, o título. Os pedidos criados antes dessa regra receberam, por migração, um título gerado ("<tipo> · <nome do item>", como "Ampliação · Autoclave Vertical 75L"); os abertos pelo próprio sistema (como a substituição gerada por uma baixa) não têm título e seguem identificados pelo nome do item. Numa abertura com vários itens, todas as solicitações criadas recebem o mesmo título. |
| RF66 | Qualquer usuário autenticado, de qualquer perfil (inclusive Terceirizada e Sem acesso), deve poder reportar um bug pelo item "Reportar bug" do menu do usuário: informa o que esperava (opcional), o que aconteceu e, se quiser, até 3 anexos (PDF, PNG, JPG ou WebP, até 3 MB cada). O sistema anota sozinho a tela de origem, o perfil e o navegador e, ao enviar, devolve a pessoa à tela em que ela estava. O Administrador lê, abre os anexos e dá andamento (Aberto, Em análise, Resolvido) em Configurações › Bugs reportados; a mudança de status é auditada e os anexos só abrem para quem administra usuários. Há limite de 20 envios por hora por usuário. |

## Relatórios

| ID | Requisito |
|---|---|
| RF34 | O sistema deve exibir para o operador com acesso a Relatórios: visão geral (funil de solicitações por tipo e ranking de unidades por volume), manutenções (situação, custo, tempo médio, prestadores e itens que mais geram manutenção), empréstimos (prazos e devoluções), cessões de uso (prestação de contas) e itens e estoque (itens aguardando disponibilidade). Patrimônio, Manutenção civil e Manutenção de equipamentos têm dashboards próprios e exportação dos dados filtrados para PDF pela impressão ou para Excel. |
| RF35 | O sistema deve permitir que o usuário filtre os relatórios por período, unidade e item (tipo de equipamento). |

## Requisitos Não Funcionais (RNF)

### Desempenho

| ID | Requisito |
|---|---|
| RNF01 | O sistema deve responder a consultas e ações do usuário em no máximo 2 segundos em condições normais de uso. |
| RNF02 | O sistema deve suportar pelo menos 100 usuários simultâneos sem degradação de desempenho. |
| RNF03 | A importação de arquivos CSV com até 10.000 linhas deve ser concluída em no máximo 30 segundos. |

### Segurança

| ID | Requisito |
|---|---|
| RNF04 | O SGP armazena apenas o hash scrypt com salt individual para cada senha local. A sessão usa JWT com expiração e o login aplica limites por IP e por IP com e-mail. |
| RNF05 | O sistema deve implementar controle de acesso baseado em perfis (RBAC), garantindo que cada usuário acesse apenas as funcionalidades permitidas ao seu perfil. |
| RNF06 | O sistema deve registrar logs de auditoria para todas as ações críticas: aprovações, negações, baixas, cessões e alterações de tombamento. |
| RNF07 | O sistema deve utilizar comunicação HTTPS em todas as requisições. |

### Disponibilidade

| ID | Requisito |
|---|---|
| RNF08 | O sistema deve ter disponibilidade mínima de 99% em dias úteis no horário de funcionamento da secretaria (07h–19h). |

### Usabilidade

| ID | Requisito |
|---|---|
| RNF09 | O sistema deve ser responsivo e funcionar adequadamente nos navegadores Google Chrome e Microsoft Edge em versões atualizadas. |
| RNF10 | As ações mais frequentes de cada perfil devem ser acessíveis em no máximo 3 cliques a partir da tela inicial. |
| RNF11 | O sistema deve exibir mensagens de erro claras e orientadas ao usuário, sem expor detalhes técnicos internos. |

### Escalabilidade

| ID | Requisito |
|---|---|
| RNF12 | A arquitetura do sistema deve permitir a adição de novas unidades de atendimento sem necessidade de alterações estruturais no banco de dados ou na aplicação. |

## Regras de Negócio (RN)

| ID | Regra |
|---|---|
| RN01 | O número de tombamento é único por equipamento e não pode ser alterado após o cadastro. |
| RN02 | Um equipamento com status "em manutenção" não pode ser cedido, emprestado ou baixado até o encerramento do ciclo de manutenção. |
| RN03 | Só um operador com a permissão correspondente decide: triar (aprovar, negar e reencaminhar chamados) exige `MANUTENCAO_TRIAR`; corrigir e decidir na avaliação técnica (encaminhar ou encerrar), validar orçamento e emitir laudo de baixa, `MANUTENCAO_AVALIAR`; confirmar o retorno, pedir ajustes e dar a aprovação final, `MANUTENCAO_FISCALIZAR`; solicitações de patrimônio, `SOLICITACOES_GERENCIAR`. O mesmo operador pode acumular permissões; não há separação automática de funções, e toda decisão fica registrada na auditoria (quem, o quê, quando). Quando alguém está “entrando como” outro usuário, o token e cada `LogAuditoria` posterior registram também quem era o ator (`impersonadoPor`). |
| RN04 | (Unificada em RN03.) |
| RN05 | O empréstimo entre unidades não requer aprovação do Administrador, mas deve ser registrado no sistema pela unidade cedente. |
| RN06 | Durante um empréstimo, o tombamento do equipamento permanece vinculado à unidade de origem. A unidade receptora aparece apenas como detentora temporária. |
| RN07 | A emissão de um laudo de baixa por impossibilidade de manutenção deve gerar automaticamente uma solicitação de novo item no nome da unidade de origem do equipamento. |
| RN08 | Uma ata de registro de preços vencida não pode ser vinculada a novas solicitações de aquisição. |
| RN09 | O saldo de uma ata não pode ficar negativo. O sistema deve impedir aprovações que ultrapassem o saldo disponível. |
| RN10 | Itens adquiridos por emenda parlamentar devem ser sinalizados com flag específica no cadastro, visível em todos os relatórios e históricos. |
| RN12 | Na manutenção civil não há equipamento a bloquear nem dar baixa e não existe orçamento prévio nem revisão de orçamento. O saldo do item segue a regra geral: o valor só é conhecido na finalização informada pelo prestador e passa a ocupar o saldo nesse momento (a finalização é recusada se exceder o saldo); contestação da Unidade ou pedido de ajustes liberam o valor, e ele fica definitivo quando o Administrador dá a aprovação final. Após pedido de ajustes do Administrador, a nova finalização do prestador volta direto à aprovação final — a Unidade não confirma de novo. |
| RN13 | Cada atendimento de um caso tem número, status, conversa, custo e fechamento próprios; o fechamento de um não bloqueia a abertura do seguinte. Há **um atendimento ativo por caso** (reencaminhamento sequencial). A decisão do reencaminhamento acontece uma única vez: confirmações e decisões simultâneas são recusadas (a condição de status vai na própria gravação). O equipamento continua em manutenção enquanto o caso segue com ele e é liberado se o novo chamado não o envolver; se o novo chamado for negado na triagem, o equipamento volta a ativo. Um atendimento encerrado por reencaminhamento **sem custo final** não ocupa o saldo do item de contrato (o serviço não foi feito); com custo final apurado, ocupa. Nos indicadores de volume (Relatórios › Visão geral) o caso conta uma vez, pelo atendimento de origem; o relatório de Manutenções conta cada atendimento no seu prestador. |
| RN11 | Terminado o reparo, a terceirizada confirma a conclusão. A confirmação de retorno da manutenção exige então validação de dois atores: a Unidade (como usuária do equipamento) e o Administrador (como fiscal do contrato). |

## Fora do Escopo

- **Tabela SINAPI**: hoje o sistema tem só dois itens de exemplo (seed, valores demonstrativos). Ficam para depois a importação da planilha mensal da Caixa, a referência por mês/UF/desoneração, o item livre fora da tabela (precificado pelo Administrador) e o BDI.
- **Medição da manutenção civil** (agrupamento dos serviços por prestador e período, gastos por unidade, preços de referência, BDI e desconto): prevista, mas depende de a fórmula ser validada com a equipe. Hoje o sistema só registra a **autorização da medição** de cada chamado (data e responsável na auditoria); a medição usará os chamados concluídos. A divisão de responsáveis (prestador informa os serviços executados; Unidade confirma a resolução; Administrador dá a aprovação final ou pede ajustes) segue o desenho atual até a equipe definir outra.

Itens explicitamente excluídos do escopo deste projeto (seção 2.6 do RFC):

- Integração técnica (via API) com GLPI, SEI, e-Pública ou Branet — entrada de dados desses sistemas é manual ou via CSV.
- Gestão de insumos e materiais de consumo (medicamentos, insumos hospitalares).
- Gestão financeira e contábil (depreciação, balanço patrimonial, normas do MCASP).
- Módulo de licitação e compras — o sistema só registra atas já existentes.
- Aplicativo mobile nativo — apenas web responsiva.
- Gestão de empenhos orçamentários.
- Controle de frota de veículos.

### Base fictícia para teste do inventário

O comando `npm --prefix backend run prisma:seed:inventario-ficticio` carrega a base sintética em um PostgreSQL de testes com as migrações aplicadas. A base usa unidades, setores, categorias e tipos relacionados. Cada bem possui patrimônio exclusivo com prefixo `FIC-`. Reexecutar o comando preserva bens já cadastrados e as mudanças de localização.

Na manutenção de equipamentos, o número completo do patrimônio consulta o cadastro da unidade e seleciona o bem ativo quando encontrado. A API define a unidade do solicitante de perfil Unidade pela sessão autenticada. Um operador com permissão de gerenciar inventário pode alterar a localização de um bem ativo na ficha. O sistema mantém seu patrimônio e registra a alteração no histórico.

### Cadastro municipal e contas de prestadores

Em Configurações › Prestadores de serviço, quem administra usuários pode vincular uma conta pelo e-mail. O tipo Terceiros e a empresa vêm do cadastro do prestador. A conta mantém o tipo Terceiros e usa a senha definida em Configurações › Usuários para entrar no SGP.

No cadastro municipal, o número do usuário da Prefeitura é um identificador opcional e único, guardado como texto. A unidade e o setor são referências ao cadastro compartilhado com Patrimônio. Função e usuário SEI são informados manualmente. Esses campos são dados cadastrais. As permissões do sistema são atribuídas no perfil de acesso.

Na versão de origem com Keycloak, a identidade informava `sub`, e-mail, nome e `preferred_username`. Uma integração de consulta cadastral futura depende do endereço autorizado, das credenciais de serviço e da confirmação do vínculo entre o identificador municipal, a unidade e o setor. Os campos manuais permitem registrar esses dados enquanto a consulta não está disponível.

### Cobertura dos contratos de manutenção

A ficha do prestador mostra os contratos da empresa e permite iniciar um novo com o prestador selecionado. No contrato, cada linha vincula um serviço do catálogo a uma categoria Civil ou de Equipamentos. Uma linha de Equipamentos pode abranger toda a categoria ou somente um tipo do Inventário. As linhas classificadas registram preventiva, corretiva e, para Civil, fornecimento de materiais. O serviço pode ser reutilizado em linhas com coberturas distintas.

Para um novo encaminhamento corretivo, a triagem e a avaliação consideram a vigência, a habilitação e a cobertura do item. Contratos antigos sem classificação continuam disponíveis conforme suas regras anteriores. As opções de preventiva e materiais documentam o escopo contratado.

### Tabelas de preços dos contratos civis

Contratos com cobertura Civil permitem cadastrar uma referência SINAPI por competência, com desconto e BDI. A referência vence no último dia do mês correspondente no ano seguinte. O arquivo CSV ou tabulado registra código, descrição, unidade, tipo e valor base. No modelo PCI, a coluna Custo total é o valor base. Se o arquivo não classificar as linhas, importe um CSV com a coluna tipo ou um arquivo de um único tipo com essa indicação. A seção de orçamentos do arquivo PCI é tratada em cadastro separado.

Os orçamentos da empresa aceitam itens manuais ou por arquivo. Cada orçamento vale por 90 dias corridos a partir da emissão e usa o valor unitário informado. Nos lançamentos civis, as novas linhas consultam as tabelas SINAPI da competência vigente mais recente do contrato e os orçamentos vigentes. Para a SINAPI, o sistema arredonda o preço com desconto em centavos antes de aplicar o BDI. A linha preserva o preço usado no lançamento. Os contratos sem tabelas cadastradas continuam com a tabela geral e o desconto do item do contrato.

O contrato do prestador reúne os acessos para cadastrar itens, SINAPI e orçamentos. SINAPI e orçamentos exigem um item Civil e são gravados no próprio contrato. Nos novos itens, o preenchimento conforme o contrato é o padrão. O gestor pode usar os cadastros compartilhados de Configurações para selecionar serviço e categoria. Uma categoria em texto livre documenta o contrato. A correspondência de chamados na triagem usa categorias cadastradas.

Os contratos podem usar **valor por item** ou **valor global do contrato**. No modo global, todos os itens compartilham um único saldo, abatido pelos orçamentos e custos de manutenção vinculados. O teto global também é a base para empenhos e dotações.

A referência SINAPI pode ser ativada, desativada e ter sua validade ajustada no contrato. A busca em novos lançamentos civis considera referências habilitadas dentro da vigência e usa a competência mais recente disponível. Os preços já registrados permanecem no histórico.

Os contratos de valor global aproveitam a cobertura Civil ou Equipamentos cadastrada na ficha do prestador ou já vinculada ao contrato. A edição de itens, tipos de equipamento e categorias fica no modo de valor por item. Os formulários e a triagem reutilizam os cadastros de categorias. A triagem usa a cobertura corretiva do contrato para localizar o prestador.

As tabelas SINAPI e os orçamentos têm acesso pelo contrato e por Configurações › Prestadores de serviço › SINAPI e orçamentos. As duas entradas editam a mesma tabela vinculada ao contrato. Os itens podem ser digitados ou importados por CSV, com a coluna opcional `categoria`, ou por arquivo PCI. Quando classificado, o item de preço só aparece nos chamados da categoria correspondente.

### Fluxo unificado de orçamentos e medição

Regras propostas para a evolução do sistema. No fluxo atual, o orçamento prévio do chamado Civil, a pesquisa de três fornecedores e a tabela de preços do contrato são registros separados. Equipamentos tem um orçamento próprio com descrição e total, e a medição consulta o catálogo de peças do contrato.

1. **Abrir a cotação.** A equipe de Manutenção Civil ou de Equipamentos solicita a cotação no chamado, informando os itens a orçar. O prestador vinculado também pode iniciar uma cotação quando identificar um serviço ou item ausente da SINAPI ou sem cobertura de preço no contrato. A modalidade e o contrato determinam quando aceitar orçamento próprio ou exigir pesquisa com três fornecedores. Quando o contrato exigir cotação prévia, a execução do escopo orçado aguarda a autorização da Manutenção.
2. **Montar o envio.** Em **Orçamentos**, o prestador encontra o chamado pelo número e organiza as propostas por situação e contrato. Cada envio guarda um PDF por fornecedor. Os três PDFs devem conter a mesma relação de itens, unidades de medida, quantidades e especificações, com valores próprios de cada fornecedor. A conferência compara o nome e a identificação de cada item, podendo pedir correção e manter as rodadas anteriores no histórico.
3. **Conferir fornecedores e documentos.** Para a pesquisa comparativa, a Manutenção confere a situação ativa do CNPJ, a independência entre os fornecedores e em relação ao prestador, o papel timbrado, os dados da empresa e do vendedor, a assinatura e as condições da proposta. Orçamento próprio de Equipamentos segue a modalidade autorizada no contrato. A equipe escolhe a proposta aprovada e registra o parecer.
4. **Avaliar trocas de peças em ar-condicionado.** O prestador pode enviar orçamento ou relação de peças. A relação identifica código quando disponível, descrição, unidade, quantidade e valor unitário de cada peça. O sistema soma as peças e compara o total com o valor de referência do aparelho cadastrado. Acima de 50%, a troca aguarda autorização expressa da Manutenção. A falta de valor de referência deixa a comparação pendente para conferência, sem tratar o valor como zero.
5. **Registrar os itens aprovados e a publicação.** Na aprovação, a Manutenção registra, por item, o nome, a descrição, a unidade de medida e o valor unitário aprovados. O chamado fornece os vínculos com a unidade de atendimento, o prestador e o contrato. A equipe também informa a referência do comunicado no SEI e sua data de publicação. A aprovação registrada sem publicação fica pendente para inclusão na tabela do contrato. A publicação dá início à validade de 90 dias corridos e disponibiliza os itens aprovados no catálogo daquele contrato, com o código de orçamento. O código é preenchido pelo responsável pela fiscalização ou gestão de contratos. A tela de pesquisa registra um item por publicação e recusa um código com vigência sobreposta no mesmo contrato. A data de execução determina a validade para a medição.
6. **Lançar a medição.** O prestador pesquisa por código ou descrição. A busca identifica a origem **SINAPI** ou **Orçamento**, usa os preços aprovados e vigentes do contrato do chamado e preenche descrição, unidade e valor unitário. O prestador informa a quantidade e o sistema calcula o total. O vencimento impede novos lançamentos com aquela referência. Os lançamentos já emitidos preservam o preço e o vínculo com a aprovação usada.

Na ficha do prestador, as categorias de atendimento Civil e Equipamentos são selecionadas nos cadastros existentes. Podem ser copiadas como cobertura em um contrato de valor global. O objeto do contrato registra manutenção corretiva, manutenção preventiva, fornecimento de insumos, fornecimento de peças e fornecimento de mão de obra. Empresas identificadas como manutenção predial podem ter referência SINAPI em contratos civis. Os cadastros de terceiros aceitam nome, e-mail e senha inicial opcional, armazenada como hash na API.

O catálogo civil inclui as categorias de atendimento e suas explicações. O formulário de abertura mostra a explicação da categoria selecionada. As categorias já existentes mantêm os vínculos com chamados e contratos.

Em contrato civil de manutenção predial com valor global, a seção de preços usa as categorias de cobertura já cadastradas. A importação do texto tabulado PCI preenche competência, emissão, localidade, validade, desconto e BDI quando constam no cabeçalho. Esses campos podem ser conferidos antes de salvar.

Em Configurações › Chamados, Categorias civis e Categorias de equipamentos usam os mesmos cadastros selecionados na ficha do prestador. Categorias civis têm questionário configurável com opções ou texto. Nas categorias de equipamentos, cada tipo pode ser classificado como Equipamento ou Periférico, e a categoria pode fornecer perguntas opcionais para a abertura do chamado. Essas respostas aparecem na descrição registrada.

Em **Equipamentos → Abrir Chamado**, selecione o atendimento e use **Buscar no Inventário** ou **Selecionar por Local**. A busca combina tombamento, descrição, nome ou código do tipo, setor e categoria. A seleção por local segue unidade, setor, categoria e item. As opções vêm dos equipamentos disponíveis para atendimento. O perfil Unidade consulta a unidade vinculada à sua conta. A manutenção pode selecionar entre as unidades cadastradas. O equipamento escolhido preenche o chamado com os dados do inventário e o setor cadastrado é registrado na abertura.

Na abertura de uma preventiva de Equipamentos, o cronograma permite consultar os bens do Inventário agrupados por categoria da unidade selecionada. A consulta usa a localização atual do bem, inclui itens sob guarda temporária da unidade e omite bens baixados. Cada item apresenta descrição, tombamento e setor quando disponível.

Nos chamados vinculados ao cronograma de Limpeza de Reservatórios de Água, depois de marcar o serviço como executado, o prestador anexa OS assinada, laudo e medição em PDF. Pode enviar os documentos selecionados em uma ou mais entregas. O chamado só segue para o retorno da unidade quando os três documentos estão vigentes.

No cronograma civil, a planilha de limpeza de reservatórios permite importar texto tabulado, editar registros e exportar o resultado. O rascunho de edição fica na aba até a geração. **Gerar Chamados** grava a data e o período na programação, abre um chamado por unidade e data e publica uma solicitação de ciência no chat. Ao concluir a geração, o agendamento lançado passa a **Agendamento Atual**, e o ciclo anterior permanece no histórico. A grade recupera os agendamentos do banco. O próximo é calculado seis meses depois do atual, conforme dias permitidos e feriados cadastrados. Com período livre, a grade reaproveita o turno do atendimento atual. A tela sinaliza datas a até 30 dias e permite selecionar antecipadamente uma data sugerida. A confirmação do operador dispara a geração para os registros da busca. Datas vencidas podem ser ajustadas usando **Sugerir Datas**. Ao abrir o cadastro pelo cartão de caixa-d’água ou cisterna, o serviço determina o título da programação e o formulário exibe a categoria Limpeza de Reservatórios de Água sem listar as categorias gerais.

Na preventiva Civil, o formulário gera o título e permite definir os setores afetados e as categorias do serviço. Ao ativar, a equipe escolhe Estudo de preventiva (avaliação técnica) ou Preventiva agendada (triagem). O sistema cria um chamado MAN e o vincula ao cronograma na mesma transação. As conversas e o andamento usam esse chamado, que chega à medição pelo fluxo de execução existente. O encaminhamento exige cobertura preventiva quando o item de contrato é classificado.

O cadastro do tipo de equipamento permite marcar a necessidade de ponto de dreno para instalação de equipamento novo. Essa indicação não gera exigência para corretivas ou movimentações do inventário.

Em Manutenção › Gestão das unidades, a equipe com permissão de triagem ou configurações seleciona uma unidade e acessa a mesma ficha de infraestrutura, PBA e laudos. O abastecimento registra o tipo de reservatório, a quantidade e a capacidade em litros de cada caixa-d’água ou cisterna. Capacidades cadastradas no formato antigo aparecem como caixas individuais.

Os formulários da ficha abrem em consulta. Operadores com permissão de Triagem de Manutenção ou Gerenciamento de Configurações podem editar e salvar os dados de gestão e os laudos. A permissão de Projetos cuida dos anexos da PBA. O perfil Unidade consulta sua própria ficha e os documentos disponíveis.

### Consulta dos documentos da medição

O setor com MANUTENCAO_CONSULTAR e permissão de medição, fiscalização ou contratos acessa os documentos da medição vinculada ao chamado. A conferência exibe OS assinada, PDF original da medição, PDF gerado de conferência, CSV, relatório de execução e histórico de emissões do chamado. A consulta e o download são autenticados; Unidade, Galpão e Terceirizada não recebem acesso por essas rotas internas. O PDF original é entregue sem regeneração, preservando os bytes do arquivo anexado. Não há validação criptográfica automática da assinatura: a situação anexado indica somente o recebimento. O CSV é um arquivo de dados para conferência.

### Conferência final da medição

<a id="conferencia-final-da-medicao"></a>

**Decisão registrada em 07/12/2026.** As regras abaixo valem para a correção de Civil e Equipamentos. A implementação foi validada localmente na branch isolada `correcao/medicao`, commit `38f3051296e63ac58d53788f8cc338d539c1d413`. A publicação segue pendente. [Decisão aprovada](../auditoria-sgp.html#regra-correcao-32) · [Validação local](../auditoria-sgp.html#validacao-37)

| Regra | Aplicação e evidência |
| --- | --- |
| Ordem de serviço | Em Equipamentos, o prestador responsável gera a OS antes do retorno e anexa a OS assinada em PDF após registrar a execução. A Unidade e a fiscalização confirmam a devolução do patrimônio. No Civil, a OS segue o RF63 e pode depender da documentação adicional prevista para o serviço. [Ensaio de OS, retorno e reemissão](../auditoria-sgp.html#implementacao-35) |
| Pré-requisitos | Exigir a OS assinada vigente, a medição emitida e o relatório de execução preenchido no SGP. A falta de um requisito impede a aprovação. A conferência é interna. No Civil, a aprovação exige `MANUTENCAO_FISCALIZAR`. Em Equipamentos, exige `MANUTENCAO_CONSULTAR` e `MANUTENCAO_MEDICAO_CONFERIR` ou `MANUTENCAO_FISCALIZAR`. [Testes da autorização e revisão de permissões](../auditoria-sgp.html#revisao-36) |
| Valor contratual e SEI | Usar o valor da versão vigente que a fiscalização aprovou, por chamado. O custo da execução permanece no histórico. Havendo diferença, a fiscalização pede correção ou registra justificativa para aceitar o valor. A decisão verifica saldo e limite contratual aplicável e registra autoria, data, versão, valor e justificativa. [Conciliação entre decisão, contrato e planilha](../auditoria-sgp.html#validacao-37) |
| Revisão e histórico | Na Medição do prestador, cada chamado aparece uma vez. O número do chamado e a ação Ver histórico abrem as emissões desse atendimento, com detalhes e arquivos de cada medição. Em lotes, os detalhes exibem os itens do chamado selecionado e os arquivos mantêm o lote completo. Antes da conferência, refazer a medição com nova emissão, mantendo os arquivos da versão anterior. Registros históricos divergentes ficam **A conciliar** e conservam o saldo registrado até revisão formal. O ajuste após conferência requer decisão formal e permanece pendente de implementação. [Teste de reemissão e tratamento do legado](../auditoria-sgp.html#implementacao-35) |
| Exportação para o SEI | Usar **Gestão de Medição › Por chamado** para copiar ou baixar CSV. Cada valor liberado entra uma vez, com chamado, unidade, contrato, processo SEI quando cadastrado e identificador da versão. A tela pode exibir subtotais. Lotes com chamados pendentes ou a conciliar devem ser identificados como parciais. [Testes de CSV e cópia](../auditoria-sgp.html#validacao-37) |

A aprovação apresenta a revisão do relatório e o PDF da OS que a fiscalização vai conferir. Se algum deles mudar, a API rejeita a decisão e a tela oferece a atualização da conferência. Em Equipamentos, as duas confirmações de retorno são consolidadas na mesma transação, e o PDF da OS identifica o patrimônio e aponta o QR para o chamado. A exportação marca como parcial o lote com chamado a conciliar. Essas correções foram testadas localmente no commit `030009a`. A publicação e a colagem direta no Google Sheets seguem pendentes. [Validação das correções](../auditoria-sgp.html#correcoes-e-layout)

### Medição por contrato e certificação fiscal

Em **Contratos → Configurar Medição**, a administração escolhe a origem dos preços por contrato. A configuração se aplica aos chamados do prestador vinculado e mantém o fluxo existente até que a administração escolha outro regime.

| Forma de medição | Cadastro e aplicação |
| --- | --- |
| SINAPI e orçamentos | Civil usa as referências do contrato e os orçamentos cadastrados. Equipamentos usa o catálogo vinculado ao contrato. |
| Referência anual do SINAPI de Santa Catarina | Cadastre a referência de SC com competência e validade definidas no contrato. O preço usa a vigência na data de execução. A atualização anual depende da importação pela administração. |
| Itens e preços da licitação | Cadastre ou importe código, descrição, unidade, quantidade, valor unitário, início da vigência e referência do documento no SEI. Registre reajuste ou renovação como nova vigência do mesmo código. O prestador encontra a versão aplicável ao atendimento e informa a quantidade para cálculo automático. |
| Orçamentos aprovados ou catálogo de equipamentos | Civil consulta os orçamentos cadastrados para o contrato. Equipamentos consulta as peças e serviços de seu catálogo contratual. |

O chamado conserva as emissões anteriores e os valores gravados. O saldo financeiro usa a medição aprovada. A data de execução usa a saída registrada na OS e, quando indisponível, a data de execução ou retorno registrada.

Em **Gestão de Medição → Consumo e Recorrência**, os filtros de prestador, contrato, medição, competência, unidade e categoria alimentam a análise dos chamados conferidos. Há visões de setor, problema e cobertura do contrato, série por competência e saldo quantitativo dos itens licitados já medidos. O saldo quantitativo reflete a última vigência identificada nas medições do recorte e o acumulado do contrato até a competência exibida.

Após a conferência, **Dados da Certificação Fiscal** registra o tipo, número e data do documento fiscal, a referência no SEI e a distribuição do valor aprovado por nota de empenho, dotação e fonte. O sistema registra as mudanças em auditoria. A exportação por chamado contém uma linha por valor aprovado, a detalhada contém uma linha por item medido e a certificação contém uma linha por empenho informado. Os dados podem ser baixados em CSV ou copiados para planilha. A publicação no CM permanece manual até existir um modelo de integração conhecido.

### Conferência da OS por QR Code (04/12/2026)

O detalhe Civil não exibe o lançamento de Itens Executados. O prestador gera a OS antes de marcar como executado; entrada, saída, resultado e observação continuam obrigatórios. Itens e valores são tratados na medição; executar sem itens não gera custo zero nem consome saldo de contrato.

O QR Code da OS abre o chamado com a referência da ordem, mantendo o destino após o login. Apenas abrir/ler não grava concordância. A unidade do chamado ou um operador com MANUTENCAO_CONSULTAR pode responder Sim ou Não e registrar observação (obrigatória na discordância), após confirmação explícita. O servidor obtém a identidade da sessão, valida a OS e o isolamento por unidade e grava mensagem e auditoria na mesma transação. A declaração aparece na conversa interna e no histórico, sem substituir a confirmação formal de retorno nem mudar o status automaticamente. O prestador não pode atestar a própria execução. A declaração de usuário conectado não é assinatura digital de PDF. A rota é limitada a 20 tentativas por minuto por usuário.

### Preparação e verso da OS — 05/12/2026

O prestador identifica a equipe e informa observação antes de gerar o PDF da OS. A primeira emissão solicita o dia e já baixa o arquivo; a reemissão pode ajustar equipe e observação da mesma ordem por POST /manutencoes/:id/preparar-os, mantendo número, QR e status. Só o prestador do chamado pode ajustar, enquanto EM_EXECUCAO e sem execução ou documentos registrados, com auditoria transacional. O PDF é frente e verso, com tabela manual para materiais/serviços e identificação das salas atendidas, observações e resultado total/parcial/não executado no verso. A regra anterior de uma página passa a valer para a frente, seguida do verso de preenchimento.

### Cronograma de medição por contrato

Em **Contratos → Prestadores → Contratos do prestador**, abra um contrato e selecione **Cronograma de medição**. O setor cadastra a competência, o número da medição e as datas de início e fechamento. O fechamento é inclusivo. Períodos do mesmo contrato não podem se sobrepor, e cada número pode ser usado em uma competência por ano de referência. Períodos com emissões ficam bloqueados para edição. O prestador consulta o cronograma do próprio contrato.

Em contrato com cronograma, o sistema usa a execução da OS no fuso de São Paulo. Em registros de equipamentos sem OS, usa a data do retorno registrado ou da conclusão. A competência define o número da medição. Um lote reúne chamados do mesmo contrato e período. Emissões e refações para o mesmo período usam o mesmo número e recebem uma sequência de emissão própria. A Gestão de Medição consolida por período, e o histórico e os arquivos preservam as emissões individuais. Contratos sem cronograma continuam usando a numeração manual. Chamados sem período correspondente em contrato com cronograma aguardam o cadastro do período.

### Execução para a fila de medição — 06/12/2026

O prestador informa data e hora de entrada e de saída separadamente, resultado e observação. O navegador combina os campos em instantes ISO respeitando seu fuso; a API mantém a validação da execução e OS previamente gerada. Após registrar o retorno, o chamado aparece como Executado e o prestador é encaminhado à fila de Medição. Chamados executados podem iniciar a preparação com itens mesmo antes da OS assinada; emissão final conserva as validações de assinatura, preços e itens do backend.


### OS — descrição e impressão (06/12/2026)
A geração utiliza a descrição original do chamado, sem campo editável de escopo. Informações da manutenção destacadas, com o problema no mesmo bloco. Após gerar, abre visualização do PDF com impressão automática, botão Imprimir OS e download alternativo. Frente, verso, fotos e QR preservados.


### Fotos e apresentação da OS — 06/12/2026
Imagens do chamado aparecem em galeria aberta, fora dos blocos recolhíveis, inclusive no perfil prestador e na medição. OS com cabeçalho destacado, identificação em duas colunas, descrição e fotos incorporadas. Verso manual preservado. Verificação: build; cinco testes PDF/fotos; navegador com quatro imagens PNG/WebP, sem duplicações, tela móvel sem transbordamento; PDF renderizado e inspecionado.


### Orçamentos comparativos vinculados ao chamado — 06/12/2026
Menu Civil › Orçamentos, para prestador e operadores com consulta de manutenção. O prestador seleciona um chamado Civil do próprio contrato e informa um item comum (descrição, unidade e quantidade), justificativa e três lojas. Cada loja registra razão social, CNPJ numérico/alfanumérico, endereço, contatos, vendedor, identificação da assinatura no PDF, datas, preço, frete, grupo/controlador, sócios e consulta cadastral. Total calculado por quantidade × preço + frete. Exatamente três PDFs distintos de até 8 MB; tipo verificado por conteúdo.

Bloqueios: CNPJ inválido, mesma raiz matriz/filial, grupo comercial informado igual, dados incompletos e ausência das declarações. O sistema não garante atividade cadastral, independência ou assinatura por algoritmo: o prestador registra evidências e declara, a fiscalização verifica. Estados EM_ANALISE, APROVADO, DEVOLVIDO; decisão condicionada ao estado anterior e auditada. Aprovar exige quatro conferências e parecer; registra a proposta escolhida, sem modificar execução, SLA, tabela SINAPI ou pagamento. Nova entrega corrigida mantém o histórico.

API `/orcamentos`: isolamento por prestador e vínculo atual do chamado, arquivos autenticados, aprovação com MANUTENCAO_FISCALIZAR. Persistência PostgreSQL em pesquisa_orcamento; migração `20261206010000_pesquisa_orcamento` preparada, não aplicada ao banco remoto. Primeiro executar `npm --prefix backend run prisma:migrate`, gerar cliente e implantar API no ambiente real, após os procedimentos normais do ambiente. Não executar migrações sobre base desconhecida.

Publicação sgp-teste-60487 é demonstração: dados em localStorage e PDFs no IndexedDB, no mesmo navegador. Não há comunicação entre contas em computadores diferentes. O usuário administrativo de demonstração recebeu a permissão fictícia de fiscalização para testar o fluxo; permissões de usuários reais permanecem inalteradas.

Manual em `/manual-orcamentos.html` e na tela. Fontes oficiais: Lei 14.133/2021 art.23 (Planalto); IN SEGES/ME65/2021 (Compras.gov.br), com limites de aplicação e exclusão de obras/serviços de engenharia; Receita Federal CNPJ/QSA e manual de DV alfanumérico; VALIDAR/ITI. Exigência de três empresas independentes é regra operacional solicitada, sem apresentá-la como requisito legal universal. Normas municipais e contrato devem orientar o enquadramento.

Verificação: builds frontend/backend; seis testes de validação de CNPJ, raízes, grupos, totais e declarações; dez testes da API incluindo uploads, isolamento, permissões e decisão sem liberação financeira; fluxo no navegador com PDFs, recarga e decisão do operador. Sem testes de banco real, de consulta à Receita ou validação criptográfica automática.


### Mais Usados SINAPI e Regra Contratual — 06/12/2026

Em **Civil › Medição**, o prestador pode abrir **Cadastrar Códigos SINAPI Mais Usados**, selecionar um contrato da empresa e guardar códigos da tabela vigente. O vínculo é por prestador, contrato e código. Ao clicar em **Usar Código** dentro da medição do chamado, o sistema busca o item na referência atual e aplica as regras de categoria e de contrato. A quantidade é informada na medição. Remover um favorito não afeta a tabela SINAPI nem as medições já registradas.
A medição oferece cadastro manual de atalhos de códigos SINAPI selecionados e inclui automaticamente o código após inclusão/edição bem-sucedida. Usos acumulam sem duplicar código e ordenam o ranking; remoção tira somente a preferência. Dados locais por prestador + número de contrato, sem armazenar preços ou quantidades. Reabrir um atalho faz consulta autorizada à tabela atual; código expirado/incompatível não é reutilizado silenciosamente. Cadastro não cria código SINAPI no catálogo oficial.

Contrato tem regraSinapi (CONFORME_CONTRATO, COMPOSICOES, ITENS_SEPARADOS) e orientacaoSinapi; editáveis somente na administração de contratos. Default CONFORME_CONTRATO não presume cláusula nem certifica legalidade do lançamento: exige conferência do prestador. Modos restritos filtram catálogo e rejeitam na precificação/fechamento novos itens contrários ao contrato; orçamentos cadastrados na tabela do contrato continuam separados da classificação SINAPI. Mudança de regra auditada. Confirmação do contrato e não duplicação é exigida na tela antes de incluir/finalizar e na API ao emitir com novos itens de catálogo. Sem mapa de componentes das composições, não há detecção automática de duplicidade técnica: depende da conferência e fiscalização.

Migração 20261206020000_regra_sinapi_contrato preparada e não executada sobre banco remoto. Demonstração em Firebase usa API simulada e configurações locais; preferências e alterações deste site não sincronizam navegadores. Backend real: executar migrações e implantar API conforme o ambiente. Não trocar regras dos contratos existentes com base em inferência do programa.

Verificações: builds frontend/backend; 13 testes frontend de revisão e preferências; 17 testes backend de busca SINAPI, regra/preço e preservação das revisões; navegador validou cadastro manual, uso automático, ranking, recarga, consulta atualizada e bloqueio 422 após regra restritiva. Orçamentos conferido no desktop e formulário móvel sem overflow. Lint sem erros, advertências de regex existentes/documentadas.


### Informações da Manutenção e Autoria — 06/12/2026
Tipo de Problema destacado no topo do cartão, seguido da Descrição do Chamado como campo do mesmo bloco. Sem subcartão “Sobre o Problema” e sem campo de leitura “Item do Contrato”. Dados da autoria exibem o nome registrado e a origem: Setor de Manutenção ou Unidade, com identificação da unidade. A conta que está consultando nunca substitui o autor.

Manutencao.solicitanteRegistro guarda uma fotografia da sessão autenticada na criação: id, nome, perfil, origem e unidade. A fonte é o token validado e o cadastro da unidade, não campos de autoria enviados pelo cliente. Aberturas Civil, Equipamentos e programações registram o contexto. Dados pessoais expostos limitados ao nome e à identificação institucional; não incluir e-mail. Para registros antigos, usa o solicitante vinculado; origem ausente aparece como “Origem Não Registrada”. Sem atribuir retrospectivamente autores desconhecidos.

Migração 20261206030000_registro_solicitante preparada, sem execução no banco remoto. A demonstração corrige somente os exemplos fictícios conhecidos com nome genérico “Equipe de demonstração”, atribuindo o autor fictício fixo do exemplo; chamados criados pelas sessões reais da demonstração preservam sua autoria. A troca de perfil não altera os dados do registro.

Validação: builds frontend/backend, três testes da apresentação e snapshot, 49 testes backend (registro e manutenção Civil), navegador confirmou descrição integrada, ausência do Item do Contrato, autoria de Unidade preservada ao consultar como Operador e layout móvel sem transbordamento. Fotos visíveis e fluxos de OS/medição preservados.

### Cadastro e operação dos módulos

- O cadastro de usuário interno registra o IP fixo informado pela TI quando aplicável. O controle de acesso à rede municipal permanece sob responsabilidade da Prefeitura. A conta de prestador é vinculada à empresa pelo cadastro de razão social e CNPJ usado em contratos.
- Na solicitação patrimonial, o perfil Unidade usa sua unidade vinculada. O operador com permissão patrimonial pode escolher uma unidade ativa do cadastro. A ampliação usa tipos do catálogo patrimonial. A triagem permanece dentro de Solicitações Patrimoniais.
- A gestão de unidades sinaliza a existência de ficha de gestão e permite abrir cada cadastro, com inclusão de novas unidades para o perfil autorizado.
- O cadastro de tabelas de preços no contrato usa importação de planilha. A categoria, quando informada, vem da linha importada.
- Na fila do prestador, o número do chamado elegível abre a preparação da medição. Chamados com medição aprovada ficam disponíveis pelo histórico. O prestador pode refazer medições elegíveis preservando o histórico de emissões. A exclusão de uma medição ou de seu PDF assinado pelo prestador é bloqueada.

## Nomenclatura do Catálogo Patrimonial

Em **Configurações → Catálogo Patrimonial → Padrão de Nomenclatura**, o gestor pode pesquisar a referência, filtrar por família e conferir as variantes encontradas. A referência contém 354 nomes técnicos em 19 famílias, preparados a partir das 28.498 linhas com descrição do levantamento. As 24 descrições ambíguas ficam em **Para Conferir**. O levantamento serve de referência para os nomes e não cria registros de bens, vínculos com unidades ou quantitativos da PBA.

**Aplicar Padrão ao Catálogo** cadastra famílias e itens ausentes e acrescenta variantes de busca aos tipos que coincidem com o nome e a família oficiais. Se houver conflito com um cadastro existente, o sistema indica o vínculo para conferência. A operação preserva o código, o histórico, o estoque e os vínculos anteriores. Os novos tipos da referência começam sem habilitação para manutenção. A equipe pode configurar essa habilitação conforme a cobertura contratual.

Gestor, Gestor de Patrimônio e Desenvolvedor podem criar, alterar ou excluir nomes, categorias, códigos e variantes. A API confere o tipo de conta ativo e rejeita nomes e variantes duplicados, mesmo com diferenças de maiúsculas, acentos, espaços e pontuação. As variantes ajudam a encontrar o tipo, e as opções de seleção exibem o nome oficial.

O cadastro manual, a entrega pelo Branet e as importações usam os tipos existentes. O CSV original do ePública continua recebendo as colunas anteriores, e o nome externo pode ser registrado como nomenclatura do ePública. O cadastro em lote aceita o código do tipo ou um nome técnico ou variante que identifique um único tipo. O relatório consolidado do Branet exige códigos já cadastrados e atualiza os saldos.

## Perfil Galpão

Em **Configurações → Usuários**, selecione **Galpão** e vincule a conta a uma unidade ativa do tipo Galpão. **Galpão CIAD/Branet** e **Galpão Guanabara** usam esse mesmo perfil, conforme o cadastro original. A conta abre o estoque vinculado e registra entradas, saídas e importações nesse galpão. Na saída, a unidade de destino pode ser escolhida. O administrador com permissão de estoque pode selecionar entre os galpões.

## Perfis Personalizados

Em **Configurações → Usuários**, abra um usuário interno ou escolha **Operador** em **Novo Usuário**. Em **Permissões de Acesso**, expanda as categorias e marque as funções necessárias. Cada categoria indica quantas funções estão marcadas. **Marcar Categoria** e **Limpar Categoria** atuam apenas sobre a categoria aberta.

Use **Salvar como Modelo** para cadastrar a seleção com um nome reutilizável. Em outro usuário, escolha o nome e clique em **Aplicar Modelo** para preencher as permissões da conta. Ajuste a seleção antes de clicar em **Salvar**. Para atualizar um modelo, selecione-o, marque a nova combinação de permissões e clique em **Atualizar com a Seleção**.

O modelo passa a valer quando é aplicado novamente. Cada conta guarda as permissões confirmadas no cadastro. Unidade de Atendimento, Galpão e Prestador de Serviço usam os acessos definidos pelo tipo e pelo vínculo da conta. Mudanças nas permissões da conta seguem o ciclo de sessão existente.

O servidor valida as permissões pelo catálogo e confirma o direito de administrar usuários no cadastro ativo. Criação e atualização dos modelos registram a autoria e os dados antes e depois na auditoria.

## Modelos de Triagem e de Prestador

Em **Configurações → Usuários**, o seletor de perfil agrupa **Triagem Patrimonial**, **Triagem Civil** e **Triagem de Equipamentos**. Selecionar um desses modelos aplica as permissões iniciais. O administrador pode ajustar as permissões antes de salvar.

| Modelo | Setor | Permissões iniciais |
| --- | --- | --- |
| Triagem Patrimonial | Patrimônio | Consultar, abrir e triar solicitações patrimoniais, com cartões P1, P2, P3 e Sem Cadastramento |
| Triagem Civil | Manutenção Civil | Consultar, abrir e triar chamados civis e receber as conversas do setor |
| Triagem de Equipamentos | Manutenção de Equipamentos | Consultar, abrir e triar chamados de equipamentos e receber as conversas do setor |

O tipo de conta define o setor dos chamados e as permissões definem as ações disponíveis. O menu e o atalho de Início apontam para a fila correspondente. A API aplica o setor na listagem, abertura, consulta, decisões, conversas e acesso aos anexos dos chamados. Em uma sessão anterior à inclusão do tipo de conta no token, a API consulta o campo já existente no cadastro. Alterações de perfil ou permissões devem ser seguidas de novo login.

Técnicos e responsáveis pela triagem podem abrir chamados em nome de uma unidade cadastrada. Use **Abrir Chamado** no menu de Civil, Equipamentos ou Patrimônio, conforme as permissões do perfil. As filas de triagem também oferecem esse atalho. Selecione a **Unidade Solicitante**. Na abertura pelo inventário, o sistema identifica a unidade pelo equipamento selecionado. O chamado registra a unidade atendida e o usuário autenticado que o abriu.

O modelo Técnico inclui a permissão de abertura em Civil e Equipamentos. A migração concede essa permissão a técnicos e triadores de manutenção já cadastrados. Para atualizar a sessão depois da migração, o usuário deve fazer login novamente.

**Prestador Civil** e **Prestador de Equipamentos** são perfis externos. Em **Configurações → Usuários**, escolha o perfil e vincule a empresa cadastrada. A API verifica a compatibilidade pela atuação predial, pelas categorias ou pelos itens de contrato. A ficha da empresa também permite usar os dois perfis.

| Perfil | Funções da modalidade |
| --- | --- |
| Prestador Civil | Orçamentos civis, códigos SINAPI mais usados e medição civil conforme a fonte de preços do contrato |
| Prestador de Equipamentos | Orçamentos de equipamentos, catálogo de peças por contrato e medição de equipamentos |

Ambos consultam seus chamados, registram a execução e os documentos da OS conforme o fluxo, acompanham conversas e consultam seus contratos. A API combina a empresa vinculada e a modalidade do perfil, inclusive para chamados, contratos, medições, avisos e arquivos. Quando um contrato abrange as duas modalidades, cada perfil consulta os itens do seu setor. O financeiro consolidado fica disponível à gestão. Sessões diretas desses perfis não usam **Entrar como**.

As contas antigas com o perfil genérico **Terceirizada** continuam usando o vínculo da empresa. Para limitar uma conta antiga à sua modalidade, atribua o perfil específico e oriente o usuário a entrar novamente.

Na demonstração, Aurora Manutenção Predial e Horizonte Equipamentos têm CNPJs ilustrativos, e-mails de exemplo, contratos e chamados fictícios próprios. As contas de teste estão disponíveis em **Entrar Como** e no painel da demonstração.

## Perfis de Gerência

Em **Configurações → Usuários**, **Gerente de Manutenção** preenche as permissões de Civil e Equipamentos, e **Gerente de Patrimônio** preenche as permissões patrimoniais. **Gestão Geral** é o modelo para uma conta que atua nos dois setores, com permissões operacionais e administrativas de todas as áreas. A concessão entra em vigor ao salvar a conta e após novo login. O perfil segue as regras de cada fluxo, como as etapas do Ringi e a participação em conversas privadas.

## Contas de Demonstração

Em **Configurações → Usuários**, a visualização **Usuários de Teste** reúne as contas fictícias da simulação. Abra uma conta para consultar o perfil, o vínculo com unidade, galpão ou empresa e as permissões atribuídas. **Simular Este Perfil** abre o sistema com os acessos da conta selecionada. O menu do usuário permite voltar à sessão de origem.

As contas de exemplo vêm preenchidas na demonstração. Os cadastros manuais da demonstração continuam disponíveis para edição na mesma lista.

## Modo Executivo

O menu lateral abre o **Modo Executivo**. O Gestor de Patrimônio consulta solicitações e inventário. O Gestor de Manutenção alterna entre Civil e Equipamentos. O servidor valida o escopo da área e as permissões operacionais da conta.

O painel reúne indicadores, evolução mensal, ranking de unidades, distribuição por situação e mapa de calor. Clicar em um mês, unidade ou célula detalha o recorte. Os dados do recorte podem ser exportados em PDF ou CSV.

Em Civil e Equipamentos, escolha uma unidade no filtro, no ranking ou no mapa de calor para abrir a lista paginada de chamados. O recorte acompanha o mês de abertura ou de conferência, conforme o indicador exibido. **Todo o Histórico** traz os chamados de todos os períodos da unidade na modalidade selecionada. Cada chamado apresenta o problema, a execução, o custo registrado e o valor aprovado. Os serviços e materiais exibem quantidade, valor unitário e total conforme a medição emitida ou as linhas do relatório de execução.

As aberturas seguem o mês local da criação em Joinville e a situação atual do registro. Em Manutenção, os valores seguem o mês da conferência da medição e somam o valor aprovado registrado. Em Patrimônio, o valor de aquisição representa a posição atual dos bens sem baixa, pela unidade proprietária, e o painel informa a cobertura do preenchimento. A demonstração contém uma série ilustrativa fictícia com 12 meses de histórico detalhado.

## Central de Comunicação

O canal **Entre Setores** permite pedir auxílio sobre um item ou acompanhar um chamado com Patrimônio, Civil e Equipamentos. As equipes internas autorizadas acompanham as conversas e respostas. O setor escolhido recebe o aviso no sino. A conversa pode vincular um tombamento, chamado de manutenção ou solicitação patrimonial, com o estado atual do registro quando disponível.

Em **Privadas**, busque uma pessoa pelo nome ou função e selecione quem deve participar. Uma conversa pode incluir uma ou várias pessoas. A API valida a participação em cada leitura, resposta e confirmação de leitura. O sino avisa somente os participantes, com um alerta genérico. Sessões que assumem outra conta ficam sem acesso ao canal privado.

Os canais **Chamados das Unidades** e **Prestadores** mantêm as conversas dos chamados e os respectivos escopos. **Avisos Internos** reúne os alertas das novas conversas e dá acesso aos recados anteriores. A demonstração usa registros fictícios no navegador.

## Histórico Patrimonial

Em **Histórico Patrimonial**, Patrimônio, Manutenção Civil e Equipamentos buscam o número do patrimônio e consultam a linha do tempo do bem. Ela reúne manutenções, chamados civis vinculados, solicitações patrimoniais, bens recebidos de solicitações e registros associados pelo tombamento. O vínculo usa o identificador do bem. O número do patrimônio também fica gravado no chamado no momento do vínculo.

O Patrimônio usa **Solicitar Infraestrutura** para abrir um chamado na triagem de Civil. O formulário registra a unidade e a sala de instalação, a categoria, a necessidade e fotos do local. A unidade de instalação pode ser diferente da localização atual do equipamento. A equipe de Civil também pode vincular um chamado anterior da unidade pelo número.

A conversa por bem é interna. Cada recado permite avisar Patrimônio, Civil, Equipamentos ou todos os setores autorizados. Os avisos abrem o histórico do bem. O sinal de custo acima de 50% compara o valor de aquisição com o maior valor identificado nos chamados consultados. A comparação usa, em ordem, a medição aprovada, o custo final ou o orçamento do chamado. **Avaliação de Baixa** envia o pedido ao Patrimônio para análise.

## Depreciação, Emendas e Planejamento Pessoal

- O cadastro de equipamento registra a data e o valor de aquisição e permite marcar o bem como de emenda parlamentar.
- **Patrimônio → Depreciação** registra início, vida útil em meses e valor residual. O relatório estima depreciação pelo método linear por meses completos na data selecionada. O controle é gerencial e fica separado dos lançamentos contábeis.
- **Patrimônio → Emendas Parlamentares** mantém número da emenda, autoria e processo SEI por bem. Use **Todos os Bens** para localizar um equipamento e registrar o vínculo. A exportação segue a página consultada.
- **Meu Planejador** mantém as tarefas pessoais por usuário, com prazo, anotações e situações A Fazer, Em Andamento e Concluídas.

## Monitoramento de SLA por Setor

Abra **Chamados → Monitoramento de SLA** em Civil ou Equipamentos. Os cartões filtram a lista por vencimento, próximos 24 h, prazo, bloqueio ou encerramento. Também é possível buscar pelo chamado ou tombamento e combinar Unidade, Prestador e Andamento. A exportação segue a seleção. O painel apresenta até 500 registros por busca.

Civil usa o prazo e a tolerância existentes. Em Equipamentos, a triagem ou a fiscalização registra data e hora limite por chamado. Enquanto esse dado está em aberto, o painel sinaliza **Sem Prazo**. Chamados bloqueados e encerrados ficam fora da contagem de vencidos.

## Administração e Conferência para Pagamento

Em **Manutenção → Civil → Administração** e **Manutenção → Equipamentos → Administração**, ficam **Atas**, **Contratos**, **Monitoramento**, **Relatórios** e **Conferência para Pagamento**. Em **Patrimônio → Administração**, ficam **Atas**, **Monitoramento** de atas patrimoniais e **Relatórios**. Cada atalho respeita a função da conta e abre o recorte do módulo.

Em **Configurações → Usuários → Perfil de Acesso**, o grupo Administração oferece três perfis com escopo por setor.

| Perfil | Funções do setor |
| --- | --- |
| Administrativo de Patrimônio | Atas patrimoniais, monitoramento dessas atas e relatórios de Patrimônio |
| Administrativo de Manutenção Civil | Atas, consulta de contratos e do financeiro, monitoramento, relatórios e conferência para pagamento de Civil |
| Administrativo de Equipamentos | Atas, consulta de contratos e do financeiro, monitoramento, relatórios e conferência para pagamento de Equipamentos |

A API aplica o setor da conta às consultas, cadastros de atas, alterações de acompanhamento e relatórios. As atas patrimoniais usam a classificação Patrimônio do cadastro de atas. Contratos mistos de Civil e Equipamentos e lançamentos do financeiro oficial ficam na Administração Geral. O perfil Administrativo existente continua disponível. Alterações de perfil passam a valer no próximo login.

Em **Conferência para Pagamento**, a conta geral pode alternar entre **Manutenção Civil** e **Equipamentos**. Os perfis setoriais abrem sua modalidade diretamente. Use **Conferir Medições** para localizar o chamado e abrir sua medição. A fiscalização continua responsável pela aprovação e certificação, conforme suas permissões. Em **Planilhas para o SEI**, selecione o recorte e copie a tabela de medições conferidas ou o rateio na aba **Certificação Fiscal**. O botão **Copiar Tabela para o SEI** prepara a tabela formatada para colagem. **Copiar para Planilha** e **Baixar CSV** oferecem outras formas de extração.

O atalho usa as permissões de consulta e gestão de medição já aplicadas aos fluxos de Civil e Equipamentos. A publicação no SEI e o processamento do pagamento seguem os procedimentos institucionais.

## Gestão de Contratos e Atas

Em **Manutenção → Civil** e **Manutenção → Equipamentos**, o grupo **Administração** oferece os atalhos da equipe interna para instrumentos e relatórios. O menu mostra as funções liberadas para a conta. Os links da página preservam a modalidade escolhida na navegação. As atas patrimoniais podem ser abertas em **Patrimônio → Administração → Atas**.

| Opção | Função e acesso |
|---|---|
| Contratos | Consulte a lista por modalidade. **Consultar Chamados** permite leitura. **Gerenciar Contratos** libera cadastros de contratos, prestadores e serviços. |
| Atas | Consulte e gerencie atas de Patrimônio, Civil e Equipamentos com **Gerenciar Atas**. |
| Monitoramento | Acompanhe contratos e atas, conforme as permissões de leitura, importação e edição descritas a seguir. |
| Relatórios | Consulte os painéis de Manutenção Civil e Equipamentos com **Visualizar Relatórios**. Cada modalidade oferece Dashboard e Mapa. |

## Monitoramento de Contratos e Atas

1. Abra **Manutenção → Civil** ou **Equipamentos → Administração → Monitoramento**. O sistema filtra contratos pela cobertura dos itens e atas pela modalidade cadastrada. A ficha também oferece o atalho **Monitoramento**.
2. Localize o contrato ou a ata pelo número, fornecedor ou processo SEI. Se o instrumento ainda não estiver cadastrado, crie a ficha correspondente e depois abra o monitoramento.
3. Selecione **Importar Planilha de Monitoramento** e escolha o arquivo XLSX do administrativo. Confira a vigência indicada no arquivo e confirme se corresponde à ficha aberta.
4. Revise a prévia nas abas **Itens de Contrato** ou **Itens da Ata**, **Itens de Empenho**, **Notas Fiscais** e **Certificação**. Cada aba permite inserir, editar, remover linhas e baixar CSV. Use **Observações Administrativas** para registrar justificativas e divergências.
5. Confirme a importação. Cada gravação tem uma versão própria. O seletor de versões permite consultar a data, o autor e os registros anteriores.

O importador usa as quatro abas visíveis do modelo. Ele aproveita o último resultado salvo de células com fórmula e recalcula valores que têm dados suficientes. Os valores divergentes da planilha permanecem visíveis ao lado do cálculo. Notas são vinculadas por número de empenho e item e passam por conferência quando o vínculo está ausente ou é ambíguo. Valores de montagem, reparos e peças são somados por linha da certificação quando discriminados. Anotações e conferências auxiliares identificadas nas abas de notas e certificação são preservadas nas observações. Salve a planilha no Excel com as fórmulas calculadas antes de importar.

O acompanhamento é administrativo. A importação preserva o valor e o saldo oficiais do contrato ou da ata e o histórico de movimentos, chamados e certificações emitidas. As abas auxiliares ocultas de cálculo e rateio continuam na planilha de origem. O sistema guarda os registros lidos e o nome de origem em cada versão. O arquivo Excel pode permanecer no local oficial de guarda. Limites de 5 MB por arquivo XLSX e 500 linhas úteis por aba.

Os modelos **Administrativo** e **Gestor do Setor de Manutenção** oferecem **Acompanhar e Migrar Planilhas de Contratos e Atas**. Em **Configurações → Usuários → Permissões de Acesso**, essa função fica no grupo **Monitoramento** e **Visualizar Relatórios** fica em **Relatórios**. Para contas existentes, aplique as funções conforme a atribuição de cada pessoa. Gestores de Contratos e fiscais podem editar o monitoramento de contratos, responsáveis por Atas podem editar o monitoramento de atas e perfis com consulta financeira podem consultar o monitoramento dos contratos. A página é interna. Na demonstração, use **Entrar Como → Gestor do Setor de Manutenção · Teste** ou **Administrativo · Teste**. O gestor de teste tem os dois módulos de manutenção. O filtro de modalidade organiza a consulta e os direitos continuam sendo definidos pelas funções da conta.

## Mapas e Relatórios Gerenciais por Unidade

Em **Relatórios → Mapa**, selecione uma unidade no mapa ou na lista. Unidades sem coordenadas permanecem pesquisáveis por nome, distrito ou prédio. O endereço da página mantém a unidade selecionada e pode ser compartilhado com quem tem permissão para consultar o módulo.

- **Manutenção Civil e Equipamentos** mostram volume, chamados em andamento, concluições, tempo médio e custo final registrado. É possível filtrar por data de abertura, categoria, sala ou setor, prestador, situação e SLA. Os cartões de prazo usam o SLA do chamado e a tolerância de Civil. Chamados bloqueados e encerrados ficam fora da fila de vencidos.
- **Patrimônio** mostra bens da unidade proprietária, situação, conservação, emendas, valor de aquisição registrado e quantidade de bens sem valor. A evolução usa a data de aquisição e o painel indica registros sem essa data na comparação por mês.
- Clique em uma barra para aplicar um filtro. Em **Comparar Grupos**, escolha como agrupar e ordenar os resultados. Selecione o nome do grupo para abrir os registros correspondentes. A tabela detalhada leva ao chamado ou ao bem.
- **Emitir PDF** e **Exportar CSV** usam o mesmo recorte da tabela, incluindo as linhas de todas as páginas. O consolidado preserva a métrica e o agrupamento escolhidos. Valores ausentes são destacados na análise e permanecem vazios no CSV.
- O mapa calcula os totais por unidade. O painel expandido carrega apenas os registros da unidade selecionada, até 5.000 por consulta. Acima do limite, reduza o período de manutenção ou busque um termo no inventário antes de exportar. A API exige **Visualizar Relatórios** e aplica o setor da conta.

## Gestão PDCA e Ringi

O menu **Gestão PDCA** reúne os casos da Manutenção Civil, de Equipamentos e de Patrimônio. Cada caso é vinculado ao número do chamado (MAN para ordem de serviço e SOL para compra ou movimentação) ou ao tombamento (baixa). A abertura registra problema, plano de ação, indicador, meta e prazo de verificação.

| Etapa | Registro exigido |
| --- | --- |
| Planejar | Diagnóstico técnico prévio (Nemawashi, opcional), seguido de ateste do problema, validação de orçamento e condições e autorização no Ringi. |
| Executar | Para manutenção, emissão da OS e registro de execução pelo prestador. Para Patrimônio, lançamento do pedido, confirmação da movimentação ou baixa no fluxo do registro vinculado. |
| Verificar | Resultado observado, evidência e comparação com a meta. |
| Padronizar | Procedimento adotado ou ação corretiva indicada e encerramento do caso. |

Ateste, validação e autorização exigem contas distintas na mesma rodada. A trilha registra pessoa, data, etapa, rodada e justificativa. A devolução preserva o histórico. A autorização pode ser reaberta antes da execução do ato patrimonial ou da emissão da OS. Alterações nos dados revisados exigem uma nova rodada. Diagnóstico e decisões são internos. A unidade e o prestador mantêm acesso às próprias operações pelos módulos de origem.

| Perfil ou função | Permissões na Gestão PDCA |
| --- | --- |
| Gestor do Setor de Manutenção | Civil e Equipamentos. Gerir casos e regras, verificar resultados, padronizar e participar de uma das assinaturas por rodada. |
| Gestor de Patrimônio | Patrimônio. Mesmas funções de gestão dentro do setor. |
| Técnico | Diagnóstico e ateste técnico em Civil e Equipamentos. |
| Administrativo setorial | Validação de orçamento e condições no próprio setor. |
| Operador com perfil personalizado | Permissões individuais de gestão, ateste, validação e autorização. Respeita o escopo do tipo de conta. |

Contas existentes recebem as permissões quando um administrador reaplica o modelo ou marca as funções em **Configurações → Usuários**. A regra obrigatória é ativada por setor. Ela cobre OS críticas em Civil, todas as OS de Equipamentos por ausência de classificação própria de impacto no fluxo, e compras, baixas, empréstimos, recolhas e cessões no Patrimônio. Qualquer registro já vinculado a um caso exige autorização, independentemente da configuração.

O painel filtra por setor, unidade, decisão e mês de abertura. Cards e mapa de calor filtram a fila por fase atual. O gráfico acompanha até seis meses com abertura de casos. O recorte usa os 500 casos mais recentes por setor e avisa quando há registros além do limite.

### Dados e integração

- `governanca_caso` contém a referência operacional, a fase, o plano, o prazo, a última base revisada, a rodada e a revisão. A chave única `(tipo, alvo_id)` impede casos duplicados.
- `governanca_evento` guarda a trilha histórica por `(caso_id, ordem)`. O identificador e o nome da conta ficam gravados como evidência da autoria no momento da decisão.
- `governanca_politica` guarda a obrigatoriedade por setor. Cada alteração também vai para a auditoria geral.
- A API `/governanca` aplica escopo e permissão. As operações vinculadas consultam a autorização e registram o avanço do caso na mesma transação que altera a OS, o pedido ou o bem. A revisão impede duas decisões concorrentes na mesma etapa.
- Na demonstração Firebase, use dados fictícios e a ação **Simular Execução**. Essa ação é exclusiva da demonstração e o histórico fica no navegador.
