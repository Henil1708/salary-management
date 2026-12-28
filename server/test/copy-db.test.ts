import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { copyDatabase } from '../scripts/copy-db.ts'
import { openDb } from '../src/store/db.ts'

let folder: string
let source: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'salary-copy-'))
  source = join(folder, 'salary.db')
})
afterEach(() => rmSync(folder, { recursive: true }))

const copies = () => readdirSync(join(folder, 'copies')).sort()

function addEmployee() {
  const db = openDb(source)
  db.exec(`INSERT INTO employees (name, country_code, department, role, level)
           VALUES ('Asha Rao', 'IN', 'Engineering', 'Software Engineer', 'Mid')`)
  return db
}

test('a copy has the newest data while the app is running', async () => {
  const running = addEmployee()

  const path = await copyDatabase(source, join(folder, 'copies'), new Date('2026-06-15T10:00:00Z'))

  const copy = new Database(path, { readonly: true })
  expect(copy.prepare('SELECT name FROM employees').pluck().all()).toEqual(['Asha Rao'])
  copy.close()
  running.close()
  expect(copies()).toEqual(['salary-2026-06-15T10-00-00Z.db'])
})

test('only the 7 newest copies stay, and other files are not touched', async () => {
  addEmployee().close()
  for (let day = 1; day <= 9; day++) {
    await copyDatabase(source, join(folder, 'copies'), new Date(`2026-06-0${day}T10:00:00Z`))
    if (day === 1) writeFileSync(join(folder, 'copies', 'a-note.txt'), 'keep me')
  }

  expect(copies()).toHaveLength(8)
  expect(copies()).toContain('a-note.txt')
  expect(copies()).toContain('salary-2026-06-03T10-00-00Z.db')
  expect(copies()).not.toContain('salary-2026-06-02T10-00-00Z.db')
})

test('an empty database is refused, and the old copies stay', async () => {
  const running = addEmployee()
  await copyDatabase(source, join(folder, 'copies'), new Date('2026-06-01T10:00:00Z'))
  running.exec('DELETE FROM employees')
  running.close()

  await expect(
    copyDatabase(source, join(folder, 'copies'), new Date('2026-06-02T10:00:00Z')),
  ).rejects.toThrow('has no employees')
  expect(copies()).toEqual(['salary-2026-06-01T10-00-00Z.db'])
})

test('a missing database is not created by accident', async () => {
  await expect(copyDatabase(source, join(folder, 'copies'))).rejects.toThrow()
  expect(readdirSync(folder)).not.toContain('salary.db')
})
