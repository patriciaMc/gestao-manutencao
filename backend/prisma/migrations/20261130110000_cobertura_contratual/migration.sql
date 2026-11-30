ALTER TABLE "contrato_item"
  ADD COLUMN "tipo_equipamento_id" TEXT,
  ADD COLUMN "preventiva" BOOLEAN,
  ADD COLUMN "corretiva" BOOLEAN,
  ADD COLUMN "fornece_materiais" BOOLEAN;

ALTER TABLE "contrato_item" ADD CONSTRAINT "contrato_item_tipo_equipamento_id_fkey"
  FOREIGN KEY ("tipo_equipamento_id") REFERENCES "tipo_equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "contrato_item_tipo_equipamento_id_idx" ON "contrato_item"("tipo_equipamento_id");
DROP INDEX "contrato_item_contrato_id_servico_id_key";
CREATE UNIQUE INDEX "contrato_item_cobertura_key" ON "contrato_item"
  ("contrato_id", "servico_id", (COALESCE("categoria_civil_id", '')), (COALESCE("categoria_equipamento_id", '')), (COALESCE("tipo_equipamento_id", '')));
