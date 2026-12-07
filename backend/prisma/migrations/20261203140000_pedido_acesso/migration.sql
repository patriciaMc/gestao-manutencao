CREATE TABLE "pedido_acesso" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "funcao" TEXT NOT NULL,
    "unidade" TEXT,
    "empresa" TEXT,
    "contrato" TEXT,
    "galpao" TEXT,
    "justificativa" TEXT NOT NULL,
    "situacao" TEXT NOT NULL DEFAULT 'PENDENTE',
    "devolutiva" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidido_em" TIMESTAMP(3),
    CONSTRAINT "pedido_acesso_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pedido_acesso_situacao_check" CHECK ("situacao" IN ('PENDENTE', 'ATENDIDA', 'RECUSADA')),
    CONSTRAINT "pedido_acesso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "pedido_acesso_usuario_id_criado_em_idx" ON "pedido_acesso"("usuario_id", "criado_em");
CREATE INDEX "pedido_acesso_situacao_criado_em_idx" ON "pedido_acesso"("situacao", "criado_em");
