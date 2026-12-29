import type { AddressInfo } from 'node:net'
import { connect } from 'node:net'
import type { FastifyInstance } from 'fastify'
import { afterEach, expect, test } from 'vitest'
import { buildApp } from '../src/app.ts'
import { openDb } from '../src/store/db.ts'

let app: FastifyInstance
afterEach(() => app.close())

const START = 'POST /api/login HTTP/1.1\r\nHost: test\r\n'

test.each([
  ['nothing', ''],
  ['half of the headers', START],
  [
    'half of the body',
    `${START}Content-Type: application/json\r\nContent-Length: 100\r\n\r\n{"password":`,
  ],
])(
  'closes a connection that sends only %s',
  async (_name, text) => {
    app = buildApp({
      db: openDb(':memory:'),
      passwordHash: 'not used',
      cookieSecret: 'not used',
      maxRequestMs: 100,
    })
    await app.listen({ port: 0 })
    const { port } = app.server.address() as AddressInfo

    const closed = new Promise((resolve) => {
      const socket = connect(port, '127.0.0.1', () => socket.write(text))
      socket.on('close', () => resolve('closed')).resume()
    })

    expect(await closed).toBe('closed')
  },
  2_000,
)

test('gives a request 10 seconds, and keeps at most 5,000 connections open', () => {
  app = buildApp({ db: openDb(':memory:'), passwordHash: 'not used', cookieSecret: 'not used' })

  expect(app.server).toMatchObject({
    requestTimeout: 10_000,
    headersTimeout: 10_000,
    maxConnections: 5_000,
  })
})
