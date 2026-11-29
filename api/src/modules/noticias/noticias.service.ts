import type { CategoriaNoticia, Prisma } from '../../generated/prisma/client.js'
import { registrarLog } from '../../lib/auditoria.js'
import { AppError, naoEncontrado, semPermissao } from '../../lib/erros.js'
import { prisma } from '../../lib/prisma.js'
import type { Ator } from '../torneios/torneios.service.js'

const incluir = {
  autor: { select: { id: true, nome: true, papel: true, atletica: { select: { nome: true } } } },
  anexos: { select: { id: true, titulo: true, url: true } },
} as const

type NoticiaCompleta = Prisma.NoticiaGetPayload<{ include: typeof incluir }>

/** Tempo de leitura estimado (200 palavras/min), como no protótipo. */
function leitura(texto: string) {
  return `${Math.max(1, Math.round(texto.split(/\s+/).length / 200))} min de leitura`
}

function noticiaPublica(noticia: NoticiaCompleta) {
  return {
    id: noticia.id,
    slug: noticia.slug,
    titulo: noticia.titulo,
    categoria: noticia.categoria,
    resumo: noticia.resumo,
    conteudo: noticia.conteudo,
    status: noticia.status,
    destaque: noticia.destaque,
    imagemUrl: noticia.imagemUrl,
    // Autoria: atlética do autor ou coordenação.
    autor: noticia.autor.atletica?.nome ?? (noticia.autor.papel === 'ADMIN' ? 'Coordenação de Esportes' : noticia.autor.nome),
    autorId: noticia.autor.id,
    publicadaEm: noticia.publicadaEm,
    atualizadoEm: noticia.atualizadoEm,
    leitura: leitura(noticia.conteudo),
    anexos: noticia.anexos,
  }
}

