// Pintu masuk untuk Vercel. Di komputer sendiri yang dipakai src/index.js.
import { attachDatabasePool } from '@vercel/functions'
import { connect } from '../src/db.js'
import { createServer } from '../src/server.js'

const db = connect(process.env.DATABASE_URL)
attachDatabasePool(db.pool) // menutup koneksi database sebelum server ditidurkan

const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map((origin) => origin.trim())
// Vercel selalu menimpa X-Forwarded-For dengan alamat asli pengunjung, jadi satu perantara bisa dipercaya
export default createServer(db, { origins, proxies: 1 }).http
