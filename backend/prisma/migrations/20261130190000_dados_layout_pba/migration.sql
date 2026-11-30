ALTER TABLE "programacao_manutencao"
  ADD COLUMN "setores_layout" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "servicos_layout" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "processo_sei" TEXT,
  ADD COLUMN "pba_formato" TEXT,
  ADD COLUMN "pba_arquivo" BYTEA;
