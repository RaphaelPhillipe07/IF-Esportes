import type { Request, Response } from 'express'
import * as inscricoesService from './inscricoes.service.js'
import { cancelarSchema, filtroGestaoSchema, idParam, solicitarSchema } from './inscricoes.schemas.js'

export async function solicitar(req: Request, res: Response) {
  const { turmaId } = solicitarSchema.parse(req.body)
  res.status(201).json({ inscricao: await inscricoesService.solicitar(req.usuario!.id, turmaId, req.ip) })
}

export async function listarMinhas(req: Request, res: Response) {
  res.json({ inscricoes: await inscricoesService.listarMinhas(req.usuario!.id) })
}

export async function cancelar(req: Request, res: Response) {
  const { id } = idParam.parse(req.params)
  const { motivo } = cancelarSchema.parse(req.body ?? {})
  res.json({ inscricao: await inscricoesService.cancelar(req.usuario!, id, motivo, req.ip) })
}

export async function confirmar(req: Request, res: Response) {
  const { id } = idParam.parse(req.params)
  res.json({ inscricao: await inscricoesService.confirmarVaga(req.usuario!.id, id, req.ip) })
}

export async function listarGestao(req: Request, res: Response) {
  const filtro = filtroGestaoSchema.parse(req.query)
  res.json({ inscricoes: await inscricoesService.listarParaGestao(filtro) })
}

export async function homologar(req: Request, res: Response) {
  const { id } = idParam.parse(req.params)
  res.json({ inscricao: await inscricoesService.homologar(req.usuario!.id, id, req.ip) })
}
