CREATE TABLE "padrao_pba_unidade" (
  "unidade_id" TEXT PRIMARY KEY REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "documento_id" TEXT NOT NULL REFERENCES "documento_gestao_unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "versao" INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE "quantitativo_pba" (
  "unidade_id" TEXT NOT NULL REFERENCES "padrao_pba_unidade"("unidade_id") ON DELETE CASCADE ON UPDATE CASCADE,
  "tipo_equipamento_id" TEXT NOT NULL REFERENCES "tipo_equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "minimo" INTEGER NOT NULL,
  "aprovado" INTEGER NOT NULL,
  PRIMARY KEY ("unidade_id", "tipo_equipamento_id"),
  CHECK ("minimo" >= 0 AND "aprovado" >= "minimo")
);

CREATE TABLE "registro_layout_projeto" (
  "id" TEXT PRIMARY KEY,
  "unidade_id" TEXT NOT NULL REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "titulo" TEXT NOT NULL,
  "descricao" TEXT NOT NULL,
  "processo_sei" TEXT,
  "pba_id" TEXT REFERENCES "documento_gestao_unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "situacao" TEXT NOT NULL,
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("situacao" IN ('EM_ESTUDO', 'EM_REVISAO', 'CONCLUIDO'))
);

CREATE INDEX "registro_layout_projeto_unidade_id_criado_em_idx" ON "registro_layout_projeto"("unidade_id", "criado_em");

CREATE TABLE "modelo_placa_projeto" (
  "id" TEXT PRIMARY KEY,
  "titulo" TEXT NOT NULL,
  "aplicacao" TEXT NOT NULL,
  "revisao" TEXT NOT NULL,
  "arquivo" BYTEA NOT NULL,
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("aplicacao" IN ('GERAL', 'VILA_SAUDE', 'PADRAO'))
);

CREATE UNIQUE INDEX "modelo_placa_projeto_titulo_aplicacao_revisao_key" ON "modelo_placa_projeto"("titulo", "aplicacao", "revisao");
