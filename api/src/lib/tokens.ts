import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import type { Papel } from '../generated/prisma/enums.js'

/**
 * Token de acesso: JWT assinado com HMAC-SHA256 (HS256), curta duração
 * (ACCESS_TOKEN_MINUTOS, padrão 15 min). Carrega só o necessário para
 * autorizar: id do usuário (`sub`) e papel. O front guarda este token apenas
 * em memória — nunca em localStorage.
 */
const ISSUER = 'if-esportes-api'
const AUDIENCE = 'if-esportes-web'

export type ClaimsAcesso = { sub: string; papel: Papel }

export function assinarTokenAcesso(usuario: { id: string; papel: Papel }) {
  return jwt.sign({ papel: usuario.papel }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: usuario.id,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: env.ACCESS_TOKEN_MINUTOS * 60,
  })
}

/** Lança erro se a assinatura, o emissor, o público ou a validade não baterem. */
export function verificarTokenAcesso(token: string): ClaimsAcesso {
  // `algorithms` fixo impede ataques de troca de algoritmo (ex.: "alg: none").
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
  })
  if (typeof payload === 'string' || !payload.sub || typeof payload.papel !== 'string') {
    throw new Error('Token sem as claims esperadas')
  }
  return { sub: payload.sub, papel: payload.papel as Papel }
}
