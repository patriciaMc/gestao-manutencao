INSERT INTO "unidade" ("id", "nome", "tipo")
SELECT gen_random_uuid()::text, novo."nome", 'GALPAO'::"TipoUnidade"
FROM (VALUES ('Galpão CIAD/Branet'), ('Galpão Guanabara')) AS novo("nome")
WHERE NOT EXISTS (
  SELECT 1 FROM "unidade" AS existente
  WHERE lower(trim(existente."nome")) = lower(novo."nome")
)
ON CONFLICT ("nome") DO NOTHING;
