ALTER TABLE "unidade"
  ADD COLUMN "distrito" TEXT,
  ADD COLUMN "predio" TEXT,
  ADD COLUMN "unidade_principal_id" TEXT,
  ADD CONSTRAINT "unidade_unidade_principal_id_fkey"
    FOREIGN KEY ("unidade_principal_id") REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "unidade_vinculo_predio_check" CHECK (
    "unidade_principal_id" IS NULL OR ("unidade_principal_id" <> "id" AND "predio" IS NULL AND "distrito" IS NULL)
  );
CREATE INDEX "unidade_unidade_principal_id_idx" ON "unidade"("unidade_principal_id");

ALTER TABLE "solicitacao"
  ADD COLUMN "processo_sei" TEXT,
  ADD COLUMN "layout_projeto_id" TEXT,
  ADD COLUMN "programacao_layout_id" TEXT,
  ADD COLUMN "motivo_excecao_layout" TEXT,
  ADD CONSTRAINT "solicitacao_layout_projeto_id_fkey"
    FOREIGN KEY ("layout_projeto_id") REFERENCES "registro_layout_projeto"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "solicitacao_programacao_layout_id_fkey"
    FOREIGN KEY ("programacao_layout_id") REFERENCES "programacao_manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "solicitacao_layout_unico_check" CHECK (num_nonnulls("layout_projeto_id", "programacao_layout_id") <= 1);
CREATE INDEX "solicitacao_layout_projeto_id_idx" ON "solicitacao"("layout_projeto_id");
CREATE INDEX "solicitacao_programacao_layout_id_idx" ON "solicitacao"("programacao_layout_id");
