CREATE TYPE "AmbienteUsoPatrimonial" AS ENUM ('REDE_FRIO', 'EMERGENCIA', 'CONSULTORIO', 'FARMACIA', 'ADMINISTRATIVO');
CREATE TYPE "ImpactoPatrimonial" AS ENUM ('PARALISA', 'REDUZ', 'SEM_IMPACTO');
CREATE TYPE "FinalidadePatrimonial" AS ENUM ('INAUGURACAO', 'REFORMA');

ALTER TABLE "solicitacao"
  ADD COLUMN "ambiente_uso" "AmbienteUsoPatrimonial",
  ADD COLUMN "impacto_atendimento" "ImpactoPatrimonial",
  ADD COLUMN "finalidade_patrimonial" "FinalidadePatrimonial",
  ADD COLUMN "prioridade_triagem" INTEGER,
  ADD COLUMN "documento_exigencia_url" TEXT;
