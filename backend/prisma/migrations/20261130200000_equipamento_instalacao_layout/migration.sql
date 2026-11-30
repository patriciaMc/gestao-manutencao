ALTER TABLE "programacao_manutencao" ADD COLUMN "equipamento_instalacao_id" TEXT;

ALTER TABLE "programacao_manutencao"
  ADD CONSTRAINT "programacao_manutencao_equipamento_instalacao_id_fkey"
  FOREIGN KEY ("equipamento_instalacao_id") REFERENCES "equipamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;
