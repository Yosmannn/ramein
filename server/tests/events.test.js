import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'
import { startServer } from './helpers.js'

let server
before(async () => {
  server = await startServer()
  await server.db.exec(`
    INSERT INTO users (name, email, password_hash) VALUES ('Sari', 'sari@contoh.com', 'x'), ('Budi', 'budi@contoh.com', 'x');
    INSERT INTO events (creator_id, title, location, starts_at, capacity) VALUES
      (1, 'Nobar', 'Tebet', now() + INTERVAL '3 days', 3),
      (1, 'Yoga', 'Menteng', now() + INTERVAL '1 day', 12),
      (2, 'Sudah lewat', 'Monas', now() - INTERVAL '3 hours', 5);
    INSERT INTO participants (user_id, event_id) VALUES (1, 1), (2, 1);
  `)
})
after(() => server.stop())

const get = (path) => server.call('GET', path)

test('daftar acara: yang terdekat dulu, yang selesai tidak tampil', async () => {
  const { status, body } = await get('/events')
  assert.equal(status, 200)
  assert.deepEqual(body.map((event) => event.title), ['Yoga', 'Nobar'])
})

test('jumlah peserta benar, termasuk acara tanpa peserta', async () => {
  const { body } = await get('/events')
  assert.deepEqual(body.map((event) => event.joined), [0, 2])
})

test('detail acara memuat penyelenggara tanpa membocorkan email atau password', async () => {
  const { body } = await get('/events/1')
  assert.equal(body.host, 'Sari')
  assert.deepEqual(Object.keys(body).sort(), ['capacity', 'host', 'id', 'joined', 'location', 'starts_at', 'title'])
})

test('acara yang tidak ada: 404, nomor ngawur atau SQL titipan: 400', async () => {
  assert.equal((await get('/events/999')).status, 404)
  assert.equal((await get('/events/abc')).status, 400)
  assert.equal((await get(`/events/${encodeURIComponent('1; DROP TABLE messages')}`)).status, 400)
  assert.equal((await server.db.query('SELECT COUNT(*)::int AS n FROM messages')).rows[0].n, 0)
})

test('error database tidak dibocorkan ke pengguna', async (t) => {
  t.mock.method(console, 'error', () => {})
  const broken = createApp({ query: async () => { throw new Error('password authentication failed') } }).listen(0)
  await new Promise((resolve) => broken.once('listening', resolve))
  const response = await fetch(`http://localhost:${broken.address().port}/events`)
  broken.close()
  assert.equal(response.status, 500)
  assert.doesNotMatch(await response.text(), /password/)
})
