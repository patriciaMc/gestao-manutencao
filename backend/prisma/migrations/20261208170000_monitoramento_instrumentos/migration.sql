CREATE TABLE "monitoramento_instrumento" (
    "id" TEXT NOT NULL,
    "contrato_id" TEXT,
    "ata_id" TEXT,
    "versao" INTEGER NOT NULL CHECK ("versao" > 0),
    "dados" JSONB NOT NULL,
    "arquivo" VARCHAR(220),
    "autor_id" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "monitoramento_instrumento_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "monitoramento_instrumento_vinculo" CHECK (num_nonnulls("contrato_id", "ata_id") = 1),
    CONSTRAINT "monitoramento_instrumento_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "monitoramento_instrumento_ata_id_fkey" FOREIGN KEY ("ata_id") REFERENCES "ata"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "monitoramento_instrumento_contrato_id_versao_key" ON "monitoramento_instrumento"("contrato_id", "versao");
CREATE UNIQUE INDEX "monitoramento_instrumento_ata_id_versao_key" ON "monitoramento_instrumento"("ata_id", "versao");
