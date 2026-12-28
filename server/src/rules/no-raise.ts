import { addMonths, fullMonthsBetween } from './dates.ts'
import type { PaidPerson } from './people.ts'

export type WaitingPerson = PaidPerson & { monthsWaited: number }

export function noRaise(people: PaidPerson[], months: number, today: string): WaitingPerson[] {
  return people
    .filter((person) => addMonths(person.waitingSince, months) <= today)
    .map((person) => ({ ...person, monthsWaited: fullMonthsBetween(person.waitingSince, today) }))
    .sort((a, b) => a.waitingSince.localeCompare(b.waitingSince))
}
