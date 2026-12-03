import 'dotenv/config'
import { z } from 'zod'

/**
 * Variáveis de ambiente validadas na inicialização. Se algo obrigatório
 * faltar (ex.: JWT_SECRET fraco), a API nem sobe — falha cedo e explícita.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres'),
  ACCESS_TOKEN_MINUTOS: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_DIAS: z.coerce.number().int().positive().default(7),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('IF Esportes <no-reply@ifal.edu.br>'),
})

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  console.error('Variáveis de ambiente inválidas:', z.flattenError(parsed.error).fieldErrors)
  process.exit(1)
}

export const env = parsed.data
export const emProducao = env.NODE_ENV === 'production'
