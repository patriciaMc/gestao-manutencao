CREATE TABLE "modelo_permissoes" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "permissoes" TEXT[] NOT NULL,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "modelo_permissoes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "modelo_permissoes_chave_key" ON "modelo_permissoes"("chave");
