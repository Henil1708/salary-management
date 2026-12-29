import { randomUUID } from 'node:crypto'
import cookie from '@fastify/cookie'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { checkPassword, MAX_PASSWORD_LENGTH } from '../password.ts'

declare module 'fastify' {
  interface FastifyContextConfig {
    /** The route works without a login. */
    public?: boolean
  }
}

const SESSION_SECONDS = 8 * 60 * 60
const BROWSER_SECONDS = 90 * 24 * 60 * 60
const MAX_WRONG = 10
const MAX_REQUESTS = 120
const MAX_REQUESTS_TOGETHER = 600
const MINUTE = 60_000

const loginBody = z.object({ password: z.string().max(MAX_PASSWORD_LENGTH) })

export type AuthOptions = { passwordHash: string; cookieSecret: string }

/** Adds login and logout, and closes every route that is not marked as public. */
export function addAuth(app: FastifyInstance, { passwordHash, cookieSecret }: AuthOptions): void {
  // With the password in it, a new password ends every session and forgets every browser.
  app.register(cookie, { secret: cookieSecret + passwordHash })

  // Strangers are not counted: they are refused before any work is done.
  let requests: { session: string; time: number }[] = []

  app.addHook('onRequest', async (request, reply) => {
    if (request.routeOptions.config.public || request.is404) return
    const session = request.unsignCookie(request.cookies.session ?? '')
    if (!session.valid || !(Number(session.value) > Date.now())) {
      return reply.code(401).send({ error: 'Please log in.' })
    }
    const now = performance.now()
    requests = requests.filter(({ time }) => time > now - MINUTE)
    const own = requests.filter((other) => other.session === session.value)
    if (own.length >= MAX_REQUESTS || requests.length >= MAX_REQUESTS_TOGETHER) {
      return reply.code(429).send({ error: 'Too many requests. Please wait a minute.' })
    }
    requests.push({ session: session.value, time: now })
  })

  // Browsers that logged in before are counted alone, so a stranger cannot block them. All others
  // are counted together: behind the proxy, the visitor's address cannot be trusted.
  let wrongTries: { browser: string | undefined; time: number }[] = []

  app.post('/api/login', { config: { public: true } }, async (request, reply) => {
    const { password } = loginBody.parse(request.body)
    const browser = knownBrowser(request)

    // Unlike Date.now(), this never jumps back when the computer's clock is corrected.
    const now = performance.now()
    wrongTries = wrongTries.filter(({ time }) => time > now - MINUTE)
    if (wrongTries.filter((other) => other.browser === browser).length >= MAX_WRONG) {
      return reply.code(429).send({ error: 'Too many wrong passwords. Please wait a minute.' })
    }
    // Counted before the check, so that many tries at the same moment are counted too.
    const thisTry = { browser, time: now }
    wrongTries.push(thisTry)
    if (!(await checkPassword(password, passwordHash))) {
      return reply.code(401).send({ error: 'The password is not correct.' })
    }
    wrongTries = wrongTries.filter((other) => other !== thisTry)

    const options = { signed: true, httpOnly: true, secure: true, sameSite: 'strict' } as const
    return reply
      .setCookie('session', String(Date.now() + SESSION_SECONDS * 1000), {
        ...options,
        path: '/',
        maxAge: SESSION_SECONDS,
      })
      .setCookie(
        'browser',
        `${browser ?? `browser-${randomUUID()}`}-${Date.now() + BROWSER_SECONDS * 1000}`,
        {
          ...options,
          path: '/api/login',
          maxAge: BROWSER_SECONDS,
        },
      )
      .code(204)
      .send()
  })

  app.post('/api/logout', { config: { public: true } }, (_request, reply) =>
    reply.clearCookie('session', { path: '/' }).code(204).send(),
  )
}

/** Signed cookies are only made after a right password. The prefix keeps out a session cookie. */
function knownBrowser(request: FastifyRequest): string | undefined {
  const { valid, value } = request.unsignCookie(request.cookies.browser ?? '')
  const [, id, expires] = (valid && value.match(/^(browser-.+)-(\d+)$/)) || []
  return Number(expires) > Date.now() ? id : undefined
}
