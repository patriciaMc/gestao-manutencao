INSERT INTO "categoria_civil" ("id", "nome", "ordem")
SELECT gen_random_uuid()::text, 'Confecção de Placas', COALESCE(MAX("ordem"), 0) + 1
FROM "categoria_civil"
ON CONFLICT ("nome") DO NOTHING;
