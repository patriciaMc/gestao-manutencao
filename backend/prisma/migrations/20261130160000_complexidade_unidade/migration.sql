CREATE TYPE "ComplexidadeUnidade" AS ENUM ('BAIXA', 'MEDIA', 'ALTA', 'APOIO');
ALTER TABLE "unidade" ADD COLUMN "complexidade" "ComplexidadeUnidade";
