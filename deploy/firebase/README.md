# Demonstração no Firebase Hosting

O site de teste `sgp-teste-60487.web.app` usa o frontend compilado a partir de `frontend/` e uma API fictícia executada no navegador. O pacote de Hosting usa os recursos de demonstração de `previa-sgp/dist`. O HTML deve carregar `patrimonio-demo.js` antes de `demonstracao.js`. Os dados criados são persistidos no navegador.

O código Express e as migrações PostgreSQL são entregues no mesmo repositório. Para uso com dados reais, as permissões, a persistência e os envios de e-mail dependem da API e da infraestrutura configuradas no ambiente.

A prévia oferece as contas fictícias `galpao-ciad@exemplo.org` e `galpao-guanabara@exemplo.org`, com a senha da demonstração. Cada conta opera seu estoque. As alterações feitas na prévia são salvas apenas no navegador.
