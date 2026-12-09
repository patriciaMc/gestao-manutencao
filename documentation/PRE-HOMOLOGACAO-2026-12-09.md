# Entrega candidata à homologação — 09/12/2026

Base: integracao-inventario, commit aba6dd22f8b6ac81897da5dfd30ea544972b1ce5. Não publicar em produção a partir desta branch sem aceite.

## Gerência > Power BI e Dashboards
O menu usa as mesmas áreas autorizadas pelo Modo Executivo. Cada área dá acesso ao painel nativo e, opcionalmente, ao relatório institucional autenticado. Configure VITE_POWERBI_PATRIMONIO_URL, VITE_POWERBI_CIVIL_URL e VITE_POWERBI_EQUIPAMENTOS_URL no .env de homologação e reconstrua o frontend (docker compose up -d --build web). São apenas URLs de relatórios de workspace (https://app.powerbi.com/groups/{guid}/reports/{guid}); não usar Publicar na Web, tokens ou segredos. O navegador não recebe credenciais de serviço. A TI precisa criar/publicar o conjunto de dados e relatórios, configurar licenças e acesso por área no Power BI e validar atualização, exportação e isolamento. Sem configuração, o painel nativo e exportação CSV/PDF permanecem disponíveis. Não é uma integração de dados automatizada nem um relatório PBIX pronto. Não expor fotos, contatos pessoais ou dados de usuários nos datasets. Para a primeira homologação, usar o CSV do painel autorizado; conciliar números e competências. Para atualização automática, avaliar fonte de leitura restrita e gateway institucional.

## Fluxos preservados
- Civil: abertura com fotos, triagem, avaliação/vistoria quando necessária, OS frente e verso com fotos e QR, execução, documentos e medição. QR exige login e autorização; leitura não é aceite ou assinatura digital.
- Equipamentos: chamado vinculado ao bem, fluxo e orçamento conforme o contrato, execução, documentação e conferência.
- Pesquisa de preços: três PDFs independentes no comparativo civil conforme a regra operacional, dados dos fornecedores, análise fiscal e parecer; aprovação da pesquisa não equivale a pagamento ou liberação de execução. Publicação registrada no SEI, vigência de 90 dias conforme regra do sistema, item de preço vinculado quando aplicável.
- Gestão de medição: fonte de preços e vigência, itens e quantidades, OS assinada, relatório, emissão versionada, conferência, certificação fiscal, empenhos e exportação. CM ainda exige validação de layout institucional.
- Gestão de unidades, PBA, SCI, cronogramas, patrimônio, estoque, solicitações, atas, contratos, conversas, relatórios, SLA e PDCA: manter os fluxos existentes. Consulte wiki/Requisitos-Funcionais.md e Guia-do-Desenvolvedor.md.

## Gate obrigatório
O relatório de 08/12 registra 315 testes de frontend aprovados e 92 falhas, 750 testes de backend e 56 de integração aprovados. São resultados anteriores, não desta branch. Executar as suítes completas, build, lint, validação de permissões (inclusive links diretos, anexos e documentos), QR, PDFs multipágina, medições, cotações, acessibilidade e layout desktop/móvel. Registrar causa e correção de cada falha; não remover testes para obter aprovação. Homologar com banco separado, dados fictícios/autorizados, HTTPS, backup e restauração dos dados e uploads, configuração SMTP e rede, logs, conta SAP inicial, autorização dos prestadores e ambiente segregado. TI, SAP, manutenção, patrimônio e fiscalização devem aprovar suas áreas. Manter pendências de segurança e integridade como bloqueadoras. Não publicar no Firebase/intranet nem mesclar main antes da validação e aceite.

## Comandos
```bash
git checkout pre-homologacao
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run prisma:generate
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix backend run test:coverage
npm --prefix frontend run test:coverage
npm --prefix backend run build
npm --prefix frontend run build
docker compose config
docker compose up -d --build
```
Executar Docker somente em ambiente isolado, com .env próprio e banco de homologação; consultar guia para integração PostgreSQL e instalação SAP. Nenhuma execução ou aceite desta branch foi comprovado nesta entrega.
