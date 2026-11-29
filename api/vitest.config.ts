import 'dotenv/config'
import { defineConfig } from 'vitest/config'

const DATABASE_URL_TEST =
  process.env.DATABASE_URL_TEST ?? 'postgresql://ifesportes:ifesportes@localhost:5433/ifesportes_test'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    // Os arquivos compartilham o banco de teste: um de cada vez.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: DATABASE_URL_TEST,
      JWT_SECRET: process.env.JWT_SECRET ?? 'segredo-de-teste-com-mais-de-32-caracteres',
    },
  },
})
