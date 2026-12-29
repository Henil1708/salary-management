import { expect, test } from 'vitest'
import { addMonths } from '../../src/rules/dates.ts'

test.each([
  ['2025-01-15', 18, '2026-07-15'],
  ['2025-08-31', 18, '2027-02-28'],
  ['2026-08-31', 18, '2028-02-29'],
  ['2025-12-31', 1, '2026-01-31'],
])('%s plus %i months is %s', (date, months, expected) => {
  expect(addMonths(date, months)).toBe(expected)
})
