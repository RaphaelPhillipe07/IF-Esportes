-- CreateEnum
CREATE TYPE "StatusPresenca" AS ENUM ('PRESENTE', 'FALTA', 'JUSTIFICADA');

-- CreateEnum
CREATE TYPE "OrigemPresenca" AS ENUM ('CHECKIN', 'CHAMADA');

-- AlterTable
ALTER TABLE "inscricoes" ADD COLUMN     "alerta_frequencia_em" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "encontros" (
    "id" UUID NOT NULL,
    "turma_id" UUID NOT NULL,
    "data" DATE NOT NULL,
    "hora_inicio" CHAR(5) NOT NULL,
    "hora_fim" CHAR(5) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "encontros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presencas" (
    "id" UUID NOT NULL,
    "encontro_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "status" "StatusPresenca" NOT NULL,
    "origem" "OrigemPresenca" NOT NULL,
    "justificativa" VARCHAR(500),
    "anexo_url" VARCHAR(300),
    "registrada_por_id" UUID,
    "registrada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "presencas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "encontros_turma_id_data_key" ON "encontros"("turma_id", "data");

-- CreateIndex
CREATE INDEX "presencas_usuario_id_idx" ON "presencas"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "presencas_encontro_id_usuario_id_key" ON "presencas"("encontro_id", "usuario_id");

-- AddForeignKey
ALTER TABLE "encontros" ADD CONSTRAINT "encontros_turma_id_fkey" FOREIGN KEY ("turma_id") REFERENCES "turmas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_encontro_id_fkey" FOREIGN KEY ("encontro_id") REFERENCES "encontros"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_registrada_por_id_fkey" FOREIGN KEY ("registrada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Justificativa só faz sentido em falta justificada.
ALTER TABLE "presencas"
  ADD CONSTRAINT "presencas_justificativa_check" CHECK ("status" = 'JUSTIFICADA' OR "justificativa" IS NULL);
