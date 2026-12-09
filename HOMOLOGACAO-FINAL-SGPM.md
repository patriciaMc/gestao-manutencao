# SGPM — Entrega para homologação com Victor e TI

**9 de dezembro de 2026 · Revisão candidata `a253275f9493f2cb0c49014801c8403a0d831d2b`**

Victor, a equipe já pode testar o Sistema de Gestão de Patrimônio e Manutenção no navegador. O objetivo desta etapa é confirmar o acesso institucional e acompanhar um chamado de cada área até o aceite na rede da Prefeitura. O menu do usuário inclui **Sobre o SGPM**, com o reconhecimento a Victor Moy da Cruz, fundador e criador do projeto original SGP.

## Abrir o sistema e os manuais

| Material | Acesso |
| --- | --- |
| Sistema de demonstração | [Entrar no SGPM](https://sgp-teste-60487.web.app/). Use o acesso indicado em **Demonstração · dados fictícios**. |
| Manual do usuário | [PDF com 152 telas e etapas ilustradas, em 157 páginas](https://sgp-teste-60487.web.app/manuais/Manual-do-Usuario.pdf) |
| Manual do desenvolvedor | [PDF com 10 seções ilustradas, em 12 páginas](https://sgp-teste-60487.web.app/manuais/Manual-do-Desenvolvedor.pdf) |
| Ordem de Serviço Civil | [PDF com foto e QR para testar a conferência como unidade](https://sgp-teste-60487.web.app/manuais/OS-Civil-Demonstracao.pdf) |

A demonstração simula a API no navegador e usa dados fictícios. As operações entre sessões, os serviços externos e o acesso por rede municipal precisam de teste na instalação institucional.

## O que foi validado na candidata

| Verificação | Resultado observado |
| --- | --- |
| API e banco | 850 de 850 testes aprovados em 72 suítes, com migrações aplicadas em PostgreSQL descartável. Cobertura de linhas de 90%. |
| Interface | 462 de 462 testes aprovados em 62 arquivos. Cobertura de linhas de 66,69%. Os dois builds passaram. |
| Análise estática e dependências | Lint com zero erros, 14 advertências na API e nove na interface. O npm informou zero vulnerabilidades conhecidas nas dependências de produção na consulta desta rodada. |
| Perfis e navegação | 22 contas de teste verificadas. A visibilidade e o acesso à consulta SINAPI corresponderam ao perfil. Foram abertas 12 telas em 390, 900 e 1.440 pixels, totalizando 36 verificações de largura sem rolagem horizontal da página. |
| Civil | Abertura com foto, triagem, consulta restrita ao prestador vinculado, três propostas, OS com QR, anexo da OS assinada de exemplo, relatório preenchido, aceite expresso da unidade e medição de **R$ 30,00**. A conferência fiscal e as exportações em PDF e CSV foram exercitadas. |
| Aceite no celular | Em navegador móvel simulado, a unidade confirmou o relatório da Civil e a relação de itens em Equipamentos. No fluxo Civil, o pedido de aceite vazio foi recusado. A aprovação registrada na tela levou o chamado à etapa de medição. |
| Mapa territorial interno | Em Patrimônio, Civil e Equipamentos, o navegador encontrou 81 unidades e 81 marcadores por mapa. Foram conferidas a pesquisa por nome e endereço e a abertura do detalhe. Os chamados e bens de exemplo são fictícios. |
| Documentos | Os destinos dos sumários e as imagens dos dois manuais foram verificados. A leitura do QR da OS identificou o chamado e a conferência correspondentes. |

## Instalar a mesma revisão na homologação

Patrícia tem o arquivo **SGPM-Entrega-Victor-a253275.zip** para encaminhamento pelo canal institucional. Ele contém o histórico Git, este guia e os resultados dos ensaios. O cadastro territorial real e a planilha institucional de acessos têm distribuição separada.

Extraia o ZIP em uma pasta de trabalho. Confira os arquivos e abra uma cópia nova da candidata.

```bash
sha256sum -c SHA256SUMS.txt
git clone -b homologacao-institucional-e-aceite SGPM.bundle sgpm-homologacao
git -C sgpm-homologacao rev-parse HEAD
```

O último comando deve mostrar o identificador da revisão no topo desta página. Na cópia extraída, abra `CONFIGURACAO_PENDENTE_TI.md` para configurar o ambiente. A comparação com a base original está em `documentation/entrega-victor/Comparacao-com-Victor.md`.

## Aceite na rede da Prefeitura

1. **TI e administração de usuários.** Configurar HTTPS, proxy e Keycloak/OIDC. Testar primeiro acesso com U, concessão e retirada de permissões, saída da sessão e acesso administrativo de Patrícia com autorização registrada.
2. **Manutenção, unidade e prestador.** Abrir um chamado Civil e outro de Equipamentos. Anexar a OS assinada, conferir o relatório ou os itens e registrar o aceite ou a contestação. Ler o QR em celular físico na rede autorizada e testar a localização quando solicitada.
3. **TI e gestores.** Conferir alertas em duas sessões independentes, o recebimento dos e-mails essenciais, a consulta autorizada ao e-Pública e a atualização dos indicadores no ambiente institucional.
4. **Fiscalização e financeiro.** Conciliar uma competência de medição do prestador até o pagamento, comparando documentos, itens, quantidades e valores.
5. **TI.** Restaurar o banco e os anexos em homologação, verificar os arquivos recuperados e registrar a revisão instalada, os responsáveis pelo aceite e o procedimento de retorno.

**Resultado desta rodada:** 1.312 testes automatizados aprovados e candidata pronta para homologação assistida. A liberação de produção depende do aceite dos responsáveis na intranet.
