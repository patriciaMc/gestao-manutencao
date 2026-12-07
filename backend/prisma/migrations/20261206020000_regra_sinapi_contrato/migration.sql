ALTER TABLE "contrato" ADD COLUMN "regra_sinapi" TEXT NOT NULL DEFAULT 'CONFORME_CONTRATO', ADD COLUMN "orientacao_sinapi" TEXT;
ALTER TABLE "contrato" ADD CONSTRAINT "contrato_regra_sinapi_check" CHECK ("regra_sinapi" IN ('CONFORME_CONTRATO','COMPOSICOES','ITENS_SEPARADOS'));
