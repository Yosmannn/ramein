import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startServer } from './helpers.js'

let server
let call
const token = {}
const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString()
const nobar = (change) => ({
  title: 'Nobar', category: 'Social', description: 'Bawa camilan', location: 'Tebet', lat: -6.2, lng: 106.8, starts_at: inDays(1), capacity: 5, ...change,
})
const create = async (name, change) => (await call('POST', '/events', { token: token[name], body: nobar(change) })).body

before(async () => {
  server = await startServer()
  call = server.call
  for (const name of ['sari', 'budi']) {
    token[name] = (await call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })).body.token
  }
})
after(() => server.stop())

test('setiap orang melihat statusnya sendiri', async () => {
  const { id } = await create('sari')
  const seen = async (who) => {
    const { body } = await call('GET', '/events', { token: token[who] })
    const event = body.find((item) => item.id === id)
    return [event.mine, event.joined_by_me]
  }
  assert.deepEqual([await seen('sari'), await seen('budi'), await seen('tanpa akun')], [[true, true], [false, false], [false, false]])
  await call('POST', `/events/${id}/join`, { token: token.budi })
  assert.deepEqual(await seen('budi'), [false, true])
})

test('token yang sudah mati ditolak, bukan dianggap pengunjung', async () => {
  assert.equal((await call('GET', '/events', { token: 'mati' })).status, 401)
})

test('rincian acara tersimpan utuh, dan hanya penyelenggara yang bisa mengubahnya', async () => {
  const { id, ...created } = await create('sari')
  assert.deepEqual([created.category, created.description, created.lat, created.lng], ['Social', 'Bawa camilan', -6.2, 106.8])
  assert.equal((await call('PUT', `/events/${id}`, { token: token.budi, body: nobar({ title: 'Dibajak' }) })).status, 403)
  assert.equal((await call('PUT', `/events/${id}`, { body: nobar() })).status, 401)
  const { status, body } = await call('PUT', `/events/${id}`, { token: token.sari, body: nobar({ title: 'Nobar Final', lat: null, lng: null, description: '' }) })
  assert.deepEqual([status, body.title, body.lat, body.description], [200, 'Nobar Final', null, ''])
})

test('kapasitas tidak bisa lebih kecil dari jumlah peserta', async () => {
  const { id } = await create('sari', { capacity: 3 })
  await server.db.query("INSERT INTO users (name, email, password_hash) VALUES ('x', 'x@contoh.com', 'x')")
  await server.db.query('INSERT INTO participants SELECT id, $1 FROM users ON CONFLICT DO NOTHING', [id])
  assert.equal((await call('PUT', `/events/${id}`, { token: token.sari, body: nobar({ capacity: 2 }) })).status, 409)
})

test('acara yang sudah mulai boleh diperbaiki deskripsinya, tapi tidak dipindah ke masa lalu', async () => {
  const { id } = await create('sari')
  await server.db.query("UPDATE events SET starts_at = date_trunc('second', now() - INTERVAL '30 minutes') WHERE id = $1", [id])
  const { body: { starts_at: same } } = await call('GET', `/events/${id}`)
  assert.equal((await call('PUT', `/events/${id}`, { token: token.sari, body: nobar({ starts_at: same, description: 'Sudah mulai' }) })).status, 200)
  assert.equal((await call('PUT', `/events/${id}`, { token: token.sari, body: nobar({ starts_at: inDays(-1) }) })).status, 400)
})

test('menghapus acara ikut menghapus peserta dan pesannya, khusus penyelenggara', async () => {
  const { id } = await create('sari')
  await call('POST', `/events/${id}/join`, { token: token.budi })
  await call('POST', `/events/${id}/messages`, { token: token.budi, body: { body: 'halo' } })
  assert.equal((await call('DELETE', `/events/${id}`, { token: token.budi })).status, 403)
  assert.equal((await call('DELETE', `/events/${id}`, { token: token.sari })).status, 204)
  assert.equal((await call('GET', `/events/${id}`)).status, 404)
  const { rows: [{ n }] } = await server.db.query('SELECT COUNT(*)::int AS n FROM messages WHERE event_id = $1', [id])
  assert.equal(n, 0)
})

test('acara selesai hanya tampil untuk pesertanya', async () => {
  const { id } = await create('sari')
  await server.db.query("UPDATE events SET starts_at = now() - INTERVAL '5 hours' WHERE id = $1", [id])
  const has = async (who) => (await call('GET', '/events', { token: token[who] })).body.some((event) => event.id === id)
  assert.deepEqual([await has('sari'), await has('budi'), await has('tanpa akun')], [true, false, false])
})

test('kategori dan titik lokasi yang salah ditolak', async () => {
  for (const change of [{ category: 'Lain' }, { category: 5 }, { lat: 200 }, { lat: '1' }, { lng: null }, { description: 'x'.repeat(1001) }, { description: { a: 1 } }]) {
    assert.equal((await call('POST', '/events', { token: token.sari, body: nobar(change) })).status, 400, JSON.stringify(change))
  }
})

test('keluar dari semua HP mematikan semua token pengguna itu saja', async () => {
  const other = (await call('POST', '/auth/login', { body: { email: 'sari@contoh.com', password: 'password-tes' } })).body.token
  assert.equal((await call('POST', '/auth/logout-all', { token: other })).status, 204)
  assert.equal((await call('GET', '/auth/me', { token: token.sari })).status, 401)
  assert.equal((await call('GET', '/auth/me', { token: token.budi })).status, 200)
})

test('acara yang persis sama tidak dibuat dua kali, karena jawabannya bisa hilang di jalan', async () => {
  token.nina = (await call('POST', '/auth/register', { body: { name: 'Nina', email: 'nina@contoh.com', password: 'password-tes' } })).body.token
  const body = nobar({ title: 'Terkirim Ulang' })
  const first = await call('POST', '/events', { token: token.nina, body })
  const again = await call('POST', '/events', { token: token.nina, body })
  assert.deepEqual([first.status, again.status, again.body.id], [201, 200, first.body.id])
  assert.notEqual((await call('POST', '/events', { token: token.budi, body })).body.id, first.body.id)
})

test('nama akun bisa diganti oleh pemiliknya, dan terlihat di acaranya', async () => {
  const { id } = await create('budi')
  assert.equal((await call('PUT', '/auth/me', { body: { name: 'Siapa' } })).status, 401)
  assert.equal((await call('PUT', '/auth/me', { token: token.budi, body: { name: ' ' } })).status, 400)
  assert.equal((await call('PUT', '/auth/me', { token: token.budi, body: { name: 'Budi Baru' } })).body.name, 'Budi Baru')
  assert.equal((await call('GET', `/events/${id}`)).body.host, 'Budi Baru')
})

test('acara game bisa diterbitkan', async () => {
  const event = await create('budi', { title: 'Mabar', category: 'Games' })
  assert.equal(event.category, 'Games')
})
