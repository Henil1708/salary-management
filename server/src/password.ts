import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

export const MAX_PASSWORD_LENGTH = 200

const derive = promisify<string, Buffer, number, Buffer>(scrypt)

/** Returns "salt.hash", which is safe to put in an environment file. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await derive(password, salt, 32)
  return `${salt.toString('base64url')}.${hash.toString('base64url')}`
}

export async function checkPassword(password: string, saved: string): Promise<boolean> {
  const [salt = '', hash = ''] = saved.split('.')
  const expected = Buffer.from(hash, 'base64url')
  const actual = await derive(password, Buffer.from(salt, 'base64url'), 32)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
