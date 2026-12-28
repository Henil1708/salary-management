import { randomBytes } from 'node:crypto'
import { seed } from '../server/scripts/seed.ts'
import { buildApp } from '../server/src/app.ts'
import { hashPassword } from '../server/src/password.ts'
import { openDb } from '../server/src/store/db.ts'
import { API_PORT, PASSWORD } from './settings.ts'

// The real server with all 10,000 employees, in memory. Every run starts fresh.
const db = openDb(':memory:')
seed(db)

const app = buildApp({
  db,
  passwordHash: await hashPassword(PASSWORD),
  cookieSecret: randomBytes(32).toString('base64url'),
  logger: false,
})
await app.listen({ host: '127.0.0.1', port: API_PORT })
