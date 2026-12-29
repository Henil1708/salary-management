import type { Database } from 'better-sqlite3'
import type { Rate } from '../rules/total-cost.ts'

export type Settings = {
  fairPayLimitPercent: number
  noRaiseMonths: number
  totalsCurrency: string
}

export function getSettings(db: Database): Settings {
  const row = db
    .prepare<[], Settings>(
      `SELECT fair_pay_limit_percent AS fairPayLimitPercent, no_raise_months AS noRaiseMonths,
         totals_currency AS totalsCurrency
       FROM settings`,
    )
    .get()
  if (!row) throw new Error('The settings row is missing')
  return row
}

export function updateSettings(db: Database, changes: Partial<Settings>): void {
  db.prepare(
    `UPDATE settings SET fair_pay_limit_percent = @fairPayLimitPercent,
       no_raise_months = @noRaiseMonths, totals_currency = @totalsCurrency`,
  ).run({ ...getSettings(db), ...changes })
}

export function getRates(db: Database): Rate[] {
  return db
    .prepare<[], Rate>('SELECT currency, per_usd AS perUsd, as_of AS asOf FROM exchange_rates')
    .all()
}
