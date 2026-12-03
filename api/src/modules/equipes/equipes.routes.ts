import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { GeneroEquipe } from '../../generated/prisma/enums.js'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import { carregarAtor } from '../torneios/torneios.service.js'
import * as equipesService from './equipes.service.js'

/** /api/equipes — gestão de equipes e elencos pela atlética (ADMIN vê todas). */
export const equipesRoutes = Router()

equipesRoutes.use(autenticar, autorizar('ATLETICA', 'ADMIN'))

const criarSchema = z.object({
  nome: z.string({ error: 'Informe o nome da equipe.' }).trim().min(3, 'Nome muito curto.').max(80),
  modalidadeSlug: z.string({ error: 'Escolha a modalidade.' }).trim().min(1, 'Escolha a modalidade.'),
  genero: z.enum(GeneroEquipe, { error: 'Escolha a categoria.' }),
  tecnico: z.string({ error: 'Informe o técnico.' }).trim().min(3, 'Informe o técnico.').max(120),
  atleticaId: z.uuid().optional(),
})
const atletaSchema = z.object({
  matricula: z.string({ error: 'Informe a matrícula.' }).trim().regex(/^\d{5,20}$/, 'Matrícula inválida.'),
  posicao: z.string().trim().max(40).optional(),
})
const idParam = z.object({ id: z.uuid('Identificador inválido.') })
const atletaParam = z.object({ id: z.uuid(), usuarioId: z.uuid() })

equipesRoutes.get('/', async (req: Request, res: Response) => {
  res.json({ equipes: await equipesService.listar(await carregarAtor(req.usuario!)) })
})

equipesRoutes.post('/', async (req: Request, res: Response) => {
  const dados = criarSchema.parse(req.body)
  res.status(201).json({ equipe: await equipesService.criar(await carregarAtor(req.usuario!), dados, req.ip) })
})

equipesRoutes.post('/:id/atletas', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const dados = atletaSchema.parse(req.body)
  res.status(201).json({ atleta: await equipesService.adicionarAtleta(await carregarAtor(req.usuario!), id, dados, req.ip) })
})

equipesRoutes.delete('/:id/atletas/:usuarioId', async (req: Request, res: Response) => {
  const { id, usuarioId } = atletaParam.parse(req.params)
  await equipesService.removerAtleta(await carregarAtor(req.usuario!), id, usuarioId, req.ip)
  res.status(204).end()
})
