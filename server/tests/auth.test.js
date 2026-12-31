import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startServer } from './helpers.js'

let server
let call
const sari = { name: 'Sari', email: 'sari@contoh.com', password: 'kopi-pagi-123' }
const nobar = () => ({ title: 'Nobar', location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 10 })

before(async () => { server = await startServer(); call = server.call })
after(() => server.stop())

test('daftar, lalu masuk dengan email berhuruf besar', async () => {
  const registered = await call('POST', '/auth/register', { body: sari })
  assert.equal(registered.status, 201)
  assert.deepEqual(registered.body.user, { id: 1, name: 'Sari' })
  const login = await call('POST', '/auth/login', { body: { email: ' SARI@contoh.com ', password: sari.password } })
  assert.equal(login.status, 200)
  assert.deepEqual((await call('GET', '/auth/me', { token: login.body.token })).body, { id: 1, name: 'Sari' })
})

test('password dan token tidak pernah tersimpan apa adanya', async () => {
  const { body } = await call('POST', '/auth/login', { body: sari })
  const stored = JSON.stringify([(await server.db.query('SELECT * FROM users')).rows, (await server.db.query('SELECT * FROM sessions')).rows])
  assert.ok(!stored.includes(sari.password))
  assert.ok(!stored.includes(body.token))
})

test('password sama milik dua orang menghasilkan hash berbeda', async () => {
  await call('POST', '/auth/register', { body: { ...sari, name: 'Budi', email: 'budi@contoh.com' } })
  const { rows } = await server.db.query('SELECT password_hash FROM users')
  assert.equal(new Set(rows.map((row) => row.password_hash)).size, 2)
})

test('email yang sudah terdaftar ditolak', async () => {
  assert.equal((await call('POST', '/auth/register', { body: { ...sari, email: 'Sari@Contoh.com' } })).status, 409)
})

test('password salah dan email tidak dikenal mendapat jawaban yang sama', async () => {
  const wrong = await call('POST', '/auth/login', { body: { ...sari, password: 'salah-sekali' } })
  const unknown = await call('POST', '/auth/login', { body: { ...sari, email: 'siapa@contoh.com' } })
  assert.equal(wrong.status, 401)
  assert.deepEqual(wrong, unknown)
})

test('akun contoh tidak bisa dimasuki', async () => {
  await server.db.query("INSERT INTO users (name, email, password_hash) VALUES ('Contoh', 'contoh@contoh.com', 'contoh')")
  assert.equal((await call('POST', '/auth/login', { body: { email: 'contoh@contoh.com', password: 'contoh' } })).status, 401)
})

test('isian yang salah ditolak dengan 400, bukan membuat server error', async () => {
  const bad = [undefined, {}, [], null, '{rusak', { ...sari, name: ' ' }, { ...sari, email: 'bukan-email' }, { ...sari, password: 'pendek' },
    { ...sari, password: 12345678 }, { ...sari, name: { a: 1 } }, { ...sari, name: 'a\0b' }, { ...sari, name: 'x'.repeat(41) }]
  for (const body of bad) {
    const { status } = await call('POST', '/auth/register', { body })
    assert.equal(status, 400, JSON.stringify(body))
  }
  for (const body of [undefined, {}, { email: 1, password: 2 }, { email: 'a\0', password: 'x' }]) {
    assert.equal((await call('POST', '/auth/login', { body })).status, 400, JSON.stringify(body))
  }
})

test('keluar mematikan token, dan token kedaluwarsa ditolak', async () => {
  const first = (await call('POST', '/auth/login', { body: sari })).body.token
  assert.equal((await call('POST', '/auth/logout', { token: first })).status, 204)
  assert.equal((await call('GET', '/auth/me', { token: first })).status, 401)
  const second = (await call('POST', '/auth/login', { body: sari })).body.token
  await server.db.query("UPDATE sessions SET expires_at = now() - INTERVAL '1 second'")
  assert.equal((await call('GET', '/auth/me', { token: second })).status, 401)
})

test('membuat acara: harus masuk, dan pembuatnya langsung ikut', async () => {
  assert.equal((await call('POST', '/events', { body: nobar() })).status, 401)
  assert.equal((await call('POST', '/events', { body: nobar(), token: 'ngawur' })).status, 401)
  const { token } = (await call('POST', '/auth/login', { body: sari })).body
  // mengaku sebagai Budi tidak berpengaruh
  const { status, body } = await call('POST', '/events', { body: { ...nobar(), creator_id: 2 }, token })
  assert.equal(status, 201)
  assert.equal(body.host, 'Sari')
  assert.equal(body.joined, 1)
})

test('acara dengan isian salah ditolak dan tidak tersimpan', async () => {
  const { token } = (await call('POST', '/auth/login', { body: sari })).body
  const count = async () => (await server.db.query('SELECT COUNT(*)::int AS n FROM events')).rows[0].n
  const earlier = await count()
  for (const change of [{ title: '' }, { title: 'x'.repeat(81) }, { location: null }, { capacity: 1 }, { capacity: '10' }, { capacity: 2.5 },
    { starts_at: '2020-01-01T10:00:00Z' }, { starts_at: '2030-01-01T10:00' }, { starts_at: '2030-99-99T10:00:00Z' }, { starts_at: 5 }]) {
    assert.equal((await call('POST', '/events', { body: { ...nobar(), ...change }, token })).status, 400, JSON.stringify(change))
  }
  assert.equal(await count(), earlier)
})
