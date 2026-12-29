import type { FastifyInstance } from 'fastify'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { hashPassword } from '../src/password.ts'
import { login, PASSWORD, testApp } from './app.ts'

const HOUR = 60 * 60 * 1000

let app: FastifyInstance
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'performance'], now: new Date('2026-06-15T10:00:00Z') })
  app = testApp()
  app.get('/api/private', () => ({ secret: true }))
})
afterEach(() => {
  vi.useRealTimers()
})

const open = (session?: string) =>
  app.inject({ url: '/api/private', cookies: session ? { session } : {} })

async function newSession(): Promise<string> {
  const cookie = (await login(app)).cookies[0]
  if (!cookie) throw new Error('No cookie was set')
  return cookie.value
}

describe('login', () => {
  test('opens a session of 8 hours in a cookie that scripts and other sites cannot use', async () => {
    const response = await login(app)

    expect(response.statusCode).toBe(204)
    expect(response.cookies).toContainEqual(
      expect.objectContaining({
        name: 'session',
        path: '/',
        maxAge: 8 * 60 * 60,
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
      }),
    )
    expect((await open(response.cookies[0]?.value)).json()).toEqual({ secret: true })
  })

  test('refuses a wrong password without a cookie', async () => {
    const response = await login(app, 'wrong')

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ error: 'The password is not correct.' })
    expect(response.cookies).toEqual([])
  })

  test.each([undefined, {}, { password: 5 }, { password: 'x'.repeat(1000) }])(
    'refuses the input %o',
    async (payload) => {
      const response = await app.inject({ method: 'POST', url: '/api/login', payload })

      expect(response.statusCode).toBe(400)
    },
  )
})

describe('too many wrong passwords', () => {
  test('the 11th try in a minute is refused, even with the right password', async () => {
    for (let i = 0; i < 10; i++) expect((await login(app, 'wrong')).statusCode).toBe(401)

    expect((await login(app)).statusCode).toBe(429)

    vi.advanceTimersByTime(60_000)
    expect((await login(app)).statusCode).toBe(204)
  })

  test('sending them all at once does not help', async () => {
    const tries = await Promise.all(Array.from({ length: 15 }, () => login(app, 'wrong')))

    expect(tries.filter((r) => r.statusCode === 401)).toHaveLength(10)
    expect(tries.filter((r) => r.statusCode === 429)).toHaveLength(5)
  })

  test('a computer clock that jumps back does not make the wait longer', async () => {
    for (let i = 0; i < 10; i++) await login(app, 'wrong')

    vi.advanceTimersByTime(60_000)
    vi.setSystemTime(new Date('2026-06-15T09:00:00Z'))

    expect((await login(app)).statusCode).toBe(204)
  })

  test('a right password does not clear the wrong ones', async () => {
    for (let i = 0; i < 9; i++) await login(app, 'wrong')
    expect((await login(app)).statusCode).toBe(204)
    expect((await login(app, 'wrong')).statusCode).toBe(401)

    expect((await login(app)).statusCode).toBe(429)
  })

  test('right passwords are not counted', async () => {
    for (let i = 0; i < 12; i++) expect((await login(app)).statusCode).toBe(204)
  })
})

