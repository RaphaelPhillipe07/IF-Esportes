import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import { carregarAtor } from '../torneios/torneios.service.js'
import * as espacosService from './espacos.service.js'

/** /api/espacos — consulta e reserva pela coordenação e atléticas; cadastro só ADMIN. */
export const espacosRoutes = Router()

espacosRoutes.use(autenticar, autorizar('ADMIN', 'ATLETICA'))

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM.')
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD.')
const idParam = z.object({ id: z.uuid('Identificador inválido.') })

espacosRoutes.get('/', async (_req: Request, res: Response) => {
  res.json({ espacos: await espacosService.listar() })
})

espacosRoutes.post('/', autorizar('ADMIN'), async (req: Request, res: Response) => {
  const dados = z
    .object({
      nome: z.string({ error: 'Informe o nome.' }).trim().min(3, 'Nome muito curto.').max(120),
      tipo: z.string({ error: 'Informe o tipo.' }).trim().min(3, 'Informe o tipo.').max(60),
      capacidade: z.coerce.number().int().min(1, 'Capacidade mínima de 1.').max(5000),
      responsavel: z.string({ error: 'Informe o responsável.' }).trim().min(3, 'Informe o responsável.').max(120),
    })
    .parse(req.body)
  res.status(201).json({ espaco: await espacosService.criar(req.usuario!.id, dados, req.ip) })
})

espacosRoutes.get('/:id/agenda', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const { semana } = z.object({ semana: data.optional() }).parse(req.query)
  res.json({ agenda: await espacosService.agenda(id, semana) })
})

espacosRoutes.post('/:id/reservas', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const dados = z
    .object({
      data,
      horaInicio: hora,
      horaFim: hora,
      finalidade: z.string({ error: 'Informe a finalidade.' }).trim().min(5, 'Descreva a finalidade.').max(160),
    })
    .refine((reserva) => reserva.horaInicio < reserva.horaFim, { path: ['horaFim'], message: 'O término deve ser depois do início.' })
    .parse(req.body)
  res.status(201).json({ reserva: await espacosService.reservar(await carregarAtor(req.usuario!), id, dados, req.ip) })
})

espacosRoutes.post('/reservas/:id/cancelar', async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  await espacosService.cancelarReserva(await carregarAtor(req.usuario!), id, req.ip)
  res.status(204).end()
})
