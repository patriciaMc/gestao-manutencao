# Sistema visual e decisões de UX do SGP

Este documento registra a direção visual e as decisões de UX da plataforma. A referência é um painel administrativo no padrão de *resource indexes* do Shopify Polaris: sóbrio, compacto e adequado ao uso diário em operações patrimoniais. Toda tela nova deve seguir estas regras; se uma decisão mudar, atualize este arquivo junto com o código e os testes.

## Princípios

1. **Clareza operacional:** títulos, indicadores, filtros e ações refletem a ordem em que o trabalho é executado.
2. **Hierarquia contida:** peso, espaçamento e contraste antes de sombras, cores ou ornamentos.
3. **Ações previsíveis:** a ação primária é escura e **sempre fica à direita**; secundárias são claras; cores semânticas são reservadas a estados.
4. **Menos informação por vez:** mostrar só o necessário para a decisão; o restante fica recolhido (histórico) ou em linhas compactas.
5. **Sem símbolos decorativos:** botões e rótulos usam texto (nada de ícones em botões, setas ou "✕" em textos). Ícones ficam na navegação e em controles sem texto (ex.: fechar, expandir, **X de remover linha**). A única exceção é o "+" no início do texto das ações que **adicionam uma linha a uma lista** ("+ Adicionar item", "+ Adicionar pergunta", "+ Adicionar problema").
6. **Acessibilidade por padrão:** foco visível, controles semânticos, nomes acessíveis e estados assíncronos anunciados (`role="alert"` / `role="status"`).

Sob **Solicitações** no menu, as subopções **Triagem Civil** e **Triagem Equipamentos** filtram os chamados da respectiva modalidade que aguardam decisão ou retornaram da avaliação técnica. Na abertura e no detalhe, o histórico de chamados da mesma unidade e categoria fica à esquerda do conteúdo no desktop e acima dele em telas estreitas. Os destaques operacionais ordenam a fila sem mudar a prioridade registrada no chamado.

O **Painel de chamados** acompanha a unidade, a categoria, o tipo de serviço, o status e os termos pesquisados. Os indicadores filtram a tabela e mostram os totais antes desse último filtro. O cartão **Nova demanda** abre o formulário da modalidade correspondente às permissões do usuário. O sino do cabeçalho mostra mensagens não lidas e leva à conversa do chamado.

Na triagem Civil, **Pedir avaliação técnica** e **Encaminhar ao prestador** ficam no cabeçalho do chamado. Para encaminhar, selecione o item do contrato e a prioridade. Baixa é programada, Média tem 48 horas e Crítica tem 2 horas. O prazo começa quando a execução é liberada ao prestador.

**Avaliação Técnica** abre a fila de chamados enviados pela triagem. O submenu **Agenda de visitas** mantém o número MAN e leva ao detalhe original do chamado. Os perfis de avaliação e vistoria gerenciam as anotações técnicas no próprio **Histórico do chamado**. A agenda filtra data e situação e registra o responsável pela visita. As anotações são pessoais até que o autor as compartilhe com a equipe técnica. O autor pode arquivar uma anotação em privado ou incluí-la no **Histórico do chamado**. As anotações incluídas no histórico são visíveis à triagem, avaliação, vistoria, fiscalização e aos operadores com permissão de gerenciar configurações, desde que possam consultar manutenções. Desarquivar retira a anotação do histórico e conserva a escolha de compartilhamento. **Preventivas e layout** agrupa dois cronogramas independentes, com cadastro em página própria.

## Fundamentos

Tokens globais em `frontend/src/styles.css`; padrões das telas autenticadas em `frontend/src/components/Gestao.css` (estrutura) e `frontend/src/components/Polaris.css` (refinamentos e novos padrões — é o arquivo a estender). Estilos específicos de uma área ficam ao lado da página (`pages/*.css`).

- Fundo cinza neutro (`--bg`), superfície branca (`--surface`); o sistema tem um único tema, o claro.
- Ação principal grafite (`#303030`); azul (`#005bd3`, a cor do ícone do sistema) na identidade (ícone, barra de carregamento, avatar) e em links de texto; verde só em estados positivos. O ícone do sistema é um cubo em três tons de azul com cantos arredondados: `frontend/public/favicon.svg` (favicon e `apple-touch-icon.png`) e o componente `LogoSistema`, que usa azuis mais claros para o cabeçalho escuro.
- Raios de 8–12 px; sombras excepcionais; bordas finas.
- Os campos usam fonte de 16 px; para o iOS não dar zoom na tela ao focá-los, o viewport recebe `maximum-scale=1` **só enquanto um campo está em foco** (`utils/zoomCampos.ts`). Fora disso o zoom por pinça fica liberado (acessibilidade). Se o zoom voltar em algum aparelho, a alternativa é fonte de 16 px nos campos em telas de toque.
- Tipografia: pilha nativa do sistema, sem fonte externa. A escala em rem fica nos tokens `--fonte-*` de `styles.css`. Texto principal e campos usam 16 px. Rótulos, filtros, botões e texto secundário usam 14 px. Datas, selos e legendas compactas usam 12 px. Títulos de seção usam 18 ou 20 px e títulos de página, 24 px. Indicadores em destaque usam 32 ou 40 px.
- Rótulos em *sentence case* ("Novo equipamento", "Unidade de origem"), sem dois-pontos e sem asterisco de obrigatório.

