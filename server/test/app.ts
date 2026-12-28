import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app.ts'
import { hashPassword } from '../src/password.ts'
import { openDb } from '../src/store/db.ts'

export const PASSWORD = 'only-used-in-tests'
const passwordHash = await hashPassword(PASSWORD)

export function testApp(db = openDb(':memory:'), hash = passwordHash): FastifyInstance {
  return buildApp({
    db,
    passwordHash: hash,
    cookieSecret: 'test-secret-with-at-least-32-characters',
  })
}

export const login = (app: FastifyInstance, password = PASSWORD) =>
  app.inject({ method: 'POST', url: '/api/login', payload: { password } })
