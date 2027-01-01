import { hashToken } from './auth.js'

// Membatasi percobaan, misalnya menebak password
export function createLimiter(db, name, { max, minutes }) {
  const keyFor = (value) => `${name}:${hashToken(value)}`
  return {
    // true kalau masih boleh. Menambah dan membaca dalam satu perintah, supaya percobaan serentak tidak lolos.
    async take(value) {
      const { rows } = await db.query(
        `INSERT INTO attempts (key, count, resets_at) VALUES ($1, 1, now() + $2 * INTERVAL '1 minute')
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN attempts.resets_at <= now() THEN 1 ELSE attempts.count + 1 END,
           resets_at = CASE WHEN attempts.resets_at <= now() THEN excluded.resets_at ELSE attempts.resets_at END
         RETURNING count`,
        [keyFor(value), minutes],
      )
      return rows[0].count <= max
    },
    giveBack: (value) => db.query('UPDATE attempts SET count = count - 1 WHERE key = $1', [keyFor(value)]),
    clear: (value) => db.query('DELETE FROM attempts WHERE key = $1 OR resets_at < now()', [keyFor(value)]),
  }
}
