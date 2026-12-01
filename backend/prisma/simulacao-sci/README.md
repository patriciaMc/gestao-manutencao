# Simulação SCI — exclusivamente fictícia

66 unidades, 70 edificações, 350 registros de documentos e 1.400 registros de sistemas. Todos os nomes, identificadores, datas, situações e quantitativos foram gerados artificialmente; não constituem registros oficiais. E-mails usam example.invalid. Não use para decisões de segurança nem em produção.

Na raiz do repositório, execute `bash scripts/simular-sci-local.sh` exclusivamente no ambiente Docker de testes sgp-teste. O script reconstrói os serviços, aguarda sua inicialização e executa a carga no banco local. A carga usa a mesma função de validação do importador, uma transação e auditoria; não remove cadastros, não modifica usuários e não sobrescreve unidades fictícias já existentes. Não há execução automática em deploy.

Para testar a interface de importação manual, os três CSVs também estão disponíveis nesta pasta. É necessário cadastrar as unidades antes de importar; após a carga, utilize os CSVs para testar a prévia sem gravar ou atualizar explicitamente. Não há arquivos de upload de documentos.
