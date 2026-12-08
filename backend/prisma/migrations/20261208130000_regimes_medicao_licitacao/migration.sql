ALTER TYPE "OrigemTabelaPreco" ADD VALUE 'LICITACAO';

CREATE TYPE "RegimeMedicao" AS ENUM ('ATUAL', 'SINAPI_SC_ANUAL', 'ITENS_LICITADOS', 'ORCAMENTOS');

ALTER TABLE "contrato" ADD COLUMN "regime_medicao" "RegimeMedicao" NOT NULL DEFAULT 'ATUAL';
ALTER TABLE "tabela_preco_contrato" ADD COLUMN "referencia_sei" TEXT;
ALTER TABLE "item_sinapi" ADD COLUMN "quantidade_contratada" DECIMAL(14, 3);
CREATE TABLE "certificacao_medicao" (
  "manutencao_id" TEXT PRIMARY KEY,
  "dados" JSONB NOT NULL,
  CONSTRAINT "certificacao_medicao_manutencao_id_fkey"
    FOREIGN KEY ("manutencao_id") REFERENCES "manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
