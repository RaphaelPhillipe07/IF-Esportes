import { Router } from 'express'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as controller from './modalidades.controller.js'

/** Catálogo público (visitante) + cadastro/edição de turmas (somente ADMIN). */
export const modalidadesRoutes = Router()

modalidadesRoutes.get('/modalidades', controller.listar)
modalidadesRoutes.get('/modalidades/:slug', controller.detalhar)
modalidadesRoutes.post('/modalidades/:slug/turmas', autenticar, autorizar('ADMIN'), controller.criarTurma)
modalidadesRoutes.patch('/turmas/:id', autenticar, autorizar('ADMIN'), controller.atualizarTurma)
