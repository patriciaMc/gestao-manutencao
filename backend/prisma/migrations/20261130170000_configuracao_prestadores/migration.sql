ALTER TABLE "prestador_servico"
  ADD COLUMN "categorias_civis_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "categorias_equipamentos_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "manutencao_predial" BOOLEAN;

ALTER TABLE "contrato" ADD COLUMN "escopo_servicos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
