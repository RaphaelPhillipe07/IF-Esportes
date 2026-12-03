import { execSync } from 'node:child_process'
import 'dotenv/config'

/** Aplica as migrations no banco de teste antes de rodar a suíte. */
export default function setup() {
  const url = process.env.DATABASE_URL_TEST ?? 'postgresql://ifesportes:ifesportes@localhost:5433/ifesportes_test'
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } })
}
