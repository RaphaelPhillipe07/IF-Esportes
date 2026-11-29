import { Router } from 'express'
import { autenticar, autorizar } from '../../middlewares/autenticacao.js'
import * as controller from './inscricoes.controller.js'

/** /api/inscricoes — todas as rotas exigem login; cada uma restringe o papel. */
export const inscricoesRoutes = Router()

inscricoesRoutes.use(autenticar)

// Aluno-atleta
inscricoesRoutes.post('/', autorizar('ALUNO'), controller.solicitar)
inscricoesRoutes.get('/minhas', autorizar('ALUNO'), controller.listarMinhas)
inscricoesRoutes.post('/:id/confirmar', autorizar('ALUNO'), controller.confirmar)
// Cancelar: dono da inscrição (verificado no service) ou coordenação
inscricoesRoutes.post('/:id/cancelar', autorizar('ALUNO', 'ADMIN'), controller.cancelar)

// Gestão: coordenação e atlética
inscricoesRoutes.get('/', autorizar('ADMIN', 'ATLETICA'), controller.listarGestao)
inscricoesRoutes.post('/:id/homologar', autorizar('ADMIN', 'ATLETICA'), controller.homologar)
