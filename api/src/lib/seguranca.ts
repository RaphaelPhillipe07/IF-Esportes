import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import argon2 from 'argon2'

/**
 * Senhas: Argon2id (vencedor da Password Hashing Competition, recomendado
 * pela OWASP). O hash já inclui salt aleatório e os parâmetros de custo.
 * Parâmetros = mínimo recomendado pela OWASP (m=19 MiB, t=2, p=1).
 */
const ARGON2_OPCOES = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const

export function gerarHashSenha(senha: string) {
  return argon2.hash(senha, ARGON2_OPCOES)
}

export function conferirSenha(hash: string, senha: string) {
  return argon2.verify(hash, senha)
}

/**
 * Hash usado quando o e-mail do login não existe: mantém o tempo de resposta
 * parecido com o de um e-mail válido e evita enumeração de usuários.
 */
let hashFicticio: Promise<string> | undefined
export function hashFicticioSenha() {
  hashFicticio ??= gerarHashSenha(randomBytes(16).toString('hex'))
  return hashFicticio
}

/** SHA-256 em hex — para tokens/códigos aleatórios (alta entropia ou curta validade). */
export function sha256(valor: string) {
  return createHash('sha256').update(valor).digest('hex')
}

/** Comparação em tempo constante de dois hashes hex de mesmo tamanho. */
export function hashesIguais(a: string, b: string) {
  const bufA = Buffer.from(a, 'hex')
  const bufB = Buffer.from(b, 'hex')
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

/** Código OTP de 6 dígitos gerado com CSPRNG (crypto.randomInt). */
export function gerarCodigoOtp() {
  return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

/** Refresh token opaco: 256 bits aleatórios em base64url. */
export function gerarTokenOpaco() {
  return randomBytes(32).toString('base64url')
}
