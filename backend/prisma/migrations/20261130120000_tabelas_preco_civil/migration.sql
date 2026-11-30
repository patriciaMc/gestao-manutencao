CREATE TYPE "OrigemTabelaPreco" AS ENUM ('SINAPI', 'ORCAMENTO');

CREATE TABLE "tabela_preco_contrato" (
  "id" TEXT NOT NULL,
  "contrato_id" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "origem" "OrigemTabelaPreco" NOT NULL,
  "data_base" DATE NOT NULL,
  "valida_ate" DATE NOT NULL,
  "desconto_percentual" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "bdi_percentual" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tabela_preco_contrato_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tabela_preco_contrato_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "tabela_preco_contrato_contrato_id_idx" ON "tabela_preco_contrato"("contrato_id");
CREATE UNIQUE INDEX "tabela_preco_contrato_contrato_id_origem_nome_data_base_key" ON "tabela_preco_contrato"("contrato_id", "origem", "nome", "data_base");

ALTER TABLE "item_sinapi" ADD COLUMN "tabela_preco_id" TEXT;
ALTER TABLE "item_sinapi" ADD CONSTRAINT "item_sinapi_tabela_preco_id_fkey"
  FOREIGN KEY ("tabela_preco_id") REFERENCES "tabela_preco_contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP INDEX "item_sinapi_codigo_key";
CREATE UNIQUE INDEX "item_sinapi_codigo_legado_key" ON "item_sinapi"("codigo") WHERE "tabela_preco_id" IS NULL;
CREATE UNIQUE INDEX "item_sinapi_tabela_preco_id_codigo_key" ON "item_sinapi"("tabela_preco_id", "codigo");

ALTER TABLE "linha_relatorio_manutencao"
  ADD COLUMN "origem_preco" "OrigemTabelaPreco",
  ADD COLUMN "bdi_percentual" DECIMAL(5,2);
