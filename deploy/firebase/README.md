# Demonstração no Firebase Hosting

O site de teste `sgp-teste-60487.web.app` usa o frontend compilado a partir de `frontend/` e uma API fictícia executada no navegador. O pacote de Hosting usa os recursos de demonstração de `previa-sgp/dist`. O HTML deve carregar `patrimonio-demo.js` antes de `demonstracao.js`. Os dados criados são persistidos no navegador.

O código Express e as migrações PostgreSQL são entregues no mesmo repositório. Para uso com dados reais, as permissões, a persistência e os envios de e-mail dependem da API e da infraestrutura configuradas no ambiente.

A prévia oferece as contas fictícias `galpao-ciad@exemplo.org` e `galpao-guanabara@exemplo.org`, com a senha da demonstração. Cada conta opera seu estoque. As alterações feitas na prévia são salvas apenas no navegador.

O [roteiro da demonstração](https://sgp-teste-60487.web.app/atualizacoes.html#roteiro-simulacoes) indica os perfis, os chamados e as etapas para praticar. Os prestadores setoriais recebem chamados de medição em seus próprios contratos fictícios. O caso de revisão de filtros começa com a OS pendente de anexo. O PDF de exemplo é identificado como fictício.

Os novos chamados são acrescentados uma única vez pelo identificador. As peças iniciais são acrescentadas pelo código, preservando as peças e os preços salvos pelo usuário no navegador. Use uma janela privativa para repetir um cenário com os dados iniciais.
