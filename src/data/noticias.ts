import { useEffect, useState } from 'react'
import { apiHabilitada, noticiasApi, type NoticiaApi } from '@/lib/api'
import { noticias as noticiasMock } from './mock'
import type { Noticia } from './types'

/**
 * Notícias para as telas públicas. Protótipo: mock. Modo integrado: só o que
 * está publicado na API, no formato `Noticia` do protótipo.
 */

const CATEGORIA = { NOTICIA: 'Notícia', EDITAL: 'Edital', COMUNICADO: 'Comunicado' } as const
const IMAGEM_PADRAO = { NOTICIA: '/images/estadio.jpg', EDITAL: '/images/atleta.jpg', COMUNICADO: '/images/hero-track.jpg' } as const

export function noticiaDaApi(noticia: NoticiaApi): Noticia & { conteudo: string; anexos: NoticiaApi['anexos'] } {
  const doMock = noticiasMock.find((item) => item.slug === noticia.slug)
  return {
    slug: noticia.slug,
    titulo: noticia.titulo,
    categoria: CATEGORIA[noticia.categoria],
    resumo: noticia.resumo,
    data: (noticia.publicadaEm ?? noticia.atualizadoEm).slice(0, 10),
    autor: noticia.autor,
    leitura: noticia.leitura,
    imagem: noticia.imagemUrl ?? doMock?.imagem ?? IMAGEM_PADRAO[noticia.categoria],
    destaque: noticia.destaque,
    conteudo: noticia.conteudo,
    anexos: noticia.anexos,
  }
}

let cache: Noticia[] | null = apiHabilitada ? null : noticiasMock
const ouvintes = new Set<() => void>()

export function recarregarNoticias() {
  if (!apiHabilitada) return Promise.resolve()
  return noticiasApi
    .listar()
    .then(({ noticias }) => {
      cache = noticias.map(noticiaDaApi)
    })
    .catch(() => {
      cache ??= noticiasMock
    })
    .finally(() => ouvintes.forEach((ouvinte) => ouvinte()))
}

export function useNoticias() {
  const [, forcar] = useState(0)
  useEffect(() => {
    const ouvinte = () => forcar((n) => n + 1)
    ouvintes.add(ouvinte)
    if (apiHabilitada && cache === null) void recarregarNoticias()
    return () => {
      ouvintes.delete(ouvinte)
    }
  }, [])
  const noticias = cache ?? []
  return { noticias, destaques: noticias.slice(0, 3), carregando: cache === null }
}

/** Detalhe (RF-06.2). No protótipo, o conteúdo é o próprio resumo do mock. */
export function useNoticia(slug: string | undefined) {
  const [estado, setEstado] = useState<{ noticia: ReturnType<typeof noticiaDaApi> | null; carregando: boolean }>(() => {
    if (apiHabilitada) return { noticia: null, carregando: true }
    const doMock = noticiasMock.find((item) => item.slug === slug)
    return { noticia: doMock ? { ...doMock, conteudo: doMock.resumo, anexos: [] } : null, carregando: false }
  })

  useEffect(() => {
    if (!apiHabilitada || !slug) return
    noticiasApi
      .detalhar(slug)
      .then(({ noticia }) => setEstado({ noticia: noticiaDaApi(noticia), carregando: false }))
      .catch(() => setEstado({ noticia: null, carregando: false }))
  }, [slug])

  return estado
}
