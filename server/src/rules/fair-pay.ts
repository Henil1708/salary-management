import type { PaidPerson } from './people.ts'

/** Smaller groups are not compared, because one person moves the middle too much. */
const SMALLEST_GROUP = 5

export type FairPayPerson = PaidPerson & { medianMinor: number; gapPercent: number }

export function fairPay(
  people: PaidPerson[],
  limitPercent: number,
): { flagged: FairPayPerson[]; compared: number; notCompared: number } {
  const groups = Map.groupBy(people, (p) => JSON.stringify([p.role, p.level, p.countryCode]))
  const flagged: FairPayPerson[] = []
  let notCompared = 0

  for (const group of groups.values()) {
    if (group.length < SMALLEST_GROUP) {
      notCompared += group.length
      continue
    }
    const medianMinor = median(group.map((p) => p.amountMinor))
    for (const person of group) {
      const gap = person.amountMinor - medianMinor
      // Multiplied instead of divided, so that exactly 20% stays exact.
      if (Math.abs(gap) * 100 > limitPercent * medianMinor) {
        flagged.push({ ...person, medianMinor, gapPercent: (gap * 100) / medianMinor })
      }
    }
  }

  flagged.sort((a, b) => Math.abs(b.gapPercent) - Math.abs(a.gapPercent))
  return { flagged, compared: people.length - notCompared, notCompared }
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle] ?? 0
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2
}
