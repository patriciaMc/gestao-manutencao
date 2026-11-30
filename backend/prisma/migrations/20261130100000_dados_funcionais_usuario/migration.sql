ALTER TABLE "usuario"
  ADD COLUMN "numero_usuario_prefeitura" TEXT,
  ADD COLUMN "setor_id" TEXT,
  ADD COLUMN "funcao" TEXT,
  ADD COLUMN "usuario_sei" TEXT;

CREATE UNIQUE INDEX "usuario_numero_usuario_prefeitura_key" ON "usuario"("numero_usuario_prefeitura");
CREATE INDEX "usuario_setor_id_idx" ON "usuario"("setor_id");
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_setor_id_fkey"
  FOREIGN KEY ("setor_id") REFERENCES "setor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
