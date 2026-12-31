import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
// Sengaja lambat dan butuh 32 MB per percobaan, supaya password sulit ditebak kalau tabelnya bocor
const COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

// Hasilnya "salt:hash". Salt acak membuat dua orang dengan password sama punya hash yang berbeda.
export async function hashPassword(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt, 32, COST)).toString('hex')}`
}

export async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  if (!/^[0-9a-f]{64}$/.test(hash)) return false
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex'), 32, COST), Buffer.from(hash, 'hex'))
}

// Dipakai saat email tidak terdaftar, supaya lama jawabannya sama dan email tidak bisa ditebak dari waktunya
export const unknownUserHash = await hashPassword(randomBytes(16).toString('hex'))

export const newToken = () => randomBytes(32).toString('base64url')
// Token sudah acak dan panjang, jadi cukup hash cepat
export const hashToken = (token) => createHash('sha256').update(token).digest('hex')
