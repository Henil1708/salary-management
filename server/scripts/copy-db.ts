import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'

const KEEP = 7

/** Copies the database while the app is running, checks the copy, and keeps the 7 newest. */
export async function copyDatabase(from: string, folder: string, now = new Date()) {
  mkdirSync(folder, { recursive: true })
  const time = now.toISOString().slice(0, 19).replaceAll(':', '-')
  const path = join(folder, `salary-${time}Z.db`)
  const unchecked = `${path}.unchecked`

  const db = new Database(from, { readonly: true, fileMustExist: true })
  try {
    await db.backup(unchecked)
    check(unchecked)
    renameSync(unchecked, path)
  } finally {
    db.close()
    rmSync(unchecked, { force: true })
  }

  const copies = readdirSync(folder).filter((name) => /^salary-.*Z\.db$/.test(name))
  for (const old of copies.sort().slice(0, -KEEP)) rmSync(join(folder, old))
  return path
}

function check(path: string): void {
  const copy = new Database(path)
  try {
    // One single file, without the extra files that a running database has.
    copy.pragma('journal_mode = DELETE')
    const result = copy.pragma('integrity_check', { simple: true })
    if (result !== 'ok') throw new Error(`The copy is damaged: ${result}`)
    if (!copy.prepare('SELECT 1 FROM employees').get()) {
      throw new Error('The copy has no employees')
    }
  } finally {
    copy.close()
  }
}

if (import.meta.main) {
  const folder = process.argv[2]
  if (!folder) {
    console.error('Please give the folder for the copies')
    process.exit(1)
  }
  console.log(`Saved ${await copyDatabase(process.env.DATABASE_PATH ?? 'salary.db', folder)}`)
}
