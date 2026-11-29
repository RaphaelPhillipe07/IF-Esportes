import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'
import { env } from '../config/env.js'

/** Instância única do Prisma Client (pool de conexões compartilhado). */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
})

/** Cliente dentro de uma transação interativa (`prisma.$transaction(async (tx) => …)`). */
export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
