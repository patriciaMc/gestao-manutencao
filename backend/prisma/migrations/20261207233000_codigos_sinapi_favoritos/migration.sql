CREATE TABLE "codigo_sinapi_favorito" (
    "prestador_id" TEXT NOT NULL,
    "contrato_id" TEXT NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "descricao" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codigo_sinapi_favorito_pkey" PRIMARY KEY ("prestador_id", "contrato_id", "codigo"),
    CONSTRAINT "codigo_sinapi_favorito_prestador_id_fkey" FOREIGN KEY ("prestador_id")
        REFERENCES "prestador_servico"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "codigo_sinapi_favorito_contrato_id_fkey" FOREIGN KEY ("contrato_id")
        REFERENCES "contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "codigo_sinapi_favorito_contrato_id_idx" ON "codigo_sinapi_favorito"("contrato_id");
