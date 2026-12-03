import type { Papel } from '../generated/prisma/enums.js'

declare global {
  namespace Express {
    interface Request {
      /** Preenchido pelo middleware `autenticar` a partir do JWT. */
      usuario?: { id: string; papel: Papel }
    }
  }
}

export {}
