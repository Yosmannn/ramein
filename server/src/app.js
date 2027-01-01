import express from 'express'
import { hashPassword, unknownUserHash, verifyPassword } from './auth.js'
import { findGoogleUser, readGoogleCredential } from './google.js'
import { createLimiter } from './limits.js'
import { messageColumns } from './messages.js'
import { findSession, startSession } from './sessions.js'
import * as check from './validate.js'

// Acara yang dilaporkan beberapa orang berbeda disembunyikan dari umum sampai diperiksa.
// Pembuat dan pesertanya tetap bisa membukanya.
const HIDE_AFTER = 3
const isHidden = `((SELECT COUNT(*) FROM reports WHERE reports.event_id = events.id AND reports.status = 'open') >= ${HIDE_AFTER})`

// Dipakai oleh daftar dan detail acara, supaya bentuk datanya selalu sama.
// $1 adalah pengguna yang melihat (boleh kosong), untuk mengisi mine dan joined_by_me.
const eventsWhere = (condition) => `
  SELECT events.id, events.title, events.category, events.description, events.location, events.lat, events.lng,
         events.starts_at, events.capacity, users.name AS host, ${isHidden} AS hidden,
         COUNT(participants.user_id)::int AS joined,
         COALESCE(events.creator_id = $1::int, false) AS mine,
         COALESCE(bool_or(participants.user_id = $1::int), false) AS joined_by_me,
         COALESCE(MAX(participants.last_read_id) FILTER (WHERE participants.user_id = $1::int), 0) AS last_read_id,
         -- isi obrolan hanya untuk peserta, jadi orang lain selalu mendapat NULL
         CASE WHEN bool_or(participants.user_id = $1::int) THEN (
           SELECT json_build_object('id', messages.id, 'body', left(messages.body, 100), 'author', authors.name, 'mine', messages.user_id = $1::int)
           FROM messages JOIN users AS authors ON authors.id = messages.user_id
           WHERE messages.event_id = events.id ORDER BY messages.id DESC LIMIT 1
         ) END AS last_message
  FROM events
  JOIN users ON users.id = events.creator_id
  LEFT JOIN participants ON participants.event_id = events.id
  WHERE ${condition}
  GROUP BY events.id, users.name
  ORDER BY events.starts_at, events.id`

const readEvent = (body) => [
  check.text(body.title, 'Nama acara', 80), check.category(body.category ?? 'Social'), check.optionalText(body.description, 'Deskripsi', 1000),
  check.text(body.location, 'Lokasi', 150), ...check.coordinates(body.lat, body.lng), check.capacity(body.capacity),
]

