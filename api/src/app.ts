import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env, emProducao } from './config/env.js'
import { prisma } from './lib/prisma.js'
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js'
import { adminRoutes } from './modules/admin/admin.routes.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { inscricoesRoutes } from './modules/inscricoes/inscricoes.routes.js'
import { modalidadesRoutes } from './modules/modalidades/modalidades.routes.js'
import { presencasRoutes } from './modules/presencas/presencas.routes.js'
import { equipesRoutes } from './modules/equipes/equipes.routes.js'
import { torneiosRoutes } from './modules/torneios/torneios.routes.js'
import { passaporteRoutes } from './modules/passaporte/passaporte.routes.js'
import { noticiasRoutes } from './modules/noticias/noticias.routes.js'
import { relatoriosRoutes } from './modules/relatorios/relatorios.routes.js'
import { espacosRoutes } from './modules/espacos/espacos.routes.js'
import { lojaRoutes } from './modules/loja/loja.routes.js'

/**
 * Monta a aplicação Express (sem abrir porta — os testes usam direto).
 *
 * Camadas: rotas (URL + middlewares de autenticação/autorização)
 *        → controllers (validam a entrada com Zod e formatam a resposta HTTP)
 *        → services (regras de negócio e transações)
 *        → Prisma Client (acesso ao PostgreSQL).
 */
export function criarApp() {
  const app = express()

  // Atrás de um proxy reverso (produção), req.ip passa a ser o IP real do cliente.
  if (emProducao) app.set('trust proxy', 1)

  app.use(helmet()) // cabeçalhos de segurança (CSP, nosniff, HSTS…) e remove X-Powered-By
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origem) => origem.trim()),
      credentials: true, // necessário para o cookie do refresh token
    }),
  )
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  // Saúde da API e do banco (painel da coordenação / monitoramento).
  app.get('/api/saude', async (_req, res) => {
    const banco = await prisma.$queryRaw`SELECT 1`.then(() => 'ok').catch(() => 'indisponivel')
    res.status(banco === 'ok' ? 200 : 503).json({ status: banco === 'ok' ? 'ok' : 'degradado', banco })
  })
  app.use('/api/auth', authRoutes)
  app.use('/api', modalidadesRoutes)
  app.use('/api', presencasRoutes)
  app.use('/api', torneiosRoutes)
  app.use('/api', passaporteRoutes)
  app.use('/api', noticiasRoutes)
  app.use('/api/equipes', equipesRoutes)
  app.use('/api/inscricoes', inscricoesRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/relatorios', relatoriosRoutes)
  app.use('/api/espacos', espacosRoutes)
  app.use('/api/loja', lojaRoutes)

  app.use(rotaNaoEncontrada)
  app.use(tratarErros)
  return app
}
