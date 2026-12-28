import cookie from '@fastify/cookie'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { checkPassword, MAX_PASSWORD_LENGTH } from '../password.ts'

declare module 'fastify' {
  interface FastifyContextConfig {
    /** The route works without a login. */
    public?: boolean
  }
}

const SESSION_SECONDS = 8 * 60 * 60
const MAX_WRONG = 10
const MINUTE = 60_000

const loginBody = z.object({ password: z.string().max(MAX_PASSWORD_LENGTH) })

export type AuthOptions = { passwordHash: string; cookieSecret: string }

/** Adds login and logout, and closes every route that is not marked as public. */
export function addAuth(app: FastifyInstance, { passwordHash, cookieSecret }: AuthOptions): void {
  app.register(cookie, { secret: cookieSecret })

  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.config.public || request.is404) return
    const session = request.unsignCookie(request.cookies.session ?? '')
    if (!session.valid || !(Number(session.value) > Date.now())) {
      return reply.code(401).send({ error: 'Please log in.' })
    }
  })

  // Counted for everyone together: behind the proxy, the visitor's address cannot be trusted.
  let wrongTries: number[] = []

  app.post('/api/login', { config: { public: true } }, async (request, reply) => {
    const { password } = loginBody.parse(request.body)

    // Unlike Date.now(), this never jumps back when the computer's clock is corrected.
    const now = performance.now()
    wrongTries = wrongTries.filter((time) => time > now - MINUTE)
    if (wrongTries.length >= MAX_WRONG) {
      return reply.code(429).send({ error: 'Too many wrong passwords. Please wait a minute.' })
    }
    // Counted before the check, so that many tries at the same moment are counted too.
    wrongTries.push(now)
    if (!(await checkPassword(password, passwordHash))) {
      return reply.code(401).send({ error: 'The password is not correct.' })
    }
    wrongTries.splice(wrongTries.indexOf(now), 1)

    return reply
      .setCookie('session', String(Date.now() + SESSION_SECONDS * 1000), {
        signed: true,
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
        maxAge: SESSION_SECONDS,
      })
      .code(204)
      .send()
  })

  app.post('/api/logout', { config: { public: true } }, (_request, reply) =>
    reply.clearCookie('session', { path: '/' }).code(204).send(),
  )
}
