import { describe, expect, test } from 'vitest'
import {
  buildTimeline,
  checkCorrection,
  checkRaise,
  currentSalary,
  lastRaiseOrStart,
  type SalaryEntry,
} from '../../src/rules/timeline.ts'

const LAKH = 100_000_00 // paise

function entry(
  id: number,
  kind: SalaryEntry['kind'],
  lakh: number,
  effectiveOn: string,
  correctsId: number | null = null,
): SalaryEntry {
  return {
    id,
    employeeId: 1,
    kind,
    amountMinor: lakh * LAKH,
    currency: 'INR',
    effectiveOn,
    reason: 'test',
    correctsId,
    createdAt: '2026-01-01T00:00:00Z',
  }
}

const start = entry(1, 'start', 30, '2024-01-01')
const raise = entry(2, 'raise', 35, '2025-01-01')

describe('current salary', () => {
  test('is the start salary when there was no raise', () => {
    expect(currentSalary(buildTimeline([start]), '2026-01-01')?.amountMinor).toBe(30 * LAKH)
  })

  test('uses the corrected amount on the date of the raise', () => {
    const typo = entry(2, 'raise', 13, '2025-01-01')
    const fix = entry(3, 'correction', 31, '2025-01-01', 2)

    const current = currentSalary(buildTimeline([start, typo, fix]), '2026-01-01')

    expect(current).toMatchObject({
      amountMinor: 31 * LAKH,
      effectiveOn: '2025-01-01',
      kind: 'raise',
      entryId: 3,
    })
  })

  test('uses the last correction when a correction was corrected', () => {
    const first = entry(3, 'correction', 33, '2025-01-01', 2)
    const second = entry(4, 'correction', 34, '2025-01-01', 3)

    const current = currentSalary(buildTimeline([start, raise, first, second]), '2026-01-01')

    expect(current).toMatchObject({ amountMinor: 34 * LAKH, entryId: 4 })
    expect(current?.replaced.map((e) => e.id)).toEqual([2, 3])
  })

  test('changes on the day a raise starts, not before', () => {
    const timeline = buildTimeline([start, raise])

    expect(currentSalary(timeline, '2024-12-31')?.amountMinor).toBe(30 * LAKH)
    expect(currentSalary(timeline, '2025-01-01')?.amountMinor).toBe(35 * LAKH)
  })

  test('is empty before the person joins', () => {
    expect(currentSalary(buildTimeline([start]), '2023-12-31')).toBeUndefined()
  })

  test('does not depend on the order of the entries', () => {
    const fix = entry(3, 'correction', 36, '2025-01-01', 2)

    expect(buildTimeline([fix, raise, start])).toEqual(buildTimeline([start, raise, fix]))
  })
})

describe('what counts as a raise', () => {
  test('a raise restarts the wait, and a correction of its amount does not', () => {
    const fix = entry(3, 'correction', 36, '2025-01-01', 2)

    expect(lastRaiseOrStart(buildTimeline([start, raise, fix]), '2026-01-01')).toBe('2025-01-01')
  })

  test('a cancelled raise does not count', () => {
    const cancel = entry(3, 'correction', 30, '2025-01-01', 2)
    const timeline = buildTimeline([start, raise, cancel])

    expect(timeline[1]).toMatchObject({ countsAsRaise: false, lowerThanBefore: false })
    expect(lastRaiseOrStart(timeline, '2026-01-01')).toBe('2024-01-01')
  })

  test('a raise that has not started does not count yet', () => {
    const timeline = buildTimeline([start, raise])

    expect(lastRaiseOrStart(timeline, '2024-12-31')).toBe('2024-01-01')
    expect(lastRaiseOrStart(timeline, '2025-01-01')).toBe('2025-01-01')
  })

  test('a raise is marked when a correction left it lower than the salary before it', () => {
    const fix = entry(3, 'correction', 40, '2024-01-01', 1)

    expect(buildTimeline([start, raise, fix])[1]).toMatchObject({
      countsAsRaise: false,
      lowerThanBefore: true,
    })
  })
})

