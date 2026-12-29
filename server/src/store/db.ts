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

const saved = new WeakMap<Database.Database, Map<string, Database.Statement>>()

/**
 * The same statement for the same SQL. For writes that run thousands of times in a row:
 * a new statement each time needs more memory than the server gives us.
 */
export function prepareOnce(db: Database.Database, sql: string): Database.Statement {
  const statements = saved.get(db) ?? new Map<string, Database.Statement>()
  saved.set(db, statements)
  const statement = statements.get(sql) ?? db.prepare(sql)
  statements.set(sql, statement)
  return statement
}

/** Creates every table that is missing, with the countries, rates and settings. */
export function createTables(db: Database.Database): void {
  db.exec(schema)
}