// origins: alamat aplikasi yang boleh memakai server ini dari browser
export function createApp(db, live, { origins = [], proxies = 0, google } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', proxies) // berapa perantara di depan server, supaya alamat pengunjung terbaca benar
  const loginsPerEmail = createLimiter(db, 'masuk-email', { max: 10, minutes: 15 })
  const loginsPerAddress = createLimiter(db, 'masuk-alamat', { max: 50, minutes: 15 })
  const registersPerAddress = createLimiter(db, 'daftar-alamat', { max: 30, minutes: 60 })
  const reportsPerUser = createLimiter(db, 'lapor', { max: 10, minutes: 24 * 60 })
  const tooMany = (response) => response.status(429).json({ error: 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.' })

  app.use((request, response, next) => {
    const origin = request.get('Origin')
    response.vary('Origin')
    if (origins.includes(origin)) {
      response.set('Access-Control-Allow-Origin', origin)
      if (request.method === 'OPTIONS') {
        response.set({ 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' })
        return response.status(204).end()
      }
    }
    next()
  })
  app.use(express.json({ limit: '20kb' }))

  // Membaca siapa yang meminta. Tanpa token boleh lewat, tapi token yang sudah mati ditolak supaya aplikasi tahu harus masuk lagi.
  const readUser = async (request, response, next) => {
    const header = request.get('Authorization')
    if (!header) return next()
    const session = await findSession(db, header.match(/^Bearer (\S+)$/)?.[1])
    if (!session) return response.status(401).json({ error: 'Silakan masuk lagi.' })
    request.user = session.user
    request.tokenHash = session.tokenHash
    next()
  }
  // Penjaga pintu: alamat yang memakainya hanya bisa dibuka setelah masuk
  const requireUser = [readUser, (request, response, next) => {
    if (!request.user) return response.status(401).json({ error: 'Silakan masuk dulu.' })
    next()
  }]

  // $1 dan $2 diisi oleh database, bukan ditempel ke teks SQL. Ini yang mencegah SQL injection.
  const findEvent = async (id, user) => {
    const { rows } = await db.query(eventsWhere('events.id = $2'), [user?.id ?? null, id])
    return rows[0]
  }

  // Sengaja tidak menyentuh database: tempat server dipasang mengeceknya terus, dan Neon jadi tidak pernah tidur
  app.get('/health', (request, response) => response.json({ status: 'ok' }))
  app.get('/health/database', async (request, response) => {
    await db.query('SELECT 1')
    response.json({ status: 'ok' })
  })

  app.post('/auth/register', async (request, response) => {
    const body = request.body ?? {}
    const name = check.text(body.name, 'Nama', 40)
    const email = check.email(body.email)
    const password = check.newPassword(body.password)
    if (!await registersPerAddress.take(request.ip)) return tooMany(response)
    const passwordHash = await hashPassword(password)
    // ON CONFLICT: kalau emailnya sudah ada, tidak ada baris yang dibuat
    const { rows } = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id, name',
      [name, email, passwordHash],
    )
    if (!rows.length) return response.status(409).json({ error: 'Email ini sudah terdaftar.' })
    response.status(201).json(await startSession(db, rows[0]))
  })

  app.post('/auth/login', async (request, response) => {
    const { email, password } = request.body ?? {}
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200 || email.includes('\0')) {
      throw new check.InputError('Isi email dan password.')
    }
    const account = email.trim().toLowerCase().slice(0, 254)
    if (!await loginsPerAddress.take(request.ip) || !await loginsPerEmail.take(account)) return tooMany(response)
    const { rows: [user] } = await db.query('SELECT id, name, password_hash FROM users WHERE email = $1', [account])
    const correct = await verifyPassword(password, user?.password_hash ?? unknownUserHash)
    // pesannya sengaja sama, supaya orang lain tidak tahu email mana yang terdaftar
    if (!user || !correct) return response.status(401).json({ error: 'Email atau password salah.' })
    await loginsPerEmail.clear(account)
    await loginsPerAddress.giveBack(request.ip)
    response.json(await startSession(db, user))
  })

  app.post('/auth/google', async (request, response) => {
    if (!await loginsPerAddress.take(request.ip)) return tooMany(response)
    const person = await readGoogleCredential(request.body?.credential, google)
    if (!person) return response.status(401).json({ error: 'Masuk dengan Google gagal. Coba lagi.' })
    const { user, linked = false, ended = [], conflict } = await findGoogleUser(db, person)
    if (conflict) return response.status(409).json({ error: 'Email ini sudah punya akun. Masuk dengan password.' })
    for (const tokenHash of ended) live.endSession(tokenHash)
    await loginsPerAddress.giveBack(request.ip)
    response.json({ ...await startSession(db, user), linked })
  })

  app.post('/auth/logout', requireUser, async (request, response) => {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [request.tokenHash])
    live.endSession(request.tokenHash)
    response.status(204).end()
  })

  // Untuk HP yang hilang: semua token pengguna ini dimatikan
  app.post('/auth/logout-all', requireUser, async (request, response) => {
    const { rows } = await db.query('DELETE FROM sessions WHERE user_id = $1 RETURNING token_hash', [request.user.id])
    for (const row of rows) live.endSession(row.token_hash)
    response.status(204).end()
  })

  app.get('/auth/me', requireUser, (request, response) => response.json(request.user))

  app.put('/auth/me', requireUser, async (request, response) => {
    const name = check.text(request.body?.name, 'Nama', 40)
    await db.query('UPDATE users SET name = $1 WHERE id = $2', [name, request.user.id])
    response.json({ ...request.user, name })
  })

  // Menghapus akun beserta semua isinya: acara buatannya, keikutsertaannya, dan semua pesannya
  app.delete('/auth/me', requireUser, async (request, response) => {
    const { id } = request.user
    const ended = await db.transaction(async (tx) => {
      // dikunci dulu, supaya tidak ada yang ikut di tengah penghapusan
      const { rows: own } = await tx.query('SELECT id FROM events WHERE creator_id = $1 ORDER BY id FOR UPDATE', [id])
      const events = own.map((event) => event.id)
      await tx.query('DELETE FROM messages WHERE user_id = $1 OR event_id = ANY($2)', [id, events])
      await tx.query('DELETE FROM participants WHERE user_id = $1 OR event_id = ANY($2)', [id, events])
      await tx.query('DELETE FROM events WHERE creator_id = $1', [id])
      const { rows } = await tx.query('DELETE FROM sessions WHERE user_id = $1 RETURNING token_hash', [id])
      await tx.query('DELETE FROM users WHERE id = $1', [id]) // laporan yang pernah dibuatnya ikut terhapus
      return rows.map((row) => row.token_hash)
    })
    for (const tokenHash of ended) live.endSession(tokenHash)
    response.status(204).end()
  })

  // Acara dianggap selesai 2 jam setelah mulai, sama seperti di aplikasi
  // Yang sudah selesai hanya dikirim ke pesertanya, untuk riwayat
  app.get('/events', readUser, async (request, response) => {
    // Yang disembunyikan atau sudah dilaporkan pengguna ini juga hanya tampil kalau dia pesertanya
    const { rows } = await db.query(eventsWhere(`(events.starts_at > now() - INTERVAL '2 hours' AND NOT ${isHidden}
        AND NOT EXISTS (SELECT 1 FROM reports WHERE event_id = events.id AND reporter_id = $1::int))
      OR (events.starts_at > now() - INTERVAL '1 year'
        AND EXISTS (SELECT 1 FROM participants WHERE event_id = events.id AND user_id = $1::int))`), [request.user?.id ?? null])
    response.json(rows)
  })

  app.get('/events/:id', readUser, async (request, response) => {
    const event = await findEvent(check.eventId(request.params.id), request.user)
    if (!event || (event.hidden && !event.joined_by_me && !event.mine)) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    response.json(event)
  })

  app.post('/events', requireUser, async (request, response) => {
    const body = request.body ?? {}
    const values = [request.user.id, ...readEvent(body), check.futureTime(body.starts_at)]
    // Jawaban yang hilang di jalan membuat orang menekan Terbitkan lagi. Acara yang persis sama tidak dibuat dua kali.
    const { rows: [same] } = await db.query(
      'SELECT id FROM events WHERE creator_id = $1 AND title = $2 AND location = $3 AND starts_at = $4', [values[0], values[1], values[4], values[8]],
    )
    if (same) return response.json(await findEvent(same.id, request.user))
    // Satu perintah untuk dua tabel: acara dibuat dan pembuatnya langsung ikut, atau dua-duanya batal.
    // Pembuatnya diambil dari token, bukan dari isian, supaya tidak bisa mengaku sebagai orang lain.
    const { rows } = await db.query(
      `WITH new_event AS (
         INSERT INTO events (creator_id, title, category, description, location, lat, lng, capacity, starts_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, creator_id
       ), host AS (
         INSERT INTO participants (user_id, event_id) SELECT creator_id, id FROM new_event
       )
       SELECT id FROM new_event`,
      values,
    )
    response.status(201).json(await findEvent(rows[0].id, request.user))
  })

  // Mengunci acara dan memastikan yang meminta adalah pembuatnya
  const lockOwnEvent = async (tx, id, user) => {
    const { rows: [event] } = await tx.query('SELECT creator_id, starts_at FROM events WHERE id = $1 FOR UPDATE', [id])
    if (!event) return { problem: [404, 'Acara tidak ditemukan.'] }
    if (event.creator_id !== user.id) return { problem: [403, 'Hanya penyelenggara yang bisa mengubah acara ini.'] }
    return { event }
  }

  app.put('/events/:id', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const body = request.body ?? {}
    const values = readEvent(body)
    const capacity = values.at(-1)
    const problem = await db.transaction(async (tx) => {
      const { event, problem: denied } = await lockOwnEvent(tx, id, request.user)
      if (denied) return denied
      // jadwal yang tidak diubah boleh sudah lewat, misalnya saat memperbaiki deskripsi
      const sameTime = new Date(body.starts_at).getTime() === event.starts_at.getTime()
      const startsAt = sameTime ? event.starts_at : check.futureTime(body.starts_at)
      const { rows: [{ joined }] } = await tx.query('SELECT COUNT(*)::int AS joined FROM participants WHERE event_id = $1', [id])
      if (capacity < joined) return [409, `Sudah ada ${joined} peserta, jadi kapasitasnya tidak bisa lebih kecil dari itu.`]
      await tx.query(
        `UPDATE events SET title = $2, category = $3, description = $4, location = $5, lat = $6, lng = $7, capacity = $8, starts_at = $9
         WHERE id = $1`,
        [id, ...values, startsAt],
      )
      return null
    })
    if (problem) return response.status(problem[0]).json({ error: problem[1] })
    response.json(await findEvent(id, request.user))
  })

  app.delete('/events/:id', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const problem = await db.transaction(async (tx) => {
      const { problem: denied } = await lockOwnEvent(tx, id, request.user)
      if (denied) return denied
      await tx.query('DELETE FROM messages WHERE event_id = $1', [id])
      await tx.query('DELETE FROM participants WHERE event_id = $1', [id])
      await tx.query('DELETE FROM events WHERE id = $1', [id])
      return null
    })
    if (problem) return response.status(problem[0]).json({ error: problem[1] })
    response.status(204).end()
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
        `SELECT capacity, starts_at <= now() - INTERVAL '2 hours' AS ended, ${isHidden} AS hidden FROM events WHERE id = $1 FOR UPDATE`,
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
      if (event.hidden) return [404, 'Acara tidak ditemukan.']
      if (joined >= event.capacity) return [409, 'Acara ini sudah penuh.']
      await tx.query('INSERT INTO participants (user_id, event_id) VALUES ($1, $2)', [request.user.id, id])
      return null
    })
    if (problem) return response.status(problem[0]).json({ error: problem[1] })
    response.json(await findEvent(id, request.user))
  })

  app.delete('/events/:id/join', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const { rows: [event] } = await db.query('SELECT creator_id FROM events WHERE id = $1', [id])
    if (!event) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    if (event.creator_id === request.user.id) return response.status(409).json({ error: 'Penyelenggara tidak bisa keluar dari acaranya sendiri.' })
    await db.query('DELETE FROM participants WHERE user_id = $1 AND event_id = $2', [request.user.id, id])
    response.json(await findEvent(id, request.user))
  })

  app.post('/events/:id/reports', requireUser, async (request, response) => {
    const id = check.eventId(request.params.id)
    const reason = check.reportReason(request.body?.reason)
    const note = check.optionalText(request.body?.note, 'Keterangan', 500)
    const event = await findEvent(id, request.user)
    if (!event) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    if (event.mine) return response.status(409).json({ error: 'Kamu tidak bisa melaporkan acaramu sendiri.' })
    if (!await reportsPerUser.take(String(request.user.id))) return tooMany(response)
    await db.query(
      `INSERT INTO reports (event_id, reporter_id, reason, note, event_title, host_name) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (event_id, reporter_id) DO NOTHING`,
      [id, request.user.id, reason, note, event.title, event.host],
    )
    response.status(204).end()
  })

  // Obrolan hanya untuk peserta
  const requireMember = async (request, response, next) => {
    request.eventId = check.eventId(request.params.id)
    const { rows: [event] } = await db.query(
      `SELECT EXISTS (SELECT 1 FROM participants WHERE event_id = events.id AND user_id = $2) AS member
       FROM events WHERE id = $1`,
      [request.eventId, request.user.id],
    )
    if (!event) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    if (!event.member) return response.status(403).json({ error: 'Ikut acaranya dulu untuk membuka obrolan.' })
    next()
  }

  // Tanpa after: 200 pesan terakhir.
  // ?after=120 mengambil pesan setelah nomor 120: dipakai saat HP tersambung lagi setelah kehilangan sinyal
  app.get('/events/:id/messages', requireUser, requireMember, async (request, response) => {
    const after = check.messageId(request.query.after ?? '0')
    const before = check.messageId(request.query.before ?? '999999999') // untuk memuat pesan yang lebih lama
    const { rows } = await db.query(
      `SELECT * FROM (
         SELECT ${messageColumns} FROM messages
         JOIN users ON users.id = messages.user_id
         WHERE messages.event_id = $1 AND messages.id > $2 AND messages.id < $3
         ORDER BY messages.id ${after ? 'ASC' : 'DESC'} LIMIT 200
       ) AS latest ORDER BY id`,
      [request.eventId, after, before],
    )
    response.json(rows)
  })

  app.post('/events/:id/messages', requireUser, requireMember, async (request, response) => {
    const body = check.text(request.body?.body, 'Pesan', 1000)
    const { rows: [message] } = await db.query(
      `WITH messages AS (
         INSERT INTO messages (event_id, user_id, body) VALUES ($1, $2, $3) RETURNING *
       )
       SELECT ${messageColumns} FROM messages JOIN users ON users.id = messages.user_id`,
      [request.eventId, request.user.id, body],
    )
    // Pesannya sudah tersimpan. Kalau pengantaran gagal, penerima tetap mendapatkannya dari riwayat.
    // Dikerjakan sebelum menjawab, karena Vercel bisa menidurkan server begitu jawabannya terkirim.
    await live.publish(message).catch((error) => console.error('Gagal mengantar pesan:', error.message))
    response.status(201).json(message)
  })

  // Siapa sudah membaca sampai pesan nomor berapa
  app.get('/events/:id/reads', requireUser, requireMember, async (request, response) => {
    const { rows } = await db.query(
      `SELECT users.id, users.name, participants.joined_at, participants.last_read_id FROM participants
       JOIN users ON users.id = participants.user_id
       WHERE participants.event_id = $1 ORDER BY participants.joined_at, users.id`,
      [request.eventId],
    )
    response.json(rows)
  })

  app.post('/events/:id/reads', requireUser, requireMember, async (request, response) => {
    const messageId = check.messageId(String(request.body?.message_id))
    // Hanya bisa maju, dan tidak melewati pesan yang benar-benar ada di acara ini
    const { rows: [read] } = await db.query(
      `UPDATE participants SET last_read_id = newest.id
       FROM (SELECT MAX(id) AS id FROM messages WHERE event_id = $1 AND id <= $3) AS newest
       WHERE participants.event_id = $1 AND participants.user_id = $2 AND participants.last_read_id < newest.id
       RETURNING participants.last_read_id`,
      [request.eventId, request.user.id, messageId],
    )
    if (read) {
      const person = { ...request.user, last_read_id: read.last_read_id }
      await live.publishRead(request.eventId, person).catch((error) => console.error('Gagal mengantar tanda dibaca:', error.message))
    }
    response.status(204).end()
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
