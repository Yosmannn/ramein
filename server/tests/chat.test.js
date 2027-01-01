import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { startServer } from './helpers.js'

let server
let call
let id
const token = {}
const say = (name, body) => call('POST', `/events/${id}/messages`, { token: token[name], body: { body } })
const join = (name, method = 'POST') => call(method, `/events/${id}/join`, { token: token[name] })

before(async () => {
  server = await startServer(undefined, { heartbeat: 200, checkEvery: 50 })
  call = server.call
  for (const name of ['sari', 'budi', 'tono']) {
    token[name] = (await call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })).body.token
  }
  id = (await call('POST', '/events', {
    token: token.sari, body: { title: 'Nobar', location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 10 },
  })).body.id
  await join('budi')
})
after(() => server.stop())

test('Sari dan Budi saling menerima pesan saat itu juga', async () => {
  const sari = await server.connect(token.sari)
  const budi = await server.connect(token.budi)
  assert.deepEqual([await sari.next(), await budi.next()], [{ type: 'ready' }, { type: 'ready' }])

  await say('sari', 'Halo, ini Sari')
  const received = await budi.next()
  assert.equal(received.message.body, 'Halo, ini Sari')
  assert.equal(received.message.author.name, 'sari')
  await sari.next() // HP lain milik Sari juga menerimanya

  await say('budi', 'Halo, ini Budi')
  assert.equal((await sari.next()).message.body, 'Halo, ini Budi')
  sari.socket.close()
  budi.socket.close()
})

test('yang offline mendapat pesannya saat membuka lagi, tanpa mengulang yang lama', async () => {
  const history = (await call('GET', `/events/${id}/messages`, { token: token.budi })).body
  assert.deepEqual(history.map((message) => message.body), ['Halo, ini Sari', 'Halo, ini Budi'])
  await say('sari', 'Kamu di mana?')
  const missed = (await call('GET', `/events/${id}/messages?after=${history.at(-1).id}`, { token: token.budi })).body
  assert.deepEqual(missed.map((message) => message.body), ['Kamu di mana?'])
  assert.deepEqual(Object.keys(missed[0]).sort(), ['author', 'body', 'event_id', 'id', 'sent_at'])
})

test('yang bukan peserta tidak bisa membaca, mengirim, atau menerima', async () => {
  const tono = await server.connect(token.tono)
  await tono.next()
  assert.equal((await call('GET', `/events/${id}/messages`, { token: token.tono })).status, 403)
  assert.equal((await say('tono', 'nyelonong')).status, 403)
  await say('sari', 'rahasia')
  await wait(100)
  assert.deepEqual(tono.inbox, [])

  await join('tono')
  await say('sari', 'selamat datang')
  assert.equal((await tono.next()).message.body, 'selamat datang')
  await join('tono', 'DELETE')
  await say('sari', 'setelah Tono keluar')
  await wait(100)
  assert.deepEqual(tono.inbox, [])
  tono.socket.close()
})

test('sambungan tanpa token yang benar ditutup, dan keluar memutus sambungan', async () => {
  for (const bad of ['ngawur', { raw: 'bukan json' }, { raw: 'null' }, { raw: '{"token":{"a":1}}' }]) {
    assert.deepEqual(await (await server.connect(bad)).next(), { closed: 4401 })
  }
  const { token: second } = (await call('POST', '/auth/login', { body: { email: 'budi@contoh.com', password: 'password-tes' } })).body
  const first = await server.connect(token.budi)
  const other = await server.connect(second)
  await Promise.all([first.next(), other.next()])
  await call('POST', '/auth/logout', { token: second })
  assert.deepEqual(await other.next(), { closed: 4401 })
  assert.equal(first.socket.readyState, WebSocket.OPEN) // HP satunya tetap tersambung
  first.socket.close()
})

test('sesi yang kedaluwarsa diputus, sambungan sehat tetap hidup', async () => {
  const healthy = await server.connect(token.sari)
  const { token: old } = (await call('POST', '/auth/login', { body: { email: 'tono@contoh.com', password: 'password-tes' } })).body
  await server.db.query(`UPDATE sessions SET expires_at = now() + INTERVAL '300 milliseconds'
    WHERE user_id = (SELECT id FROM users WHERE name = 'tono')`)
  const expiring = await server.connect(old)
  await Promise.all([healthy.next(), expiring.next()])
  assert.deepEqual(await expiring.next(), { closed: 4401 })
  assert.equal(healthy.socket.readyState, WebSocket.OPEN)
  healthy.socket.close()
})

test('pesan kosong, terlalu panjang, atau bukan teks ditolak; HTML disimpan apa adanya', async () => {
  for (const body of ['', '   ', 'x'.repeat(1001), 5, null, { a: 1 }, 'a\0']) assert.equal((await say('sari', body)).status, 400)
  assert.equal((await say('sari', 'x'.repeat(1000))).status, 201)
  assert.equal((await say('sari', '<b>halo</b> 🎉')).body.body, '<b>halo</b> 🎉')
  for (const after of ['abc', '-1', '1&after=2']) {
    assert.equal((await call('GET', `/events/${id}/messages?after=${after}`, { token: token.sari })).status, 400)
  }
  assert.equal((await call('GET', '/events/999/messages', { token: token.sari })).status, 404)
})

