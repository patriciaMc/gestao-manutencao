# Sistema visual e decisões de UX do SGP

Este documento registra a direção visual e as decisões de UX da plataforma. A referência é um painel administrativo no padrão de *resource indexes* do Shopify Polaris: sóbrio, compacto e adequado ao uso diário em operações patrimoniais. Toda tela nova deve seguir estas regras; se uma decisão mudar, atualize este arquivo junto com o código e os testes.

## Princípios

1. **Clareza operacional:** títulos, indicadores, filtros e ações refletem a ordem em que o trabalho é executado.
2. **Hierarquia contida:** peso, espaçamento e contraste antes de sombras, cores ou ornamentos.
3. **Ações previsíveis:** a ação primária é escura e **sempre fica à direita**; secundárias são claras; cores semânticas são reservadas a estados.
4. **Menos informação por vez:** mostrar só o necessário para a decisão; o restante fica recolhido (histórico) ou em linhas compactas.
5. **Sem símbolos decorativos:** botões e rótulos usam texto (nada de ícones em botões, setas ou "✕" em textos). Ícones ficam na navegação e em controles sem texto (ex.: fechar, expandir, **X de remover linha**). A única exceção é o "+" no início do texto das ações que **adicionam uma linha a uma lista** ("+ Adicionar item", "+ Adicionar pergunta", "+ Adicionar problema").
6. **Acessibilidade por padrão:** foco visível, controles semânticos, nomes acessíveis e estados assíncronos anunciados (`role="alert"` / `role="status"`).

No menu **Patrimônio**, agrupe a navegação em **Inventário**, **Solicitações** e **Cadastros**. A linha inteira abre ou recolhe o grupo. Os links filhos usam recuo e divisória leves, e o item da página atual ganha destaque. **Estoque** tem acesso direto conforme as permissões da conta. Atas, Monitoramento e Relatórios ficam em **Administração** dentro de Patrimônio. A ação de importar CSV do e-Pública fica na lista de equipamentos.

Os grupos de Patrimônio, Civil e Equipamentos usam ícones de traço à esquerda do título e uma seta de expansão à direita. Os ícones têm 16 px e os links internos são identificados pelo texto e pelo recuo. Os rótulos longos quebram dentro da própria linha, com a altura acompanhando o texto. A navegação rola entre o cabeçalho e o rodapé do menu. A página ativa tem um marcador lateral e o foco do teclado aparece dentro da opção.

O menu de cada prestador mostra apenas sua modalidade de Manutenção. Civil reúne Orçamentos, Medição e Códigos SINAPI Mais Usados. Equipamentos reúne Orçamentos, Medição e Catálogo de Peças. Ambos têm acessos a Chamados, Contratos e Perfil da Empresa.

Cada módulo reúne seus atalhos em um grupo **Administração** do próprio menu lateral. Atas, monitoramento, relatórios e conferência para pagamento recuperam a modalidade do atalho e o setor da conta. Os seletores de modalidade aparecem nas páginas para contas com acesso geral.

Em **Padronização por Unidade**, apresente o padrão do Patrimônio, a quantidade da PBA e o inventário lado a lado. Mostre a cobertura dos setores antes da tabela e sinalize os totais parciais. **Editar Padronização** aparece para quem define os limites patrimoniais. Na aba **Itens da PBA por Setor**, mostre a planta de referência, o estado da conferência e a ação para preencher cada setor. A busca usa o catálogo e a seleção se mantém ao seguir para o próximo setor pendente. A referência do manual fica disponível na própria conferência e na consulta por ambiente.

No menu **Manutenção**, a opção **Triagem** de cada modalidade filtra os chamados que aguardam decisão ou retornaram da avaliação técnica. Na abertura e no detalhe, o histórico de chamados da mesma unidade e categoria fica à esquerda do conteúdo no desktop e acima dele em telas estreitas. Os destaques operacionais ordenam a fila sem mudar a prioridade registrada no chamado.

No menu interno, **Manutenção** é o setor que reúne **Civil** e **Equipamentos**. As linhas horizontais destacam o início das áreas e a divisão entre elas quando as duas estão visíveis. Civil e Equipamentos seguem a ordem **Chamados**, **Planejamento**, **Orçamentos e Medição** e **Administração**. Mostre os grupos e os destinos disponíveis para a conta. Identifique o link ativo e abra o grupo da modalidade ao entrar na página.

Em cada modalidade de manutenção, **Administração** apresenta **Atas**, **Contratos**, **Monitoramento**, **Relatórios** e **Conferência para Pagamento** em opções próprias. Os atalhos da página preservam a modalidade ao alternar entre essas funções. Em Contratos e Atas, o seletor de modalidade fica próximo à lista. Em Relatórios, reúna as opções Civil e Equipamentos e as visões Dashboard e Mapa na própria seção. Em Configurações, organize **Monitoramento** e **Relatórios** em categorias distintas de permissões.

No grupo **Administração** do Patrimônio, o monitoramento abre as atas patrimoniais. Mostre cada opção conforme as permissões da conta. Na conferência para pagamento, mantenha a modalidade ao alternar entre **Conferir Medições** e **Planilhas para o SEI**. A cópia formatada usa o padrão de ação primária na visão das medições conferidas.

O **Caderno de Vistoria** é uma ação da equipe interna com acesso à gestão da unidade ou ao cronograma. Para o perfil **Unidade**, a ficha **Minha Unidade** e os detalhes dos chamados oferecem consulta aos dados conforme as permissões da conta.

O **Painel de chamados** acompanha a unidade, a categoria, o tipo de serviço, o status e os termos pesquisados. Os indicadores filtram a tabela e mostram os totais antes desse último filtro. O cartão **Nova demanda** abre o formulário da modalidade correspondente às permissões do usuário. O sino do cabeçalho mostra mensagens e recados internos não lidos. Na Central de Comunicação, os cartões de canal mostram o destinatário e a finalidade de cada opção. O canal selecionado separa sua caixa de mensagens da ação de iniciar uma conversa. Mostre o assunto, a unidade ou setor, a prévia e a ação de ler e responder. O menu lateral acompanha o canal dos chamados. Avisos Internos abrem a conversa ou o registro de origem.

Na listagem de Manutenção, o **Painel de SLA** exibe quatro indicadores gerais e coloca os prazos de atendimento em uma seção própria. Em Equipamentos, a informação de que o SLA ainda está sem configuração aparece ao lado do filtro **Sem SLA Definido**. O indicador ativo usa fundo azul suave e a própria cor de destaque do sistema. Os prazos usam cores de situação junto aos rótulos. A exportação respeita os filtros da lista.

Na busca de chamados, o prestador pode abrir o **Mapa de calor**. A matriz agrupa por unidade ou tipo de unidade e compara por prioridade ou categoria do chamado. Os números mostram o volume dentro dos filtros da busca. Selecionar uma célula filtra a listagem abaixo. A cor indica volume e o número permanece visível em cada célula.

