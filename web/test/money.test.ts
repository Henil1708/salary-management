import { expect, test } from 'vitest'
import { formatMoney, toMajor, toMinor } from '../src/money.ts'

test.each([
  [300_000_000, 'INR', 'INR 30,00,000'],
  [123_456_789, 'USD', 'USD 1,234,567.89'],
  [100_000_00, 'EUR', 'EUR 100,000'],
  [6_000_000, 'JPY', 'JPY 6,000,000'],
])('%i %s is shown as %s', (amountMinor, currency, expected) => {
  expect(formatMoney(amountMinor, currency).replace(/\s/g, ' ')).toBe(expected)
})

test.each([
  [1234.56, 'USD', 123_456],
  [1.1, 'EUR', 110],
  [6_000_000, 'JPY', 6_000_000],
])('%d typed in %s is sent as %i', (typed, currency, expected) => {
  expect(toMinor(typed, currency)).toBe(expected)
  expect(toMajor(expected, currency)).toBe(typed)
})
