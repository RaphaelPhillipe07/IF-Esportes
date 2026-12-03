-- CreateEnum
CREATE TYPE "GeneroEquipe" AS ENUM ('MASCULINO', 'FEMININO', 'MISTO');

-- CreateEnum
CREATE TYPE "FormatoTorneio" AS ENUM ('ELIMINATORIA', 'PONTOS_CORRIDOS', 'INDIVIDUAL');

-- CreateEnum
CREATE TYPE "StatusInscricaoEquipe" AS ENUM ('PENDENTE', 'APROVADA', 'RECUSADA');

-- CreateEnum
CREATE TYPE "StatusPartida" AS ENUM ('AGENDADA', 'EM_ANDAMENTO', 'HOMOLOGADA');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "atletica_id" UUID;

-- CreateTable
CREATE TABLE "atleticas" (
    "id" UUID NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "curso" VARCHAR(120),
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "atleticas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipes" (
    "id" UUID NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "atletica_id" UUID NOT NULL,
    "modalidade_id" UUID NOT NULL,
    "genero" "GeneroEquipe" NOT NULL,
    "tecnico" VARCHAR(120) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipe_atletas" (
    "id" UUID NOT NULL,
    "equipe_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "modalidade_id" UUID NOT NULL,
    "posicao" VARCHAR(40),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipe_atletas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "torneios" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "modalidade_id" UUID,
    "descricao" TEXT NOT NULL,
    "local" VARCHAR(120) NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "inscricoes_ate" DATE NOT NULL,
    "formato" "FormatoTorneio" NOT NULL,
    "formato_descricao" VARCHAR(80),
    "regulamento_url" VARCHAR(300),
    "atletica_id" UUID,
    "criado_por_id" UUID NOT NULL,
    "inscricoes_abertas" BOOLEAN NOT NULL DEFAULT true,
    "chave_publicada" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "torneios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "torneio_equipes" (
    "id" UUID NOT NULL,
    "torneio_id" UUID NOT NULL,
    "equipe_id" UUID NOT NULL,
    "status" "StatusInscricaoEquipe" NOT NULL DEFAULT 'PENDENTE',
    "inscrita_por_id" UUID NOT NULL,
    "decidida_por_id" UUID,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "torneio_equipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partidas" (
    "id" UUID NOT NULL,
    "torneio_id" UUID NOT NULL,
    "rodada" INTEGER NOT NULL,
    "posicao" INTEGER NOT NULL,
    "fase" VARCHAR(40) NOT NULL,
    "equipe_a_id" UUID,
    "equipe_b_id" UUID,
    "inicio" TIMESTAMP(3),
    "local" VARCHAR(120),
    "placar_a" INTEGER,
    "placar_b" INTEGER,
    "status" "StatusPartida" NOT NULL DEFAULT 'AGENDADA',
    "homologada_em" TIMESTAMP(3),
    "homologada_por_id" UUID,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participacoes_individuais" (
    "id" UUID NOT NULL,
    "torneio_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "prova" VARCHAR(60),
    "colocacao" INTEGER,
    "resultado" VARCHAR(40),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "participacoes_individuais_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "atleticas_nome_key" ON "atleticas"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "equipes_nome_key" ON "equipes"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "equipe_atletas_equipe_id_usuario_id_key" ON "equipe_atletas"("equipe_id", "usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "equipe_atletas_modalidade_id_usuario_id_key" ON "equipe_atletas"("modalidade_id", "usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "torneios_slug_key" ON "torneios"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "torneio_equipes_torneio_id_equipe_id_key" ON "torneio_equipes"("torneio_id", "equipe_id");

-- CreateIndex
CREATE UNIQUE INDEX "partidas_torneio_id_rodada_posicao_key" ON "partidas"("torneio_id", "rodada", "posicao");

-- CreateIndex
CREATE UNIQUE INDEX "participacoes_individuais_torneio_id_usuario_id_key" ON "participacoes_individuais"("torneio_id", "usuario_id");

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipes" ADD CONSTRAINT "equipes_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipes" ADD CONSTRAINT "equipes_modalidade_id_fkey" FOREIGN KEY ("modalidade_id") REFERENCES "modalidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipe_atletas" ADD CONSTRAINT "equipe_atletas_equipe_id_fkey" FOREIGN KEY ("equipe_id") REFERENCES "equipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipe_atletas" ADD CONSTRAINT "equipe_atletas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "torneios" ADD CONSTRAINT "torneios_modalidade_id_fkey" FOREIGN KEY ("modalidade_id") REFERENCES "modalidades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "torneios" ADD CONSTRAINT "torneios_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "torneio_equipes" ADD CONSTRAINT "torneio_equipes_torneio_id_fkey" FOREIGN KEY ("torneio_id") REFERENCES "torneios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "torneio_equipes" ADD CONSTRAINT "torneio_equipes_equipe_id_fkey" FOREIGN KEY ("equipe_id") REFERENCES "equipes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partidas" ADD CONSTRAINT "partidas_torneio_id_fkey" FOREIGN KEY ("torneio_id") REFERENCES "torneios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partidas" ADD CONSTRAINT "partidas_equipe_a_id_fkey" FOREIGN KEY ("equipe_a_id") REFERENCES "equipes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partidas" ADD CONSTRAINT "partidas_equipe_b_id_fkey" FOREIGN KEY ("equipe_b_id") REFERENCES "equipes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_individuais" ADD CONSTRAINT "participacoes_individuais_torneio_id_fkey" FOREIGN KEY ("torneio_id") REFERENCES "torneios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_individuais" ADD CONSTRAINT "participacoes_individuais_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Regras garantidas também no banco ---------------------------------------
ALTER TABLE "torneios"
  ADD CONSTRAINT "torneios_datas_check" CHECK ("inicio" <= "fim" AND "inscricoes_ate" <= "fim");
ALTER TABLE "partidas"
  ADD CONSTRAINT "partidas_placar_check" CHECK (("placar_a" IS NULL OR "placar_a" >= 0) AND ("placar_b" IS NULL OR "placar_b" >= 0)),
  ADD CONSTRAINT "partidas_equipes_distintas_check" CHECK ("equipe_a_id" IS NULL OR "equipe_a_id" <> "equipe_b_id");
ALTER TABLE "participacoes_individuais"
  ADD CONSTRAINT "participacoes_colocacao_check" CHECK ("colocacao" IS NULL OR "colocacao" >= 1);
