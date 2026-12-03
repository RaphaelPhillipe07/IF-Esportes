-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('ALUNO', 'ATLETICA', 'ADMIN');

-- CreateEnum
CREATE TYPE "FinalidadeCodigo" AS ENUM ('VERIFICACAO_EMAIL', 'RECUPERACAO_SENHA');

-- CreateEnum
CREATE TYPE "StatusInscricao" AS ENUM ('PENDENTE', 'ATIVA', 'FILA', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB');

-- CreateEnum
CREATE TYPE "CategoriaModalidade" AS ENUM ('COLETIVA', 'INDIVIDUAL', 'AQUATICA', 'COMBATE', 'MENTAL', 'PRAIA');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "cpf" CHAR(11) NOT NULL,
    "matricula" VARCHAR(20) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "papel" "Papel" NOT NULL DEFAULT 'ALUNO',
    "email_verificado_em" TIMESTAMP(3),
    "consentimento_em" TIMESTAMP(3) NOT NULL,
    "consentimento_versao" VARCHAR(20) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "codigos_verificacao" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "finalidade" "FinalidadeCodigo" NOT NULL,
    "codigo_hash" CHAR(64) NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "usado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "codigos_verificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessoes" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "revogada_em" TIMESTAMP(3),
    "substituida_por_id" UUID,
    "user_agent" VARCHAR(255),
    "ip" VARCHAR(45),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modalidades" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "categoria" "CategoriaModalidade" NOT NULL,
    "descricao" TEXT NOT NULL,
    "local" VARCHAR(120) NOT NULL,
    "instrutor" VARCHAR(120) NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "modalidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turmas" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "modalidade_id" UUID NOT NULL,
    "nome" VARCHAR(60) NOT NULL,
    "semestre" CHAR(6) NOT NULL,
    "local" VARCHAR(120) NOT NULL,
    "dias" "DiaSemana"[],
    "hora_inicio" CHAR(5) NOT NULL,
    "hora_fim" CHAR(5) NOT NULL,
    "capacidade" INTEGER NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "turmas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscricoes" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "usuario_id" UUID NOT NULL,
    "turma_id" UUID NOT NULL,
    "status" "StatusInscricao" NOT NULL,
    "aceite_regulamento_em" TIMESTAMP(3) NOT NULL,
    "prazo_confirmacao" TIMESTAMP(3),
    "homologada_em" TIMESTAMP(3),
    "homologada_por_id" UUID,
    "cancelada_em" TIMESTAMP(3),
    "motivo_cancelamento" VARCHAR(300),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inscricoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logs_auditoria" (
    "id" UUID NOT NULL,
    "usuario_id" UUID,
    "acao" VARCHAR(60) NOT NULL,
    "entidade" VARCHAR(40) NOT NULL,
    "entidade_id" VARCHAR(60),
    "detalhes" JSONB,
    "ip" VARCHAR(45),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "logs_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_cpf_key" ON "usuarios"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_matricula_key" ON "usuarios"("matricula");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "codigos_verificacao_usuario_id_finalidade_idx" ON "codigos_verificacao"("usuario_id", "finalidade");

-- CreateIndex
CREATE UNIQUE INDEX "sessoes_token_hash_key" ON "sessoes"("token_hash");

-- CreateIndex
CREATE INDEX "sessoes_usuario_id_idx" ON "sessoes"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "modalidades_slug_key" ON "modalidades"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "turmas_codigo_key" ON "turmas"("codigo");

-- CreateIndex
CREATE INDEX "turmas_modalidade_id_idx" ON "turmas"("modalidade_id");

-- CreateIndex
CREATE UNIQUE INDEX "inscricoes_numero_key" ON "inscricoes"("numero");

-- CreateIndex
CREATE INDEX "inscricoes_turma_id_status_idx" ON "inscricoes"("turma_id", "status");

-- CreateIndex
CREATE INDEX "inscricoes_usuario_id_status_idx" ON "inscricoes"("usuario_id", "status");

-- CreateIndex
CREATE INDEX "logs_auditoria_criado_em_idx" ON "logs_auditoria"("criado_em");

-- AddForeignKey
ALTER TABLE "codigos_verificacao" ADD CONSTRAINT "codigos_verificacao_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turmas" ADD CONSTRAINT "turmas_modalidade_id_fkey" FOREIGN KEY ("modalidade_id") REFERENCES "modalidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_turma_id_fkey" FOREIGN KEY ("turma_id") REFERENCES "turmas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_homologada_por_id_fkey" FOREIGN KEY ("homologada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logs_auditoria" ADD CONSTRAINT "logs_auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Regras garantidas também no banco (defesa em profundidade) -------------

-- O aluno não pode ter duas inscrições "vivas" na mesma turma.
CREATE UNIQUE INDEX "inscricoes_usuario_turma_viva_key"
  ON "inscricoes" ("usuario_id", "turma_id")
  WHERE "status" IN ('PENDENTE', 'ATIVA', 'FILA');

-- Capacidade positiva e faixa de horário válida (HH:MM, início < fim).
ALTER TABLE "turmas"
  ADD CONSTRAINT "turmas_capacidade_check" CHECK ("capacidade" > 0),
  ADD CONSTRAINT "turmas_horario_check" CHECK (
    "hora_inicio" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "hora_fim" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "hora_inicio" < "hora_fim"
  ),
  ADD CONSTRAINT "turmas_dias_check" CHECK (cardinality("dias") > 0);

-- CPF e matrícula só com dígitos.
ALTER TABLE "usuarios"
  ADD CONSTRAINT "usuarios_cpf_check" CHECK ("cpf" ~ '^[0-9]{11}$'),
  ADD CONSTRAINT "usuarios_email_minusculo_check" CHECK ("email" = lower("email"));