Na triagem Civil, **Pedir avaliação técnica** e **Encaminhar ao prestador** ficam no cabeçalho do chamado. Para encaminhar, selecione o item do contrato e a prioridade. Baixa é programada, Média tem 48 horas e Crítica tem 2 horas. O prazo começa quando a execução é liberada ao prestador.

**Avaliação Técnica** abre a fila de chamados enviados pela triagem. O submenu **Agenda de visitas** mantém o número MAN e leva ao detalhe original do chamado. Os perfis de avaliação e vistoria gerenciam as anotações técnicas no próprio **Histórico do chamado**. A agenda filtra data e situação e registra o responsável pela visita. As anotações são pessoais até que o autor as compartilhe com a equipe técnica. O autor pode arquivar uma anotação em privado ou incluí-la no **Histórico do chamado**. As anotações incluídas no histórico são visíveis à triagem, avaliação, vistoria, fiscalização e aos operadores com permissão de gerenciar configurações, desde que possam consultar manutenções. Desarquivar retira a anotação do histórico e conserva a escolha de compartilhamento. **Preventivas e layout** agrupa dois cronogramas independentes, com cadastro em página própria.

O grupo **Gerência** fica logo abaixo do **Início** no menu lateral. Reúne **Modo Executivo** e **Gestão PDCA**, com atalhos de acompanhamento por área conforme as permissões. O gerente de Patrimônio vê Depreciação e Emendas Parlamentares. O gerente de Manutenção vê Monitoramento de SLA e Gestão de Medição nas áreas de Civil e Equipamentos. A Gestão Geral reúne as áreas autorizadas. Chamados, cadastros e rotinas administrativas continuam nos menus dos setores. A equipe técnica com permissão de PDCA encontra seu atalho direto no menu.

No **Modo Executivo**, mantenha os filtros de período e unidade acima dos indicadores. A evolução mensal, o ranking e a matriz de calor selecionam o recorte do detalhamento. Exiba valores e quantidades como texto junto com o destaque visual, e preserve a rolagem horizontal dentro do gráfico ou da tabela.

## Fundamentos

Tokens globais em `frontend/src/styles.css`; padrões das telas autenticadas em `frontend/src/components/Gestao.css` (estrutura) e `frontend/src/components/Polaris.css` (refinamentos e novos padrões — é o arquivo a estender). Estilos específicos de uma área ficam ao lado da página (`pages/*.css`).

- Fundo cinza neutro (`--bg`), superfície branca (`--surface`); o sistema tem um único tema, o claro.
- Ação principal grafite (`#303030`); azul (`#005bd3`, a cor do ícone do sistema) na identidade (ícone, barra de carregamento, avatar) e em links de texto; verde só em estados positivos. O ícone do sistema é um cubo em três tons de azul com cantos arredondados: `frontend/public/favicon.svg` (favicon e `apple-touch-icon.png`) e o componente `LogoSistema`, que usa azuis mais claros para o cabeçalho escuro.
- Raios de 8–12 px; sombras excepcionais; bordas finas.
- As margens da página e o espaçamento de seções e painéis usam `--espaco-pagina`, `--espaco-secao` e `--espaco-painel`. Use `--espaco-campos` entre campos, `--espaco-rotulo` entre rótulo e controle e `--espaco-acoes` entre botões. As grades se ajustam à largura disponível e os cartões usam a altura do seu conteúdo. As ações do cabeçalho quebram de linha em telas estreitas.
- Os campos usam fonte de 16 px; para o iOS não dar zoom na tela ao focá-los, o viewport recebe `maximum-scale=1` **só enquanto um campo está em foco** (`utils/zoomCampos.ts`). Fora disso o zoom por pinça fica liberado (acessibilidade). Se o zoom voltar em algum aparelho, a alternativa é fonte de 16 px nos campos em telas de toque.
- Tipografia: pilha nativa do sistema, sem fonte externa. A escala em rem fica nos tokens `--fonte-*` de `styles.css`. Texto principal e campos usam 16 px. Rótulos, filtros, botões e texto secundário usam 14 px. Datas, selos e legendas compactas usam 12 px. Títulos de seção usam 18 ou 20 px e títulos de página, 24 px. Indicadores em destaque usam 32 ou 40 px.
- **Nomes de interface:** títulos de tela e seção, menus, botões e rótulos usam inicial maiúscula nas palavras principais. Artigos, preposições e conjunções no meio do nome ficam em minúsculas, incluindo `da`, `de`, `do`, `em`, `para`, `com`, `e` e `ou`. Exemplos: **Novo Tipo de Item**, **Dados da Unidade**, **Classificação de Impacto** e **Salvar e Continuar**.
- Use o mesmo nome no cabeçalho, no menu e nos nomes acessíveis. Em **Solicitar Perfil de Acesso**, a preposição **de** fica em minúscula. Preserve o texto cadastrado por usuários, como títulos de chamados e nomes de unidades.
- Use **Solicitação** no fluxo de Patrimônio e **Chamado** no fluxo de Manutenção. Em Patrimônio, use **Recolhimento** no tipo de solicitação e em suas etapas, e **Sem Classificação** para solicitações sem prioridade registrada.
- Mensagens de ajuda, instruções e mensagens de erro seguem a capitalização de uma frase. Preserve siglas e nomes próprios. Escreva o rótulo no componente para que a interface e os leitores de tela usem o mesmo texto.

## Padrão único de formulário e componentes

Uma só escala vale para todas as telas autenticadas. Ela mora em `frontend/src/components/Padrao.css` (carregado por último; a base usa `:where()` e não tem especificidade, então não atrapalha regras de tela, mas garante que **nenhum campo fique no padrão de 15px do navegador**). Tela nova **não define tamanho de fonte, borda ou altura de campo**: usa as classes abaixo.

| Elemento | Padrão |
|---|---|
| Rótulo de campo | 14 px, cinza, peso 400 e 6 px de espaço até o controle |
| Campo, seletor e área de texto | 16 px, borda `--border-strong` e raio de 8 px. Controles com altura mínima de 36 px. Áreas de texto ocupam a largura disponível e começam com pelo menos 90 px de altura. |
| Dado em lista de informações (`.equipamento-dados`) | rótulo 11px cinza, valor 13px peso 550 |
| Título de seção (`.equipamento-secao h3`) | 16 px, peso 650 e espaço de um campo até o conteúdo |
| Caixa de seleção (`.checkbox-linha`) | Caixa de 16 px e texto de 14 px ao lado, alinhados ao centro |
| Interruptor (`.checkbox-linha.interruptor-linha`, `role="switch"`) | opção que liga ou desliga uma coisa (obrigatória, ativo, filtro). Caixa de seleção fica para marcar vários itens numa lista (permissões, multisseleção) |
| Remover linha | ícone X (`.itens-remover`), canto superior direito da linha; nunca botão com texto |
| Adicionar linha | botão claro compacto "+ Adicionar …" (`.itens-adicionar`) ou ação em texto (`.civil-adicionar` + `.btn-link`) quando a lista fica dentro de um card |
| Divisória | linha contínua fina `--border`; nunca duas seguidas (a lista de dados já desenha a primeira, então não combine com `.solicitacao-secao-texto`) |

