/** Someone employed today, with the facts the pay questions need. */
export type PaidPerson = {
  id: number
  name: string
  countryCode: string
  department: string
  role: string
  level: string
  amountMinor: number
  currency: string
  /** The last raise, or the joining date when there was none. */
  waitingSince: string
}
