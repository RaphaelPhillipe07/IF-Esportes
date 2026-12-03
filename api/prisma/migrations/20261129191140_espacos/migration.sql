-- CreateEnum
CREATE TYPE "StatusReserva" AS ENUM ('CONFIRMADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "espacos" (
    "id" UUID NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "tipo" VARCHAR(60) NOT NULL,
    "capacidade" INTEGER NOT NULL,
    "responsavel" VARCHAR(120) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "espacos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservas" (
    "id" UUID NOT NULL,
    "espaco_id" UUID NOT NULL,
    "data" DATE NOT NULL,
    "hora_inicio" CHAR(5) NOT NULL,
    "hora_fim" CHAR(5) NOT NULL,
    "finalidade" VARCHAR(160) NOT NULL,
    "status" "StatusReserva" NOT NULL DEFAULT 'CONFIRMADA',
    "solicitante_id" UUID NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reservas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "espacos_nome_key" ON "espacos"("nome");

-- CreateIndex
CREATE INDEX "reservas_espaco_id_data_idx" ON "reservas"("espaco_id", "data");

-- AddForeignKey
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espacos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_solicitante_id_fkey" FOREIGN KEY ("solicitante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Faixa de horário válida e capacidade positiva.
ALTER TABLE "reservas"
  ADD CONSTRAINT "reservas_horario_check" CHECK (
    "hora_inicio" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "hora_fim" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "hora_inicio" < "hora_fim"
  );
ALTER TABLE "espacos" ADD CONSTRAINT "espacos_capacidade_check" CHECK ("capacidade" > 0);
