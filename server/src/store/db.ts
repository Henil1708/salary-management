import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

export function openDb(path: string): Database.Database {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  // Without this, REPLACE deletes a row without asking the no-delete trigger.
  db.pragma('recursive_triggers = ON')
  // The container is read-only, so big changes such as "seed --reset" cannot write temporary files.
  db.pragma('temp_store = MEMORY')
  // Lets a search for "jose" find "José".
  db.function('fold', { deterministic: true }, (text) =>
    String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  )
  createTables(db)
  return db
}

/** Creates every table that is missing, with the countries, rates and settings. */
export function createTables(db: Database.Database): void {
  db.exec(schema)
}
