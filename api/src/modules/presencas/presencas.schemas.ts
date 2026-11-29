import { z } from 'zod'

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD.')

export const checkinSchema = z.object({ turmaId: z.uuid('Turma inválida.') })

export const justificarSchema = z.object({
  justificativa: z
    .string({ error: 'Descreva o motivo da falta.' })
    .trim()
    .min(5, 'Descreva o motivo da falta.')
    .max(500, 'Máximo de 500 caracteres.'),
  anexoUrl: z.url('Link do comprovante inválido.').max(300).optional(),
})

export const chamadaQuerySchema = z.object({ data })

export const registrarChamadaSchema = z.object({
  data,
  registros: z
    .array(
      z.object({
        usuarioId: z.uuid(),
        // Na chamada a coordenação marca presença ou falta; a justificativa é do aluno.
        status: z.enum(['PRESENTE', 'FALTA']),
      }),
    )
    .min(1, 'Marque pelo menos um aluno.')
    .max(300),
})

export const idParam = z.object({ id: z.uuid('Identificador inválido.') })
