ALTER TABLE "equipamento" ADD COLUMN "setor_id" TEXT, ADD COLUMN "nomenclatura_epublica" TEXT;
CREATE INDEX "equipamento_setor_id_idx" ON "equipamento"("setor_id");
ALTER TABLE "equipamento" ADD CONSTRAINT "equipamento_setor_id_fkey"
FOREIGN KEY ("setor_id") REFERENCES "setor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
