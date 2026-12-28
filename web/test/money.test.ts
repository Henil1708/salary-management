import { expect, test } from 'vitest'
import { formatMoney } from '../src/money.ts'

test.each([
  [300_000_000, 'INR', 'INR 30,00,000'],
  [123_456_789, 'USD', 'USD 1,234,567.89'],
  [100_000_00, 'EUR', 'EUR 100,000'],
  [6_000_000, 'JPY', 'JPY 6,000,000'],
])('%i %s is shown as %s', (amountMinor, currency, expected) => {
  expect(formatMoney(amountMinor, currency).replace(/\s/g, ' ')).toBe(expected)
})
