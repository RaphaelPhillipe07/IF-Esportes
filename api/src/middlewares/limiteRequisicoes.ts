import type { Request } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'
import { AppError } from '../lib/erros.js'

/**
 * Rate limit (RNF-03) contra força bruta e abuso de envio de e-mail.
 * Contadores em memória — suficiente para uma instância; com várias
 * instâncias, trocar o store por Redis.
 */
function limitador(opcoes: {
  janelaMin: number
  limite: number
  chave?: (req: Request) => string
  /** Desliga em `npm test` para não interferir nos demais casos (há teste próprio para o login). */
  ignorarEmTeste?: boolean
}) {
  return rateLimit({
    windowMs: opcoes.janelaMin * 60_000,
    limit: opcoes.limite,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: opcoes.chave,
    skip: () => Boolean(opcoes.ignorarEmTeste) && env.NODE_ENV === 'test',
    handler: (_req, _res, next) =>
      next(new AppError(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Aguarde alguns minutos e tente novamente.')),
  })
}

const ip = (req: Request) => ipKeyGenerator(req.ip ?? '0.0.0.0')
const emailDoCorpo = (req: Request) => String(req.body?.email ?? '').trim().toLowerCase()

/** Login: 5 tentativas por IP + e-mail a cada 15 min. */
export const limiteLogin = limitador({
  janelaMin: 15,
  limite: 5,
  chave: (req) => `${ip(req)}:${emailDoCorpo(req)}`,
})

/** Cadastro: 10 contas por IP por hora. */
export const limiteCadastro = limitador({ janelaMin: 60, limite: 10, chave: ip, ignorarEmTeste: true })

/** Verificação/reenvio de OTP e recuperação de senha: 10 por IP a cada 15 min. */
export const limiteCodigo = limitador({ janelaMin: 15, limite: 10, chave: ip, ignorarEmTeste: true })