Regras para não repetir erros:
- Card dentro de card não existe: o que fica dentro de uma seção é linha, não card.
- Formulário dentro do detalhe de um chamado fica em `.solicitacao-acoes` (campos, botões e anexos já estilizados lá).
- Antes de entregar tela ou componente novo: conferir classes sem CSS, abrir em desktop e mobile e comparar com uma tela irmã.

Onde está cada coisa: campos, rótulos, foco (grafite, em todo o sistema), botões (`.btn-outline`, `.btn-primary`: altura mínima de 36 px e texto de 14 px) e caixa de seleção/interruptor ficam **só** em `Padrao.css`. As regras antigas por área (`.novo-equipamento`, `.nova-solicitacao`, `.solicitacao-acoes`, avaliação técnica, relatórios, estoque, início) que repetiam tamanho de fonte, altura, borda ou botão foram removidas; as áreas só mantêm layout (grade, margens, largura). Para um caso novo, **acrescente a variante em `Padrao.css`** em vez de criar tamanho local. O botão em texto (`.btn-link`) fica fora do padrão de botão de propósito. Ainda existem dois nomes para o mesmo card de seção (`.equipamento-secao` e `.form-secao` na Nova Solicitação), com aparência igual; a fusão fica para uma próxima etapa.

### Revisão visual antes de publicar

- Use as cores e os espaçamentos dos componentes existentes. Reserve cores de situação para mensagens que também tenham um rótulo.
- Em formulários largos, limite a largura de leitura, alinhe campos relacionados e mantenha a ordem de preenchimento no celular. Concentrar quantidade, data ou código em uma coluna compacta deixa espaço para descrições e seleção de itens.
- Na abertura patrimonial, mostre **Tipo de Solicitação** e **Unidade Solicitante** primeiro. Após a escolha, mostre o título e os campos aplicáveis. Na conta Unidade, apresente a unidade vinculada em um campo de consulta. Posicione **Ajuda**, **Cancelar** e **Enviar Solicitação** juntos no cabeçalho.
- Em Manutenção Civil, use **Comunicar Pedido de Alteração de Layout no SEI** tanto no cartão de entrada quanto no título do formulário. O campo **Número do Processo SEI** identifica o pedido já registrado. A ação **Enviar Comunicado** encaminha o aviso à Manutenção.
- Abra a tela real em desktop e celular. Confira preenchimento, rótulos, foco por teclado, mensagens de validação e largura da página com um e com vários registros.

## Estrutura de uma página

1. Cabeçalho global em largura total (nome do sistema + usuário).
2. Menu lateral abaixo do cabeçalho, fundo cinza-claro, item ativo em superfície branca; vira painel sobreposto no mobile, sem botão de fechar: fecha ao tocar fora, ao escolher um item, pelo botão de menu do cabeçalho ou com `Escape`. Itens: Início, Inventário, Solicitações, Estoque, Atas, Contratos, Relatórios (cada perfil vê apenas o que pode usar). **Não há item "Manutenções"**: a manutenção é um tipo de solicitação e aparece em Solicitações (a terceirizada vê ali só as manutenções do seu contrato). **Conversas** e **Configurações** ficam isolados no rodapé do menu (Configurações só para o Administrador; os demais perfis veem apenas Conversas no rodapé).
3. Título curto (sem subtítulo redundante) e ações principais à direita.
4. Conteúdo em superfícies brancas com a mesma largura e os mesmos recuos do Início/Inventário (272 → 1408 px a 1440 px). Todas as telas devem manter essa margem.
5. Mudança de página usa uma transição suave de entrada (`pagina-transicao`) e uma **barra de carregamento fina no topo da janela** (`BarraCarregamento`) enquanto há requisições à API em andamento — troca de tela, login e ações. Ela só aparece após 120 ms (sem piscar em respostas instantâneas) e fica ao menos 450 ms. Enquanto os dados chegam, listas e detalhes mostram **esqueletos** (`Esqueletos.tsx`: linhas cinzas pulsando no desenho da tabela ou dos cards) em vez de uma tela vazia com a palavra "Carregando…"; ao chegar, as linhas entram em cascata curta e a página entra com fade e deslize de 0,4 s. O app entra com um fade ao fazer login ou recarregar, e **Sair** esmaece o app por 0,35 s antes de voltar ao login, e a verificação inicial da sessão mostra um spinner centralizado. Tudo respeita `prefers-reduced-motion`.

### Submenus

**Gestão de Informações das Unidades** reúne **Dados das Unidades** e **Projetos** no mesmo cabeçalho. As abas reaproveitam a unidade selecionada. Em Projetos, o segundo nível abre os itens da PBA por setor, as PBAs, as alterações de layout e os manuais.

Cada módulo agrupa seus relatórios em uma opção no menu lateral. Na página, o título fica à esquerda e as ações ficam à direita. A faixa azul-clara abaixo do cabeçalho reúne as visões do módulo. A opção atual tem fundo azul e texto branco, com `aria-current="page"` para indicar a seleção. A navegação quebra em múltiplas linhas quando necessário.

### Configurações

Configurações é uma página própria com navegação própria: ao abrir, o menu lateral é **substituído** por Usuários, Unidades, Categorias de itens, Tipos de itens e Atendimento, e um **X** no canto superior direito da página (acima das ações) fecha e volta ao Início. Só o Administrador acessa. Não há modal de configurações.

No cadastro e na edição de usuários, reúna **Dados do Usuário** e **Permissões de Acesso** no mesmo formulário. Mostre os dois painéis lado a lado no desktop e em sequência no celular. Use categorias recolhíveis, contagem de funções marcadas e caixas de seleção individuais. Aplique, salve e atualize modelos reutilizáveis no próprio painel de permissões.

## Cores de status

Uma única regra para todas as telas, definida em `frontend/src/components/StatusPill.tsx` (mapa `CORES`, função `corDoStatus`). Todo status aparece como `StatusPill` (texto com ponto colorido); um valor sem cor definida cai em cinza. Um status novo deve ser acrescentado ao mapa, e o teste `StatusPill.test.tsx` protege a regra.

| Cor | Regra | Exemplos |
|---|---|---|
| Verde | Terminou bem ou está disponível | Concluída, Ativo, Ata ativa, Estoque coberto, conservação Ótimo ou Bom |
| Azul | Em andamento, sem ninguém travando | Em Andamento, Avaliado a encaminhar, Aguardando Orçamento (espera a empresa), Reservado, Emprestado |
| Amarelo | Precisa de uma ação ou merece atenção | Pendente Aprovação, Orçamento Registrado (aguarda validação), Aguardando Saída/Recebimento/Retorno/Entrega, Reencaminhamento Solicitado, Em Manutenção, Regular, Vencendo, Estoque baixo |
| Vermelho | Recusado ou com problema | Negada, Ata vencida, Contrato expirado, Estoque zero, Atrasado, Saldo baixo, conservação Ruim ou Péssimo |
| Cinza | Encerrado ou inativo, sem juízo de valor | Baixado, Cedido, Expirada (SLA), Inativo |
| Roxo | Avaliação técnica | Aguardando Avaliação Técnica |
| Turquesa | Aguardando início da execução | Aguardando Execução |

