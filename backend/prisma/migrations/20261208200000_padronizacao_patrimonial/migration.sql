CREATE TABLE "padronizacao_patrimonial" (
    "unidade_id" TEXT PRIMARY KEY REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "versao" INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE "item_padronizacao_patrimonial" (
    "unidade_id" TEXT NOT NULL REFERENCES "padronizacao_patrimonial"("unidade_id") ON DELETE CASCADE ON UPDATE CASCADE,
    "tipo_equipamento_id" TEXT NOT NULL REFERENCES "tipo_equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "minimo" INTEGER NOT NULL,
    "maximo" INTEGER,
    PRIMARY KEY ("unidade_id", "tipo_equipamento_id"),
    CHECK ("minimo" >= 0 AND ("maximo" IS NULL OR "maximo" >= "minimo"))
);
CREATE INDEX "item_padronizacao_patrimonial_tipo_equipamento_id_idx"
    ON "item_padronizacao_patrimonial" ("tipo_equipamento_id");

INSERT INTO "padronizacao_patrimonial" ("unidade_id")
SELECT "unidade_id" FROM "padrao_pba_unidade";

INSERT INTO "item_padronizacao_patrimonial" ("unidade_id", "tipo_equipamento_id", "minimo")
SELECT "unidade_id", "tipo_equipamento_id", "minimo" FROM "quantitativo_pba";

ALTER TABLE "setor" ADD COLUMN "fora_pba_documento_id" TEXT
    REFERENCES "documento_gestao_unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "setor_fora_pba_documento_id_idx" ON "setor" ("fora_pba_documento_id");