test('banyak pesan yang terlewat bisa diambil bertahap tanpa ada yang hilang', async () => {
  const { rows: [{ last }] } = await server.db.query('SELECT MAX(id) AS last FROM messages')
  await server.db.query(`INSERT INTO messages (event_id, user_id, body) SELECT $1, 1, 'ke-' || n FROM generate_series(1, 250) AS n`, [id])
  const fetchAfter = async (after) => (await call('GET', `/events/${id}/messages?after=${after}`, { token: token.sari })).body
  const first = await fetchAfter(last)
  const second = await fetchAfter(first.at(-1).id)
  assert.deepEqual([first.length, first[0].body, second.length, second.at(-1).body], [200, 'ke-1', 50, 'ke-250'])
  const latest = (await call('GET', `/events/${id}/messages`, { token: token.sari })).body
  assert.deepEqual([latest[0].body, latest.at(-1).body], ['ke-51', 'ke-250'])
})

test('pengirim dan penerima di dua salinan server yang berbeda tetap tersambung, tanpa pesan dobel', async () => {
  const other = await startServer(server.db, { shared: true, checkEvery: 50 })
  const budi = await other.connect(token.budi)
  const sari = await server.connect(token.sari)
  await Promise.all([budi.next(), sari.next()])
  await say('sari', 'dari salinan A')
  await other.call('POST', `/events/${id}/messages`, { token: token.budi, body: { body: 'dari salinan B' } })
  await wait(300)
  assert.deepEqual(budi.inbox.map(({ message }) => message.body).sort(), ['dari salinan A', 'dari salinan B'])
  await say('sari', 'terakhir')
  await wait(200)
  assert.equal(budi.inbox.length, 3)
  // tanpa yang tersambung, server berhenti mengecek supaya database bisa tidur
  budi.socket.close()
  sari.socket.close()
  await wait(200)
  let queries = 0
  const { query } = server.db
  server.db.query = (...values) => { queries += 1; return query.apply(server.db, values) }
  await wait(300)
  server.db.query = query
  assert.equal(queries, 0)
  await other.stop()
})

test('pesan terakhir di daftar acara hanya terlihat oleh pesertanya', async () => {
  const local = await startServer()
  const person = async (name) => (await local.call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })).body.token
  const [sari, budi] = [await person('sari'), await person('budi')]
  const { body: { id } } = await local.call('POST', '/events', { token: sari, body: { title: 'Nobar', location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 5 } })
  const last = async (token) => (await local.call('GET', '/events', { token })).body[0].last_message
  assert.equal(await last(sari), null)
  await local.call('POST', `/events/${id}/messages`, { token: sari, body: { body: 'rahasia peserta' } })
  const { id: message, ...rest } = await last(sari)
  assert.ok(message > 0)
  assert.deepEqual(rest, { body: 'rahasia peserta', author: 'sari', mine: true })
  assert.equal(await last(budi), null)
  assert.equal(await last(undefined), null)
  await local.call('POST', `/events/${id}/join`, { token: budi })
  assert.equal((await last(budi)).mine, false)
  await local.stop()
})

test('tanda dibaca: hanya maju, hanya untuk pesan acara ini, hanya untuk peserta, dan langsung diantar', async () => {
  const local = await startServer()
  const person = async (name) => (await local.call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })).body.token
  const [sari, budi, asing] = [await person('sari'), await person('budi'), await person('asing')]
  const create = async (title) => (await local.call('POST', '/events', { token: sari, body: { title, location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 5 } })).body.id
  const [id, other] = [await create('Nobar'), await create('Lain')]
  await local.call('POST', `/events/${id}/join`, { token: budi })
  const send = async (event, body) => (await local.call('POST', `/events/${event}/messages`, { token: sari, body: { body } })).body.id
  const [first, second] = [await send(id, 'satu'), await send(id, 'dua')]
  await send(other, 'acara lain')
  const read = (token, message_id) => local.call('POST', `/events/${id}/reads`, { token, body: { message_id } })
  const reads = async () => Object.fromEntries((await local.call('GET', `/events/${id}/reads`, { token: sari })).body.map((row) => [row.name, row.last_read_id]))

  const phone = await local.connect(sari)
  assert.equal((await phone.next()).type, 'ready')
  assert.equal((await read(budi, first)).status, 204)
  const packet = await phone.next()
  assert.deepEqual([packet.type, packet.event_id, packet.person.name, packet.person.last_read_id], ['read', id, 'budi', first])
  assert.deepEqual(await reads(), { sari: 0, budi: first })
  await read(budi, 999999)
  assert.equal((await reads()).budi, second)
  await read(budi, first)
  assert.equal((await reads()).budi, second)

  assert.equal((await read(asing, first)).status, 403)
  assert.equal((await local.call('GET', `/events/${id}/reads`, { token: asing })).status, 403)
  for (const bad of ['abc', -1, null, 1.5]) assert.equal((await read(budi, bad)).status, 400)
  phone.socket.close()
  await local.stop()
})

test('pesan lama dimuat per halaman dengan before, tanpa ada yang terlewat', async () => {
  const local = await startServer()
  const { token, user } = (await local.call('POST', '/auth/register', { body: { name: 'sari', email: 'sari@contoh.com', password: 'password-tes' } })).body
  const { body: { id } } = await local.call('POST', '/events', { token, body: { title: 'Nobar', location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 5 } })
  await local.db.query("INSERT INTO messages (event_id, user_id, body) SELECT $1, $2, 'pesan ' || n FROM generate_series(1, 250) AS n", [id, user.id])
  const page = async (query = '') => (await local.call('GET', `/events/${id}/messages${query}`, { token })).body
  const latest = await page()
  const older = await page(`?before=${latest[0].id}`)
  assert.deepEqual([latest.length, older.length], [200, 50])
  assert.deepEqual([...older, ...latest].map((message) => message.body), Array.from({ length: 250 }, (_, index) => `pesan ${index + 1}`))
  assert.equal((await local.call('GET', `/events/${id}/messages?before=abc`, { token })).status, 400)
  await local.stop()
})
