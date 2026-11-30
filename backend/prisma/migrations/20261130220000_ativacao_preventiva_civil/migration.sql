ALTER TABLE "programacao_manutencao"
  ADD COLUMN "iniciada_em" TIMESTAMP(3),
  ADD COLUMN "chamado_preventiva_id" TEXT,
  ADD CONSTRAINT "programacao_manutencao_chamado_preventiva_id_fkey"
    FOREIGN KEY ("chamado_preventiva_id") REFERENCES "manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "preventiva_civil_ativa_por_unidade"
  ON "programacao_manutencao" ("unidade_id")
  WHERE "tipo" = 'PREVENTIVA' AND "modalidade" = 'CIVIL' AND "iniciada_em" IS NOT NULL AND "concluida_em" IS NULL;
