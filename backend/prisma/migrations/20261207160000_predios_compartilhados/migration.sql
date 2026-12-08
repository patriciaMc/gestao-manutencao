CREATE TABLE "predio_compartilhado" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "distrito" TEXT,
    "endereco" TEXT,
    CONSTRAINT "predio_compartilhado_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "unidade" ADD COLUMN "predio_compartilhado_id" TEXT;

-- Preserve cada agrupamento, inclusive quando dois prédios têm o mesmo nome.
INSERT INTO "predio_compartilhado" ("id", "nome", "distrito", "endereco")
SELECT principal."id", principal."predio", principal."distrito", principal."endereco"
FROM "unidade" AS principal
WHERE NULLIF(BTRIM(principal."predio"), '') IS NOT NULL
  AND EXISTS (
      SELECT 1 FROM "unidade" AS filha WHERE filha."unidade_principal_id" = principal."id"
  );

UPDATE "unidade" AS unidade
SET "predio_compartilhado_id" = predio."id"
FROM "predio_compartilhado" AS predio
WHERE predio."id" = COALESCE(unidade."unidade_principal_id", unidade."id");

CREATE INDEX "unidade_predio_compartilhado_id_idx" ON "unidade"("predio_compartilhado_id");

ALTER TABLE "unidade" ADD CONSTRAINT "unidade_predio_compartilhado_id_fkey"
    FOREIGN KEY ("predio_compartilhado_id") REFERENCES "predio_compartilhado"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
