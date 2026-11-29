import { z } from 'zod'
import { DiaSemana } from '../../generated/prisma/enums.js'

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:MM (ex.: 07:30).')

/** Cadastro de turma pela coordenação (RF-02.4 / tela 17). */
export const criarTurmaSchema = z
  .object({
    nome: z.string({ error: 'Informe o nome da turma.' }).trim().min(3, 'Nome muito curto.').max(60),
    semestre: z.string().regex(/^\d{4}\.[12]$/, 'Semestre no formato AAAA.1 ou AAAA.2.').default('2026.2'),
    local: z.string({ error: 'Informe o local.' }).trim().min(3, 'Informe o local.').max(120),
    dias: z
      .array(z.enum(DiaSemana), { error: 'Escolha os dias da semana.' })
      .min(1, 'Escolha pelo menos um dia.')
      .max(7)
      .transform((dias) => [...new Set(dias)]),
    horaInicio: hora,
    horaFim: hora,
    capacidade: z.coerce
      .number({ error: 'Informe a capacidade.' })
      .int('A capacidade é um número inteiro.')
      .min(1, 'Mínimo de 1 vaga.')
      .max(200, 'Máximo de 200 vagas.'),
  })
  .refine((turma) => turma.horaInicio < turma.horaFim, {
    path: ['horaFim'],
    message: 'O horário de término deve ser depois do início.',
  })

export const atualizarTurmaSchema = z
  .object({
    capacidade: z.coerce.number().int().min(1, 'Mínimo de 1 vaga.').max(200, 'Máximo de 200 vagas.').optional(),
    ativa: z.boolean().optional(),
  })
  .refine((dados) => dados.capacidade !== undefined || dados.ativa !== undefined, 'Nada para atualizar.')

export const slugParam = z.object({ slug: z.string().min(1).max(60) })
export const idParam = z.object({ id: z.uuid('Identificador inválido.') })

export type CriarTurmaInput = z.infer<typeof criarTurmaSchema>
export type AtualizarTurmaInput = z.infer<typeof atualizarTurmaSchema>