Os indicadores dos relatórios usam grafite e cinza de propósito (gráficos sóbrios) e não seguem esta tabela.

### Prioridades da Triagem Patrimonial

Use vermelho para **P1**, amarelo para **P2** e verde-azulado para **P3**, com o código visível em todas as prioridades. Essas cores identificam a classificação da fila. O status do chamado continua com o selo de situação do sistema.

A fila de **Triagem Patrimonial** usa o mesmo painel de listagem de **Solicitações Patrimoniais**. Os cartões **P1**, **P2**, **P3** e **Sem Cadastramento** aparecem acima da busca. Cada cartão mostra a contagem da seleção atual e filtra a fila. Um segundo clique no cartão selecionado volta a exibir todas as prioridades. A tabela mantém **Revisar** como ação visível e repete o cabeçalho do distrito quando a fila P3 continua na página seguinte. Na abertura, **Ambiente de Uso** acompanha o título e o cartão **Classificação de Impacto (Triagem)** fica antes dos itens.

## Listas (resource index)

Padrão do Inventário, reutilizado por Solicitações (que também lista as manutenções, como o tipo **Manutenção**, ordenadas da mais recente para a mais antiga, com o número `MAN-0007` e o link para o detalhe da manutenção), Estoque, Atas, Contratos e pelas listas de Configurações (componente `ListaCadastro` para cadastros simples):

- uma única superfície contendo **seletor de visualização** (largura fixa, ex.: "Todos", "Ativos"), **busca** (`Buscar e filtrar`) e, quando houver, ícone de filtros/ordenação em popover;
- tabela com cabeçalho cinza; **primeira coluna em destaque** (abre o detalhe/edição, sem coluna de ações para uma única ação), demais colunas em texto padrão `#303030` 12 px, linhas de apoio em cinza;
- Nos detalhes de solicitação e de manutenção, o cartão **Informações** tem uma linha do item (**Item**, igual na solicitação e na manutenção): o nome em cima e, embaixo em cinza pequeno, o tombamento; numa ampliação, que ainda não tem tombamento, o código do tipo do item;
- Solicitações e manutenções têm um **título obrigatório** (campo "Título", até 80 caracteres, preenchido na abertura; o envio fica bloqueado sem ele): a primeira coluna mostra **só o número** (`SOL-0012`, `MAN-0007`) **e, embaixo, o título**, sem repetir o nome do item. Os pedidos antigos receberam um título gerado ("Ampliação · Autoclave Vertical 75L", cortado em 80 caracteres); os criados pelo próprio sistema (como a substituição gerada por uma baixa) não têm título e mostram o nome do item no lugar dele. O título também é o cabeçalho do detalhe, aparece na lista de conversas, nos relatórios de Empréstimos e Cessões e na busca; o menu lateral de conversas segue só com a referência.
- Solicitações e manutenções exibem o **número da requisição** (`SOL-0012`, `MAN-0007`, fonte monoespaçada cinza) acima do nome na primeira coluna, e junto ao título nos detalhes e na tela de conversa; a busca aceita o número ("12", "SOL-0012"). O `#` é reservado ao tombamento;
- o Inventário tem a mesma primeira coluna do Estoque: **Equipamento**, com o tombamento em cinza pequeno logo abaixo do nome (sem coluna própria de tombamento); as demais colunas são Unidade, Status, Conservação e Aquisição;
- Inventário e Estoque mostram a **miniatura do tipo de item** (`MiniaturaItem`, 36 px) à esquerda do nome: a foto do catálogo ou, sem foto ou se ela não carregar, um quadrado cinza liso (sem ícone), para as linhas ficarem alinhadas. A miniatura é decorativa (`aria-hidden`), pois o nome está ao lado, e **não aparece nos cartões do mobile**;
- estado em *pill* suave com ponto colorido, sempre pelo componente `StatusPill` (cores em "Cores de status", abaixo);
- rodapé com "N itens · Mostrando a–b" e paginação "Anterior / Página x de y / Próxima" (10 por página);
- quatro estados visíveis: carregando, vazio, erro (com "Tentar novamente") e sucesso; nenhum erro de rede pode parecer lista vazia válida;
- **no mobile (até 600 px) a tabela vira lista de cartões**, sem rolagem horizontal: cada linha é um bloco com o nome em destaque e o status à direita, os dados de apoio abaixo e o cartão inteiro como alvo de toque. O HTML continua sendo `<table>` (o cabeçalho fica oculto só visualmente). Ative com a classe `lista-cartoes` + uma variante (`--inventario`, `--atas`, `--estoque`, `--manutencoes`, `--fluxo`; Contratos usa a mesma variante `--atas`) no contêiner, `cartao-*` nas células e `data-label` onde o valor precisa de rótulo (Valor total, Saldo, Vencimento…). A disposição de cada tela fica em `Polaris.css`; as listas de Configurações usam a variante `--fluxo` (nome em destaque e demais campos em duas colunas; `larga: true` na coluna para ocupar a linha toda). Entre 601 e 900 px a tabela segue com colunas escondidas por largura;
- o rótulo do seletor de visualização (ex.: "Aguardando orçamento") termina em reticências quando não cabe no botão, sem empurrar a seta nem passar do elemento; o menu cresce até 320 px conforme o texto e corta com reticências além disso;
- a busca (`Buscar e filtrar`) nunca impõe largura mínima: em telas estreitas ela encolhe e o texto é cortado dentro do campo, sem passar por cima do botão de filtros.

Filtros usam rótulos curtos ("Todos", "Coberto", "Baixo", "Zero"); não repetir o nome do relatório/lista em subtítulos.

## Cadastros e edição (páginas, não modais)

Cadastros e edições abrem em **página própria** (`/recurso/novo`, `/recurso/:id`), nunca em modal:

- título à esquerda; **Cancelar** e **Salvar** no topo à direita (nas telas de nova solicitação e nova manutenção o primário se chama **Enviar**; Salvar é o primário e fica desabilitado enquanto não há alteração — `semAlteracoes`); ações destrutivas ("Excluir") ficam antes de Cancelar, exigem confirmação (`window.confirm`) e dão retorno depois;
- campos em grade de duas colunas, cada um com rótulo cinza pequeno e divisor tracejado/fino entre linhas; placeholders só quando agregam ("Ex.: 045/2026"); sem "(opcional)" nos rótulos;
- identificadores imutáveis (tombamento, número da ata, e-mail, matrícula) ficam desabilitados na edição;
- ao salvar, volta à lista com mensagem de sucesso temporária ("Ata cadastrada.");
- componente base: `PaginaCadastro`; páginas de recurso carregam a lista e localizam o item quando não há endpoint por id.

