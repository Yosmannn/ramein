import express from 'express'
import { hashPassword, hashToken, newToken, unknownUserHash, verifyPassword } from './auth.js'
import * as check from './validate.js'

const SESSION_DAYS = 30

// Dipakai oleh daftar acara dan detail acara, supaya bentuk datanya selalu sama
const selectEvents = `
  SELECT events.id, events.title, events.location, events.starts_at, events.capacity,
         users.name AS host,
         COUNT(participants.user_id)::int AS joined
  FROM events
  JOIN users ON users.id = events.creator_id
  LEFT JOIN participants ON participants.event_id = events.id`

// db dikirim dari luar: Neon saat dijalankan, database sementara saat dites
export function createApp(db) {
  const app = express()
  app.use(express.json({ limit: '20kb' }))

  const startSession = async (user) => {
    const token = newToken()
    await db.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * INTERVAL '1 day')`,
      [hashToken(token), user.id, SESSION_DAYS],
    )
    return { token, user: { id: user.id, name: user.name } }
  }

  // Penjaga pintu: alamat yang memakainya hanya bisa dibuka setelah masuk
  const requireUser = async (request, response, next) => {
    const token = request.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
    const { rows } = token ? await db.query(
      `SELECT users.id, users.name FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = $1 AND sessions.expires_at > now()`,
      [hashToken(token)],
    ) : { rows: [] }
    if (!rows.length) return response.status(401).json({ error: 'Silakan masuk dulu.' })
    request.user = rows[0]
    request.token = token
    next()
  }

  // $1 diisi oleh database, bukan ditempel ke teks SQL. Ini yang mencegah SQL injection.
  const findEvent = async (id) => {
    const { rows } = await db.query(`${selectEvents} WHERE events.id = $1 GROUP BY events.id, users.name`, [id])
    return rows[0]
  }

  app.get('/health', async (request, response) => {
    await db.query('SELECT 1')
    response.json({ status: 'ok' })
  })

  app.post('/auth/register', async (request, response) => {
    const body = request.body ?? {}
    const name = check.text(body.name, 'Nama', 40)
    const email = check.email(body.email)
    const passwordHash = await hashPassword(check.newPassword(body.password))
    // ON CONFLICT: kalau emailnya sudah ada, tidak ada baris yang dibuat
    const { rows } = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id, name',
      [name, email, passwordHash],
    )
    if (!rows.length) return response.status(409).json({ error: 'Email ini sudah terdaftar.' })
    response.status(201).json(await startSession(rows[0]))
  })

  app.post('/auth/login', async (request, response) => {
    const { email, password } = request.body ?? {}
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200 || email.includes('\0')) {
      throw new check.InputError('Isi email dan password.')
    }
    const { rows: [user] } = await db.query('SELECT id, name, password_hash FROM users WHERE email = $1', [email.trim().toLowerCase()])
    const correct = await verifyPassword(password, user?.password_hash ?? unknownUserHash)
    // pesannya sengaja sama, supaya orang lain tidak tahu email mana yang terdaftar
    if (!user || !correct) return response.status(401).json({ error: 'Email atau password salah.' })
    response.json(await startSession(user))
  })

  app.post('/auth/logout', requireUser, async (request, response) => {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(request.token)])
    response.status(204).end()
  })

  app.get('/auth/me', requireUser, (request, response) => response.json(request.user))

  // Acara dianggap selesai 2 jam setelah mulai, sama seperti di aplikasi
  app.get('/events', async (request, response) => {
    const { rows } = await db.query(`${selectEvents}
      WHERE events.starts_at > now() - INTERVAL '2 hours'
      GROUP BY events.id, users.name
      ORDER BY events.starts_at, events.id`)
    response.json(rows)
  })

  app.get('/events/:id', async (request, response) => {
    const event = await findEvent(check.eventId(request.params.id))
    if (!event) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    response.json(event)
  })

  app.post('/events', requireUser, async (request, response) => {
    const body = request.body ?? {}
    // Satu perintah untuk dua tabel: acara dibuat dan pembuatnya langsung ikut, atau dua-duanya batal.
    // Pembuatnya diambil dari token, bukan dari isian, supaya tidak bisa mengaku sebagai orang lain.
    const { rows } = await db.query(
      `WITH new_event AS (
         INSERT INTO events (creator_id, title, location, starts_at, capacity)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, creator_id
       ), host AS (
         INSERT INTO participants (user_id, event_id) SELECT creator_id, id FROM new_event
       )
       SELECT id FROM new_event`,
      [request.user.id, check.text(body.title, 'Nama acara', 80), check.text(body.location, 'Lokasi', 150),
        check.futureTime(body.starts_at), check.capacity(body.capacity)],
    )
    response.status(201).json(await findEvent(rows[0].id))
  })

  app.get('/events/:id/participants', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    if (!await findEvent(id)) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    const { rows } = await db.query(
      `SELECT users.id, users.name FROM participants
       JOIN users ON users.id = participants.user_id
       WHERE participants.event_id = $1
       ORDER BY participants.joined_at, users.id`,
      [id],
    )
    response.json(rows)
  })

  app.post('/events/:id/join', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const problem = await db.transaction(async (tx) => {
      // FOR UPDATE mengunci baris acara ini. Orang lain yang ikut acara sama menunggu sampai kita selesai,
      // jadi dua orang tidak bisa sama-sama melihat "sisa 1" lalu sama-sama masuk.
      const { rows: [event] } = await tx.query(
        `SELECT capacity, starts_at <= now() - INTERVAL '2 hours' AS ended FROM events WHERE id = $1 FOR UPDATE`,
        [id],
      )
      if (!event) return [404, 'Acara tidak ditemukan.']
      if (event.ended) return [409, 'Acara ini sudah selesai.']
      // dihitung setelah mengunci, supaya angkanya pasti yang terbaru
      const { rows: [{ joined, already }] } = await tx.query(
        `SELECT COUNT(*)::int AS joined, COALESCE(bool_or(user_id = $2), false) AS already
         FROM participants WHERE event_id = $1`,
        [id, request.user.id],
      )
      if (already) return null // tombol Ikut ditekan dua kali: tidak masalah
      if (joined >= event.capacity) return [409, 'Acara ini sudah penuh.']
      await tx.query('INSERT INTO participants (user_id, event_id) VALUES ($1, $2)', [request.user.id, id])
      return null
    })
    if (problem) return response.status(problem[0]).json({ error: problem[1] })
    response.json(await findEvent(id))
  })

  app.delete('/events/:id/join', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const { rows: [event] } = await db.query('SELECT creator_id FROM events WHERE id = $1', [id])
    if (!event) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    if (event.creator_id === request.user.id) return response.status(409).json({ error: 'Penyelenggara tidak bisa keluar dari acaranya sendiri.' })
    await db.query('DELETE FROM participants WHERE user_id = $1 AND event_id = $2', [request.user.id, id])
    response.json(await findEvent(id))
  })

  app.use((request, response) => response.status(404).json({ error: 'Alamat tidak ditemukan.' }))

  // Rincian error hanya dicatat di server, tidak dikirim ke pengguna
  // eslint-disable-next-line no-unused-vars -- Express mengenali penangkap error dari empat parameternya
  app.use((error, request, response, next) => {
    if (error instanceof check.InputError) return response.status(400).json({ error: error.message })
    if (error.status >= 400 && error.status < 500) return response.status(error.status).json({ error: 'Data yang dikirim tidak bisa dibaca.' })
    console.error(`${request.method} ${request.path}:`, error.message)
    response.status(500).json({ error: 'Server sedang bermasalah. Coba lagi sebentar.' })
  })

  return app
}
