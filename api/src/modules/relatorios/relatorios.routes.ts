import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { StatusInscricao } from '../../generated/prisma/enums.js'
import { anonimizarPessoa } from '../../lib/anonimizacao.js'
import { registrarLog } from '../../lib/auditoria.js'
import { gerarCsv } from '../../lib/csv.js'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import { listarAuditoria } from '../admin/admin.service.js'
import * as relatorios from './relatorios.service.js'

/** /api/relatorios — exclusivo da coordenação (RF-07, RF-08.3). */
export const relatoriosRoutes = Router()

relatoriosRoutes.use(autenticar, autorizar('ADMIN'))

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD.')
const semestreSchema = z.object({ semestre: z.string().regex(/^\d{4}\.[12]$/).optional() })
const filtroSchema = z.object({
  modalidade: z.string().max(60).optional(),
  turmaId: z.uuid().optional(),
  status: z.enum(StatusInscricao).optional(),
  de: data.optional(),
  ate: data.optional(),
})

/**
 * `?anonimizar=true` mascara nome/matrícula em inscritos e fila (R-02).
 * Usamos enum em vez de `z.coerce.boolean()` porque `"false"` viraria `true`.
 */
const anonimizarSchema = z.object({
  anonimizar: z.enum(['true', 'false', '1', '0']).optional().transform((valor) => valor === 'true' || valor === '1'),
})

const filtroComAnonimizarSchema = filtroSchema.extend({ anonimizar: anonimizarSchema.shape.anonimizar })

relatoriosRoutes.get('/painel', async (req: Request, res: Response) => {
  const { semestre } = semestreSchema.parse(req.query)
  res.json({ painel: await relatorios.painel(semestre ?? relatorios.semestreAtual()) })
})

relatoriosRoutes.get('/inscritos', async (req: Request, res: Response) => {
  const { anonimizar, ...filtros } = filtroComAnonimizarSchema.parse(req.query)
  const linhas = await relatorios.inscritos(filtros)
  res.json({ inscritos: anonimizar ? linhas.map(anonimizarPessoa) : linhas })
})

relatoriosRoutes.get('/fila', async (req: Request, res: Response) => {
  const { anonimizar } = anonimizarSchema.parse(req.query)
  const linhas = await relatorios.fila()
  res.json({ fila: anonimizar ? linhas.map(anonimizarPessoa) : linhas })
})

const formatarData = (valor: Date) => valor.toLocaleString('pt-BR', { timeZone: 'America/Maceio' })

/**
 * RF-08.1 / RF-08.3 — exportação CSV. Só ADMIN (middleware acima) e cada
 * download vira um registro de auditoria com o tipo, os filtros e o total.
 */
relatoriosRoutes.get('/exportar/:tipo', async (req: Request, res: Response) => {
  const { tipo } = z.object({ tipo: z.enum(['inscritos', 'fila', 'ocupacao', 'auditoria']) }).parse(req.params)
  let csv: string
  let total: number
  let filtros: Record<string, string | undefined> = {}
  let anonimizado = false

  if (tipo === 'inscritos') {
    const { anonimizar, ...filtrosInscritos } = filtroComAnonimizarSchema.parse(req.query)
    filtros = filtrosInscritos
    anonimizado = anonimizar
    const linhas = (await relatorios.inscritos(filtros)).map((linha) => (anonimizar ? anonimizarPessoa(linha) : linha))
    total = linhas.length
    csv = gerarCsv(
      anonimizar
        ? ['Aluno (anonimizado)', 'Matrícula (anonimizada)', 'Modalidade', 'Turma', 'Horário', 'Status', 'Solicitada em']
        : ['Aluno', 'Matrícula', 'Modalidade', 'Turma', 'Horário', 'Status', 'Solicitada em'],
      linhas.map((l) => [l.aluno, l.matricula, l.modalidade, l.turma, l.horario, l.status, formatarData(l.solicitadaEm)]),
    )
  } else if (tipo === 'fila') {
    const { anonimizar } = anonimizarSchema.parse(req.query)
    anonimizado = anonimizar
    const linhas = (await relatorios.fila()).map((linha) => (anonimizar ? anonimizarPessoa(linha) : linha))
    total = linhas.length
    csv = gerarCsv(
      anonimizar
        ? ['Modalidade', 'Turma', 'Posição', 'Aluno (anonimizado)', 'Matrícula (anonimizada)', 'Dias de espera', 'Na fila desde']
        : ['Modalidade', 'Turma', 'Posição', 'Aluno', 'Matrícula', 'Dias de espera', 'Na fila desde'],
      linhas.map((l) => [l.modalidade, l.turma, l.posicao, l.aluno, l.matricula, l.esperaDias, formatarData(l.desde)]),
    )
  } else if (tipo === 'ocupacao') {
    filtros = semestreSchema.parse(req.query)
    const linhas = await relatorios.ocupacao(filtros.semestre ?? relatorios.semestreAtual())
    total = linhas.length
    csv = gerarCsv(
      ['Modalidade', 'Turma', 'Local', 'Horário', 'Capacidade', 'Ocupadas', 'Fila', 'Ocupação (%)'],
      linhas.map((l) => [l.modalidade, l.turma, l.local, l.horario, l.capacidade, l.ocupadas, l.fila, l.percentual]),
    )
  } else {
    const logs = await listarAuditoria(500)
    total = logs.length
    csv = gerarCsv(
      ['Data', 'Usuário', 'Perfil', 'Ação', 'Entidade', 'ID', 'IP'],
      logs.map((l) => [formatarData(l.criadoEm), l.usuario?.nome ?? '—', l.usuario?.papel ?? '—', l.acao, l.entidade, l.entidadeId, l.ip]),
    )
  }

  await registrarLog({ usuarioId: req.usuario!.id, acao: 'EXPORTACAO_CSV', entidade: 'Relatorio', entidadeId: tipo, detalhes: { filtros, linhas: total, anonimizado }, ip: req.ip })
  const arquivo = `if-esportes-${tipo}-${new Date().toISOString().slice(0, 10)}.csv`
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${arquivo}"`)
  res.send(csv)
})
