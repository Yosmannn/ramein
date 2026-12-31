import express from 'express'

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

  app.get('/health', async (request, response) => {
    await db.query('SELECT 1')
    response.json({ status: 'ok' })
  })

  // Acara dianggap selesai 2 jam setelah mulai, sama seperti di aplikasi
  app.get('/events', async (request, response) => {
    const { rows } = await db.query(`${selectEvents}
      WHERE events.starts_at > now() - INTERVAL '2 hours'
      GROUP BY events.id, users.name
      ORDER BY events.starts_at, events.id`)
    response.json(rows)
  })

  app.get('/events/:id', async (request, response) => {
    if (!/^\d{1,9}$/.test(request.params.id)) return response.status(400).json({ error: 'Nomor acara tidak valid.' })
    // $1 diisi oleh database, bukan ditempel ke teks SQL. Ini yang mencegah SQL injection.
    const { rows } = await db.query(`${selectEvents}
      WHERE events.id = $1
      GROUP BY events.id, users.name`, [request.params.id])
    if (!rows.length) return response.status(404).json({ error: 'Acara tidak ditemukan.' })
    response.json(rows[0])
  })

  app.use((request, response) => response.status(404).json({ error: 'Alamat tidak ditemukan.' }))

  // Rincian error hanya dicatat di server, tidak dikirim ke pengguna
  // eslint-disable-next-line no-unused-vars -- Express mengenali penangkap error dari empat parameternya
  app.use((error, request, response, next) => {
    console.error(`${request.method} ${request.path}:`, error.message)
    response.status(500).json({ error: 'Server sedang bermasalah. Coba lagi sebentar.' })
  })

  return app
}
