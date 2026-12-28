export type SalaryEntry = {
  id: number
  employeeId: number
  kind: 'start' | 'raise' | 'correction'
  amountMinor: number
  currency: string
  effectiveOn: string
  reason: string
  correctsId: number | null
  createdAt: string
}

/** One step in a person's salary, with all corrections applied. */
export type TimelineItem = {
  /** The newest entry of this step. It is the only one that can be corrected. */
  entryId: number
  kind: 'start' | 'raise'
  amountMinor: number
  currency: string
  effectiveOn: string
  reason: string
  countsAsRaise: boolean
  lowerThanBefore: boolean
  replaced: SalaryEntry[]
}

type Change = { amountMinor: number; effectiveOn: string }

/** Turns saved entries into salary steps, oldest first. */
export function buildTimeline(entries: SalaryEntry[]): TimelineItem[] {
  const correctionOf = new Map(entries.map((entry) => [entry.correctsId, entry]))

  const steps = entries
    .filter((entry) => entry.kind !== 'correction')
    .map((original) => {
      const replaced: SalaryEntry[] = []
      let newest = original
      for (let next = correctionOf.get(newest.id); next; next = correctionOf.get(newest.id)) {
        replaced.push(newest)
        newest = next
      }
      return { kind: original.kind as TimelineItem['kind'], newest, replaced }
    })
    .sort((a, b) => a.newest.effectiveOn.localeCompare(b.newest.effectiveOn))

  return steps.map(({ kind, newest, replaced }, index) => {
    const before = steps[index - 1]?.newest.amountMinor ?? newest.amountMinor
    return {
      entryId: newest.id,
      kind,
      amountMinor: newest.amountMinor,
      currency: newest.currency,
      effectiveOn: newest.effectiveOn,
      reason: newest.reason,
      countsAsRaise: newest.amountMinor > before,
      lowerThanBefore: newest.amountMinor < before,
      replaced,
    }
  })
}

/** The salary today, or on the last day for someone who left. */
export function currentSalary(
  timeline: TimelineItem[],
  today: string,
  leftOn: string | null = null,
): TimelineItem | undefined {
  const day = leftOn && leftOn < today ? leftOn : today
  return timeline.findLast((item) => item.effectiveOn <= day)
}

/** The day the wait for the next raise began. */
export function lastRaiseOrStart(timeline: TimelineItem[], today: string): string {
  const raise = timeline.findLast((item) => item.countsAsRaise && item.effectiveOn <= today)
  const since = raise ?? timeline[0]
  if (!since) throw new Error('An employee must have a start entry')
  return since.effectiveOn
}

/** Returns why a leaving date is refused, or null when it is allowed. */
export function checkLeavingDate(timeline: TimelineItem[], leftOn: string): string | null {
  const joinedOn = timeline[0]?.effectiveOn
  if (joinedOn && leftOn < joinedOn) {
    return `The leaving date cannot be earlier, because this person joined on ${joinedOn}.`
  }
  return null
}

/** Returns why a raise is refused, or null when it is allowed. */
export function checkRaise(
  timeline: TimelineItem[],
  raise: Change,
  leftOn: string | null,
): string | null {
  const newest = timeline.at(-1)
  if (!newest) throw new Error('An employee must have a start entry')

  if (leftOn && leftOn <= newest.effectiveOn) {
    return `This person leaves on ${leftOn}, so no new raise is possible.`
  }
  if (raise.effectiveOn <= newest.effectiveOn) {
    return `The raise must start after ${newest.effectiveOn}, the date of the newest entry.`
  }
  if (leftOn && raise.effectiveOn > leftOn) {
    return `The raise cannot start after this person leaves on ${leftOn}.`
  }
  if (raise.amountMinor <= newest.amountMinor) {
    return 'The new salary must be higher than the salary before it.'
  }
  return null
}

/** Returns why a correction is refused, or null when it is allowed. */
export function checkCorrection(
  timeline: TimelineItem[],
  fix: Change & { entryId: number },
  leftOn: string | null,
): string | null {
  const index = timeline.findIndex((item) => item.entryId === fix.entryId)
  const item = timeline[index]
  if (!item) return 'This entry was already corrected. Correct the newest entry instead.'

  if (fix.amountMinor === item.amountMinor && fix.effectiveOn === item.effectiveOn) {
    return 'This correction changes nothing.'
  }

  const next = timeline[index + 1]
  const nextWasCancelled = next?.amountMinor === item.amountMinor && next.replaced.length > 0
  if (nextWasCancelled && fix.amountMinor !== item.amountMinor) {
    // Otherwise the cancelled raise would become a real raise or a pay cut.
    return `The raise on ${next.effectiveOn} was cancelled at this salary. Correct that raise to the new amount first.`
  }

  if (leftOn && fix.effectiveOn !== item.effectiveOn && fix.effectiveOn > leftOn) {
    return `The date cannot be after this person leaves on ${leftOn}.`
  }

  const after = timeline[index - 1]?.effectiveOn
  const before = next?.effectiveOn
  const tooEarly = after !== undefined && fix.effectiveOn <= after
  const tooLate = before !== undefined && fix.effectiveOn >= before
  if (!tooEarly && !tooLate) return null

  if (after && before) return `The date must be after ${after} and before ${before}.`
  return after ? `The date must be after ${after}.` : `The date must be before ${before}.`
}
