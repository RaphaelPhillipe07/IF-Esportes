import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { CategoriaNoticia } from '../../generated/prisma/enums.js'
import { autenticar, autenticarSeHouver, autorizar } from '../../middlewares/autenticacao.js'
import { carregarAtor } from '../torneios/torneios.service.js'
import * as noticiasService from './noticias.service.js'

/** Notícias, editais e comunicados (RF-06). Leitura pública; publicação pela coordenação e atléticas. */
export const noticiasRoutes = Router()

const anexo = z.object({
  titulo: z.string().trim().min(2, 'Dê um nome ao anexo.').max(120),
  // RF-06.5: link validado (só http/https).
  url: z.url({ protocol: /^https?$/, error: 'Link do anexo inválido (use http/https).' }).max(300),
})

const campos = {
  titulo: z.string({ error: 'Informe o título.' }).trim().min(8, 'Título muito curto.').max(160),
  categoria: z.enum(CategoriaNoticia, { error: 'Escolha a categoria.' }),
  resumo: z.string({ error: 'Escreva um resumo.' }).trim().min(20, 'Resumo muito curto (mín. 20 caracteres).').max(400),
  conteudo: z.string({ error: 'Escreva o conteúdo.' }).trim().min(40, 'Conteúdo muito curto (mín. 40 caracteres).').max(20_000),
  imagemUrl: z.url({ protocol: /^https?$/, error: 'Link da imagem inválido.' }).max(300).nullish(),
  anexos: z.array(anexo).max(10).optional(),
  publicar: z.boolean().optional(),
  destaque: z.boolean().optional(),
}
const criarSchema = z.object(campos)
const atualizarSchema = z
  .object({
    titulo: campos.titulo.optional(),
    categoria: campos.categoria.optional(),
    resumo: campos.resumo.optional(),
    conteudo: campos.conteudo.optional(),
    imagemUrl: campos.imagemUrl,
    anexos: campos.anexos,
    publicar: campos.publicar,
    destaque: campos.destaque,
  })
  .refine((dados) => Object.values(dados).some((valor) => valor !== undefined), 'Nada para atualizar.')
const slugParam = z.object({ slug: z.string().min(1).max(100) })

noticiasRoutes.get('/noticias', async (req: Request, res: Response) => {
  const filtro = z.object({ categoria: z.enum(CategoriaNoticia).optional(), busca: z.string().trim().max(80).optional() }).parse(req.query)
  res.json({ noticias: await noticiasService.listarPublicadas(filtro) })
})

// Antes de /noticias/:slug para "gestao" não ser lido como slug.
noticiasRoutes.get('/noticias/gestao', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  res.json({ noticias: await noticiasService.listarGestao(await carregarAtor(req.usuario!)) })
})

noticiasRoutes.get('/noticias/:slug', autenticarSeHouver, async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  res.json({ noticia: await noticiasService.detalhar(slug, req.usuario ? await carregarAtor(req.usuario) : null) })
})

noticiasRoutes.post('/noticias', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const dados = criarSchema.parse(req.body)
  res.status(201).json({ noticia: await noticiasService.criar(await carregarAtor(req.usuario!), dados, req.ip) })
})

noticiasRoutes.patch('/noticias/:slug', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  const dados = atualizarSchema.parse(req.body)
  res.json({ noticia: await noticiasService.atualizar(await carregarAtor(req.usuario!), slug, dados, req.ip) })
})
