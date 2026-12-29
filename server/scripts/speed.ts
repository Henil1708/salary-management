import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildApp } from '../src/app.ts'
import { hashPassword } from '../src/password.ts'
import { openDb } from '../src/store/db.ts'
import { seed } from './seed.ts'

const RUNS = 100
const LIMIT_MS = 200
const ROUTES = [
  '/api/employees',
  '/api/employees?page=200',
  '/api/employees?search=jose',
  '/api/employees?country=IN&department=Engineering&level=Senior',
  '/api/employees/5000',
  '/api/insights/fair-pay',
  '/api/insights/cost',
  '/api/insights/no-raise',
  '/api/insights/cost-history',
  '/api/settings',
  '/api/lists',
]

const folder = mkdtempSync(join(tmpdir(), 'salary-speed-'))
const db = openDb(join(folder, 'speed.db'))
try {
  seed(db)
  const password = 'only-for-the-speed-test'
  const passwordHash = await hashPassword(password)

  const results = []
  let slowest = 0
  for (const url of ROUTES) {
    // A new app for every page, because one login can send only 120 requests a minute.
    const app = buildApp({
      db,
      passwordHash,
      cookieSecret: 'only-for-the-speed-test-32-characters',
    })
    const login = await app.inject({ method: 'POST', url: '/api/login', payload: { password } })
    const cookies = { session: login.cookies[0]?.value ?? '' }

    const times: number[] = []
    for (let i = 0; i < RUNS; i++) {
      const start = performance.now()
      const response = await app.inject({ url, cookies })
      times.push(performance.now() - start)
      if (response.statusCode !== 200) throw new Error(`${url} answered ${response.statusCode}`)
    }
    times.sort((a, b) => a - b)
    const at = (percent: number) => times[Math.ceil((RUNS * percent) / 100) - 1] ?? 0
    slowest = Math.max(slowest, at(95))
    results.push({
      url,
      'middle (ms)': Math.round(at(50)),
      '95 of 100 under (ms)': Math.round(at(95)),
    })
  }

  console.table(results)
  if (slowest > LIMIT_MS) {
    console.error(`Too slow. The goal is ${LIMIT_MS} ms.`)
    process.exitCode = 1
  }
} finally {
  db.close()
  rmSync(folder, { recursive: true })
}
