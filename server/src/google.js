import { createRemoteJWKSet, jwtVerify } from 'jose'

// Client ID bukan rahasia: nilainya juga terlihat di aplikasi
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '487436335-k91re5sfo6qrq9taq5mllic7ka0nlnk4.apps.googleusercontent.com'
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

// Memastikan surat keterangan benar-benar dibuat Google, untuk Ramein, dan belum kedaluwarsa.
// undefined kalau suratnya tidak sah.
export async function readGoogleCredential(credential, { clientId = CLIENT_ID, keys = googleKeys } = {}) {
  if (!clientId || typeof credential !== 'string') return undefined
  let claims
  try {
    claims = (await jwtVerify(credential, keys, {
      audience: clientId, issuer: ['https://accounts.google.com', 'accounts.google.com'], algorithms: ['RS256'], requiredClaims: ['sub', 'exp'],
    })).payload
  } catch (error) {
    // gagal mengambil kunci dari Google bukan salah pengguna
    if (!error.code?.startsWith('ERR_J') || error.code === 'ERR_JWKS_TIMEOUT') throw error
    return undefined
  }
  if (typeof claims.email !== 'string' || claims.email_verified !== true) return undefined
  const email = claims.email.toLowerCase()
  return {
    googleId: claims.sub,
    email,
    name: [...(String(claims.name ?? '').trim() || email.split('@')[0])].slice(0, 40).join(''),
    // Google hanya menjamin pemilik email untuk Gmail dan Google Workspace
    ownsEmail: email.endsWith('@gmail.com') || Boolean(claims.hd),
  }
}

// Mencari atau membuat akun. Hasilnya { user, linked, ended } atau { conflict: true }.
export const findGoogleUser = (db, { googleId, email, name, ownsEmail }) => db.transaction(async (tx) => {
  const byGoogle = async () => (await tx.query('SELECT id, name FROM users WHERE google_id = $1', [googleId])).rows[0]
  const known = await byGoogle()
  if (known) return { user: known }

  const { rows: [created] } = await tx.query(
    'INSERT INTO users (name, email, google_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id, name', [name, email, googleId],
  )
  if (created) return { user: created }
  const justMade = await byGoogle() // tombolnya tertekan dua kali
  if (justMade) return { user: justMade }

  // Emailnya sudah didaftarkan dengan password. Ramein tidak pernah memastikan pendaftar itu pemilik emailnya,
  // jadi setelah pemilik aslinya datang lewat Google, password dan semua token yang lama dimatikan.
  const { rows: [user] } = ownsEmail ? await tx.query(
    'UPDATE users SET google_id = $1, password_hash = NULL WHERE email = $2 AND google_id IS NULL RETURNING id, name', [googleId, email],
  ) : { rows: [] }
  if (!user) return { conflict: true }
  const { rows } = await tx.query('DELETE FROM sessions WHERE user_id = $1 RETURNING token_hash', [user.id])
  return { user, linked: true, ended: rows.map((row) => row.token_hash) }
})
