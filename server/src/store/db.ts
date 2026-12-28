import { readFileSync } from 'node:fs'
import Database from 'better-sqlite3'

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

export function openDb(path: string): Database.Database {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  // Lets a search for "jose" find "José".
  db.function('fold', { deterministic: true }, (text) =>
    String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  )
  db.exec(schema)
  return db
}
