ALTER TABLE "tipo_equipamento"
  ADD COLUMN "requer_hidraulica" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "requer_eletrica" BOOLEAN NOT NULL DEFAULT false;
