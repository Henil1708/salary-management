import type { Database } from 'better-sqlite3'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { fairPay } from '../rules/fair-pay.ts'
import { noRaise } from '../rules/no-raise.ts'
import { costHistory, totalCost } from '../rules/total-cost.ts'
import { getCountries, loadPaidPeople, loadSalaryPeriods } from '../store/employees.ts'
import { getRates, getSettings, updateSettings } from '../store/settings.ts'
import { today } from '../today.ts'

const settingsChanges = z
  .strictObject({
    fairPayLimitPercent: z.number().int().min(1).max(100),
    noRaiseMonths: z.number().int().min(1).max(120),
    totalsCurrency: z.enum(['USD', 'EUR', 'INR']),
  })
  .partial()

export function addInsightRoutes(app: FastifyInstance, db: Database): void {
  app.get('/api/insights/fair-pay', () => {
    const limitPercent = getSettings(db).fairPayLimitPercent
    return { limitPercent, ...fairPay(loadPaidPeople(db, today()), limitPercent) }
  })

  app.get('/api/insights/cost', () => {
    const { totalsCurrency } = getSettings(db)
    const cost = totalCost(loadPaidPeople(db, today()), getRates(db), totalsCurrency)
    const countryNames = new Map(getCountries(db).map(({ code, name }) => [code, name]))
    return {
      ...cost,
      byCountry: cost.byCountry.map((row) => ({
        ...row,
        name: countryNames.get(row.name) ?? row.name,
      })),
    }
  })

  app.get('/api/insights/cost-history', () => {
    const { totalsCurrency } = getSettings(db)
    const months = costHistory(loadSalaryPeriods(db), getRates(db), totalsCurrency, today(), 24)
    return { currency: totalsCurrency, months }
  })

  app.get('/api/insights/no-raise', () => {
    const months = getSettings(db).noRaiseMonths
    const date = today()
    return { months, people: noRaise(loadPaidPeople(db, date), months, date) }
  })

  app.get('/api/settings', () => getSettings(db))

  app.patch('/api/settings', (request) => {
    updateSettings(db, settingsChanges.parse(request.body))
    return getSettings(db)
  })
}
