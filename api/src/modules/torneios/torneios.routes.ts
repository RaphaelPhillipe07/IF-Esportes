import { Router, type Request, type Response } from 'express'
import { autenticar, autenticarSeHouver, autorizar } from '../../middlewares/autenticacao.js'
import * as torneiosService from './torneios.service.js'
import {
  atualizarTorneioSchema,
  colocacaoSchema,
  criarTorneioSchema,
  decidirSchema,
  idParam,
  inscreverEquipeSchema,
  participarSchema,
  resultadoSchema,
  slugIdParam,
  slugParam,
} from './torneios.schemas.js'

/**
 * Torneios (RF-04). Consulta pública; gestão pela organização (atlética dona
 * ou coordenação) — o "dono" é conferido no service (podeGerir).
 */
export const torneiosRoutes = Router()

const ator = (req: Request) => torneiosService.carregarAtor(req.usuario!)

torneiosRoutes.get('/torneios', async (_req: Request, res: Response) => {
  res.json({ torneios: await torneiosService.listar() })
})

torneiosRoutes.get('/torneios/:slug', autenticarSeHouver, async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  res.json({ torneio: await torneiosService.detalhar(slug, req.usuario ? await ator(req) : null) })
})

torneiosRoutes.post('/torneios', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const dados = criarTorneioSchema.parse(req.body)
  res.status(201).json({ torneio: await torneiosService.criar(await ator(req), dados, req.ip) })
})

torneiosRoutes.patch('/torneios/:slug', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  const dados = atualizarTorneioSchema.parse(req.body)
  res.json({ torneio: await torneiosService.atualizar(await ator(req), slug, dados, req.ip) })
})

torneiosRoutes.post('/torneios/:slug/equipes', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  const { equipeId } = inscreverEquipeSchema.parse(req.body)
  res.status(201).json({ inscricao: await torneiosService.inscreverEquipe(await ator(req), slug, equipeId, req.ip) })
})

torneiosRoutes.post('/torneios/:slug/equipes/:id/decidir', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug, id } = slugIdParam.parse(req.params)
  const { aprovar } = decidirSchema.parse(req.body)
  res.json({ inscricao: await torneiosService.decidirInscricao(await ator(req), slug, id, aprovar, req.ip) })
})

torneiosRoutes.post('/torneios/:slug/chave', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  res.json({ torneio: await torneiosService.gerarChave(await ator(req), slug, req.ip) })
})

torneiosRoutes.patch('/partidas/:id', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const dados = resultadoSchema.parse(req.body)
  res.json({ torneio: await torneiosService.registrarResultado(await ator(req), id, dados, req.ip) })
})

torneiosRoutes.post('/torneios/:slug/participar', autenticar, autorizar('ALUNO'), async (req: Request, res: Response) => {
  const { slug } = slugParam.parse(req.params)
  const { prova } = participarSchema.parse(req.body ?? {})
  res.status(201).json({ participacao: await torneiosService.participar(req.usuario!.id, slug, prova, req.ip) })
})

torneiosRoutes.patch('/torneios/:slug/participantes/:id', autenticar, autorizar('ADMIN', 'ATLETICA'), async (req: Request, res: Response) => {
  const { slug, id } = slugIdParam.parse(req.params)
  const dados = colocacaoSchema.parse(req.body)
  res.json({ torneio: await torneiosService.definirColocacao(await ator(req), slug, id, dados, req.ip) })
})
