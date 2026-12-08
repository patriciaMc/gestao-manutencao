UPDATE "usuario"
SET "permissoes" = array_append("permissoes", 'MANUTENCAO_ESCREVER')
WHERE "perfil" = 'OPERADOR'
  AND ("tipo_conta" IN ('TECNICO', 'TRIAGEM_CIVIL', 'TRIAGEM_EQUIPAMENTOS')
    OR 'MANUTENCAO_TRIAR' = ANY("permissoes"))
  AND NOT ('MANUTENCAO_ESCREVER' = ANY("permissoes"));
