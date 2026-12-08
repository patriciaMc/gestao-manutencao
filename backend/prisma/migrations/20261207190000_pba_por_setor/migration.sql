ALTER TABLE "manutencao" ADD COLUMN "adequacao_placa" JSONB;
ALTER TABLE "setor"
  ADD COLUMN "nome_levantamento" TEXT,
  ADD COLUMN "pba_oficial_id" TEXT,
  ADD COLUMN "ambiente_referencia" TEXT,
  ADD COLUMN "processo_sei_pba" TEXT,
  ADD COLUMN "chamado_placa_pba_id" TEXT,
  ADD COLUMN "versao_pba" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "quantitativo_pba_setor" (
  "setor_id" TEXT NOT NULL REFERENCES "setor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "tipo_equipamento_id" TEXT NOT NULL REFERENCES "tipo_equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "quantidade" INTEGER NOT NULL CHECK ("quantidade" >= 0),
  "item_referencia" TEXT,
  CONSTRAINT "quantitativo_pba_setor_pkey" PRIMARY KEY ("setor_id", "tipo_equipamento_id")
);

ALTER TABLE "setor"
  ADD CONSTRAINT "setor_pba_oficial_id_fkey" FOREIGN KEY ("pba_oficial_id") REFERENCES "documento_gestao_unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "setor_chamado_placa_pba_id_fkey" FOREIGN KEY ("chamado_placa_pba_id") REFERENCES "manutencao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "setor_pba_oficial_id_idx" ON "setor"("pba_oficial_id");
CREATE INDEX "setor_chamado_placa_pba_id_idx" ON "setor"("chamado_placa_pba_id");
CREATE INDEX "quantitativo_pba_setor_tipo_equipamento_id_idx" ON "quantitativo_pba_setor"("tipo_equipamento_id");
