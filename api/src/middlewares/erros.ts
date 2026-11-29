import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { Prisma } from '../generated/prisma/client.js'
import { AppError } from '../lib/erros.js'

/** 404 para rotas inexistentes da API. */
export function rotaNaoEncontrada(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'ROTA_NAO_ENCONTRADA', `Rota ${req.method} ${req.path} não existe.`))
}

/**
 * Tratamento centralizado de erros. Express 5 encaminha para cá também as
 * exceções de handlers async. Nenhum detalhe interno (stack, SQL) vaza para o
 * cliente: erros inesperados viram 500 genérico e são logados no servidor.
 */
export function tratarErros(erro: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (erro instanceof AppError) {
    return res.status(erro.status).json({
      erro: { codigo: erro.codigo, mensagem: erro.message, ...(erro.campos ? { campos: erro.campos } : {}) },
    })
  }

  // Entrada inválida (schemas Zod nos controllers) → 400 com erros por campo.
  if (erro instanceof z.ZodError) {
    return res.status(400).json({
      erro: {
        codigo: 'DADOS_INVALIDOS',
        mensagem: 'Revise os campos destacados.',
        campos: z.flattenError(erro).fieldErrors,
      },
    })
  }

  // Violação de unicidade que escapou das checagens do service (ex.: corrida).
  if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
    return res.status(409).json({ erro: { codigo: 'REGISTRO_DUPLICADO', mensagem: 'Registro já existe.' } })
  }

  // JSON malformado no corpo da requisição.
  if (erro instanceof SyntaxError && 'body' in erro) {
    return res.status(400).json({ erro: { codigo: 'JSON_INVALIDO', mensagem: 'Corpo da requisição inválido.' } })
  }

  console.error('[erro não tratado]', erro)
  return res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro inesperado. Tente novamente.' } })
}
