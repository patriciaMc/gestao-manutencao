ALTER TABLE "tipo_equipamento" ADD COLUMN "nomes_alternativos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
