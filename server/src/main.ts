import { buildApp } from './app.ts'
import { openDb } from './store/db.ts'

const db = openDb(process.env.DATABASE_PATH ?? 'salary.db')
const app = buildApp({ db, logger: true })

await app.listen({
  host: process.env.HOST ?? '127.0.0.1',
  port: Number(process.env.PORT ?? 3000),
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    db.close()
  })
}
