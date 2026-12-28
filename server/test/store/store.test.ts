import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { beforeEach, describe, expect, test } from 'vitest'
import { openDb } from '../../src/store/db.ts'
import {
  createEmployee,
  type EmployeeFilter,
  getEmployee,
  listEmployees,
  loadPaidPeople,
  type NewEmployee,
  updateEmployee,
} from '../../src/store/employees.ts'
import { addEntry, getEntries } from '../../src/store/salary-entries.ts'
import { getSettings, updateSettings } from '../../src/store/settings.ts'

const TODAY = '2026-06-15'

let db: Database
beforeEach(() => {
  db = openDb(':memory:')
})

function add(changes: Partial<NewEmployee> = {}): number {
  return createEmployee(db, {
    name: 'Asha Rao',
    countryCode: 'IN',
    department: 'Engineering',
    role: 'Software Engineer',
    level: 'Mid',
    amountMinor: 300_000_000,
    joinedOn: '2024-01-01',
    ...changes,
  })
}

function raise(employeeId: number, amountMinor: number, effectiveOn: string): number {
  return addEntry(db, {
    employeeId,
    kind: 'raise',
    amountMinor,
    effectiveOn,
    reason: 'Yearly review',
    correctsId: null,
  })
}

function correct(employeeId: number, correctsId: number, amountMinor: number): number {
  return addEntry(db, {
    employeeId,
    kind: 'correction',
    amountMinor,
    effectiveOn: '2025-01-01',
    reason: 'Typing mistake',
    correctsId,
  })
}

const list = (filter: Partial<EmployeeFilter> = {}) =>
  listEmployees(db, { page: 1, ...filter }, TODAY)
const names = (filter: Partial<EmployeeFilter>) => list(filter).rows.map((row) => row.name)

describe('salary entries', () => {
  test('a new employee starts with one entry in the currency of the country', () => {
    const id = add({ countryCode: 'JP', amountMinor: 6_000_000 })

    expect(getEntries(db, id)).toMatchObject([
      { kind: 'start', amountMinor: 6_000_000, currency: 'JPY', effectiveOn: '2024-01-01' },
    ])
  })

  test('nobody is saved when the start entry fails', () => {
    expect(() => add({ amountMinor: 0 })).toThrow(/CHECK/)

    expect(list().total).toBe(0)
  })

  test('the database refuses to change or delete an entry', () => {
    add()

    expect(() => db.exec('UPDATE salary_entries SET amount_minor = 1')).toThrow(/never changed/)
    expect(() => db.exec('DELETE FROM salary_entries')).toThrow(/never deleted/)
    expect(() =>
      db.exec(`REPLACE INTO salary_entries (id, employee_id, kind, amount_minor, currency, effective_on, reason)
               VALUES (1, 1, 'start', 1, 'INR', '2020-01-01', 'x')`),
    ).toThrow(/never deleted/)
  })

  test('the database refuses a second start entry', () => {
    const employeeId = add()

    expect(() =>
      addEntry(db, {
        employeeId,
        kind: 'start',
        amountMinor: 1,
        effectiveOn: '2025-01-01',
        reason: 'x',
        correctsId: null,
      }),
    ).toThrow(/UNIQUE/)
  })

  test('the database refuses a second correction of the same entry', () => {
    const id = add()
    const raiseId = raise(id, 350_000_000, '2025-01-01')
    correct(id, raiseId, 360_000_000)

    expect(() => correct(id, raiseId, 370_000_000)).toThrow(/UNIQUE/)
  })

  test("the database refuses a correction of another person's entry", () => {
    const entryOfFirst = raise(add(), 350_000_000, '2025-01-01')

    expect(() => correct(add(), entryOfFirst, 360_000_000)).toThrow(/FOREIGN KEY/)
  })
})