Hoje o sistema não tem modais: confirmações usam `window.confirm` e erros usam `window.alert`. Se um modal voltar a ser necessário, ele deve ter `aria-modal`, foco inicial, contenção de foco, fechamento por `Escape` e devolução do foco.

## Formulários e seleção

- Seleção de tipo/entidade usa o seletor padrão do projeto (`SelectItem`, aparência de *select* com busca), com o texto "Selecione…"; o tipo de solicitação/movimentação usa o mesmo seletor e o formulário correspondente aparece **na mesma tela** logo após escolher.
- Escolha única entre poucas opções excludentes usa **bolinhas (radio)**, com o campo dependente aparecendo somente após a seleção (ex.: "Recebido corretamente" / "Com divergência" → confirmar número / "Qual a divergência").
- Listas de itens adicionados usam **linhas compactas** com remoção discreta; empréstimo e demais blocos mantêm a mesma largura entre linhas.
- Anexo (`CampoAnexo`) e checkbox seguem o mesmo visual dos demais campos; remover é uma ação textual minimalista.
- Campos que surgem após uma ação (prioridade ao aprovar, motivo ao negar) aparecem sem "piscar": o espaço é reservado/animado e a ação primária continua à direita. Confirmações redundantes são evitadas (aprovar empréstimo não pede segunda confirmação).
- Resumos de orçamento ou valores não são repetidos ao lado dos botões de decisão.

## Item não encontrado

Nos formulários de manutenção e de solicitação (tipos que escolhem um equipamento existente), abaixo da seleção aparece "Não encontrou o item? **Fale com o atendimento**": link para o WhatsApp do atendimento (`wa.me`) com a mensagem pré-escrita (unidade e solicitante). O número é editado pelo Administrador em Configurações › **Atendimento**; sem número, o link não aparece. A abertura de manutenção pede **apenas a descrição do problema** (não há campo de justificativa).

## Detalhes de um recurso

Página própria com conteúdo principal e resumo lateral, em cards de altura compacta e mesma altura nas linhas lado a lado:

- título + *badge* de status no mesmo estilo do Inventário (compacto);
- seções com título e divisor; textos de resposta (ex.: "Motivo da negação") seguem a hierarquia normal, **não** em vermelho;
- o botão claro **Conversar** fica no canto superior direito do cabeçalho de solicitações e manutenções (no mobile, em linha própria abaixo do título, sempre à esquerda) e leva à tela de conversa (não há chat embutido nos detalhes);
- no detalhe da **manutenção** e da **solicitação**, as ações ficam num único menu **Ações** no topo, ao lado de Conversar (primário, preto). Ação direta (manutenção: Iniciar, Finalizar civil, Aprovar orçamento, Problema resolvido, Aprovar, Confirmar reencaminhamento; solicitação: Reservar do estoque, Concluir, Confirmar saída, retorno ou recolha) executa na hora; ação que pede dados (Aprovar/Negar, Reencaminhar, Contestar, Solicitar ajustes, Registrar orçamento, Lançar no Branet, Ajustar tombamento, Confirmar recebimento etc.) abre um painel logo abaixo do cabeçalho, com Cancelar e Confirmar. Ação indisponível aparece desabilitada com o motivo. Sem nenhuma ação, o menu não aparece. a unidade (e o setor) ficam dentro de "Informações" — não há bloco "Localização" no detalhe; na manutenção o **Item do contrato** mostra só o nome do tipo de serviço;
- **Trajetória do caso** (reencaminhamento) é um card sempre visível, em linha do tempo vertical, que só aparece quando o caso tem mais de um atendimento; a etapa aberta fica marcada e só as etapas acessíveis viram link. O botão **Reencaminhar** (só da Terceirizada, enquanto atende) fica ao lado de **Conversar** no cabeçalho e abre o campo do motivo nas ações; o pedido é texto livre (sem anexos); a decisão do Administrador (novo chamado ou baixa) acontece no bloco de ações, sem modal;
- **Histórico** é um card recolhido por padrão, com seta para expandir/recolher (`HistoricoRecolhivel`); fica antes dos botões de ação; no Inventário fica à esquerda;
- no detalhe do equipamento, um **ícone de QR Code** ao lado do tombamento (sob o título) imprime a etiqueta ao clicar: o QR é gerado no navegador, e a etiqueta mostra QR, tombamento, descrição e unidade, com o resto da página oculto na impressão. Não há card de QR na página;
- no detalhe do equipamento, a **unidade dona** (item ativo) tem à direita do cabeçalho os botões claros **Abrir solicitação** e **Abrir manutenção**; eles levam ao formulário correspondente com `?equipamento=<id>`, e o item já vem escolhido (em solicitação, nos tipos Substituição, Recolha e Empréstimo);
- anexos e laudos são protegidos: abrem por `LinkArquivoProtegido`/`ImagemProtegida` (token enviado no download).

### Papo de Serviço

O canal **Setor e Prestador** usa o número do chamado de manutenção e só aparece para o setor autorizado e para a empresa vinculada. Na busca do mensageiro e no detalhe do chamado, a equipe abre esse canal por **Falar com o Prestador**. A empresa acessa por **Falar com a Manutenção** e pode responder após a primeira mensagem da equipe. A busca mantém a conversa da Unidade em uma ação própria. As sugestões de aviso, dúvida e acompanhamento preenchem o rascunho para revisão antes do envio.

**Papo de Serviço** fica no rodapé do menu lateral, acima de Configurações quando o perfil a tem. Ao abrir, o menu lateral é substituído pela lista de conversas (sem título de grupo), da mais recente para a mais antiga, mostrando só a referência do pedido (`SOL-0012`, `MAN-0007`; o tipo e o item aparecem como dica ao passar o mouse) e a selecionada em superfície branca. A lista se atualiza sozinha: ao enviar uma mensagem (mesmo a primeira de uma conversa nova) e a cada 30 s. Sem conversa aberta, no computador o corpo da página mostra só o convite **"Selecione uma conversa para ler"** (a lista fica exclusivamente no menu lateral; carregando, vazio e erro com nova tentativa continuam aparecendo); no celular, onde o menu lateral fica fechado, a lista continua no corpo da página como ponto de partida.

**Mensagens não lidas.** Cada pessoa tem a própria leitura. Indicadores, todos com o mesmo contador azul (`ContagemNaoLidas`, "99+" acima de 99): o item **Papo de Serviço** do menu, cada conversa não lida no menu lateral (referência em negrito), a lista de conversas do corpo da página, o número entre parênteses no título da aba ("(3) Gestão Patrimonial") e o cartão **Mensagens não lidas** do Início (até 5 conversas, com autor e trecho da última mensagem; estados de carregando, vazio e erro com nova tentativa). A conversa é marcada como lida ao ser aberta com a aba visível e com a pessoa no fim da lista; se chegar mensagem com a pessoa lendo acima, só conta como lida quando ela rolar até o fim. Os Gestores só veem (e só contam) as conversas em que estão envolvidos, mais a fila dos pedidos pendentes sem decisão; a atualização é por consulta periódica (30 s), sem conexão persistente.

