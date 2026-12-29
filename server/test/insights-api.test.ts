import type { FastifyInstance, InjectOptions } from 'fastify'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { openDb } from '../src/store/db.ts'
import { createEmployee, type NewEmployee, updateEmployee } from '../src/store/employees.ts'
import { addEntry } from '../src/store/salary-entries.ts'
import { login, testApp } from './app.ts'

let app: FastifyInstance
let session: string
let add: (changes?: Partial<NewEmployee>) => number
let database: ReturnType<typeof openDb>

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-15T10:00:00Z') })
  database = openDb(':memory:')
  app = testApp(database)
  session = (await login(app)).cookies[0]?.value ?? ''
  add = (changes = {}) =>
    createEmployee(database, {
      name: 'Asha Rao',
      countryCode: 'US',
      department: 'Engineering',
      role: 'Software Engineer',
      level: 'Mid',
      amountMinor: 100_000_00,
      joinedOn: '2026-01-01',
      ...changes,
    })
})
afterEach(() => {
  vi.useRealTimers()
})

async function call(method: InjectOptions['method'], url: string, payload?: object) {
  const response = await app.inject({ method, url, payload, cookies: { session } })
  return { status: response.statusCode, body: response.json() }
}

test('fair pay follows the limit HR saved', async () => {
  for (let i = 0; i < 4; i++) add()
  add({ name: 'High', amountMinor: 130_000_00 })
  add({ name: 'Alone', role: 'QA Engineer' })

  expect((await call('GET', '/api/insights/fair-pay')).body).toMatchObject({
    limitPercent: 20,
    compared: 5,
    notCompared: 1,
    flagged: [{ name: 'High', gapPercent: 30, medianMinor: 100_000_00 }],
  })

  await call('PATCH', '/api/settings', { fairPayLimitPercent: 35 })

  expect((await call('GET', '/api/insights/fair-pay')).body).toMatchObject({
    limitPercent: 35,
    flagged: [],
  })
})

test('total cost follows the currency HR saved, and names the countries', async () => {
  add()
  add({ countryCode: 'JP', department: 'Sales', role: 'Sales Manager', amountMinor: 1_625_700 })

  expect((await call('GET', '/api/insights/cost')).body).toMatchObject({
    currency: 'USD',
    asOf: '2026-12-28',
    totalMinor: 110_000_00,
    byCountry: [
      { name: 'United States', people: 1, totalMinor: 100_000_00 },
      { name: 'Japan', people: 1, totalMinor: 10_000_00 },
    ],
    byDepartment: [{ name: 'Engineering' }, { name: 'Sales' }],
  })

  await call('PATCH', '/api/settings', { totalsCurrency: 'INR' })

  expect((await call('GET', '/api/insights/cost')).body).toMatchObject({
    currency: 'INR',
    totalMinor: 10_285_000_00,
  })
})

test('cost history shows what was really paid in each of the last 24 months', async () => {
  const asha = add({ joinedOn: '2025-01-01' })
  addEntry(database, {
    employeeId: asha,
    kind: 'raise',
    amountMinor: 120_000_00,
    effectiveOn: '2026-01-01',
    reason: 'Yearly review',
    correctsId: null,
  })
  const left = add({ joinedOn: '2024-01-01', amountMinor: 50_000_00 })
  updateEmployee(database, left, { leftOn: '2025-06-15' })
  const joinsLater = add({ joinedOn: '2026-07-01' })

  const { currency, months } = (await call('GET', '/api/insights/cost-history')).body
  const on = (date: string) => months.find((month: { date: string }) => month.date === date)

  expect(currency).toBe('USD')
  expect(joinsLater).toBeGreaterThan(0)
  expect(months).toHaveLength(25)
  expect(months[0]).toEqual({ date: '2024-06-15', people: 1, totalMinor: 50_000_00 })
  expect(on('2025-01-15')).toMatchObject({ people: 2, totalMinor: 150_000_00 })
  // The last day still counts, the day after does not.
  expect(on('2025-06-15')).toMatchObject({ people: 2, totalMinor: 150_000_00 })
  expect(on('2025-07-15')).toMatchObject({ people: 1, totalMinor: 100_000_00 })
  expect(on('2025-12-15')).toMatchObject({ people: 1, totalMinor: 100_000_00 })
  expect(months.at(-1)).toEqual({ date: '2026-06-15', people: 1, totalMinor: 120_000_00 })
})