describe('a browser that logged in before', () => {
  const tryLogin = (browser: string, password = PASSWORD) =>
    app.inject({
      method: 'POST',
      url: '/api/login',
      payload: { password },
      cookies: { browser },
    })

  async function knownBrowser(): Promise<string> {
    const cookie = (await login(app)).cookies.find(({ name }) => name === 'browser')
    if (!cookie) throw new Error('No browser cookie was set')
    return cookie.value
  }

  async function strangerBlocksLogin() {
    for (let i = 0; i < 10; i++) await login(app, 'wrong')
    expect((await login(app)).statusCode).toBe(429)
  }

  test('gets a cookie for 90 days, only sent to the login', async () => {
    expect((await login(app)).cookies).toContainEqual(
      expect.objectContaining({
        name: 'browser',
        path: '/api/login',
        maxAge: 90 * 24 * 60 * 60,
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
      }),
    )
  })

  test('can log in while a stranger blocks the login', async () => {
    const browser = await knownBrowser()
    await strangerBlocksLogin()

    expect((await tryLogin(browser)).statusCode).toBe(204)
  })

  test('has 10 wrong tries a minute of its own', async () => {
    const [first, second] = [await knownBrowser(), await knownBrowser()]
    for (let i = 0; i < 10; i++) expect((await tryLogin(first, 'wrong')).statusCode).toBe(401)

    expect((await tryLogin(first)).statusCode).toBe(429)
    expect((await tryLogin(second)).statusCode).toBe(204)
    expect((await login(app)).statusCode).toBe(204)

    vi.advanceTimersByTime(60_000)
    expect((await tryLogin(first)).statusCode).toBe(204)
  })

  test('stays the same browser after the next login, so the tries do not start again', async () => {
    const browser = await knownBrowser()
    for (let i = 0; i < 9; i++) await tryLogin(browser, 'wrong')
    const again = (await tryLogin(browser)).cookies.find(({ name }) => name === 'browser')

    expect((await tryLogin(String(again?.value), 'wrong')).statusCode).toBe(401)
    expect((await tryLogin(String(again?.value))).statusCode).toBe(429)
  })

  test('is forgotten 90 days after its last login', async () => {
    const browser = await knownBrowser()

    vi.advanceTimersByTime(90 * 24 * HOUR - 1)
    await strangerBlocksLogin()
    expect((await tryLogin(browser)).statusCode).toBe(204)
    vi.advanceTimersByTime(1)
    expect((await tryLogin(browser)).statusCode).toBe(429)
  })

  test('is forgotten when the password changes, and so is every session', async () => {
    const [browser, session] = [await knownBrowser(), await newSession()]
    app = testApp(undefined, await hashPassword('another-test-password'))
    app.get('/api/private', () => ({ secret: true }))
    await strangerBlocksLogin()

    expect((await tryLogin(browser, 'another-test-password')).statusCode).toBe(429)
    expect((await open(session)).statusCode).toBe(401)
  })

  test('cannot be made up', async () => {
    const [name, signature] = (await knownBrowser()).split('.')
    const session = await newSession()
    await strangerBlocksLogin()

    for (const fake of ['browser-1', `${name}x.${signature}`, String(name), session]) {
      expect((await tryLogin(fake)).statusCode).toBe(429)
    }
  })

  test('is not logged in by that cookie alone', async () => {
    expect((await open(await knownBrowser())).statusCode).toBe(401)
  })
})

describe('session', () => {
  test('every other route needs one', async () => {
    const response = await open()

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ error: 'Please log in.' })
  })

  test('a changed cookie is refused', async () => {
    const [, signature] = (await newSession()).split('.')
    const later = Date.now() + 1000 * HOUR

    expect((await open(`${later}.${signature}`)).statusCode).toBe(401)
    expect((await open(String(later))).statusCode).toBe(401)
  })

  test('a signed cookie without a time is refused', async () => {
    await app.ready()

    expect((await open(app.signCookie('abc'))).statusCode).toBe(401)
  })

  test('ends after 8 hours', async () => {
    const session = await newSession()

    vi.advanceTimersByTime(8 * HOUR - 1)
    expect((await open(session)).statusCode).toBe(200)
    vi.advanceTimersByTime(1)
    expect((await open(session)).statusCode).toBe(401)
  })

  test('logout removes the cookie', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/logout',
      cookies: { session: await newSession() },
    })

    expect(response.statusCode).toBe(204)
    expect(response.cookies).toMatchObject([{ name: 'session', value: '' }])
  })
})

test('the password is never part of the hash text', async () => {
  const [first, second] = [await hashPassword(PASSWORD), await hashPassword(PASSWORD)]

  expect(first).not.toContain(PASSWORD)
  expect(first).not.toBe(second)
})

describe('too many requests', () => {
  async function send(session: string, count: number): Promise<number[]> {
    const codes: number[] = []
    for (let i = 0; i < count; i++) codes.push((await open(session)).statusCode)
    return codes
  }

  test('one login can send 120 a minute, and another login still works', async () => {
    const first = await newSession()
    vi.advanceTimersByTime(1)
    const second = await newSession()

    expect(new Set(await send(first, 120))).toEqual(new Set([200]))
    const refused = await open(first)
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toEqual({ error: 'Too many requests. Please wait a minute.' })
    expect((await open(second)).statusCode).toBe(200)

    vi.advanceTimersByTime(60_000)
    expect((await open(first)).statusCode).toBe(200)
  })

  test('all logins together can send 600 a minute', async () => {
    for (let i = 0; i < 5; i++) {
      expect(new Set(await send(await newSession(), 120))).toEqual(new Set([200]))
      vi.advanceTimersByTime(1)
    }

    expect((await open(await newSession())).statusCode).toBe(429)
  })

  test('strangers do not use up the requests of people who are logged in', async () => {
    const session = await newSession()
    for (let i = 0; i < 700; i++) await open('made-up')

    expect((await open()).statusCode).toBe(401)
    expect((await open(session)).statusCode).toBe(200)
  })

  test('the health check always answers, so a release does not fail', async () => {
    for (let i = 0; i < 700; i++) await app.inject('/api/health')

    expect((await app.inject('/api/health')).statusCode).toBe(200)
  })

  test('refuses a request that is much bigger than any form', async () => {
    const response = await login(app, 'x'.repeat(20_000))

    expect(response.statusCode).toBe(413)
  })

  test('closes a connection that sends its request too slowly', () => {
    expect(app.server.requestTimeout).toBe(10_000)
  })
})
