import type { Database } from 'better-sqlite3'
import type { PaidPerson, SalaryPeriod } from '../rules/people.ts'
import {
  buildTimeline,
  currentSalary,
  lastRaiseOrStart,
  type SalaryEntry,
} from '../rules/timeline.ts'
import { prepareOnce } from './db.ts'
import { addEntry, ENTRY_COLUMNS, getEntries } from './salary-entries.ts'

const PAGE_SIZE = 50

export type Employee = {
  id: number
  name: string
  countryCode: string
  department: string
  role: string
  level: string
  leftOn: string | null
}

export type NewEmployee = Omit<Employee, 'id' | 'leftOn'> & {
  amountMinor: number
  joinedOn: string
}

/** The country is missing on purpose: it decides the currency, so it never changes. */
export type EmployeeChanges = Partial<Omit<Employee, 'id' | 'countryCode'>>

export type EmployeeFilter = {
  search?: string
  country?: string
  department?: string
  role?: string
  level?: string
  showLeft?: boolean
  page: number
}

/** The salary is null before the joining date, and stays at the last one after the leaving date. */
export type EmployeeRow = Employee & { amountMinor: number | null; currency: string | null }

const EMPLOYEE_COLUMNS = `
  e.id, e.name, e.country_code AS countryCode, e.department, e.role, e.level, e.left_on AS leftOn`

export type Country = { code: string; name: string; currency: string }

export function getCountries(db: Database): Country[] {
  return db.prepare<[], Country>('SELECT code, name, currency FROM countries ORDER BY name').all()
}

export function createEmployee(db: Database, input: NewEmployee): number {
  return db.transaction(() => {
    const result = prepareOnce(
      db,
      `INSERT INTO employees (name, country_code, department, role, level)
       VALUES (@name, @countryCode, @department, @role, @level)`,
    ).run(input)
    const employeeId = Number(result.lastInsertRowid)
    addEntry(db, {
      employeeId,
      kind: 'start',
      amountMinor: input.amountMinor,
      effectiveOn: input.joinedOn,
      reason: 'Joined',
      correctsId: null,
    })
    return employeeId
  })()
}

export function getEmployee(db: Database, id: number): Employee | undefined {
  return db
    .prepare<[number], Employee>(`SELECT ${EMPLOYEE_COLUMNS} FROM employees e WHERE e.id = ?`)
    .get(id)
}

export function updateEmployee(db: Database, id: number, changes: EmployeeChanges): void {
  const employee = getEmployee(db, id)
  if (!employee) throw new Error(`Employee ${id} does not exist`)
  db.prepare(
    `UPDATE employees SET name = @name, department = @department, role = @role, level = @level,
       left_on = @leftOn
     WHERE id = @id`,
  ).run({ ...employee, ...changes })
}

export function listEmployees(
  db: Database,
  filter: EmployeeFilter,
  today: string,
): { rows: EmployeeRow[]; total: number } {
  const where = `
    (@search IS NULL OR instr(fold(e.name), fold(@search)) > 0)
    AND (@country IS NULL OR e.country_code = @country)
    AND (@department IS NULL OR e.department = @department)
    AND (@role IS NULL OR e.role = @role)
    AND (@level IS NULL OR e.level = @level)
    AND (@showLeft = 1 OR e.left_on IS NULL OR e.left_on >= @today)`
  const values = {
    search: filter.search || null,
    country: filter.country ?? null,
    department: filter.department ?? null,
    role: filter.role ?? null,
    level: filter.level ?? null,
    showLeft: filter.showLeft ? 1 : 0,
    today,
  }

  const total = db
    .prepare<[typeof values], number>(`SELECT count(*) FROM employees e WHERE ${where}`)
    .pluck()
    .get(values)
  const people = db
    .prepare<[typeof values & { offset: number }], Employee>(
      `SELECT ${EMPLOYEE_COLUMNS} FROM employees e WHERE ${where}
       ORDER BY fold(e.name), e.id LIMIT ${PAGE_SIZE} OFFSET @offset`,
    )
    .all({ ...values, offset: (filter.page - 1) * PAGE_SIZE })

  const rows = people.map((person) => {
    const timeline = buildTimeline(getEntries(db, person.id))
    const salary = currentSalary(timeline, today, person.leftOn)
    return {
      ...person,
      amountMinor: salary?.amountMinor ?? null,
      currency: salary?.currency ?? null,
    }
  })
  return { rows, total: total ?? 0 }
}

/** Everyone employed today: joined, and not past their last day. */
export function loadPaidPeople(db: Database, today: string): PaidPerson[] {
  const employed = 'e.left_on IS NULL OR e.left_on >= ?'
  const people = db
    .prepare<[string], Employee>(
      `SELECT ${EMPLOYEE_COLUMNS} FROM employees e WHERE ${employed} ORDER BY e.id`,
    )
    .all(today)
  // One query for all entries. A query per person would mean 10,000 queries.
  const entries = db
    .prepare<[string], SalaryEntry>(
      `SELECT ${ENTRY_COLUMNS} FROM salary_entries s JOIN employees e ON e.id = s.employee_id
       WHERE ${employed}`,
    )
    .all(today)
  const entriesOf = Map.groupBy(entries, (entry) => entry.employeeId)

  return people.flatMap(({ leftOn: _leftOn, ...person }) => {
    const timeline = buildTimeline(entriesOf.get(person.id) ?? [])
    const salary = currentSalary(timeline, today)
    if (!salary) return []
    return {
      ...person,
      amountMinor: salary.amountMinor,
      currency: salary.currency,
      waitingSince: lastRaiseOrStart(timeline, today),
    }
  })
}

/** Every salary of everyone, also of people who left. */
export function loadSalaryPeriods(db: Database): SalaryPeriod[] {
  const leavingDates = new Map(
    db.prepare<[], [number, string | null]>('SELECT id, left_on FROM employees').raw().all(),
  )
  const entries = db.prepare<[], SalaryEntry>(`SELECT ${ENTRY_COLUMNS} FROM salary_entries s`).all()
  return [...Map.groupBy(entries, (entry) => entry.employeeId)].flatMap(([id, own]) =>
    buildTimeline(own).map(({ amountMinor, currency, effectiveOn }, index, timeline) => ({
      amountMinor,
      currency,
      from: effectiveOn,
      nextFrom: timeline[index + 1]?.effectiveOn,
      leftOn: leavingDates.get(id) ?? null,
    })),
  )
}
