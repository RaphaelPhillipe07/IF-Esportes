import type { Request, Response } from 'express'
import * as modalidadesService from './modalidades.service.js'
import {
  atualizarModalidadeSchema,
  atualizarTurmaSchema,
  criarModalidadeSchema,
  criarTurmaSchema,
  idParam,
  slugParam,
} from './modalidades.schemas.js'

export async function listar(_req: Request, res: Response) {
  res.json({ modalidades: await modalidadesService.listar() })
}

export async function detalhar(req: Request, res: Response) {
  const { slug } = slugParam.parse(req.params)
  res.json({ modalidade: await modalidadesService.detalhar(slug) })
}

export async function criarTurma(req: Request, res: Response) {
  const { slug } = slugParam.parse(req.params)
  const dados = criarTurmaSchema.parse(req.body)
  res.status(201).json({ turma: await modalidadesService.criarTurma(slug, dados, req.usuario!.id, req.ip) })
}

export async function atualizarTurma(req: Request, res: Response) {
  const { id } = idParam.parse(req.params)
  const dados = atualizarTurmaSchema.parse(req.body)
  res.json({ turma: await modalidadesService.atualizarTurma(id, dados, req.usuario!.id, req.ip) })
}

export async function criarModalidade(req: Request, res: Response) {
  const dados = criarModalidadeSchema.parse(req.body)
  res.status(201).json({ modalidade: await modalidadesService.criarModalidade(dados, req.usuario!.id, req.ip) })
}

export async function atualizarModalidade(req: Request, res: Response) {
  const { slug } = slugParam.parse(req.params)
  const dados = atualizarModalidadeSchema.parse(req.body)
  res.json({ modalidade: await modalidadesService.atualizarModalidade(slug, dados, req.usuario!.id, req.ip) })
}
