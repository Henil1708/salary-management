import { expect, test } from 'vitest'
import { openDb } from '../../src/store/db.ts'

test('temporary data stays in memory, because the server has no place for temporary files', () => {
  const db = openDb(':memory:')
  // SQLite's number for "memory".
  expect(db.pragma('temp_store', { simple: true })).toBe(2)
  db.close()
})
