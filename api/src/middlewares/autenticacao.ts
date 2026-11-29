import type { NextFunction, Request, Response } from 'express'
import type { Papel } from '../generated/prisma/enums.js'
import { naoAutenticado, semPermissao } from '../lib/erros.js'
import { verificarTokenAcesso } from '../lib/tokens.js'

/**
 * Autenticação: exige `Authorization: Bearer <jwt>` válido e preenche
 * `req.usuario`. Sem token, token expirado ou adulterado → 401.
 */
export function autenticar(req: Request, _res: Response, next: NextFunction) {
  const [esquema, token] = (req.headers.authorization ?? '').split(' ')
  if (esquema !== 'Bearer' || !token) throw naoAutenticado()

  try {
    const claims = verificarTokenAcesso(token)
    req.usuario = { id: claims.sub, papel: claims.papel }
  } catch {
    throw naoAutenticado('Sessão expirada ou inválida. Faça login novamente.')
  }
  next()
}

/**
 * Autenticação opcional para rotas públicas que mostram mais coisas a quem
 * está logado (ex.: o organizador vê a chave antes de publicar). Token
 * inválido é simplesmente ignorado.
 */
export function autenticarSeHouver(req: Request, _res: Response, next: NextFunction) {
  const [esquema, token] = (req.headers.authorization ?? '').split(' ')
  if (esquema === 'Bearer' && token) {
    try {
      const claims = verificarTokenAcesso(token)
      req.usuario = { id: claims.sub, papel: claims.papel }
    } catch {
      // segue como visitante
    }
  }
  next()
}

/**
 * Autorização (RBAC, RF-01.4): libera a rota apenas para os papéis listados.
 * Sempre usado depois de `autenticar`. Papel fora da lista → 403.
 *
 *   router.post('/turmas', autenticar, autorizar('ADMIN'), controller.criar)
 */
export function autorizar(...papeis: Papel[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario) throw naoAutenticado()
    if (!papeis.includes(req.usuario.papel)) throw semPermissao()
    next()
  }
}
