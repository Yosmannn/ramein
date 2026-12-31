import pg from 'pg'
import { createApp } from './app.js'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum diisi. Salin .env.example menjadi .env, lalu isi connection string dari Neon.')
  process.exit(1)
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10000 })
// Neon memutus koneksi saat databasenya tidur. Tanpa ini, server ikut mati.
pool.on('error', (error) => console.error('Koneksi database terputus:', error.message))

const port = process.env.PORT || 3000
createApp(pool).listen(port, () => console.log(`Server Ramein jalan di http://localhost:${port}`))
