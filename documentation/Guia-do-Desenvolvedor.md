# Guia do Desenvolvedor do SGP

Este guia acompanha a branch `integracao-inventario`. Use o [relatório de validação](Relatorio-de-Validacao-2026-12-08.md) para saber quais fluxos passaram e quais ainda precisam de revisão antes da instalação institucional.

## Onde Começar

| Objetivo | Referência |
|---|---|
| Entender o fluxo por perfil | [Requisitos Funcionais](wiki/Requisitos-Funcionais.md) e [Casos de Uso](wiki/Casos-de-Uso.md) |
| Estudar a arquitetura e dados | [Arquitetura](wiki/Arquitetura.md), [Banco de Dados](wiki/Banco-de-Dados.md) e [schema Prisma](../backend/prisma/schema.prisma) |
| Alterar o frontend | [App.tsx](../frontend/src/App.tsx), rotas em `frontend/src/pages` e [Sistema Visual](DESIGN-SYSTEM.md) |
| Alterar API ou regra de negócio | [app.ts](../backend/src/app.ts), `backend/src/modules` e `backend/tests` |
| Ver o histórico das entregas | [Painel da Auditoria](auditoria-sgp.html) e [Entrega de 8 de Dezembro](entrega-2026-12-08.md) |

O fluxo usual é **React → /api pela origem do site → Express → Prisma → PostgreSQL**. Arquivos são lidos por rotas com verificação de acesso. Parte dos anexos fica no PostgreSQL e parte no volume `api-uploads`; acompanhe ambos ao fazer backup.

### Mapa de Responsabilidades

| Área | Onde investigar |
|---|---|
| Usuários e organização | `backend/src/modules/usuarios`, módulos de unidades, perfis de acesso e diretório de setores |
| Patrimônio | Inventário, catálogo, estoque, solicitações e triagem. Categorias e tipos do catálogo definem a nomenclatura aceitada na rede |
| Projetos | Gestão de Informações das Unidades, PBA por setor e acompanhamento de layout. O cadastro de padrão patrimonial tem permissão própria |
| Manutenção | `backend/src/modules/manutencoes`. Civil e Equipamentos são modalidades; prestador e unidade são escopos de acesso |
| Preços, contratos e atas | `backend/src/modules/contratos`, `sinapi`, `orcamentos` e monitoramento contratual |
| Medição e certificação | `medicao-prestador.routes.ts` e `conferencia-medicao.routes.ts`, `MedicaoPrestador.tsx`, `ConferenciaMedicao.tsx` e `GestaoMedicoes.tsx` |

Procure primeiro o módulo que persiste a decisão. A interface oferece controles convenientes, e a API impõe permissões, escopo, validação e transições. Ao mudar uma permissão, confira o catálogo do backend, o equivalente do frontend, os modelos de perfil e as permissões exigidas pelas rotas.

## Reproduzir a Aplicação

