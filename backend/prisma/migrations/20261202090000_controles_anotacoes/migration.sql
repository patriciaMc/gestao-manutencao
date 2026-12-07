ALTER TABLE "anotacao_tecnica"
  ADD COLUMN "desativada" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "destinatarios" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
