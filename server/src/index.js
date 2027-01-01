import { connect } from './db.js'
import { createServer } from './server.js'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum diisi. Salin .env.example menjadi .env, lalu isi connection string dari Neon.')
  process.exit(1)
}

const port = process.env.PORT || 3000
const db = connect(process.env.DATABASE_URL)
const server = createServer(db, {
  origins: (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map((origin) => origin.trim()),
  proxies: Number(process.env.TRUSTED_PROXIES) || 0,
})
server.http.listen(port, () => console.log(`Server Ramein jalan di http://localhost:${port}`))

// Saat versi baru dipasang, server lama diberi tahu dulu: selesaikan yang sedang berjalan, baru berhenti
process.once('SIGTERM', async () => {
  setTimeout(() => process.exit(1), 10000).unref()
  await server.stop()
  await db.close()
  process.exit(0)
})
