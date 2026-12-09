CREATE TABLE "conversa_interna" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "assunto" VARCHAR(120) NOT NULL,
  "autor_id" TEXT NOT NULL,
  "destino" "AreaRecadoBem",
  "participantes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "referencia_tipo" TEXT,
  "referencia_id" TEXT,
  "atualizada_em" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "conversa_interna_publico_check" CHECK (
    ("destino" IS NOT NULL AND cardinality("participantes") = 0)
    OR ("destino" IS NULL AND cardinality("participantes") >= 2 AND "autor_id" = ANY("participantes"))
  )
);
CREATE TABLE "mensagem_interna" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conversa_id" TEXT NOT NULL REFERENCES "conversa_interna"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "autor_id" TEXT NOT NULL REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "texto" VARCHAR(2000) NOT NULL,
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "conversa_interna_atualizada_em_idx" ON "conversa_interna"("atualizada_em");
CREATE INDEX "conversa_interna_participantes_idx" ON "conversa_interna" USING GIN ("participantes");
CREATE INDEX "mensagem_interna_conversa_id_criado_em_idx" ON "mensagem_interna"("conversa_id", "criado_em");
