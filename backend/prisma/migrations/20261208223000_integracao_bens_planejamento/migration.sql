-- CreateEnum
CREATE TYPE "AreaRecadoBem" AS ENUM ('PATRIMONIO', 'CIVIL', 'EQUIPAMENTO', 'TODOS');

-- CreateEnum
CREATE TYPE "AssuntoRecadoBem" AS ENUM ('ACOMPANHAMENTO', 'INFRAESTRUTURA', 'AVALIAR_BAIXA');

-- CreateEnum
CREATE TYPE "EstadoTarefaPessoal" AS ENUM ('A_FAZER', 'EM_ANDAMENTO', 'CONCLUIDA');

-- AlterTable
ALTER TABLE "manutencao" ADD COLUMN     "infraestrutura_bem_id" TEXT,
ADD COLUMN     "sla_equipamento_vence_em" TIMESTAMP(3),
ADD COLUMN     "tombamento_referencia" TEXT;

-- AlterTable
ALTER TABLE "solicitacao" ADD COLUMN     "tombamento_referencia" TEXT;

-- CreateTable
CREATE TABLE "recado_bem" (
    "id" TEXT NOT NULL,
    "equipamento_id" TEXT NOT NULL,
    "tombamento" TEXT NOT NULL,
    "autor_id" TEXT NOT NULL,
    "destino" "AreaRecadoBem" NOT NULL,
    "assunto" "AssuntoRecadoBem" NOT NULL,
    "texto" VARCHAR(3000) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recado_bem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "controle_bem" (
    "equipamento_id" TEXT NOT NULL,
    "vida_util_meses" INTEGER,
    "valor_residual" DECIMAL(12,2),
    "inicio_depreciacao" DATE,
    "numero_emenda" VARCHAR(80),
    "autor_emenda" VARCHAR(160),
    "processo_sei_emenda" VARCHAR(80),

    CONSTRAINT "controle_bem_pkey" PRIMARY KEY ("equipamento_id")
);

-- CreateTable
CREATE TABLE "tarefa_pessoal" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "descricao" VARCHAR(1200),
    "prazo" DATE,
    "estado" "EstadoTarefaPessoal" NOT NULL DEFAULT 'A_FAZER',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tarefa_pessoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recado_bem_equipamento_id_criado_em_idx" ON "recado_bem"("equipamento_id", "criado_em");

-- CreateIndex
CREATE INDEX "controle_bem_numero_emenda_idx" ON "controle_bem"("numero_emenda");

-- CreateIndex
CREATE INDEX "tarefa_pessoal_usuario_id_estado_prazo_idx" ON "tarefa_pessoal"("usuario_id", "estado", "prazo");

-- CreateIndex
CREATE INDEX "manutencao_infraestrutura_bem_id_idx" ON "manutencao"("infraestrutura_bem_id");

-- CreateIndex
CREATE INDEX "manutencao_equipamento_id_idx" ON "manutencao"("equipamento_id");

-- CreateIndex
CREATE INDEX "manutencao_tombamento_referencia_idx" ON "manutencao"("tombamento_referencia");

-- CreateIndex
CREATE INDEX "solicitacao_equipamento_id_idx" ON "solicitacao"("equipamento_id");

-- CreateIndex
CREATE INDEX "solicitacao_tombamento_referencia_idx" ON "solicitacao"("tombamento_referencia");

-- AddForeignKey
ALTER TABLE "manutencao" ADD CONSTRAINT "manutencao_infraestrutura_bem_id_fkey" FOREIGN KEY ("infraestrutura_bem_id") REFERENCES "equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recado_bem" ADD CONSTRAINT "recado_bem_equipamento_id_fkey" FOREIGN KEY ("equipamento_id") REFERENCES "equipamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recado_bem" ADD CONSTRAINT "recado_bem_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "controle_bem" ADD CONSTRAINT "controle_bem_equipamento_id_fkey" FOREIGN KEY ("equipamento_id") REFERENCES "equipamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefa_pessoal" ADD CONSTRAINT "tarefa_pessoal_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Recupera somente vínculos de bens que já existem no banco.
UPDATE manutencao AS m SET tombamento_referencia = e.tombamento
FROM equipamento AS e WHERE m.equipamento_id = e.id;
UPDATE solicitacao AS s SET tombamento_referencia = e.tombamento
FROM equipamento AS e WHERE s.equipamento_id = e.id;

-- Captura o tombamento no momento do vínculo, inclusive em importações e chamados gerados por outros fluxos.
CREATE FUNCTION sgp_capturar_tombamento() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  bem_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'manutencao' THEN
    bem_id := COALESCE(NEW.equipamento_id, NEW.infraestrutura_bem_id);
  ELSE
    bem_id := NEW.equipamento_id;
  END IF;
  IF bem_id IS NOT NULL THEN
    SELECT tombamento INTO NEW.tombamento_referencia FROM equipamento WHERE id = bem_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER manutencao_tombamento_referencia
BEFORE INSERT OR UPDATE OF equipamento_id, infraestrutura_bem_id ON manutencao
FOR EACH ROW EXECUTE FUNCTION sgp_capturar_tombamento();

CREATE TRIGGER solicitacao_tombamento_referencia
BEFORE INSERT OR UPDATE OF equipamento_id ON solicitacao
FOR EACH ROW EXECUTE FUNCTION sgp_capturar_tombamento();