A página segue o padrão das demais: título à esquerda — o **número do pedido** (`SOL-0012`, `MAN-0007`), sem descrição abaixo; uma conversa ainda sem mensagens busca o número no próprio registro — e a ação secundária "Ver solicitação"/"Ver manutenção" (botão claro) à direita, e o **painel inteiro à direita do menu fica branco**: o chat não é um card separado. As mensagens rolam na largura do conteúdo (as suas à direita, em balão cinza-claro) e o campo de envio arredondado fica fixo na base. Cada mensagem mostra só **nome e data/hora** (sem cargo); as suas ficam à direita em balão cinza. O campo de envio segue o Sidekick: cápsula branca com sombra leve, texto que cresce com o conteúdo e um botão circular escuro com seta para cima (só ícone, `aria-label` "Enviar mensagem"; também `Ctrl/Cmd + Enter`). A página não rola: o chat ocupa a altura disponível e só a lista de mensagens rola. Um **X** no canto superior direito fecha e volta ao Início (mesmo padrão de Configurações). No mobile, `/conversas` mostra a lista no corpo da página e a conversa abre em tela cheia.

## Início

Caixa de entrada operacional, alinhada às listas do Inventário/Estoque (superfície branca, borda `#e3e3e3`, raio 12 px, sombra leve — mesmo vocabulário de `inventario-lista` e `civil-parecidos`). Saudação só com o nome, no `page-header` padrão. Sem cards de KPI. **Pendências** em destaque: título + badge de total; lista de linhas uniformes (ponto âmbar/vermelho, mensagem, contagem no grupo e seta; críticos no topo; hover `#f7f7f7`). Contagens usam a **soma dos itens**. Quando há espaço para os dois cartões na área de conteúdo, **Atualizações** e **Mensagens não lidas** ficam lado a lado com a mesma altura. No Início, a caixa de entrada agrupa mensagens privadas em **Para Mim**, conversas de chamados acompanhados pela pessoa e mensagens recebidas pela equipe. Cada mensagem de chamado mostra a referência, a origem, a unidade, o setor e a prévia. Em telas estreitas, a referência fica acima da prévia. Na lista, o badge de atualizações usa o **total** da API (não só os 5 itens listados). Atualizações marcam como lidas ao abrir o item. Carregamento com esqueleto; vazio e erro com nova tentativa.

## Relatórios

Use `.btn.btn-primary` para ações principais e `.btn.btn-outline` para ações secundárias em todo o sistema. O botão principal é azul preenchido. O secundário tem fundo claro e contorno neutro, como Voltar e Limpar Seleção. Na faixa de navegação, as opções têm contorno azul e a opção ativa tem fundo azul preenchido. Para alternar entre visões de uma área, use `.navegacao-secao` e `.navegacao-secao-opcoes`, com `aria-current="page"` na opção selecionada. Nos relatórios, use o nome do relatório como título e coloque **Emitir PDF** e **Exportar para Excel** entre as ações principais. Dashboard e Mapa ficam dentro da área de Relatórios.

- filtros em um card no topo com `<select>` nativos (Período com opção "Personalizado", Unidade de origem, Item);
- **cards de KPI pequenos** (rótulo + valor, barra fina de proporção quando fizer sentido); sem "no período", sem clique para detalhar;
- gráficos sóbrios e modernos: barras horizontais finas em tons de cinza/grafite, legenda simples, sem eixos pesados;
- tabelas no padrão de lista, sem contador "N registros" e sem colunas redundantes (Empréstimos e Cessões abrem com a coluna "Solicitação": o número em cinza e, embaixo, o título; o tombamento (Empréstimos) e o equipamento com o patrimônio (Cessões) seguem em colunas próprias; sem "Duração média"); cabeçalhos ordenáveis com ícone alinhado ao texto. No mobile as tabelas dos relatórios viram cartões (mesmo padrão das listas) e, em Itens e estoque, a ordenação passa a um seletor "Ordenar por" no card de filtros, já que o cabeçalho some;
- unidades de medida só onde ajudam (quantidades sem "un.").

## Estoque

Lista por galpão com "Equipamento" (código abaixo do nome), Categoria, Disponível, Reservado e Status. Uma ação única **Movimentar** abre uma página em que se escolhe Entrada ou Saída com o seletor padrão, sem traço sob "Tipo de movimentação". Termos: "equipamento" (não "produto").

## Autenticação

Sem sessão, o sistema abre um formulário centralizado com e-mail e senha. O erro fica junto ao formulário e o usuário pode tentar novamente. Quem entra e ainda não tem perfil (`SEM_ACESSO`) cai na tela inicial, com só o item **Início** no menu (sem Conversas nem Configurações) e sem nenhum aviso; qualquer outro endereço volta para o Início. O cadastro de usuário (Configurações › Usuários › Novo) pede e-mail e perfil, aceita uma senha inicial e solicita unidade ou prestador conforme o perfil. Para o perfil Operador o formulário ganha a seção **Permissões do operador**: dois grupos em linhas separadas por divisor fino, com o nome do grupo à esquerda (cinza pequeno, como os rótulos dos campos) e as caixas de seleção compactas em grade ao lado — **Solicitações - Manutenções** e **Áreas do sistema** (contratos, atas, estoque, relatórios, solicitações, inventário, configurações e usuários) — e a contagem de permissões marcadas no cabeçalho do card (no mobile as caixas ficam em coluna); a seção não aparece nos outros perfis. O menu lateral e o menu de Configurações mostram só as áreas liberadas ao operador. Impersonação (temporariamente aberta a qualquer perfil, enquanto só há dados de teste): no menu do usuário (canto superior direito), o item **"Entrar como"**, acima de "Sair", começa recolhido e, ao clicar, expande a lista de usuários ativos com busca; um clique entra como a pessoa (também a partir de um usuário já assumido). A própria conta é a primeira da lista ("Conta atual", desabilitada; depois de assumir outro usuário vira "Voltar à sua conta"); não há botão de redefinir. A ação é auditada. Ao entrar como outro usuário, **a página é recarregada na tela inicial**, para nenhum estado do usuário anterior (listas, contadores, rascunhos) sobrar na tela.

## Conteúdo e linguagem

