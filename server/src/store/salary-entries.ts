import type { Database } from 'better-sqlite3'
import type { SalaryEntry } from '../rules/timeline.ts'
import { prepareOnce } from './db.ts'

export type NewEntry = Omit<SalaryEntry, 'id' | 'currency' | 'createdAt'>

export const ENTRY_COLUMNS = `
  s.id, s.employee_id AS employeeId, s.kind, s.amount_minor AS amountMinor, s.currency,
  s.effective_on AS effectiveOn, s.reason, s.corrects_id AS correctsId, s.created_at AS createdAt`

/** Saves an entry in the currency of the employee's country and returns its id. */
export function addEntry(db: Database, entry: NewEntry): number {
  const result = prepareOnce(
    db,
    `INSERT INTO salary_entries
       (employee_id, kind, amount_minor, currency, effective_on, reason, corrects_id)
     SELECT e.id, @kind, @amountMinor, c.currency, @effectiveOn, @reason, @correctsId
     FROM employees e JOIN countries c ON c.code = e.country_code
     WHERE e.id = @employeeId`,
  ).run(entry)
  if (result.changes === 0) throw new Error(`Employee ${entry.employeeId} does not exist`)
  return Number(result.lastInsertRowid)
}

export function getEntry(db: Database, id: number): SalaryEntry | undefined {
  return db
    .prepare<[number], SalaryEntry>(`SELECT ${ENTRY_COLUMNS} FROM salary_entries s WHERE s.id = ?`)
    .get(id)
}

export function getEntries(db: Database, employeeId: number): SalaryEntry[] {
  return db
    .prepare<[number], SalaryEntry>(
      `SELECT ${ENTRY_COLUMNS} FROM salary_entries s WHERE s.employee_id = ? ORDER BY s.id`,
    )
    .all(employeeId)
}
