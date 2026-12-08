CREATE TABLE "governanca_caso" (
    "id" TEXT NOT NULL,
    "setor" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "alvo_id" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "unidade_nome" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "plano" TEXT NOT NULL,
    "indicador" TEXT NOT NULL,
    "meta" TEXT NOT NULL,
    "prazo" DATE NOT NULL,
    "etapa" TEXT NOT NULL DEFAULT 'ATESTAR',
    "rodada" INTEGER NOT NULL DEFAULT 1,
    "revisao" INTEGER NOT NULL DEFAULT 0,
    "base_validada" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "governanca_caso_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "governanca_caso_setor_tipo_check" CHECK (
      ("setor" IN ('CIVIL','EQUIPAMENTO') AND "tipo" = 'OS')
      OR ("setor" = 'PATRIMONIO' AND "tipo" IN ('COMPRA','BAIXA','MOVIMENTACAO'))
    ),
    CONSTRAINT "governanca_caso_etapa_check" CHECK (
      "etapa" IN ('ATESTAR','VALIDAR','AUTORIZAR','EXECUTAR','VERIFICAR','PADRONIZAR','CONCLUIDO')
    )
);

CREATE UNIQUE INDEX "governanca_caso_tipo_alvo_id_key" ON "governanca_caso"("tipo", "alvo_id");
CREATE INDEX "governanca_caso_setor_criado_em_idx" ON "governanca_caso"("setor", "criado_em");

CREATE TABLE "governanca_evento" (
    "id" TEXT NOT NULL,
    "caso_id" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "rodada" INTEGER NOT NULL,
    "acao" TEXT NOT NULL,
    "ator_id" TEXT NOT NULL,
    "ator_nome" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "governanca_evento_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "governanca_evento_caso_id_fkey" FOREIGN KEY ("caso_id") REFERENCES "governanca_caso"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "governanca_evento_caso_id_ordem_key" ON "governanca_evento"("caso_id", "ordem");

CREATE TABLE "governanca_politica" (
    "setor" TEXT NOT NULL,
    "obrigatoria" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "governanca_politica_pkey" PRIMARY KEY ("setor"),
    CONSTRAINT "governanca_politica_setor_check" CHECK ("setor" IN ('CIVIL','EQUIPAMENTO','PATRIMONIO'))
);
