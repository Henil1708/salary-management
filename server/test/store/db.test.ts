import { expect, test } from 'vitest'
import { openDb, prepareOnce } from '../../src/store/db.ts'

test('temporary data stays in memory, because the server has no place for temporary files', () => {
  const db = openDb(':memory:')
  // SQLite's number for "memory".
  expect(db.pragma('temp_store', { simple: true })).toBe(2)
  db.close()
})

test('the same SQL uses the same statement, but never one of another database', () => {
  const db = openDb(':memory:')
  const other = openDb(':memory:')
  const sql = 'SELECT 1'
  expect(prepareOnce(db, sql)).toBe(prepareOnce(db, sql))
  expect(prepareOnce(other, sql)).not.toBe(prepareOnce(db, sql))
})
