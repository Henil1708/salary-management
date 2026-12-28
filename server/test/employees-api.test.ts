import type { FastifyInstance, InjectOptions } from 'fastify'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { login, testApp } from './app.ts'

let app: FastifyInstance
let session: string
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-15T10:00:00Z') })
  app = testApp()
  session = (await login(app)).cookies[0]?.value ?? ''
})
afterEach(() => {
  vi.useRealTimers()
})

async function call(method: InjectOptions['method'], url: string, payload?: object) {
  const response = await app.inject({ method, url, payload, cookies: { session } })
  return { status: response.statusCode, body: response.json() }
}

const asha = {
  name: 'Asha Rao',
  countryCode: 'IN',
  department: 'Engineering',
  role: 'Software Engineer',
  level: 'Mid',
  amountMinor: 300_000_000,
  joinedOn: '2024-01-01',
}
const raise = { amountMinor: 350_000_000, effectiveOn: '2025-01-01', reason: 'Yearly review' }

const add = async (changes = {}) =>
  (await call('POST', '/api/employees', { ...asha, ...changes })).body
const newestEntry = (employee: { history: { entryId: number }[] }) =>
  employee.history.at(-1)?.entryId

describe('adding and finding people', () => {
  test('a new employee has a salary in the currency of the country', async () => {
    const { status, body } = await call('POST', '/api/employees', asha)

    expect(status).toBe(201)
    expect(body).toMatchObject({
      name: 'Asha Rao',
      joinedOn: '2024-01-01',
      leftOn: null,
      today: '2026-06-15',
      currentSalary: { amountMinor: 300_000_000, currency: 'INR', effectiveOn: '2024-01-01' },
      history: [{ kind: 'start', amountMinor: 300_000_000, reason: 'Joined' }],
    })
    expect((await call('GET', `/api/employees/${body.id}`)).body).toEqual(body)
  })

  test('someone who has not joined yet has no current salary', async () => {
    expect(await add({ joinedOn: '2026-07-01' })).toMatchObject({ currentSalary: null })
  })

  test('the list uses the search, the filters and the page from the address', async () => {
    await add()
    await add({ name: 'Eva Müller', countryCode: 'DE' })

    const found = await call('GET', '/api/employees?search=muller&country=DE&page=1')

    expect(found.body).toMatchObject({ total: 1, rows: [{ name: 'Eva Müller' }] })
    expect((await call('GET', '/api/employees?page=2')).body).toEqual({ total: 2, rows: [] })
  })

  test('the list shows people who left only when asked', async () => {
    const { id } = await add()
    await call('PATCH', `/api/employees/${id}`, { leftOn: '2026-01-31' })

    expect((await call('GET', '/api/employees')).body.total).toBe(0)
    expect((await call('GET', '/api/employees?showLeft=false')).body.total).toBe(0)
    expect((await call('GET', '/api/employees?showLeft=true')).body.total).toBe(1)
  })

  test('the lists for the forms come from the server', async () => {
    const { body } = await call('GET', '/api/lists')

    expect(body.countries).toContainEqual({ code: 'JP', name: 'Japan', currency: 'JPY' })
    expect(body.rolesByDepartment.Engineering).toContain('Software Engineer')
    expect(body.levels).toEqual(['Junior', 'Mid', 'Senior', 'Lead'])
  })
})

describe('changing details', () => {
  test('changes the given details and keeps the rest', async () => {
    const { id } = await add()

    const { status, body } = await call('PATCH', `/api/employees/${id}`, { level: 'Senior' })

    expect(status).toBe(200)
    expect(body).toMatchObject({ name: 'Asha Rao', level: 'Senior', role: 'Software Engineer' })
  })

  test('refuses a role from another department', async () => {
    const { id } = await add()

    expect((await call('POST', '/api/employees', { ...asha, role: 'Recruiter' })).status).toBe(400)
    expect((await call('PATCH', `/api/employees/${id}`, { department: 'Sales' })).status).toBe(400)
    expect(
      (await call('PATCH', `/api/employees/${id}`, { department: 'Sales', role: 'Sales Manager' }))
        .status,
    ).toBe(200)
  })

  test('refuses to change the country', async () => {
    const { id } = await add()

    expect((await call('PATCH', `/api/employees/${id}`, { countryCode: 'DE' })).status).toBe(400)
  })

  test('sets and clears the leaving date, but not before the joining date', async () => {
    const { id } = await add()
    const leave = (leftOn: string | null) => call('PATCH', `/api/employees/${id}`, { leftOn })

    const tooEarly = await leave('2023-12-31')
    expect(tooEarly.status).toBe(409)
    expect(tooEarly.body.error).toMatch(/joined on 2024-01-01/)
    expect((await leave('2024-01-01')).body.leftOn).toBe('2024-01-01')
    expect((await leave(null)).body.leftOn).toBeNull()
  })
})

