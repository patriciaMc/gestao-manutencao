CREATE TABLE "pesquisa_orcamento" (
 "id" TEXT NOT NULL, "manutencao_id" TEXT NOT NULL, "prestador_id" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'EM_ANALISE', "dados" JSONB NOT NULL, "arquivos" JSONB NOT NULL,
 "enviado_por" TEXT NOT NULL, "enviado_por_id" TEXT NOT NULL, "enviado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "decisao" JSONB,
 CONSTRAINT "pesquisa_orcamento_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "pesquisa_orcamento_manutencao_id_fkey" FOREIGN KEY ("manutencao_id") REFERENCES "manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "pesquisa_orcamento_status_check" CHECK ("status" IN ('EM_ANALISE','APROVADO','DEVOLVIDO'))
);
CREATE INDEX "pesquisa_orcamento_prestador_id_status_idx" ON "pesquisa_orcamento"("prestador_id","status");
CREATE INDEX "pesquisa_orcamento_manutencao_id_idx" ON "pesquisa_orcamento"("manutencao_id");
