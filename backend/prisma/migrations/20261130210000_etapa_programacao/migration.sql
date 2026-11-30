ALTER TABLE "programacao_manutencao" ADD COLUMN "etapa" INTEGER CHECK ("etapa" BETWEEN 1 AND 4);
