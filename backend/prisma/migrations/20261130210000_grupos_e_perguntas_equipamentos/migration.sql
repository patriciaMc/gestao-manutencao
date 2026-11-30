ALTER TABLE "categoria" ADD COLUMN "perguntas_chamado" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "tipo_equipamento" ADD COLUMN "grupo_chamado" TEXT NOT NULL DEFAULT 'EQUIPAMENTO';

INSERT INTO "pergunta_categoria" ("id", "categoria_id", "texto", "tipo", "opcoes", "obrigatoria")
SELECT gen_random_uuid()::text, "id", 'O vazamento é contínuo?', 'OPCOES', ARRAY['Sim', 'Não'], false
FROM "categoria_civil" AS categoria
WHERE lower(categoria."nome") = 'hidráulica'
  AND NOT EXISTS (
    SELECT 1 FROM "pergunta_categoria" AS pergunta
    WHERE pergunta."categoria_id" = categoria."id" AND lower(pergunta."texto") = 'o vazamento é contínuo?'
  );
