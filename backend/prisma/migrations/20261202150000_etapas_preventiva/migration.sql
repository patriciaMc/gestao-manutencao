ALTER TABLE "programacao_manutencao"
  ADD COLUMN "prestadores_previstos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "programacao_origem_id" TEXT,
  ADD CONSTRAINT "programacao_manutencao_programacao_origem_id_fkey"
    FOREIGN KEY ("programacao_origem_id") REFERENCES "programacao_manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "programacao_manutencao_programacao_origem_id_etapa_key"
  ON "programacao_manutencao"("programacao_origem_id", "etapa");
