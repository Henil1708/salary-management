import type { Database } from 'better-sqlite3'
import { beforeAll, expect, test } from 'vitest'
import { DEMO, SEED_DAY, seed } from '../scripts/seed.ts'
import { fairPay } from '../src/rules/fair-pay.ts'
import { noRaise } from '../src/rules/no-raise.ts'
import { buildTimeline, currentSalary } from '../src/rules/timeline.ts'
import { openDb } from '../src/store/db.ts'
import { listEmployees, loadPaidPeople } from '../src/store/employees.ts'
import { getEntries } from '../src/store/salary-entries.ts'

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
