ALTER TABLE "contrato_item" ADD COLUMN "somente_cobertura" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "item_sinapi" ADD COLUMN "categoria_civil_id" TEXT;
ALTER TABLE "item_sinapi" ADD CONSTRAINT "item_sinapi_categoria_civil_id_fkey"
  FOREIGN KEY ("categoria_civil_id") REFERENCES "categoria_civil"("id") ON DELETE SET NULL ON UPDATE CASCADE;
