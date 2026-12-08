ALTER TABLE "pesquisa_orcamento" ADD COLUMN "tabela_publicada_id" TEXT;

CREATE UNIQUE INDEX "pesquisa_orcamento_tabela_publicada_id_key"
  ON "pesquisa_orcamento" ("tabela_publicada_id");

ALTER TABLE "pesquisa_orcamento" ADD CONSTRAINT "pesquisa_orcamento_tabela_publicada_id_fkey"
  FOREIGN KEY ("tabela_publicada_id") REFERENCES "tabela_preco_contrato"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
