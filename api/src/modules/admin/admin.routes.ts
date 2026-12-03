import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { Papel } from '../../generated/prisma/enums.js'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as adminService from './admin.service.js'

/** /api/admin — exclusivo da coordenação (ADMIN). */
export const adminRoutes = Router()

adminRoutes.use(autenticar, autorizar('ADMIN'))

adminRoutes.get('/usuarios', async (req: Request, res: Response) => {
  const { busca } = z.object({ busca: z.string().trim().max(80).optional() }).parse(req.query)
  res.json({ usuarios: await adminService.listarUsuarios(busca) })
})

adminRoutes.patch('/usuarios/:id/papel', async (req: Request, res: Response) => {
  const { id } = z.object({ id: z.uuid('Identificador inválido.') }).parse(req.params)
  const { papel, atleticaId } = z
    .object({ papel: z.enum(Papel, { error: 'Papel inválido.' }), atleticaId: z.uuid().optional() })
    .parse(req.body)
  res.json({ usuario: await adminService.alterarPapel(req.usuario!.id, id, papel, atleticaId, req.ip) })
})

adminRoutes.get('/atleticas', async (_req: Request, res: Response) => {
  res.json({ atleticas: await adminService.listarAtleticas() })
})

adminRoutes.post('/atleticas', async (req: Request, res: Response) => {
  const dados = z
    .object({
      nome: z.string({ error: 'Informe o nome.' }).trim().min(3, 'Nome muito curto.').max(80),
      curso: z.string().trim().max(120).optional(),
    })
    .parse(req.body)
  res.status(201).json({ atletica: await adminService.criarAtletica(req.usuario!.id, dados, req.ip) })
})

adminRoutes.get('/auditoria', async (req: Request, res: Response) => {
  const { limite } = z.object({ limite: z.coerce.number().int().min(1).max(500).default(100) }).parse(req.query)
  res.json({ logs: await adminService.listarAuditoria(limite) })
})
