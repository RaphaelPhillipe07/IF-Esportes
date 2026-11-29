import { Router } from 'express'
import { autenticar } from '../../middlewares/autenticacao.js'
import { limiteCadastro, limiteCodigo, limiteLogin } from '../../middlewares/limiteRequisicoes.js'
import * as controller from './auth.controller.js'

/** /api/auth — rotas públicas de identidade, com rate limit; `/eu` exige token. */
export const authRoutes = Router()

authRoutes.post('/cadastro', limiteCadastro, controller.cadastrar)
authRoutes.post('/verificar-email', limiteCodigo, controller.verificarEmail)
authRoutes.post('/reenviar-codigo', limiteCodigo, controller.reenviarCodigo)
authRoutes.post('/login', limiteLogin, controller.login)
authRoutes.post('/refresh', controller.renovar)
authRoutes.post('/logout', controller.logout)
authRoutes.post('/esqueci-senha', limiteCodigo, controller.esqueciSenha)
authRoutes.post('/redefinir-senha', limiteCodigo, controller.redefinirSenha)
authRoutes.get('/eu', autenticar, controller.eu)
