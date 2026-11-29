import { Router } from 'express'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as controller from './modalidades.controller.js'

/** Catálogo público (visitante) + cadastro/edição de modalidades e turmas (somente ADMIN). */
export const modalidadesRoutes = Router()

modalidadesRoutes.get('/modalidades', controller.listar)
modalidadesRoutes.get('/modalidades/:slug', controller.detalhar)
modalidadesRoutes.post('/modalidades', autenticar, autorizar('ADMIN'), controller.criarModalidade)
modalidadesRoutes.patch('/modalidades/:slug', autenticar, autorizar('ADMIN'), controller.atualizarModalidade)
modalidadesRoutes.post('/modalidades/:slug/turmas', autenticar, autorizar('ADMIN'), controller.criarTurma)
modalidadesRoutes.patch('/turmas/:id', autenticar, autorizar('ADMIN'), controller.atualizarTurma)