describe('raises and corrections', () => {
  test('sending the same raise twice saves it once', async () => {
    const { id } = await add()

    const first = await call('POST', `/api/employees/${id}/raises`, raise)
    const second = await call('POST', `/api/employees/${id}/raises`, raise)

    expect(first.status).toBe(201)
    expect(first.body.currentSalary.amountMinor).toBe(350_000_000)
    expect(second.status).toBe(409)
    expect((await call('GET', `/api/employees/${id}`)).body.history).toHaveLength(2)
  })

  test('a refused raise explains why and saves nothing', async () => {
    const { id } = await add()

    const { status, body } = await call('POST', `/api/employees/${id}/raises`, {
      ...raise,
      amountMinor: 100,
    })

    expect(status).toBe(409)
    expect(body).toEqual({ error: 'The new salary must be higher than the salary before it.' })
    expect((await call('GET', `/api/employees/${id}`)).body.history).toHaveLength(1)
  })

  test('refuses a raise after the leaving date', async () => {
    const { id } = await add()
    await call('PATCH', `/api/employees/${id}`, { leftOn: '2024-12-31' })

    expect((await call('POST', `/api/employees/${id}/raises`, raise)).status).toBe(409)
  })

  test('someone who left before a planned raise keeps the salary of the last day', async () => {
    const { id } = await add()
    await call('POST', `/api/employees/${id}/raises`, raise)

    const { body } = await call('PATCH', `/api/employees/${id}`, { leftOn: '2024-12-31' })

    expect(body.currentSalary.amountMinor).toBe(300_000_000)
  })

  test('a correction keeps the old entry in the history', async () => {
    const { id } = await add()
    const before = (await call('POST', `/api/employees/${id}/raises`, raise)).body

    const { status, body } = await call(
      'POST',
      `/api/salary-entries/${newestEntry(before)}/correction`,
      { amountMinor: 360_000_000, effectiveOn: '2025-02-01', reason: 'Typing mistake' },
    )

    expect(status).toBe(201)
    expect(body.currentSalary.amountMinor).toBe(360_000_000)
    expect(body.history[1]).toMatchObject({
      reason: 'Typing mistake',
      effectiveOn: '2025-02-01',
      replaced: [{ amountMinor: 350_000_000, reason: 'Yearly review' }],
    })
  })

  test('the same correction twice is saved once', async () => {
    const entryId = newestEntry(await add())
    const fix = { amountMinor: 310_000_000, effectiveOn: '2024-01-01', reason: 'Typing mistake' }

    expect((await call('POST', `/api/salary-entries/${entryId}/correction`, fix)).status).toBe(201)
    expect((await call('POST', `/api/salary-entries/${entryId}/correction`, fix)).status).toBe(409)
  })

  test('a correction cannot move an entry past the leaving date', async () => {
    const employee = await add()
    await call('PATCH', `/api/employees/${employee.id}`, { leftOn: '2024-12-31' })

    const { status } = await call(
      'POST',
      `/api/salary-entries/${newestEntry(employee)}/correction`,
      { amountMinor: 300_000_000, effectiveOn: '2025-01-01', reason: 'Wrong date' },
    )

    expect(status).toBe(409)
  })
})

test.each([
  ['GET', '/api/lists'],
  ['GET', '/api/employees'],
  ['POST', '/api/employees'],
  ['GET', '/api/employees/1'],
  ['PATCH', '/api/employees/1'],
  ['POST', '/api/employees/1/raises'],
  ['POST', '/api/salary-entries/1/correction'],
] as const)('%s %s needs a login', async (method, url) => {
  expect((await app.inject({ method, url })).statusCode).toBe(401)
})

describe('input checks', () => {
  test.each([
    { amountMinor: 0 },
    { amountMinor: -5 },
    { amountMinor: 1.5 },
    { amountMinor: '300' },
    { amountMinor: 1e15 },
    { effectiveOn: '2026-02-30' },
    { effectiveOn: '01.02.2026' },
    { effectiveOn: '0001-01-01' },
    { reason: '   ' },
    { reason: 'x'.repeat(201) },
    { currency: 'USD' },
  ])('refuses a raise with %o', async (wrong) => {
    const { id } = await add()

    const { status, body } = await call('POST', `/api/employees/${id}/raises`, {
      ...raise,
      ...wrong,
    })

    expect(status).toBe(400)
    expect(body.error).toContain(Object.keys(wrong)[0])
  })

  test.each([
    { name: ' ' },
    { name: '\u200b' },
    { countryCode: 'XX' },
    { department: 'Magic' },
    { level: 'Boss' },
    { joinedOn: '2023-02-29' },
  ])('refuses a new employee with %o', async (wrong) => {
    expect((await call('POST', '/api/employees', { ...asha, ...wrong })).status).toBe(400)
  })

  test.each(['page=0', 'page=x', 'showLeft=maybe', 'search=a&search=b'])(
    'refuses the list address ?%s',
    async (query) => {
      expect((await call('GET', `/api/employees?${query}`)).status).toBe(400)
    },
  )

  test('an unknown person or entry is not found', async () => {
    expect((await call('GET', '/api/employees/99')).status).toBe(404)
    expect((await call('PATCH', '/api/employees/99', { level: 'Mid' })).status).toBe(404)
    expect((await call('POST', '/api/employees/99/raises', raise)).status).toBe(404)
    expect((await call('POST', '/api/salary-entries/99/correction', raise)).status).toBe(404)
    expect((await call('GET', '/api/employees/abc')).status).toBe(400)
  })
})
