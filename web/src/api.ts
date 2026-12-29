export class ApiError extends Error {
  /** 0 means that the server did not answer. */
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Lists = {
  countries: { code: string; name: string; currency: string }[]
  rolesByDepartment: Record<string, string[]>
  levels: string[]
}

export type Details = { name: string; department: string; role: string; level: string }

type Person = Details & { id: number; countryCode: string; leftOn: string | null }

export type EmployeeRow = Person & { amountMinor: number | null; currency: string | null }

type Salary = { amountMinor: number; currency: string; effectiveOn: string; reason: string }

export type HistoryItem = Salary & {
  entryId: number
  kind: 'start' | 'raise'
  countsAsRaise: boolean
  lowerThanBefore: boolean
  replaced: (Salary & { id: number })[]
}

export type Employee = Person & {
  joinedOn: string
  /** The server's date. It decides which salaries have started. */
  today: string
  currentSalary: HistoryItem | null
  history: HistoryItem[]
}

export type NewEmployee = Details & { countryCode: string; amountMinor: number; joinedOn: string }
export type EmployeeChanges = Partial<Details & { leftOn: string | null }>
export type SalaryChange = { amountMinor: number; effectiveOn: string; reason: string }

export type PaidPerson = Details & {
  id: number
  countryCode: string
  amountMinor: number
  currency: string
  waitingSince: string
}

export type FairPay = {
  limitPercent: number
  compared: number
  notCompared: number
  flagged: (PaidPerson & { medianMinor: number; gapPercent: number })[]
}

export type CostRow = { name: string; people: number; totalMinor: number }

export type Cost = {
  currency: string
  asOf: string
  totalMinor: number
  byCountry: CostRow[]
  byDepartment: CostRow[]
}

export type CostHistory = {
  currency: string
  months: { date: string; people: number; totalMinor: number }[]
}

export type NoRaise = { months: number; people: (PaidPerson & { monthsWaited: number })[] }

export type Settings = {
  fairPayLimitPercent: number
  noRaiseMonths: number
  totalsCurrency: string
}

/** The only place that talks to the server. Every problem becomes an ApiError. */
async function call<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body && {
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      }),
    })
  } catch {
    throw notAvailable()
  }
  if (response.status === 204) return undefined as T

  // When the server is off, the proxy answers with a page that is not JSON.
  const answer = await response.json().catch(() => null)
  if (!answer) throw notAvailable()
  if (!response.ok) {
    if (typeof answer.error !== 'string') throw notAvailable()
    throw new ApiError(response.status, answer.error)
  }
  return answer
}

const notAvailable = () => new ApiError(0, 'The server is not available. Please try again later.')

export const api = {
  login: (password: string) => call<void>('POST', '/login', { password }),
  logout: () => call<void>('POST', '/logout'),
  lists: () => call<Lists>('GET', '/lists'),
  employees: (query: string) =>
    call<{ total: number; rows: EmployeeRow[] }>('GET', `/employees${query && `?${query}`}`),
  employee: (id: string) => call<Employee>('GET', `/employees/${id}`),
  addEmployee: (input: NewEmployee) => call<Employee>('POST', '/employees', input),
  changeEmployee: (id: number, changes: EmployeeChanges) =>
    call<Employee>('PATCH', `/employees/${id}`, changes),
  recordRaise: (id: number, raise: SalaryChange) =>
    call<Employee>('POST', `/employees/${id}/raises`, raise),
  correctEntry: (entryId: number, fix: SalaryChange) =>
    call<Employee>('POST', `/salary-entries/${entryId}/correction`, fix),
  fairPay: () => call<FairPay>('GET', '/insights/fair-pay'),
  cost: () => call<Cost>('GET', '/insights/cost'),
  costHistory: () => call<CostHistory>('GET', '/insights/cost-history'),
  noRaise: () => call<NoRaise>('GET', '/insights/no-raise'),
  changeSettings: (changes: Partial<Settings>) => call<Settings>('PATCH', '/settings', changes),
}
