import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { createApp } from '../src/app.js'

// PostgreSQL sementara di memori: tes tidak pernah menyentuh database Neon
export async function startServer(db = new PGlite()) {
  for (const file of ['001_tabel.sql', '003_sesi.sql']) {
    await (db.exec ?? db.query).call(db, await readFile(new URL(`../db/${file}`, import.meta.url), 'utf8'))
  }
  const server = createApp(db).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  const call = async (method, path, { body, token } = {}) => {
    const response = await fetch(`http://localhost:${server.address().port}${path}`, {
      method,
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const answer = await response.text()
    return { status: response.status, body: answer ? JSON.parse(answer) : null }
  }
  return { db, call, stop: async () => { server.close(); await db.close() } }
}