## Padrão único de formulário e componentes

Uma só escala vale para todas as telas autenticadas. Ela mora em `frontend/src/components/Padrao.css` (carregado por último; a base usa `:where()` e não tem especificidade, então não atrapalha regras de tela, mas garante que **nenhum campo fique no padrão de 15px do navegador**). Tela nova **não define tamanho de fonte, borda ou altura de campo**: usa as classes abaixo.

| Elemento | Padrão |
|---|---|
| Rótulo de campo (`.field label`) | 11px, cinza, 400, 6px de espaço abaixo |
| Campo, seletor, área de texto | 12px, borda `--border-strong`, raio 8px, altura 34px (área de texto: padding 8×12, linha 1,5) |
| Dado em lista de informações (`.equipamento-dados`) | rótulo 11px cinza, valor 13px peso 550 |
| Título de seção (`.equipamento-secao h3`) | 14px, peso 650, divisória fina sob o título |
| Caixa de seleção (`.checkbox-linha`) | caixa de 16px, texto 12px ao lado, alinhado ao centro |
| Interruptor (`.checkbox-linha.interruptor-linha`, `role="switch"`) | opção que liga ou desliga uma coisa (obrigatória, ativo, filtro). Caixa de seleção fica para marcar vários itens numa lista (permissões, multisseleção) |
| Remover linha | ícone X (`.itens-remover`), canto superior direito da linha; nunca botão com texto |
| Adicionar linha | botão claro compacto "+ Adicionar …" (`.itens-adicionar`) ou ação em texto (`.civil-adicionar` + `.btn-link`) quando a lista fica dentro de um card |
| Divisória | linha contínua fina `--border`; nunca duas seguidas (a lista de dados já desenha a primeira, então não combine com `.solicitacao-secao-texto`) |

Regras para não repetir erros:
- Card dentro de card não existe: o que fica dentro de uma seção é linha, não card.
- Formulário dentro do detalhe de um chamado fica em `.solicitacao-acoes` (campos, botões e anexos já estilizados lá).
- Antes de entregar tela ou componente novo: conferir classes sem CSS, abrir em desktop e mobile e comparar com uma tela irmã.

Onde está cada coisa: campos, rótulos, foco (grafite, em todo o sistema), botões (`.btn-outline`, `.btn-primary`: 32px, 12px) e caixa de seleção/interruptor ficam **só** em `Padrao.css`. As regras antigas por área (`.novo-equipamento`, `.nova-solicitacao`, `.solicitacao-acoes`, avaliação técnica, relatórios, estoque, início) que repetiam tamanho de fonte, altura, borda ou botão foram removidas; as áreas só mantêm layout (grade, margens, largura). Para um caso novo, **acrescente a variante em `Padrao.css`** em vez de criar tamanho local. O botão em texto (`.btn-link`) fica fora do padrão de botão de propósito. Ainda existem dois nomes para o mesmo card de seção (`.equipamento-secao` e `.form-secao` na Nova Solicitação), com aparência igual; a fusão fica para uma próxima etapa.

## Estrutura de uma página

1. Cabeçalho global em largura total (nome do sistema + usuário).
2. Menu lateral abaixo do cabeçalho, fundo cinza-claro, item ativo em superfície branca; vira painel sobreposto no mobile, sem botão de fechar: fecha ao tocar fora, ao escolher um item, pelo botão de menu do cabeçalho ou com `Escape`. Itens: Início, Inventário, Solicitações, Estoque, Atas, Contratos, Relatórios (cada perfil vê apenas o que pode usar). **Não há item "Manutenções"**: a manutenção é um tipo de solicitação e aparece em Solicitações (a terceirizada vê ali só as manutenções do seu contrato). **Conversas** e **Configurações** ficam isolados no rodapé do menu (Configurações só para o Administrador; os demais perfis veem apenas Conversas no rodapé).
3. Título curto (sem subtítulo redundante) e ações principais à direita.
4. Conteúdo em superfícies brancas com a mesma largura e os mesmos recuos do Início/Inventário (272 → 1408 px a 1440 px). Todas as telas devem manter essa margem.
5. Mudança de página usa uma transição suave de entrada (`pagina-transicao`) e uma **barra de carregamento fina no topo da janela** (`BarraCarregamento`) enquanto há requisições à API em andamento — troca de tela, login e ações. Ela só aparece após 120 ms (sem piscar em respostas instantâneas) e fica ao menos 450 ms. Enquanto os dados chegam, listas e detalhes mostram **esqueletos** (`Esqueletos.tsx`: linhas cinzas pulsando no desenho da tabela ou dos cards) em vez de uma tela vazia com a palavra "Carregando…"; ao chegar, as linhas entram em cascata curta e a página entra com fade e deslize de 0,4 s. O app entra com um fade ao fazer login ou recarregar, e **Sair** esmaece o app por 0,35 s antes de voltar ao login, e a verificação inicial da sessão mostra um spinner centralizado. Tudo respeita `prefers-reduced-motion`.

