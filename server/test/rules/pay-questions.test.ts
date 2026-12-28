import { describe, expect, test } from 'vitest'
import { fairPay } from '../../src/rules/fair-pay.ts'
import { noRaise } from '../../src/rules/no-raise.ts'
import type { PaidPerson } from '../../src/rules/people.ts'
import { totalCost } from '../../src/rules/total-cost.ts'

const LAKH = 100_000_00 // paise

let nextId = 1
function person(changes: Partial<PaidPerson> = {}): PaidPerson {
  const id = nextId++
  return {
    id,
    name: `Person ${id}`,
    countryCode: 'IN',
    department: 'Engineering',
    role: 'Software Engineer',
    level: 'Mid',
    amountMinor: 30 * LAKH,
    currency: 'INR',
    waitingSince: '2025-01-01',
    ...changes,
  }
}

const group = (amounts: number[], changes: Partial<PaidPerson> = {}) =>
  amounts.map((amountMinor) => person({ amountMinor, ...changes }))

describe('fair pay', () => {
  test('lists the person far from the middle salary of the group', () => {
    const people = group([30, 31, 29, 32, 18].map((lakh) => lakh * LAKH))

    const result = fairPay(people, 20)

    expect(result.flagged).toEqual([{ ...people[4], medianMinor: 30 * LAKH, gapPercent: -40 }])
    expect(result).toMatchObject({ compared: 5, notCompared: 0 })
  })

  test('does not compare a group of 4, and says so', () => {
    const result = fairPay(group([30, 31, 29, 10]), 20)

    expect(result).toEqual({ flagged: [], compared: 0, notCompared: 4 })
  })

  test.each([
    ['exactly 20% above', 1200, 0],
    ['one unit more', 1201, 1],
    ['exactly 20% below', 800, 0],
    ['one unit less', 799, 1],
  ])('%s: %i against 1000 lists %i people', (_name, amount, expected) => {
    expect(fairPay(group([1000, 1000, 1000, 1000, amount]), 20).flagged).toHaveLength(expected)
  })

  test('uses the limit HR chose', () => {
    const people = group([1000, 1000, 1000, 1000, 1201])

    expect(fairPay(people, 25).flagged).toHaveLength(0)
  })

  test.each([{ countryCode: 'DE', currency: 'EUR' }, { role: 'Designer' }, { level: 'Senior' }])(
    'never compares across %o',
    (difference) => {
      const people = [
        ...group([100, 100, 100, 100, 100]),
        ...group([500, 500, 500, 500, 500], difference),
      ]

      expect(fairPay(people, 20)).toEqual({ flagged: [], compared: 10, notCompared: 0 })
    },
  )

  test('takes the point halfway between the two in the middle of an even group', () => {
    const result = fairPay(group([100, 100, 100, 201, 201, 201]), 20)

    expect(result.flagged[0]?.medianMinor).toBe(150.5)
  })

  test('sorts salaries as numbers, also when they have a different number of digits', () => {
    const result = fairPay(group([900, 950, 1000, 1050, 1300]), 20)

    expect(result.flagged).toMatchObject([{ amountMinor: 1300, medianMinor: 1000 }])
  })

  test('puts the biggest gap first, above or below', () => {
    const result = fairPay(group([1300, 1000, 1000, 1000, 1000, 1000, 500, 1400]), 20)

    expect(result.flagged.map((p) => p.gapPercent)).toEqual([-50, 40, 30])
  })
})

describe('total cost', () => {
  const rates = [
    { currency: 'USD', perUsd: 1, asOf: '2026-12-28' },
    { currency: 'INR', perUsd: 80, asOf: '2026-12-28' },
    { currency: 'EUR', perUsd: 0.5, asOf: '2026-12-28' },
    { currency: 'JPY', perUsd: 160, asOf: '2026-12-28' },
  ]
  const people = [
    person({ amountMinor: 8_000_00 }), // 8,000 INR = 100 USD
    person({ amountMinor: 100_00, currency: 'EUR', countryCode: 'DE' }), // 200 USD
    person({ amountMinor: 80_000, currency: 'JPY', countryCode: 'JP', department: 'Sales' }), // 500 USD
    person({ amountMinor: 8_000_00, department: 'Sales' }), // 100 USD
  ]

  test('adds salaries in different currencies, biggest cost first', () => {
    expect(totalCost(people, rates, 'USD')).toEqual({
      currency: 'USD',
      asOf: '2026-12-28',
      totalMinor: 900_00,
      byCountry: [
        { name: 'JP', people: 1, totalMinor: 500_00 },
        { name: 'IN', people: 2, totalMinor: 200_00 },
        { name: 'DE', people: 1, totalMinor: 200_00 },
      ],
      byDepartment: [
        { name: 'Sales', people: 2, totalMinor: 600_00 },
        { name: 'Engineering', people: 2, totalMinor: 300_00 },
      ],
    })
  })

  test.each([
    ['INR', 72_000_00],
    ['EUR', 450_00],
    ['JPY', 144_000],
  ])('shows the same total in %s', (currency, totalMinor) => {
    expect(totalCost(people, rates, currency).totalMinor).toBe(totalMinor)
  })

  test('rounds once, after adding', () => {
    const cents = group([1, 1, 1], { currency: 'JPY' }) // 0.625 cents each

    expect(totalCost(cents, rates, 'USD').totalMinor).toBe(2)
  })

  test('is zero when nobody is employed', () => {
    expect(totalCost([], rates, 'USD')).toMatchObject({
      totalMinor: 0,
      byCountry: [],
      byDepartment: [],
    })
  })

  test('stops when a rate is missing instead of showing a wrong total', () => {
    expect(() => totalCost([person({ currency: 'CHF' })], rates, 'USD')).toThrow(/CHF/)
  })
})

describe('no raise', () => {
  const months = (waitingSince: string, today: string) =>
    noRaise([person({ waitingSince })], 18, today).map((p) => p.monthsWaited)

  test('lists a person from the day the full 18 months have passed', () => {
    expect(months('2025-01-15', '2026-07-14')).toEqual([])
    expect(months('2025-01-15', '2026-07-15')).toEqual([18])
  })

  test('uses the number of months HR chose', () => {
    const people = [person({ waitingSince: '2025-01-15' })]

    expect(noRaise(people, 12, '2026-01-14')).toEqual([])
    expect(noRaise(people, 12, '2026-01-15')).toMatchObject([{ monthsWaited: 12 }])
  })

  test('counts only full months', () => {
    expect(months('2024-01-15', '2026-07-14')).toEqual([29])
  })

  test('handles a wait that began on the last day of a month', () => {
    expect(months('2025-08-31', '2027-02-27')).toEqual([])
    expect(months('2025-08-31', '2027-02-28')).toEqual([18])
  })

  test('puts the longest wait first', () => {
    const people = [
      person({ name: 'Two years', waitingSince: '2024-06-01' }),
      person({ name: 'Two years and a day', waitingSince: '2024-05-31' }),
    ]

    expect(noRaise(people, 18, '2026-06-15').map((p) => p.name)).toEqual([
      'Two years and a day',
      'Two years',
    ])
  })
})