/** RF-06.1 / RF-09 — publicações visíveis ao público, mais recentes primeiro, com filtro e busca. */
export async function listarPublicadas(filtro: { categoria?: CategoriaNoticia; busca?: string }) {
  const noticias = await prisma.noticia.findMany({
    where: {
      status: 'PUBLICADA',
      categoria: filtro.categoria,
      ...(filtro.busca
        ? {
            OR: [
              { titulo: { contains: filtro.busca, mode: 'insensitive' as const } },
              { resumo: { contains: filtro.busca, mode: 'insensitive' as const } },
              { conteudo: { contains: filtro.busca, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    },
    include: incluir,
    orderBy: [{ destaque: 'desc' }, { publicadaEm: 'desc' }],
  })
  return noticias.map(noticiaPublica)
}

function podeEditar(ator: Ator, noticia: { autorId: string }) {
  return ator.papel === 'ADMIN' || noticia.autorId === ator.id
}

/** RF-06.2 — detalhe. Rascunho só aparece para o autor ou a coordenação. */
export async function detalhar(slug: string, ator?: Ator | null) {
  const noticia = await prisma.noticia.findUnique({ where: { slug }, include: incluir })
  if (!noticia || (noticia.status !== 'PUBLICADA' && !(ator && podeEditar(ator, noticia)))) throw naoEncontrado('Publicação')
  return noticiaPublica(noticia)
}

/** Painel de publicações: a coordenação vê todas; a atlética, as suas. */
export async function listarGestao(ator: Ator) {
  const noticias = await prisma.noticia.findMany({
    where: ator.papel === 'ADMIN' ? {} : { autorId: ator.id },
    include: incluir,
    orderBy: { atualizadoEm: 'desc' },
  })
  return noticias.map(noticiaPublica)
}

type DadosNoticia = {
  titulo: string
  categoria: CategoriaNoticia
  resumo: string
  conteudo: string
  imagemUrl?: string | null
  anexos?: { titulo: string; url: string }[]
  publicar?: boolean
  destaque?: boolean
}

/** Regras de quem publica o quê (RF-06.3/06.4): edital e destaque são da coordenação. */
function validarPermissoes(ator: Ator, dados: Partial<DadosNoticia>) {
  if (ator.papel !== 'ADMIN' && dados.categoria === 'EDITAL') throw semPermissao('Editais são publicados pela coordenação.')
  if (ator.papel !== 'ADMIN' && dados.destaque) throw semPermissao('Só a coordenação escolhe o destaque da home.')
}

function slugificar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90)
}

export async function criar(ator: Ator, dados: DadosNoticia, ip?: string) {
  validarPermissoes(ator, dados)
  const base = slugificar(dados.titulo) || 'publicacao'
  let slug = base
  for (let n = 2; await prisma.noticia.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`

  const noticia = await prisma.$transaction(async (tx) => {
    if (dados.destaque) await tx.noticia.updateMany({ where: { destaque: true }, data: { destaque: false } })
    return tx.noticia.create({
      data: {
        slug,
        titulo: dados.titulo,
        categoria: dados.categoria,
        resumo: dados.resumo,
        conteudo: dados.conteudo,
        imagemUrl: dados.imagemUrl ?? null,
        autorId: ator.id,
        status: dados.publicar ? 'PUBLICADA' : 'RASCUNHO',
        publicadaEm: dados.publicar ? new Date() : null,
        destaque: Boolean(dados.destaque && dados.publicar),
        anexos: dados.anexos?.length ? { create: dados.anexos } : undefined,
      },
      include: incluir,
    })
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: dados.publicar ? 'NOTICIA_PUBLICADA' : 'NOTICIA_RASCUNHO',
    entidade: 'Noticia',
    entidadeId: noticia.id,
    detalhes: { slug, categoria: dados.categoria },
    ip,
  })
  return noticiaPublica(noticia)
}

export async function atualizar(ator: Ator, slug: string, dados: Partial<DadosNoticia>, ip?: string) {
  const atual = await prisma.noticia.findUnique({ where: { slug } })
  if (!atual) throw naoEncontrado('Publicação')
  if (!podeEditar(ator, atual)) throw semPermissao('Você só edita as próprias publicações.')
  validarPermissoes(ator, dados)

  const publicar = dados.publicar
  const ficaraPublicada = publicar ?? atual.status === 'PUBLICADA'
  if (dados.destaque && !ficaraPublicada) throw new AppError(409, 'DESTAQUE_EM_RASCUNHO', 'Só publicações publicadas podem ir para o destaque.')

  const noticia = await prisma.$transaction(async (tx) => {
    if (dados.destaque) await tx.noticia.updateMany({ where: { destaque: true, id: { not: atual.id } }, data: { destaque: false } })
    if (dados.anexos) await tx.noticiaAnexo.deleteMany({ where: { noticiaId: atual.id } })
    return tx.noticia.update({
      where: { id: atual.id },
      data: {
        titulo: dados.titulo,
        categoria: dados.categoria,
        resumo: dados.resumo,
        conteudo: dados.conteudo,
        imagemUrl: dados.imagemUrl,
        ...(publicar === undefined
          ? {}
          : { status: publicar ? 'PUBLICADA' : 'RASCUNHO', publicadaEm: publicar ? (atual.publicadaEm ?? new Date()) : null }),
        destaque: publicar === false ? false : dados.destaque,
        anexos: dados.anexos ? { create: dados.anexos } : undefined,
      },
      include: incluir,
    })
  })
  await registrarLog({
    usuarioId: ator.id,
    acao: publicar === true && atual.status !== 'PUBLICADA' ? 'NOTICIA_PUBLICADA' : publicar === false ? 'NOTICIA_DESPUBLICADA' : 'NOTICIA_EDITADA',
    entidade: 'Noticia',
    entidadeId: atual.id,
    detalhes: { slug, antes: { titulo: atual.titulo, status: atual.status, destaque: atual.destaque }, depois: { ...dados, conteudo: undefined } },
    ip,
  })
  return noticiaPublica(noticia)
}