- **Sem toasts de sucesso.** Salvar, cadastrar ou excluir volta para a lista, e ações nos detalhes mudam o status na própria tela; a mudança visível é a confirmação. Erros de ação — envio de formulários, ações nos detalhes, envio de mensagem (por exemplo "Saldo insuficiente na ata") — e o resultado de importações de CSV aparecem no **alerta nativo do navegador** (`window.alert`, via `useAlertaNativo`), que exige reconhecimento e dispensa componente próprio. Falhas de carregamento de lista ou página continuam em faixa inline com "Tentar novamente".
- Verbos claros e curtos em botões: "Novo equipamento", "Salvar", "Tentar novamente".
- Frases de estado completas e neutras ("Nenhuma ata encontrada").
- Estados sempre em badge com texto (não depender só de cor).
- **Chamados parecidos (triagem da manutenção civil)**: lista neutra, não aviso amarelo (amarelo é para risco, como "manutenção não sugerida"). Título com contador, uma frase de orientação e uma linha por chamado: número em azul, título · local · data de abertura em cinza e o `StatusPill` à direita; a linha inteira é o link.
- Nomes: "Categorias de itens" e "Tipos de itens" (menu e telas de Configurações).

## Responsividade e validação

Verificar em 1440 px, 900 px e 390 px. Em mudanças visuais, registrar capturas de Início e da tela alterada. Gate mínimo: lint, testes e build do frontend. Para validar localmente com dados reais use o Docker Compose (a porta do `web` é definida por `WEB_PORT`).

## Convenções de código ligadas à UX

- Listas de cadastro: `components/ListaCadastro.tsx`; páginas de cadastro: `components/PaginaCadastro.tsx`; restrição por perfil: `components/RotaRestrita.tsx`; carga com estado: `hooks/useCarga.ts`.
- Mensagens temporárias: `hooks/useMensagemTemporaria.ts`; navegação com retorno: `navigate(destino, { state: { mensagem } })`.
- Relatórios em `pages/relatorios/` (um arquivo por relatório; filtros compartilhados em `filtros.tsx`).
- Falhas de carregamento nunca são descartadas em silêncio (`.catch(() => {})` é proibido).
- Não reintroduzir CSS sem uso: ao remover uma tela, remova as classes exclusivas dela.

## Próximas evoluções

- paginação e filtros no backend (hoje as listas paginam no cliente);
- divisão de bundle por rota;
- validar a direção com usuários dos quatro perfis antes de consolidar novos componentes.

## Inventário com painel gerencial

A barra de busca e os filtros de unidade, categoria e família/tipo ficam visíveis antes dos indicadores e da lista. Situação e ordenação continuam no popover. Quatro indicadores e três distribuições em barras CSS compartilham os mesmos critérios da tabela; clicar num grupo aplica seu filtro. O painel usa contagens agregadas no backend, nunca a página visível. Zero, carregamento e erro são distintos. O cadastro/importação e a navegação para o detalhe permanecem iguais. No mobile os filtros e gráficos empilham e os indicadores ficam em duas colunas.

A taxonomia existente é Categoria → TipoEquipamento. Nesta entrega o rótulo “Família / tipo de item” corresponde ao TipoEquipamento, sem criar classificação inferida ou alterar o banco. Uma família acima de vários tipos é outra evolução de domínio. Agrupamentos por unidade usam a proprietária; empréstimos não duplicam o tombamento. A nota do painel explicita esse critério.

O Inventário apresenta os indicadores da seleção, a distribuição por categoria, a cobertura de unidades e o ranking pesquisável. Os atalhos de cadastro respeitam as permissões dos formulários correspondentes.

### Medição do prestador

A consulta reúne chamados elegíveis e medições emitidas em uma página, com uma busca por chamado, título ou unidade. O cabeçalho não oferece os atalhos “Nova medição” e “Medições emitidas”; a preparação começa no chamado elegível. Cada medição mostra número, emissão, chamados, unidade e situação do PDF assinado. “Mais detalhes” expande o documento emitido sob demanda com contrato, OS, conclusão, relatório de execução e itens/quantidades/valores. PDF, CSV e o envio protegido do PDF assinado permanecem disponíveis na linha. As seções têm respiro entre si e as ações quebram em telas estreitas.

Na conferência interna de medição Civil (permissão de consulta e medição/fiscalização), o chamado aguardando medição abre em largura completa, sem histórico da unidade/mesma categoria nem histórico do chamado. Os documentos ficam no topo: PDF original da OS, PDF original da medição anexado, PDF de conferência gerado e CSV. Relatório de execução permanece expandido. Arquivo anexado não equivale a assinatura digital validada; o PDF de conferência gerado não contém a assinatura do original. Outros perfis e etapas mantêm seus históricos.

A conferência interna usa cabeçalho azul claro “Medição do serviço”, resumo com número, valor e situação dos PDFs, cartões de documentos em duas colunas e relatório de execução em área própria. Informações do chamado ficam na seção seguinte. No celular os documentos empilham. A situação de anexo não afirma validade criptográfica da assinatura.

### Referência do chamado

Números de manutenção são apresentados pelo componente NumeroChamado: rótulo visível “Número do chamado”, código MAN em negrito e fundo azul claro. O destaque é maior no cabeçalho do detalhe e compacto em listas, cartões, conversas, notificações, medições, cronogramas e OS. Códigos e sequências não mudam; solicitações patrimoniais, OS, contratos e medições mantêm sua identificação própria.

A conferência do setor se organiza em dois blocos: primeiro Informações do chamado, incluindo Sobre o Problema e a descrição; depois Medição do serviço, incluindo documentos, relatório de execução e Itens Executados. Os conteúdos internos não são repetidos em cartões externos.

“Refazer medição” no detalhe do prestador abre diretamente o chamado atual com os itens da emissão anterior, permitindo editar quantidades e itens. Finalizar cria outra emissão e mantém o documento anterior e seus PDFs; a conferência do setor passa a apontar para a emissão mais recente. Uma medição já conferida pelo setor não pode ser refeita pelo prestador.

“Ver histórico de medições” no chamado do prestador abre somente as emissões daquele atendimento, incluindo versões anteriores, com PDF, CSV, PDF anexado e detalhes. A consulta geral do menu Medição permanece disponível separadamente.

### PDF de medição

Relatório próprio do SGP em A4 vertical, com azul escuro e verde: empresa e logo do perfil, faixa de identificação do chamado, dados de unidade/local, contrato, OS e conclusão, tabela com origem/código/quantidade/preços, total, relato da execução e responsável técnico. O relato curto permanece na mesma página. Tabelas e textos longos continuam com identificação e paginação. O PDF gerado é destinado à assinatura posterior; PDFs anexados originais não são regenerados. O CSV mantém seus campos.

### OS e confirmação em campo

No detalhe Civil, a OS substitui o bloco de lançamento de Itens Executados. Gerar OS é a ação primária do prestador antes da execução. O QR abre uma seção de conferência no topo do chamado, identificando a OS e a pessoa conectada, com seleção explícita Sim/Não, observação e botão Registrar resposta. Nenhuma resposta é marcada previamente; a discordância exige justificativa. A confirmação de gravação aparece na própria seção, e erros permitem tentar novamente. Os itens da medição continuam na tela específica.

