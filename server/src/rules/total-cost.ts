import { addMonths } from './dates.ts'
import type { PaidPerson, SalaryPeriod } from './people.ts'

export type Rate = { currency: string; perUsd: number; asOf: string }
export type CostRow = { name: string; people: number; totalMinor: number }

export function totalCost(people: PaidPerson[], rates: Rate[], currency: string) {
  const factorOf = converter(rates, currency)

  // Rounded only here, after adding.
  const sum = (group: PaidPerson[]) =>
    Math.round(group.reduce((sum, p) => sum + p.amountMinor * factorOf(p.currency), 0))

  const rows = (nameOf: (person: PaidPerson) => string): CostRow[] =>
    [...Map.groupBy(people, nameOf)]
      .map(([name, group]) => ({ name, people: group.length, totalMinor: sum(group) }))
      .sort((a, b) => b.totalMinor - a.totalMinor)

  return {
    currency,
    asOf: findRate(rates, currency).asOf,
    totalMinor: sum(people),
    byCountry: rows((p) => p.countryCode),
    byDepartment: rows((p) => p.department),
  }
}

export type CostMonth = { date: string; people: number; totalMinor: number }

/** The yearly cost on this day of every month, oldest first. The last one is today. */
export function costHistory(
  periods: SalaryPeriod[],
  rates: Rate[],
  currency: string,
  today: string,
  monthsBack: number,
): CostMonth[] {
  const factorOf = converter(rates, currency)
  return Array.from({ length: monthsBack + 1 }, (_, index) => {
    const date = addMonths(today, index - monthsBack)
    let people = 0
    let total = 0
    for (const { from, nextFrom, leftOn, amountMinor, currency } of periods) {
      if (from > date || (nextFrom && nextFrom <= date) || (leftOn && leftOn < date)) continue
      people += 1
      total += amountMinor * factorOf(currency)
    }
    return { date, people, totalMinor: Math.round(total) }
  })
}

function findRate(rates: Rate[], code: string): Rate {
  const rate = rates.find((r) => r.currency === code)
  if (!rate) throw new Error(`There is no exchange rate for ${code}`)
  return rate
}

/** Returns what one smallest unit of a currency is worth in the smallest unit of the target. */
function converter(rates: Rate[], target: string): (code: string) => number {
  const targetPerUsd = findRate(rates, target).perUsd * minorPerMajor(target)
  const factors = new Map<string, number>()
  return (code) => {
    const factor =
      factors.get(code) ?? targetPerUsd / (findRate(rates, code).perUsd * minorPerMajor(code))
    factors.set(code, factor)
    return factor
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
