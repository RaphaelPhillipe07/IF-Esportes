-- CreateEnum
CREATE TYPE "CategoriaNoticia" AS ENUM ('NOTICIA', 'EDITAL', 'COMUNICADO');

-- CreateEnum
CREATE TYPE "StatusPublicacao" AS ENUM ('RASCUNHO', 'PUBLICADA');

-- CreateTable
CREATE TABLE "noticias" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "categoria" "CategoriaNoticia" NOT NULL,
    "resumo" VARCHAR(400) NOT NULL,
    "conteudo" TEXT NOT NULL,
    "status" "StatusPublicacao" NOT NULL DEFAULT 'RASCUNHO',
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "imagem_url" VARCHAR(300),
    "autor_id" UUID NOT NULL,
    "publicada_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "noticias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "noticia_anexos" (
    "id" UUID NOT NULL,
    "noticia_id" UUID NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "url" VARCHAR(300) NOT NULL,

    CONSTRAINT "noticia_anexos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "noticias_slug_key" ON "noticias"("slug");

-- CreateIndex
CREATE INDEX "noticias_status_publicada_em_idx" ON "noticias"("status", "publicada_em");

-- AddForeignKey
ALTER TABLE "noticias" ADD CONSTRAINT "noticias_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "noticia_anexos" ADD CONSTRAINT "noticia_anexos_noticia_id_fkey" FOREIGN KEY ("noticia_id") REFERENCES "noticias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RF-06.4: no máximo uma publicação em destaque por vez.
CREATE UNIQUE INDEX "noticias_um_destaque_key" ON "noticias" ("destaque") WHERE "destaque" = true;
-- Publicada sempre tem data de publicação.
ALTER TABLE "noticias"
  ADD CONSTRAINT "noticias_publicada_check" CHECK ("status" = 'RASCUNHO' OR "publicada_em" IS NOT NULL);
