import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { hashPassword } from '../src/password.ts'

// Asked for here instead of taken from the command, so it does not stay in the shell history.
const input = createInterface({ input: process.stdin, output: process.stderr })
const password = await input.question('Password for the HR manager: ')
input.close()

if (password.length < 12) {
  console.error('Please use at least 12 characters.')
  process.exit(1)
}
console.log(`PASSWORD_HASH=${await hashPassword(password)}`)
console.log(`COOKIE_SECRET=${randomBytes(32).toString('base64url')}`)
