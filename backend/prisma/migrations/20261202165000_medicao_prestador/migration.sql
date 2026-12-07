ALTER TABLE "prestador_servico"
  ADD COLUMN "responsavel_medicao" TEXT,
  ADD COLUMN "crea_medicao" TEXT,
  ADD COLUMN "logo_medicao" TEXT;

CREATE TABLE "medicao_prestador" (
  "id" TEXT PRIMARY KEY,
  "prestador_id" TEXT NOT NULL REFERENCES "prestador_servico"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "numero" TEXT NOT NULL,
  "emitida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "documento" JSONB NOT NULL,
  UNIQUE ("prestador_id", "numero")
);

CREATE TABLE "medicao_prestador_chamado" (
  "manutencao_id" TEXT PRIMARY KEY REFERENCES "manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "medicao_id" TEXT NOT NULL REFERENCES "medicao_prestador"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "medicao_prestador_chamado_medicao_id_idx" ON "medicao_prestador_chamado"("medicao_id");
ALTER TABLE "medicao_prestador" ADD COLUMN "pdf_assinado" BYTEA;
