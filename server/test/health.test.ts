import Database from 'better-sqlite3'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.ts'

test('health says ok when the database answers', async () => {
  const app = buildApp({ db: new Database(':memory:') })

  const response = await app.inject('/api/health')

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ status: 'ok' })
})

test('health says unavailable when the database is closed', async () => {
  const db = new Database(':memory:')
  const app = buildApp({ db })
  db.close()

  const response = await app.inject('/api/health')

  expect(response.statusCode).toBe(503)
  expect(response.json()).toEqual({ error: 'The database is not available' })
})
