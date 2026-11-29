import { z } from 'zod'
import { StatusInscricao } from '../../generated/prisma/enums.js'

export const solicitarSchema = z.object({
  turmaId: z.uuid('Turma inválida.'),
  // RF-03.1: o aluno precisa aceitar o regulamento explicitamente.
  aceiteRegulamento: z.literal(true, { error: 'É preciso aceitar o regulamento da modalidade.' }),
})

export const cancelarSchema = z.object({
  motivo: z.string().trim().max(300, 'Motivo muito longo.').optional(),
})

export const filtroGestaoSchema = z.object({
  status: z.enum(StatusInscricao).optional(),
  turmaId: z.uuid().optional(),
})

export const idParam = z.object({ id: z.uuid('Identificador inválido.') })
