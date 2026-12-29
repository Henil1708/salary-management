import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { DEMO, reset, SEED_DAY, seed } from '../scripts/seed.ts'
import { fairPay } from '../src/rules/fair-pay.ts'
import { noRaise } from '../src/rules/no-raise.ts'
import { buildTimeline, currentSalary } from '../src/rules/timeline.ts'
import { openDb } from '../src/store/db.ts'
import {
  createEmployee,
  getEmployee,
  listEmployees,
  loadPaidPeople,
  updateEmployee,
} from '../src/store/employees.ts'
import { getEntries } from '../src/store/salary-entries.ts'
import { getSettings, updateSettings } from '../src/store/settings.ts'

let db: Database
beforeAll(() => {
  db = openDb(':memory:')
  seed(db)
})

function demo(name: string) {
  const { rows } = listEmployees(db, { page: 1, search: name, showLeft: true }, SEED_DAY)
  expect(rows).toHaveLength(1)
  const row = rows[0]
  if (!row) throw new Error(`${name} is missing`)
  return { ...row, timeline: buildTimeline(getEntries(db, row.id)) }
}

test('creates 10,000 people employed today in six countries, and some who left', () => {
  const people = loadPaidPeople(db, SEED_DAY)

  expect(people).toHaveLength(10_000)
  expect(new Set(people.map((p) => p.countryCode)).size).toBe(6)
  expect(listEmployees(db, { page: 1, showLeft: true }, SEED_DAY).total).toBe(10_200)
})

test('people left over two years, not all at once, and never before their last raise', () => {
  const left = db
    .prepare<[], { id: number; leftOn: string }>(
      'SELECT id, left_on AS leftOn FROM employees WHERE left_on IS NOT NULL',
    )
    .all()
  const perMonth = Map.groupBy(left, ({ leftOn }) => leftOn.slice(0, 7))

  expect(perMonth.size).toBe(24)
  expect(Math.max(...[...perMonth.values()].map((people) => people.length))).toBeLessThan(25)
  for (const { id, leftOn } of left) {
    expect(leftOn > (buildTimeline(getEntries(db, id)).at(-1)?.effectiveOn ?? '')).toBe(true)
  }
})

test('creates the same people and salaries every time', () => {
  const other = openDb(':memory:')
  seed(other)

  expect(loadPaidPeople(other, SEED_DAY)).toEqual(loadPaidPeople(db, SEED_DAY))
})

test('refuses a database that already has people', () => {
  expect(() => seed(db)).toThrow(/already has employees/)
})

test('fair pay lists the demo people and only a small part of the company', () => {
  const { flagged, notCompared } = fairPay(loadPaidPeople(db, SEED_DAY), 20)
  const gapOf = (name: string) => flagged.find((p) => p.name === name)?.gapPercent

  expect(gapOf(DEMO.paidTooLittle)).toBeLessThan(-30)
  expect(gapOf(DEMO.paidTooMuch)).toBeGreaterThan(30)
  expect(flagged.length).toBeLessThan(200)
  expect(notCompared).toBeGreaterThan(0)
})

test('no raise lists the person who waited longest and the cancelled raise', () => {
  const waiting = noRaise(loadPaidPeople(db, SEED_DAY), 18, SEED_DAY)

  expect(waiting[0]?.name).toBe(DEMO.longestWait)
  expect(waiting.map((p) => p.name)).toContain(DEMO.cancelledRaise)
  expect(waiting.length).toBeLessThan(1_000)
})

test('has a corrected mistake, a planned raise and someone who left', () => {
  expect(demo(DEMO.correctedMistake).timeline.at(-1)?.replaced).toHaveLength(1)

  const planned = demo(DEMO.plannedRaise)
  expect(planned.timeline.at(-1)?.effectiveOn).toBe('2027-04-01')
  expect(currentSalary(planned.timeline, SEED_DAY)?.effectiveOn).not.toBe('2027-04-01')

  expect(demo(DEMO.left).leftOn).toBe('2026-09-30')
})

test('names are varied enough to find a person', () => {
  const people = loadPaidPeople(db, SEED_DAY)
  const sameName = [...Map.groupBy(people, (p) => p.name).values()]

  expect(Math.max(...sameName.map((group) => group.length))).toBeLessThan(25)
})

describe('reset', () => {
  const folder = mkdtempSync(join(tmpdir(), 'salary-'))
  const path = join(folder, 'test.db')
  const server = openDb(path)
  const command = openDb(path)
  afterAll(() => {
    server.close()
    command.close()
    rmSync(folder, { recursive: true })
  })

  // One person is enough here. The full seed is tested above.
  const addOnePerson = (target: Database) =>
    createEmployee(target, {
      name: 'Asha Rao',
      countryCode: 'IN',
      department: 'Engineering',
      role: 'Software Engineer',
      level: 'Mid',
      amountMinor: 300_000_000,
      joinedOn: '2024-01-01',
    })

  test('a running server sees the fresh data at once', () => {
    addOnePerson(command)
    addOnePerson(command)
    updateEmployee(server, 1, { name: 'Changed by a visitor' })
    updateSettings(server, { fairPayLimitPercent: 99 })

    reset(command, addOnePerson)

    expect(getEmployee(server, 1)?.name).toBe('Asha Rao')
    expect(getSettings(server).fairPayLimitPercent).toBe(20)
    expect(loadPaidPeople(server, SEED_DAY)).toHaveLength(1)
  })

  test('keeps the old data when something fails', () => {
    updateEmployee(server, 1, { name: 'Must stay' })

    expect(() =>
      reset(command, () => {
        throw new Error('stopped halfway')
      }),
    ).toThrow('stopped halfway')

    expect(getEmployee(server, 1)?.name).toBe('Must stay')
    expect(getEntries(server, 1).length).toBeGreaterThan(0)
  })
})
