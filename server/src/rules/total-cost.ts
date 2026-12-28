import type { PaidPerson } from './people.ts'

export type Rate = { currency: string; perUsd: number; asOf: string }
export type CostRow = { name: string; people: number; totalMinor: number }

export function totalCost(people: PaidPerson[], rates: Rate[], currency: string) {
  const rateOf = (code: string): Rate => {
    const rate = rates.find((r) => r.currency === code)
    if (!rate) throw new Error(`There is no exchange rate for ${code}`)
    return rate
  }
  const target = rateOf(currency)
  const targetPerUsd = target.perUsd * minorPerMajor(currency)
  const factors = new Map(
    [...new Set(people.map((p) => p.currency))].map((code) => [
      code,
      targetPerUsd / (rateOf(code).perUsd * minorPerMajor(code)),
    ]),
  )

  // Rounded only here, after adding.
  const sum = (group: PaidPerson[]) =>
    Math.round(group.reduce((sum, p) => sum + p.amountMinor * (factors.get(p.currency) ?? 0), 0))

  const rows = (nameOf: (person: PaidPerson) => string): CostRow[] =>
    [...Map.groupBy(people, nameOf)]
      .map(([name, group]) => ({ name, people: group.length, totalMinor: sum(group) }))
      .sort((a, b) => b.totalMinor - a.totalMinor)

  return {
    currency,
    asOf: target.asOf,
    totalMinor: sum(people),
    byCountry: rows((p) => p.countryCode),
    byDepartment: rows((p) => p.department),
  }
}

/** 100 for dollars and cents, 1 for yen. */
function minorPerMajor(currency: string): number {
  const { maximumFractionDigits = 2 } = new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
  }).resolvedOptions()
  return 10 ** maximumFractionDigits
}