A ação **Gerar Ordem de Serviço** baixa o arquivo PDF da OS com QR Code, sem abrir a impressão do navegador. Quando a OS já existe, o arquivo usa o mesmo número e registro. Antes da criação, a ação abre o formulário de equipe, data e escopo.

A OS em PDF ocupa uma folha A4, sem seção de Escopo do serviço. Preserva QR Code, identificação, equipe, data, descrição, anotações e espaço para preenchimento e assinaturas. O texto ajusta de 10 a 8 pontos; conteúdos excepcionalmente extensos usam resumo explicitamente sinalizado e acesso integral pelo QR, sem modificar os dados do chamado.

Quando há fotos no chamado, a OS incorpora uma grade numerada, sem duplicatas, incluindo fotos dos problemas adicionais e mantendo a proporção. As imagens usam download autenticado e as URLs temporárias são liberadas; a geração falha visivelmente quando uma foto não pode ser incluída. A grade aproveita a altura disponível e preserva uma folha A4 e as assinaturas.

### OS frente e verso — 05/12/2026

Gerar Ordem de Serviço abre identificação da equipe e observação. Na primeira emissão informa também o dia da visita; o escopo não é solicitado novamente. O envio cria ou prepara a mesma OS e baixa o PDF. Equipe e observação podem ser revistas pelo prestador vinculado enquanto a OS está em execução, antes do registro da execução e do envio de documentos; documentos já emitidos não são alterados.

O PDF tem duas páginas A4 para impressão frente e verso: frente com dados, fotos, QR Code, equipe, observação e assinaturas; verso com 14 linhas manuais de materiais/serviços, quantidade, unidade, sala/setor e observação, seguido de observações gerais, atendimento em várias salas, resultado e identificação do responsável pelo preenchimento. Ambas as páginas identificam a mesma OS e o número do chamado.

### Registro da execução e medição — 06/12/2026

Entrada e saída têm campos distintos de data e hora, em duas colunas no computador e empilhados no celular. O registro exige todos os campos, resultado e observação, e recusa saída anterior à entrada. Após resposta bem-sucedida da API, navega para a fila de Medição com confirmação visível. EXECUTADO é exibido como Executado. A fila permite Preparar medição mesmo sem itens ou OS assinada; a assinatura continua obrigatória para finalizar a emissão.

### Códigos de chamado navegáveis — 06/12/2026

O código do chamado é um link para seu detalhe nas listas, cabeçalhos, medições, relatórios, cronogramas e referências cruzadas. Em conversas e notificações, o código abre o chamado e o título/atalho separado mantém o acesso à conversa. Não criar links aninhados: NumeroChamado recebe para quando não há link externo; quando já está dentro do link do detalhe, mantém o conteúdo sem outro elemento de navegação. O cartão no celular não pode sobrepor o link do número. Referências sem permissão continuam sujeitas às restrições existentes.

Na geração da OS, Identificação da equipe e Dia da visita ficam lado a lado no computador, com maior largura para a equipe. Em telas de até 600 px, os campos são empilhados para preservar legibilidade. A observação permanece abaixo, na largura do formulário.


### OS — descrição e impressão (06/12/2026)
A geração utiliza a descrição original do chamado, sem campo editável de escopo. Informações da manutenção destacadas, com o problema no mesmo bloco. Após gerar, abre visualização do PDF com impressão automática, botão Imprimir OS e download alternativo. Frente, verso, fotos e QR preservados.


### Fotos e apresentação da OS — 06/12/2026
Imagens do chamado aparecem em galeria aberta, fora dos blocos recolhíveis, inclusive no perfil prestador e na medição. OS com cabeçalho destacado, identificação em duas colunas, descrição e fotos incorporadas. Verso manual preservado. Verificação: build; cinco testes PDF/fotos; navegador com quatro imagens PNG/WebP, sem duplicações, tela móvel sem transbordamento; PDF renderizado e inspecionado.


Campos de entrada/saída da OS usam largura fixa de 170 px para data e 125 px para hora. Permanecem compactos, lado a lado; em telas menores a linha quebra sem ampliar os campos.


Orçamentos: identificação do chamado no topo, campos comuns do item, três cartões de loja em colunas no computador e uma coluna no celular; tabela comparativa com rolagem local; manual consultável e baixável; parecer e checklist de aprovação distinguíveis do envio pelo prestador.


### Padrão de Títulos e Atalhos SINAPI — 06/12/2026
Títulos, rótulos e botões seguem “Refazer Medição”, “Voltar ao Chamado” e “Regra do Contrato”. Artigos, conjunções e preposições internas permanecem minúsculos; siglas como SINAPI, OS, PDF e CSV são preservadas. Não transformar descrições cadastradas, texto das propostas, códigos ou valores. A capitalização fica nos textos-fonte e no formatador de rótulos, sem modificar o DOM após renderização. Orçamentos integra tituloGestao para usar o shell e a navegação padrão do Civil.

Na Medição Civil do prestador, **Cadastrar Códigos SINAPI Mais Usados** abre uma página de cadastro por contrato. Na medição do chamado, **Consultar Códigos Mais Usados** abre a lista, e **Usar Código** preenche o item e leva o foco ao campo Quantidade. Os códigos cadastrados manualmente ficam disponíveis para o mesmo prestador e contrato em outros navegadores. Os atalhos automáticos mantêm o histórico local. A seleção consulta o catálogo vigente do chamado e usa a regra contratual e o preço calculado no servidor.


Informações da Manutenção: categoria/Tipo de Problema em faixa azul destacada; descrição de largura completa como dado, sem título/cartão Sobre o Problema; nome de quem abriu e origem institucional explícitos. O solicitante vem do registro, nunca do usuário que está lendo. Ocultar Item do Contrato somente na apresentação das informações; manter vínculos financeiros e controles de edição existentes.


Busca de Chamado em Orçamentos: formulário próprio com largura máxima de 390px; campo e botão de 36px alinhados pela base. Não usar actions-row para agrupar o rótulo/campo com o botão, pois a linha pode esticar o botão até a altura do rótulo. A busca não valida os campos do formulário de envio de propostas.

Controles de formulário proporcionais: botões de ação não devem esticar com a altura da linha. Datas usam 180 px, horários 125 px e números 160 px, respeitando o espaço disponível no celular. Campos de texto simples têm limite de 32 rem; áreas de descrição mantêm a largura de leitura do formulário. Campos especializados podem definir uma largura menor.

Padrão visual aprovado pela usuária em 06/12/2026 (formulário Gerar Ordem de Serviço): rótulos acima dos controles; textos simples e seletores de até 360 px; datas de 180 px, horários de 125 px, números de 160 px; altura dos controles de 36 px. Observações e descrições ocupam a largura disponível, com altura inicial mínima de 90 px. Não preencher espaço vazio esticando botões ou campos curtos. Respeitar o limite de largura do celular; busca de catálogo tem espaço adicional para descrições. Aplicar esse padrão em novas telas e manter controles especializados acessíveis.