### Submenus

Relatórios abre submenus no menu lateral (Visão geral, Ampliação, Empréstimos, Cessões de uso, Manutenções); apenas o submenu selecionado fica marcado, o item pai não.

### Configurações

Configurações é uma página própria com navegação própria: ao abrir, o menu lateral é **substituído** por Usuários, Unidades, Categorias de itens, Tipos de itens e Atendimento, e um **X** no canto superior direito da página (acima das ações) fecha e volta ao Início. Só o Administrador acessa. Não há modal de configurações.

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

### Conversas (tela dedicada)

**Conversas** fica no rodapé do menu lateral, acima de Configurações quando o perfil a tem. Ao abrir, o menu lateral é substituído pela lista de conversas (sem título de grupo), da mais recente para a mais antiga, mostrando só a referência do pedido (`SOL-0012`, `MAN-0007`; o tipo e o item aparecem como dica ao passar o mouse) e a selecionada em superfície branca. A lista se atualiza sozinha: ao enviar uma mensagem (mesmo a primeira de uma conversa nova) e a cada 30 s. Sem conversa aberta, no computador o corpo da página mostra só o convite **"Selecione uma conversa para ler"** (a lista fica exclusivamente no menu lateral; carregando, vazio e erro com nova tentativa continuam aparecendo); no celular, onde o menu lateral fica fechado, a lista continua no corpo da página como ponto de partida.

**Mensagens não lidas.** Cada pessoa tem a própria leitura. Indicadores, todos com o mesmo contador azul (`ContagemNaoLidas`, "99+" acima de 99): o item **Conversas** do menu, cada conversa não lida no menu lateral (referência em negrito), a lista de conversas do corpo da página, o número entre parênteses no título da aba ("(3) Gestão Patrimonial") e o cartão **Mensagens não lidas** do Início (até 5 conversas, com autor e trecho da última mensagem; estados de carregando, vazio e erro com nova tentativa). A conversa é marcada como lida ao ser aberta com a aba visível e com a pessoa no fim da lista; se chegar mensagem com a pessoa lendo acima, só conta como lida quando ela rolar até o fim. Os Gestores só veem (e só contam) as conversas em que estão envolvidos, mais a fila dos pedidos pendentes sem decisão; a atualização é por consulta periódica (30 s), sem conexão persistente.

A página segue o padrão das demais: título à esquerda — o **número do pedido** (`SOL-0012`, `MAN-0007`), sem descrição abaixo; uma conversa ainda sem mensagens busca o número no próprio registro — e a ação secundária "Ver solicitação"/"Ver manutenção" (botão claro) à direita, e o **painel inteiro à direita do menu fica branco**: o chat não é um card separado. As mensagens rolam na largura do conteúdo (as suas à direita, em balão cinza-claro) e o campo de envio arredondado fica fixo na base. Cada mensagem mostra só **nome e data/hora** (sem cargo); as suas ficam à direita em balão cinza. O campo de envio segue o Sidekick: cápsula branca com sombra leve, texto que cresce com o conteúdo e um botão circular escuro com seta para cima (só ícone, `aria-label` "Enviar mensagem"; também `Ctrl/Cmd + Enter`). A página não rola: o chat ocupa a altura disponível e só a lista de mensagens rola. Um **X** no canto superior direito fecha e volta ao Início (mesmo padrão de Configurações). No mobile, `/conversas` mostra a lista no corpo da página e a conversa abre em tela cheia.

## Início

Caixa de entrada operacional, alinhada às listas do Inventário/Estoque (superfície branca, borda `#e3e3e3`, raio 12 px, sombra leve — mesmo vocabulário de `inventario-lista` e `civil-parecidos`). Saudação só com o nome, no `page-header` padrão. Sem cards de KPI. **Pendências** em destaque: título + badge de total; lista de linhas uniformes (ponto âmbar/vermelho, mensagem, contagem no grupo e seta; críticos no topo; hover `#f7f7f7`). Contagens usam a **soma dos itens**. Em ≥960 px, **Atualizações** e **Mensagens não lidas** lado a lado com a mesma altura; o badge de atualizações usa o **total** da API (não só os 5 itens listados). Atualizações marcam como lidas ao abrir o item. Carregamento com esqueleto; vazio e erro com nova tentativa.

## Relatórios

Quatro relatórios, um por submenu, só com o nome do relatório no título (sem frase explicativa):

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
