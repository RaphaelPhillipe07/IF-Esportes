-- CreateEnum
CREATE TYPE "StatusEncomenda" AS ENUM ('ABERTA', 'FECHADA', 'ENTREGUE');

-- CreateEnum
CREATE TYPE "StatusMaterial" AS ENUM ('DISPONIVEL', 'EMPRESTADO');

-- CreateTable
CREATE TABLE "produtos" (
    "id" UUID NOT NULL,
    "atletica_id" UUID NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "categoria" VARCHAR(40) NOT NULL,
    "preco_centavos" INTEGER NOT NULL,
    "estoque" INTEGER NOT NULL DEFAULT 0,
    "estoque_minimo" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encomendas" (
    "id" UUID NOT NULL,
    "atletica_id" UUID NOT NULL,
    "produto_id" UUID NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "personalizacao" VARCHAR(300),
    "prazo" DATE NOT NULL,
    "status" "StatusEncomenda" NOT NULL DEFAULT 'ABERTA',
    "criada_por_id" UUID NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encomendas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materiais" (
    "id" UUID NOT NULL,
    "atletica_id" UUID NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "responsavel" VARCHAR(120) NOT NULL,
    "status" "StatusMaterial" NOT NULL DEFAULT 'DISPONIVEL',
    "emprestado_para" VARCHAR(120),
    "emprestado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "materiais_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "produtos_atletica_id_nome_key" ON "produtos"("atletica_id", "nome");

-- AddForeignKey
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_produto_id_fkey" FOREIGN KEY ("produto_id") REFERENCES "produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materiais" ADD CONSTRAINT "materiais_atletica_id_fkey" FOREIGN KEY ("atletica_id") REFERENCES "atleticas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Estoque, preço e quantidades nunca negativos; empréstimo exige destinatário.
ALTER TABLE "produtos"
  ADD CONSTRAINT "produtos_valores_check" CHECK ("preco_centavos" >= 0 AND "estoque" >= 0 AND "estoque_minimo" >= 0);
ALTER TABLE "encomendas" ADD CONSTRAINT "encomendas_quantidade_check" CHECK ("quantidade" > 0);
ALTER TABLE "materiais"
  ADD CONSTRAINT "materiais_quantidade_check" CHECK ("quantidade" > 0),
  ADD CONSTRAINT "materiais_emprestimo_check" CHECK ("status" = 'DISPONIVEL' OR "emprestado_para" IS NOT NULL);
