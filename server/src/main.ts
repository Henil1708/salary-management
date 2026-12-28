import { z } from 'zod'
import { buildApp } from './app.ts'
import { openDb } from './store/db.ts'

const env = z
  .object({
    DATABASE_PATH: z.string().default('salary.db'),
    HOST: z.string().default('127.0.0.1'),
    PORT: z.coerce.number().default(3000),
    PASSWORD_HASH: z.string().regex(/^[\w-]{22}\.[\w-]{43}$/, 'Run: npm run hash-password'),
    COOKIE_SECRET: z.string().min(32),
  })
  .safeParse(process.env)
if (!env.success) {
  console.error(`The settings are not complete. See .env.example.\n${z.prettifyError(env.error)}`)
  process.exit(1)
}

const { DATABASE_PATH, HOST, PORT, PASSWORD_HASH, COOKIE_SECRET } = env.data
const db = openDb(DATABASE_PATH)
const app = buildApp({
  db,
  passwordHash: PASSWORD_HASH,
  cookieSecret: COOKIE_SECRET,
  logger: true,
})

await app.listen({ host: HOST, port: PORT })

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    db.close()
  })
}
