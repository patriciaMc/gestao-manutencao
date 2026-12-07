CREATE TABLE "periodo_medicao" (
  "id" TEXT PRIMARY KEY,
  "contrato_id" TEXT NOT NULL REFERENCES "contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "competencia" VARCHAR(7) NOT NULL,
  "ano" INTEGER NOT NULL,
  "numero" INTEGER NOT NULL CHECK ("numero" > 0),
  "inicio" DATE NOT NULL,
  "fechamento" DATE NOT NULL CHECK ("fechamento" >= "inicio")
);

CREATE UNIQUE INDEX "periodo_medicao_contrato_id_competencia_key" ON "periodo_medicao"("contrato_id", "competencia");
CREATE UNIQUE INDEX "periodo_medicao_contrato_id_ano_numero_key" ON "periodo_medicao"("contrato_id", "ano", "numero");
CREATE INDEX "periodo_medicao_contrato_id_inicio_fechamento_idx" ON "periodo_medicao"("contrato_id", "inicio", "fechamento");

ALTER TABLE "medicao_prestador"
  DROP CONSTRAINT "medicao_prestador_prestador_id_numero_key",
  ADD COLUMN "periodo_id" TEXT REFERENCES "periodo_medicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "emissao" INTEGER,
  ADD COLUMN "substitui_medicao_id" TEXT,
  ADD CONSTRAINT "medicao_prestador_emissao_periodo_check" CHECK (
    ("periodo_id" IS NULL AND "emissao" IS NULL)
    OR ("periodo_id" IS NOT NULL AND "emissao" IS NOT NULL AND "emissao" > 0)
  );
CREATE UNIQUE INDEX "medicao_prestador_numero_legado_key" ON "medicao_prestador"("prestador_id", "numero") WHERE "periodo_id" IS NULL;
CREATE INDEX "medicao_prestador_prestador_id_numero_idx" ON "medicao_prestador"("prestador_id", "numero");
CREATE UNIQUE INDEX "medicao_prestador_periodo_id_emissao_key" ON "medicao_prestador"("periodo_id", "emissao");
