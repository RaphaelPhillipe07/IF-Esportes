import type { CookieOptions, Request, Response } from 'express'
import { emProducao, env } from '../../config/env.js'
import * as authService from './auth.service.js'
import {
  cadastroSchema,
  esqueciSenhaSchema,
  loginSchema,
  redefinirSenhaSchema,
  reenviarCodigoSchema,
  verificarEmailSchema,
} from './auth.schemas.js'

/**
 * Cookie do refresh token:
 * - httpOnly: JavaScript da página não lê (protege contra roubo via XSS);
 * - secure em produção: só trafega em HTTPS;
 * - sameSite (COOKIE_SAMESITE): 'strict' por padrão, o navegador não envia em
 *   requisições de outros sites (CSRF). Em produção com front e API em domínios
 *   diferentes (GitHub Pages + Render) precisa ser 'none' (sempre com secure),
 *   e o CORS (CORS_ORIGIN + credentials) restringe quem lê as respostas;
 * - path /api/auth: só vai para as rotas de sessão, não para o resto da API.
 */
export const COOKIE_REFRESH = 'ife_refresh'

const opcoesCookie: CookieOptions = {
  httpOnly: true,
  secure: emProducao,
  sameSite: env.COOKIE_SAMESITE,
  path: '/api/auth',
}

const contexto = (req: Request): authService.ContextoRequisicao => ({
  ip: req.ip,
  userAgent: req.get('user-agent'),
})

/** Grava o refresh token no cookie e devolve só o token de acesso e o usuário no corpo. */
function responderSessao(res: Response, sessao: Awaited<ReturnType<typeof authService.login>>) {
  res.cookie(COOKIE_REFRESH, sessao.refreshToken, { ...opcoesCookie, expires: sessao.refreshExpiraEm })
  res.json({ accessToken: sessao.accessToken, usuario: sessao.usuario })
}

export async function cadastrar(req: Request, res: Response) {
  const dados = cadastroSchema.parse(req.body)
  const usuario = await authService.cadastrar(dados, contexto(req))
  res.status(201).json({
    usuario,
    mensagem: `Enviamos um código de 6 dígitos para ${usuario.email}.`,
  })
}

export async function verificarEmail(req: Request, res: Response) {
  const { email, codigo } = verificarEmailSchema.parse(req.body)
  responderSessao(res, await authService.verificarEmail(email, codigo, contexto(req)))
}

export async function reenviarCodigo(req: Request, res: Response) {
  const { email } = reenviarCodigoSchema.parse(req.body)
  await authService.reenviarCodigo(email)
  res.status(202).json({ mensagem: 'Se houver um cadastro pendente para este e-mail, um novo código foi enviado.' })
}

export async function login(req: Request, res: Response) {
  const { email, senha } = loginSchema.parse(req.body)
  responderSessao(res, await authService.login(email, senha, contexto(req)))
}

export async function renovar(req: Request, res: Response) {
  try {
    responderSessao(res, await authService.renovarSessao(req.cookies?.[COOKIE_REFRESH], contexto(req)))
  } catch (erro) {
    res.clearCookie(COOKIE_REFRESH, opcoesCookie)
    throw erro
  }
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[COOKIE_REFRESH], contexto(req))
  res.clearCookie(COOKIE_REFRESH, opcoesCookie)
  res.status(204).end()
}

export async function eu(req: Request, res: Response) {
  res.json({ usuario: await authService.usuarioAtual(req.usuario!.id) })
}

export async function esqueciSenha(req: Request, res: Response) {
  const { email } = esqueciSenhaSchema.parse(req.body)
  await authService.solicitarRecuperacao(email)
  res.status(202).json({ mensagem: 'Se o e-mail estiver cadastrado, enviamos um código de recuperação.' })
}

export async function redefinirSenha(req: Request, res: Response) {
  const { email, codigo, novaSenha } = redefinirSenhaSchema.parse(req.body)
  await authService.redefinirSenha(email, codigo, novaSenha, contexto(req))
  res.clearCookie(COOKIE_REFRESH, opcoesCookie)
  res.status(204).end()
}