describe('recording a raise', () => {
  const timeline = buildTimeline([start, raise])
  const check = (lakh: number, effectiveOn: string, leftOn: string | null = null) =>
    checkRaise(timeline, { amountMinor: lakh * LAKH, effectiveOn }, leftOn)

  test('allows a higher salary after the newest entry', () => {
    expect(check(36, '2025-01-02')).toBeNull()
  })

  test.each([35, 34])('refuses %i lakh because it is not higher', (lakh) => {
    expect(check(lakh, '2026-01-01')).toMatch(/must be higher/)
  })

  test.each(['2025-01-01', '2024-06-01'])('refuses %s because it is not after', (date) => {
    expect(check(36, date)).toMatch(/must start after 2025-01-01/)
  })

  test('says no raise is possible when the newest entry is on or after the last day', () => {
    expect(check(36, '2025-06-01', '2025-01-01')).toMatch(/no new raise is possible/)
  })

  test('refuses a raise after the last day, and allows one on it', () => {
    expect(check(36, '2026-02-01', '2026-01-31')).toMatch(/leaves on 2026-01-31/)
    expect(check(36, '2026-01-31', '2026-01-31')).toBeNull()
  })
})

describe('correcting an entry', () => {
  const later = entry(3, 'raise', 40, '2026-01-01')
  const timeline = buildTimeline([start, raise, later])
  const check = (
    entryId: number,
    lakh: number,
    effectiveOn: string,
    leftOn: string | null = null,
  ) => checkCorrection(timeline, { entryId, amountMinor: lakh * LAKH, effectiveOn }, leftOn)

  test('allows a new amount, a new date or both', () => {
    expect(check(2, 36, '2025-01-01')).toBeNull()
    expect(check(2, 35, '2025-02-01')).toBeNull()
    expect(check(2, 36, '2025-02-01')).toBeNull()
  })

  test('allows an amount that leaves a later raise lower', () => {
    expect(check(1, 50, '2024-01-01')).toBeNull()
  })

  test.each(['2024-01-01', '2026-01-01'])('refuses %s, the date of a neighbour', (date) => {
    expect(check(2, 35, date)).toMatch(/must be after 2024-01-01 and before 2026-01-01/)
  })

  test('lets the first and last entry move away from their only neighbour', () => {
    expect(check(1, 30, '2023-01-01')).toBeNull()
    expect(check(3, 40, '2027-01-01')).toBeNull()
  })

  test('refuses the date of the only neighbour', () => {
    expect(check(1, 30, '2025-01-01')).toMatch(/must be before 2025-01-01/)
    expect(check(3, 40, '2025-01-01')).toMatch(/must be after 2025-01-01/)
  })

  test('refuses a new date after the last day, and allows one on it', () => {
    expect(check(3, 40, '2026-07-01', '2026-06-30')).toMatch(/leaves on 2026-06-30/)
    expect(check(3, 40, '2026-06-30', '2026-06-30')).toBeNull()
  })

  test('still allows a new amount for a raise that starts after the last day', () => {
    expect(check(3, 35, '2026-01-01', '2025-12-31')).toBeNull()
  })

  test('refuses a new amount when the next raise was cancelled at the old one', () => {
    const cancelled = buildTimeline([
      start,
      raise,
      later,
      entry(4, 'correction', 35, '2026-01-01', 3),
    ])
    const fix = { entryId: 2, amountMinor: 30 * LAKH, effectiveOn: '2025-01-01' }

    expect(checkCorrection(cancelled, fix, null)).toMatch(/raise on 2026-01-01 was cancelled/)
    expect(
      checkCorrection(
        cancelled,
        { ...fix, amountMinor: 35 * LAKH, effectiveOn: '2025-02-01' },
        null,
      ),
    ).toBeNull()
  })

  test('lets HR undo a correction that made two salaries equal by mistake', () => {
    const wrongFix = entry(4, 'correction', 35, '2024-01-01', 1)
    const undo = { entryId: 4, amountMinor: 30 * LAKH, effectiveOn: '2024-01-01' }

    expect(checkCorrection(buildTimeline([start, raise, wrongFix]), undo, null)).toBeNull()
  })

  test('refuses a correction that changes nothing', () => {
    expect(check(2, 35, '2025-01-01')).toMatch(/changes nothing/)
  })

  test('refuses an entry that was already corrected', () => {
    const fix = entry(4, 'correction', 36, '2025-01-01', 2)

    expect(
      checkCorrection(
        buildTimeline([start, raise, fix]),
        { entryId: 2, amountMinor: 37 * LAKH, effectiveOn: '2025-01-01' },
        null,
      ),
    ).toMatch(/already corrected/)
  })
})
