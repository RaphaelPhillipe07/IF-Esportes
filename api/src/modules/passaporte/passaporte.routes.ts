import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as passaporteService from './passaporte.service.js'

/** Passaporte esportivo (RF-05) e ranking de atividades (RF-15). */
export const passaporteRoutes = Router()

passaporteRoutes.get('/passaporte', autenticar, autorizar('ALUNO'), async (req: Request, res: Response) => {
  res.json({ passaporte: await passaporteService.passaporte(req.usuario!.id) })
})

passaporteRoutes.get('/ranking', autenticar, async (req: Request, res: Response) => {
  const { mes } = z.object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM.').optional() }).parse(req.query)
  res.json({ ranking: await passaporteService.ranking(mes, req.usuario!.id) })
})
