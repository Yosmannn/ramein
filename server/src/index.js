import { createApp } from './app.js'
import { connect } from './db.js'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum diisi. Salin .env.example menjadi .env, lalu isi connection string dari Neon.')
  process.exit(1)
}

const port = process.env.PORT || 3000
createApp(connect(process.env.DATABASE_URL)).listen(port, () => console.log(`Server Ramein jalan di http://localhost:${port}`))