test('cost history uses corrected salaries, and ends with the total cost of today', async () => {
  const id = add({ joinedOn: '2025-01-01', amountMinor: 900_000_00 })
  const start = database.prepare('SELECT id FROM salary_entries WHERE employee_id = ?').pluck()
  addEntry(database, {
    employeeId: id,
    kind: 'correction',
    amountMinor: 90_000_00,
    effectiveOn: '2025-03-01',
    reason: 'Typing mistake',
    correctsId: start.get(id) as number,
  })
  add({ countryCode: 'JP', amountMinor: 1_625_700 })
  await call('PATCH', '/api/settings', { totalsCurrency: 'INR' })

  const { currency, months } = (await call('GET', '/api/insights/cost-history')).body
  const cost = (await call('GET', '/api/insights/cost')).body

  expect(currency).toBe('INR')
  expect(months.find((month: { date: string }) => month.date === '2025-02-15').people).toBe(0)
  expect(months.find((month: { date: string }) => month.date === '2025-03-15').people).toBe(1)
  expect(months.at(-1).totalMinor).toBe(cost.totalMinor)
})

test('no raise follows the number of months HR saved', async () => {
  add({ name: 'Waiting', joinedOn: '2025-06-15' })

  expect((await call('GET', '/api/insights/no-raise')).body).toEqual({ months: 18, people: [] })

  await call('PATCH', '/api/settings', { noRaiseMonths: 12 })

  expect((await call('GET', '/api/insights/no-raise')).body).toMatchObject({
    months: 12,
    people: [{ name: 'Waiting', monthsWaited: 12, waitingSince: '2025-06-15' }],
  })
})

test('people who left are not in any answer', async () => {
  updateEmployee(database, add({ joinedOn: '2020-01-01' }), { leftOn: '2026-06-14' })

  expect((await call('GET', '/api/insights/fair-pay')).body.notCompared).toBe(0)
  expect((await call('GET', '/api/insights/cost')).body.totalMinor).toBe(0)
  expect((await call('GET', '/api/insights/no-raise')).body.people).toEqual([])
})

test('settings keep a change and return all values', async () => {
  await call('PATCH', '/api/settings', { totalsCurrency: 'INR' })
  const { status, body } = await call('PATCH', '/api/settings', { noRaiseMonths: 24 })

  expect(status).toBe(200)
  expect(body).toEqual({ fairPayLimitPercent: 20, noRaiseMonths: 24, totalsCurrency: 'INR' })
  expect((await call('GET', '/api/settings')).body).toEqual(body)
})

test.each([
  { fairPayLimitPercent: 0 },
  { fairPayLimitPercent: 101 },
  { fairPayLimitPercent: 12.5 },
  { noRaiseMonths: 0 },
  { noRaiseMonths: 121 },
  { totalsCurrency: 'GBP' },
  { somethingElse: 1 },
])('refuses the settings %o', async (wrong) => {
  expect((await call('PATCH', '/api/settings', wrong)).status).toBe(400)
  expect((await call('GET', '/api/settings')).body.fairPayLimitPercent).toBe(20)
})

test.each([
  { fairPayLimitPercent: 1, noRaiseMonths: 1 },
  { fairPayLimitPercent: 100, noRaiseMonths: 120 },
  { totalsCurrency: 'EUR' },
])('allows the settings %o', async (edge) => {
  expect((await call('PATCH', '/api/settings', edge)).body).toMatchObject(edge)
})

test.each([
  ['GET', '/api/insights/fair-pay'],
  ['GET', '/api/insights/cost'],
  ['GET', '/api/insights/no-raise'],
  ['GET', '/api/insights/cost-history'],
  ['GET', '/api/settings'],
  ['PATCH', '/api/settings'],
] as const)('%s %s needs a login', async (method, url) => {
  expect((await app.inject({ method, url })).statusCode).toBe(401)
})
