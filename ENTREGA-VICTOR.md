# SGP · Entrega para homologação de 9 de dezembro de 2026

**Revisão SGPM para homologação.** Abra o [guia final para Victor e TI](HOMOLOGACAO-FINAL-SGPM.md) para a versão testada, os manuais atualizados e o pacote de código desta entrega.

Victor e equipe de TI, a demonstração está disponível para os testes de Patrimônio, Manutenção Civil e Manutenção de Equipamentos. O cadastro público usa exemplos fictícios. A implantação na intranet e as concessões administrativas dependem da equipe municipal.

| Para começar | Onde abrir |
| --- | --- |
| Navegar no sistema com uma conta de teste | [Demonstração do SGP](https://sgp-teste-60487.web.app/) |
| Encontrar uma função pelo nome da tela | [Manual do Usuário · 151 telas e etapas, com sumário clicável](https://sgp-teste-60487.web.app/manuais/Manual-do-Usuario.pdf) |
| Entender a implementação e os testes | [Manual do Desenvolvedor · 10 telas comentadas](https://sgp-teste-60487.web.app/manuais/Manual-do-Desenvolvedor.pdf) |
| Ler um QR no celular e chegar ao registro correto | [OS Civil de teste com foto e QR](https://sgp-teste-60487.web.app/manuais/OS-Civil-Demonstracao.pdf) |

## O que conferir por área

| Pedido | Como conferir | O que falta para o aceite |
| --- | --- | --- |
| Layout do Victor, Início e perfis | Abra o Início com contas de unidade, gestão e técnico. Confira pendências, mensagens, atualizações e atalhos. Troque o tema no menu da conta. Confira Patrimônio, CAME e Galpão na lateral. | Validar com a equipe a legibilidade, os atalhos por função e os formulários usados no dia a dia. |
| Central de Comunicação | Entre pelo rodapé da lateral. Compare os canais de unidades, prestadores, setores e conversas privadas. O sino do cabeçalho mostra atualizações. | Medir o tempo de entrega entre duas sessões da intranet e testar os e-mails de chamado, orçamento e medição pelo serviço institucional. |
| Chamados e atendimento integrado | Acompanhe a etapa, a unidade, o local, o equipamento e o prestador. Teste instalação, reaproveitamento da infraestrutura e o encaminhamento ao Patrimônio quando o reparo supera 50% do valor de referência. | Conferir a sequência com os responsáveis reais e validar separadamente o pedido de copiar dados para outro prestador. |
| OS e aceite da unidade | Leia o QR da OS de teste com uma conta de unidade. Na Civil, confira o relatório. Em Equipamentos, confira os itens utilizados. Teste também a contestação e a exigência do documento assinado. | Reemitir OS antigas que tenham endereço local e repetir o fluxo no celular conectado à rede autorizada. |
| Orçamentos, contratos e medição | Comece pelo prestador e filtre contrato e competência. O roteiro de orçamento não exige um novo prazo de envio. Na Civil, em Orçamentos e Medição, abra Medições SINAPI. Compare itens, quantidades, chamados, subtotais por unidade e a tabela para o CM. | Fiscal e financeiro devem reconciliar uma competência até a etapa de pagamento. Validar a matriz dos perfis internos autorizados. Unidade, Prestador e Triagem ficam fora da consulta SINAPI. |
| Cronogramas e logística | Confira a geração em lote, preventivas e alterações de layout. Em Patrimônio, confira entregas, coletas, leilões e conferências semestrais. | Testar em cada modalidade um chamado por unidade e o alerta recebido. Confirmar a consulta de todos os cronogramas a partir da conta Unidade. |
| Unidades, catálogo, planta e acessibilidade | Confira nomes padronizados, itens por ambiente e a edição autorizada dos setores da planta aprovada. Abra a ficha de acessibilidade e o mapa. | A equipe local precisa conferir a planta, a vistoria e os endereços. O lote territorial interno tem 81 cadastros, 74 com coordenadas e sete aguardando localização. |
| Gerência, qualidade e indicadores | Em Acessos Rápidos, use Power BI e Dashboards. Selecione área, unidade e período. Confira o chamado, o custo e o valor aprovado. Consulte as metas mensais e os casos PDCA/Ringi. | Validar com as gerências a fórmula mensal de avaliação dos prestadores. Conciliar os totais com os contratos. A publicação dos relatórios externos depende do Power BI institucional. |
| Acessos e integrações | Na homologação, testar pré-configuração pelo U, primeiro acesso, pedidos adicionais, aprovação, importação de planilha e auditoria. Há um importador CSV do GLPI e consulta de leitura ao e-Pública. | A TI configura o provedor de identidade e as origens autorizadas. Conferir o acesso dos administradores designados e fazer uma carga piloto do GLPI antes da migração. |
| Documentação, banco e continuidade | O pacote de entrega inclui 13 pastas, o código com histórico Git, os manuais, a comparação com a base do Victor, os modelos e o roteiro de implantação. | Ensaiar atualização e restauração em cópia, inclusive dos anexos. Registrar os responsáveis por acesso, implantação e manutenção após a transferência. |

## Resultado e decisão

A rodada de navegador conferiu **22 contas fictícias** e **12 telas em três larguras**. Os 36 cenários de largura passaram sem rolagem horizontal da página. A revisão dos PDFs conferiu os destinos do sumário e as imagens das páginas. O fluxo Civil tem evidência de abertura com foto, triagem, isolamento de prestadores, orçamento, OS, aceite da unidade, medição e certificação.

A suíte completa da interface passou nos **462 testes de 62 arquivos**, com zero falhas e zero testes ignorados. A API passou nos **850 testes de 72 suítes**, com migrações aplicadas em PostgreSQL descartável. As duas compilações passaram. O lint registrou nove advertências na interface e 14 na API, sem erros.

A tela do chamado identifica o serviço contratado. Na consulta do prestador, o contrato mostra o saldo por item. Ao registrar a execução de Equipamentos, o formulário exige a descrição das peças ou a indicação de que o reparo dispensou peças. Na trajetória, o chamado atual é identificado como etapa atual e os chamados anteriores acessíveis mantêm o link.

Victor e a TI devem validar o login institucional, os acessos por perfil, o e-mail e os alertas entre sessões na intranet, além da restauração do banco e dos anexos. Unidade, prestador e fiscalização devem repetir o ciclo Civil e Equipamentos com OS assinada e aceite, conciliando uma competência até o pagamento. O endereço HTTPS usado pelos QR precisa funcionar no celular da unidade.

## Onde está o código desta entrega

Este guia é o ponto de entrada público. A candidata completa é entregue à TI no arquivo **SGP_Entrega_Final_Pre_Homologacao.zip**. Na pasta extraída, comece por **LEIA-ME.md**. A pasta **03_IMPLANTACAO_INTRAnET** contém **REVISOES.txt**, o repositório **sgp-historico.bundle**, **Comparacao-com-Victor.md** e **CONFIGURACAO_PENDENTE_TI.md**. Confira a revisão indicada no pacote antes da instalação.

A planilha de acessos e o cadastro territorial de unidades reais seguem por canal institucional restrito.
