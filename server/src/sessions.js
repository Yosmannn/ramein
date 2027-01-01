import { hashToken, newToken } from './auth.js'

const SESSION_DAYS = 30

export async function startSession(db, user) {
  const token = newToken()
  await db.query('DELETE FROM sessions WHERE expires_at < now()')
  await db.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * INTERVAL '1 day')`,
    [hashToken(token), user.id, SESSION_DAYS],
  )
  return { token, user: { id: user.id, name: user.name } }
}

// undefined kalau tokennya salah, sudah keluar, atau kedaluwarsa
export async function findSession(db, token) {
  if (typeof token !== 'string' || !token) return undefined
  const { rows } = await db.query(
    `SELECT users.id, users.name, sessions.expires_at FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1 AND sessions.expires_at > now()`,
    [hashToken(token)],
  )
  if (!rows.length) return undefined
  const { expires_at: expiresAt, ...user } = rows[0]
  return { user, expiresAt, tokenHash: hashToken(token) }
}