1. Obtenha a branch publicada e use a versão Node da [configuração do projeto](../.nvmrc). Instale Docker com Compose para reproduzir API, PostgreSQL e Nginx em conjunto.
2. Copie o [arquivo de ambiente de exemplo](../.env.example) e preencha as variáveis locais. Configure um JWT forte. Para estudo, use banco dedicado, volume local e SMTP desabilitado.
3. Rode `docker compose up -d --build` e confira `docker compose ps`, `docker compose logs api` e `curl -fsS http://localhost:8080/api/health`. Confira a porta configurada antes de testar.
4. A API aplica migrações na inicialização. Em uma instalação institucional, execute o procedimento de **Primeiro acesso da SAP** do [README](../README.md#primeiro-acesso-da-sap) com o e-mail designado. Faça a validação com uma conta por perfil relevante, mantendo as credenciais no ambiente autorizado.
5. Para depurar fora do Docker, rode `npm ci` em `backend` e em `frontend`, gere o Prisma com `npm run prisma:generate` no backend e rode `npm run dev` nas duas pastas. Aponte `DATABASE_URL` explicitamente para o banco local descartável.

### Estudar no Firebase

O site de teste usa Hosting e dados de demonstração no navegador, em armazenamento local e IndexedDB. A conta de demonstração serve para exercitar telas com dados fictícios. A API Express, o banco PostgreSQL e o envio institucional de e-mails são componentes da instalação em servidor. [Demonstração](https://sgp-teste-60487.web.app/)

A montagem do pacote usa [preparar.py](../deploy/firebase/preparar.py) com o build Vite, pasta de recursos da demonstração e identificador do commit. Os arquivos do catálogo fictício, os scripts auxiliares e a referência SINAPI usados pelo empacotador precisam estar disponíveis na pasta de recursos indicada. Confira sua proveniência e registre seus hashes ao preparar o próximo pacote. O [roteiro de empacotamento](../deploy/firebase/README.md) lista o que é necessário.

### Reproduzir a Simulação de Medições

1. Entre no Firebase com o perfil de operação da demonstração. Abra a simulação de [Civil, Frota e Placas](https://sgp-teste-60487.web.app/gestao-medicoes/civil?simulacao=medicoes) ou de [Equipamentos Médicos](https://sgp-teste-60487.web.app/gestao-medicoes/equipamentos?simulacao=medicoes).
2. Selecione um contrato e a competência. Na visão **Por Chamado**, abra o número e consulte **Medição do Serviço**. No cenário de Civil, o contrato `SIM-SINAPI-SC` tem uma emissão substituída em novembro. O item `SIM-FROTA-01` custa R$ 450,00 em outubro e R$ 495,00 após o reajuste em novembro.
3. Use **Copiar Tabela para o SEI** para treinar a colagem em um editor de teste. A visão **Consumo e Recorrência** copia as linhas com quantidades, preços e referências. A aba **Certificação Fiscal** copia uma linha por empenho. **Copiar para Planilha** prepara texto tabulado e **Baixar CSV para o CM** prepara um arquivo para conferência e transcrição.
4. A rota autenticada de demonstração ativa [medicoes-demo.js](../deploy/firebase/medicoes-demo.js) com o parâmetro `simulacao=medicoes`. O adaptador usa IDs próprios e conserva os registros já existentes no armazenamento local. Os exemplos da simulação representam registros já conferidos. Para exercitar a etapa de anexos obrigatórios e aprovação, use o fluxo regular de conferência com um chamado de teste.
5. Para rastrear o fluxo no servidor, consulte a seção de medição no [dicionário do banco](wiki/Banco-de-Dados.md) e as rotas listadas no mapa deste guia. Esta entrega usa o esquema de medição existente. A montagem da tabela HTML ocorre em `GestaoMedicoes.tsx`, com texto tabulado como alternativa de compatibilidade.

## Cadastro e Conferência de uma Medição

1. Cadastre ou confirme a razão social, CNPJ e vínculo da conta do prestador. Crie o contrato, registre o processo e defina a cobertura do serviço e os períodos de medição.
2. Em **Configurar Medição**, defina um regime por contrato. Para itens licitados, importe a planilha oficial em CSV ou registre revisão por código, data, unidade, quantidade contratada, valor e SEI. Para referência anual SINAPI, cadastre a competência catarinense vigente e as regras contratuais de desconto, BDI e composição. A configuração é deliberada por contrato, inclusive quando um mesmo prestador tem mais de um instrumento.
3. Para preço decorrente de pesquisa, confira os três documentos. Depois da aprovação, registre o comunicado já publicado no SEI, o código, a descrição, a unidade e o preço. O registro deixa o preço disponível pelo prazo de 90 dias, conforme o regime do contrato e a data de execução.
4. Abra o chamado dentro da cobertura, registre a OS e sua execução. Associe o PDF assinado, o relatório de execução e a medição emitida ao mesmo chamado. Confira valor e documentos na fiscalização. Registre justificativa para divergências, se houver.
5. Após conferência, preencha o documento fiscal, a referência da certificação e o rateio. Use **Gestão de Medição** para filtrar o período e exportar ou copiar a tabela. Separe as medições parciais e os chamados a conciliar antes de transcrever os dados ao CM. Use a visão por competência para examinar consumo e recorrência com os responsáveis pelas preventivas.

## Validação Antes de Publicar Mudanças

- Rode `npm run lint`, `npm run build`, `npm run test:coverage` e `npm audit --omit=dev` em cada pacote.
- Rode as suítes `backend/tests/*db.test.ts` com `TEST_DATABASE_URL` e `DATABASE_URL` apontando para um banco PostgreSQL descartável com nome iniciado por `sgp_regressao_`. Aplique as migrações com `npm run prisma:migrate`. Para isolar as suítes, crie uma base modelo já migrada e clone-a por arquivo de teste. Use `npm test -- --runTestsByPath tests/<arquivo>.db.test.ts`.
- Refaça os fluxos com dados fictícios em desktop e celular. Para medição, inclua cálculo, reemissão, divergência, valores aprovados, rateio e download. Para Patrimônio e Projetos, inclua acessos de leitura e escrita dos dois setores, um cadastro legado e relatórios de excedente.
- Confira a revisão e os arquivos de ambiente no destino. Em homologação com dados reais, confirme a aprovação do responsável de cada setor, a política de acesso da rede, a identidade, o SMTP e o formato do CM.

## Backup e Implantação Institucional

Combine a janela de manutenção e retenção com a equipe de infraestrutura. Faça backup consistente do PostgreSQL e do volume de anexos na mesma janela. Exemplo para instalações Compose com conta de manutenção:

```bash
umask 077
docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > sgp-banco.dump
docker compose exec -T api tar -C /app -czf - uploads > sgp-anexos.tar.gz
pg_restore --list sgp-banco.dump
tar -tzf sgp-anexos.tar.gz
```

Teste a restauração em uma instalação separada. Revalide os vínculos, PDFs e valores aprovados. Em produção, aplique apenas as migrações versionadas após guardar os artefatos e validar a compatibilidade. Retornar a uma imagem anterior não reverte o esquema. Em caso de falha de migração, trate o histórico do Prisma e restaure de acordo com o procedimento de recuperação aprovado.

Registre cada entrega com commit, migrações, evidências, resultados de testes, responsável e data. Mantenha documentos fiscais, dados pessoais, uploads e credenciais no ambiente autorizado.
