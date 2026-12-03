import type { Prisma } from '../generated/prisma/client.js'
import { prisma, type Tx } from './prisma.js'

type RegistroLog = {
  usuarioId?: string | null
  acao: string
  entidade: string
  entidadeId?: string | null
  /** Antes/depois e contexto. Nunca inclua senha, token, código OTP ou CPF. */
  detalhes?: Prisma.InputJsonValue
  ip?: string | null
}

/** Registra uma ação no log de auditoria (RN-03 / RF-08.3). Aceita a transação corrente. */
export function registrarLog(registro: RegistroLog, cliente: Tx | typeof prisma = prisma) {
  return cliente.logAuditoria.create({
    data: {
      usuarioId: registro.usuarioId ?? null,
      acao: registro.acao,
      entidade: registro.entidade,
      entidadeId: registro.entidadeId ?? null,
      detalhes: registro.detalhes,
      ip: registro.ip ?? null,
    },
  })
}
