import Database from 'better-sqlite3'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.ts'

function appWithRoutes() {
  const app = buildApp({ db: new Database(':memory:') })
  app.get('/broken', () => {
    throw new Error('SQLITE_ERROR: secret table name')
  })
  app.post('/echo', (request) => request.body)
  return app
}

test('an unknown route answers with one error message', async () => {
  const response = await appWithRoutes().inject('/api/nope')

  expect(response.statusCode).toBe(404)
  expect(response.json()).toEqual({ error: 'Not found' })
})

test('an unexpected error does not show its details', async () => {
  const response = await appWithRoutes().inject('/broken')

  expect(response.statusCode).toBe(500)
  expect(response.json()).toEqual({ error: 'Something went wrong. Please try again.' })
})

test('a request the server cannot read stays a 400', async () => {
  const response = await appWithRoutes().inject({
    method: 'POST',
    url: '/echo',
    headers: { 'content-type': 'application/json' },
    payload: '{ not json',
  })

  expect(response.statusCode).toBe(400)
  expect(response.json()).toEqual({ error: expect.any(String) })
})
