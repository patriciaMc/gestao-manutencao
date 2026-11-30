ALTER TABLE "unidade" ADD COLUMN "dados_gestao" JSONB;

CREATE TABLE "documento_gestao_unidade" (
  "id" TEXT PRIMARY KEY,
  "unidade_id" TEXT NOT NULL REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "tipo" TEXT NOT NULL,
  "titulo" TEXT NOT NULL,
  "referencia" TEXT,
  "data" DATE NOT NULL,
  "formato" TEXT NOT NULL,
  "arquivo" BYTEA NOT NULL,
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "documento_gestao_unidade_unidade_id_data_idx" ON "documento_gestao_unidade" ("unidade_id", "data");
