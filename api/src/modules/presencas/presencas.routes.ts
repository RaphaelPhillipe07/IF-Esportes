import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as presencasService from './presencas.service.js'
import { chamadaQuerySchema, checkinSchema, idParam, justificarSchema, registrarChamadaSchema } from './presencas.schemas.js'

/** Presença e frequência: o aluno faz check-in e justifica; a coordenação faz a chamada. */
export const presencasRoutes = Router()

// autenticar por rota (e não router.use): este router fica montado em /api.

// Aluno-atleta
presencasRoutes.get('/presencas/minhas', autenticar, autorizar('ALUNO'), async (req: Request, res: Response) => {
  res.json(await presencasService.minhasPresencas(req.usuario!.id))
})

presencasRoutes.post('/presencas/checkin', autenticar, autorizar('ALUNO'), async (req: Request, res: Response) => {
  const { turmaId } = checkinSchema.parse(req.body)
  res.status(201).json({ presenca: await presencasService.checkin(req.usuario!.id, turmaId, req.ip) })
})

presencasRoutes.post('/presencas/:id/justificar', autenticar, autorizar('ALUNO'), async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params)
  const dados = justificarSchema.parse(req.body)
  res.json({ presenca: await presencasService.justificarFalta(req.usuario!.id, id, dados, req.ip) })
})

// Coordenação
const turmaParam = z.object({ id: z.uuid('Turma inválida.') })

presencasRoutes.get('/turmas/:id/chamada', autenticar, autorizar('ADMIN'), async (req: Request, res: Response) => {
  const { id } = turmaParam.parse(req.params)
  const { data } = chamadaQuerySchema.parse(req.query)
  res.json({ chamada: await presencasService.obterChamada(id, data) })
})

presencasRoutes.put('/turmas/:id/chamada', autenticar, autorizar('ADMIN'), async (req: Request, res: Response) => {
  const { id } = turmaParam.parse(req.params)
  const { data, registros } = registrarChamadaSchema.parse(req.body)
  res.json({ resultado: await presencasService.registrarChamada(req.usuario!.id, id, data, registros, req.ip) })
})
