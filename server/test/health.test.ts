import { expect, test } from 'vitest'
import { openDb } from '../src/store/db.ts'
import { testApp } from './app.ts'

test('health says ok when the database answers', async () => {
  const response = await testApp().inject('/api/health')

  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ status: 'ok' })
})

test('health says unavailable when the database is closed', async () => {
  const db = openDb(':memory:')
  const app = testApp(db)
  db.close()

  const response = await app.inject('/api/health')

  expect(response.statusCode).toBe(503)
  expect(response.json()).toEqual({ error: 'The database is not available' })
})

test('answers are never stored by the browser or by Vercel', async () => {
  const response = await testApp().inject('/api/health')

  expect(response.headers['cache-control']).toBe('no-store')
})
