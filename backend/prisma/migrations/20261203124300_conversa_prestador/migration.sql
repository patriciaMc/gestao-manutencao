ALTER TABLE "mensagem_chat" ADD COLUMN "prestador_id" TEXT;
ALTER TABLE "conversa_leitura" ADD COLUMN "lida_prestador_ate" TIMESTAMP(3);

UPDATE "mensagem_chat" m
SET "prestador_id" = COALESCE(u."prestador_id", '')
FROM "usuario" u
WHERE m."autor_id" = u."id" AND m."manutencao_id" IS NOT NULL AND u."perfil" = 'TERCEIRIZADA';

CREATE INDEX "mensagem_chat_manutencao_id_prestador_id_criado_em_idx"
ON "mensagem_chat"("manutencao_id", "prestador_id", "criado_em");
