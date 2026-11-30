ALTER TABLE "servico_contrato" ADD COLUMN "escopo" TEXT NOT NULL DEFAULT 'CATALOGO';
DROP INDEX "servico_contrato_nome_key";
CREATE UNIQUE INDEX "servico_contrato_nome_escopo_key" ON "servico_contrato"("nome", "escopo");

ALTER TABLE "contrato_item"
  ADD COLUMN "categoria_manual" TEXT,
  ADD COLUMN "tipo_equipamento_manual" TEXT;