describe('employee list', () => {
  test.each([
    ['%', '100% Real'],
    ['_', 'Under_score'],
    ["o'brien", "Mary O'Brien"],
    ['jose', 'José Álvares'],
    ['MÜLLER', 'Eva Müller'],
  ])('searching for %s finds only %s', (search, expected) => {
    for (const name of ['100% Real', 'Under_score', "Mary O'Brien", 'José Álvares', 'Eva Müller']) {
      add({ name })
    }

    expect(names({ search })).toEqual([expected])
  })

  test('combines filters', () => {
    add({ name: 'A' })
    add({ name: 'B', department: 'Sales' })
    add({ name: 'C', department: 'Sales', countryCode: 'DE' })
    add({ name: 'D', role: 'Designer' })
    add({ name: 'E', role: 'Designer', level: 'Senior' })

    expect(names({ department: 'Sales', country: 'DE' })).toEqual(['C'])
    expect(names({ role: 'Designer' })).toEqual(['D', 'E'])
    expect(names({ role: 'Designer', level: 'Senior' })).toEqual(['E'])
  })

  test('returns 50 people a page and the total', () => {
    for (let i = 0; i < 51; i++) add({ name: `Person ${String(i).padStart(2, '0')}` })

    expect(list().rows).toHaveLength(50)
    expect(names({ page: 2 })).toEqual(['Person 50'])
    expect(list({ page: 2 }).total).toBe(51)
  })

  test('shows the current salary with corrections applied', () => {
    const id = add()
    correct(id, raise(id, 130_000_000, '2025-01-01'), 310_000_000)

    expect(list().rows[0]).toMatchObject({ amountMinor: 310_000_000, currency: 'INR' })
  })

  test('hides people who left, unless asked', () => {
    updateEmployee(db, add({ name: 'Left' }), { leftOn: '2026-06-14' })
    updateEmployee(db, add({ name: 'Last day' }), { leftOn: TODAY })

    expect(names({})).toEqual(['Last day'])
    expect(names({ showLeft: true })).toEqual(['Last day', 'Left'])
  })
})

test('someone who left keeps the salary of the last day, not a later planned raise', () => {
  const id = add()
  raise(id, 400_000_000, '2026-05-01')
  updateEmployee(db, id, { leftOn: '2026-03-31' })

  expect(list({ showLeft: true }).rows[0]?.amountMinor).toBe(300_000_000)
})

describe('one employee', () => {
  test('changes only the given details, and can clear the leaving date', () => {
    const id = add()
    updateEmployee(db, id, { role: 'Designer', leftOn: '2026-12-31' })
    updateEmployee(db, id, { leftOn: null })

    expect(getEmployee(db, id)).toEqual({
      id,
      name: 'Asha Rao',
      countryCode: 'IN',
      department: 'Engineering',
      role: 'Designer',
      level: 'Mid',
      leftOn: null,
    })
  })

  test('is undefined when the id is unknown', () => {
    expect(getEmployee(db, 99)).toBeUndefined()
  })
})

describe('people paid today', () => {
  test('counts the last day, but not the day after', () => {
    updateEmployee(db, add(), { leftOn: TODAY })

    expect(loadPaidPeople(db, TODAY)).toHaveLength(1)
    expect(loadPaidPeople(db, '2026-06-16')).toHaveLength(0)
  })

  test('leaves out people who have not joined yet', () => {
    add({ joinedOn: '2026-07-01' })

    expect(loadPaidPeople(db, TODAY)).toEqual([])
  })

  test('has the current salary and the start of the wait for a raise', () => {
    const id = add()
    raise(id, 350_000_000, '2025-03-01')
    raise(id, 400_000_000, '2026-07-01')
    add({ name: 'No raise' })

    expect(loadPaidPeople(db, TODAY)).toMatchObject([
      { name: 'Asha Rao', amountMinor: 350_000_000, currency: 'INR', waitingSince: '2025-03-01' },
      { name: 'No raise', amountMinor: 300_000_000, waitingSince: '2024-01-01' },
    ])
  })
})

test('settings start with the agreed values and keep a change', () => {
  expect(getSettings(db)).toEqual({
    fairPayLimitPercent: 20,
    noRaiseMonths: 18,
    totalsCurrency: 'USD',
  })

  updateSettings(db, { fairPayLimitPercent: 25 })

  expect(getSettings(db)).toEqual({
    fairPayLimitPercent: 25,
    noRaiseMonths: 18,
    totalsCurrency: 'USD',
  })
})

test('opening a saved file again keeps everything in it', () => {
  const folder = mkdtempSync(join(tmpdir(), 'salary-'))
  try {
    const path = join(folder, 'test.db')
    db = openDb(path)
    add()
    updateSettings(db, { noRaiseMonths: 24 })
    db.close()

    db = openDb(path)

    expect(list().total).toBe(1)
    expect(getSettings(db).noRaiseMonths).toBe(24)
  } finally {
    db.close()
    rmSync(folder, { recursive: true })
  }
})
