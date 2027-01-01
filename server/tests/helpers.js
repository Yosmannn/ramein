import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { generateKeyPair, SignJWT } from 'jose'
import { createServer } from '../src/server.js'

// Google tiruan dengan kunci sendiri, supaya tes tidak butuh akun Google
export async function createGoogle(clientId = 'ramein-tes') {
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const sign = (claims, { audience = clientId, issuer = 'https://accounts.google.com', expires = '1h' } = {}) => new SignJWT({ email_verified: true, ...claims })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime(expires).sign(privateKey)
  return { clientId, keys: publicKey, sign }
}

// PostgreSQL sementara di memori: tes tidak pernah menyentuh database Neon
export async function startServer(db = new PGlite(), options = {}) {
  if (!options.shared) for (const file of ['001_tabel.sql', '003_sesi.sql', '004_chat.sql', '005_percobaan.sql', '006_rincian_acara.sql', '007_google.sql', '008_dibaca.sql', '009_kategori_game.sql', '010_laporan.sql']) {
    await (db.exec ?? db.query).call(db, await readFile(new URL(`../db/${file}`, import.meta.url), 'utf8'))
  }
  const server = createServer(db, options)
  await new Promise((resolve) => server.http.listen(options.port ?? 0, resolve))
  const { port } = server.http.address()

  const call = async (method, path, { body, token } = {}) => {
    const response = await fetch(`http://localhost:${port}${path}`, {
      method,
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const answer = await response.text()
    return { status: response.status, body: answer ? JSON.parse(answer) : null }
  }

  // Sambungan langsung seperti di HP. next() menunggu kiriman berikutnya.
  const connect = async (token) => {
    const socket = new WebSocket(`ws://localhost:${port}/live`)
    const inbox = []
    const waiting = []
    const receive = (item) => (waiting.length ? waiting.shift()(item) : inbox.push(item))
    socket.onmessage = ({ data }) => receive(JSON.parse(data))
    socket.onclose = ({ code }) => receive({ closed: code })
    await new Promise((resolve) => { socket.onopen = resolve })
    if (token !== undefined) socket.send(typeof token === 'string' ? JSON.stringify({ token }) : token.raw)
    return { socket, inbox, next: () => (inbox.length ? Promise.resolve(inbox.shift()) : new Promise((resolve) => waiting.push(resolve))) }
  }
  return { db, url: `http://localhost:${port}`, call, connect, stop: async () => { await server.stop(); if (!options.shared) await db.close() } }
}
