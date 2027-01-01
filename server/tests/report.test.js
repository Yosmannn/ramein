import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startServer } from './helpers.js'

let server
let call
const token = {}
const create = async (title) => (await call('POST', '/events', { token: token.sari, body: { title, location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 10 } })).body.id
const report = (who, id, body = { reason: 'scam' }) => call('POST', `/events/${id}/reports`, { token: token[who], body })
const sees = async (who, id) => (await call('GET', '/events', { token: token[who] })).body.some((event) => event.id === id)

before(async () => {
  server = await startServer()
  call = server.call
  for (const name of ['sari', 'budi', 'rani', 'yoga', 'nina']) {
    token[name] = (await call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })).body.token
  }
})
after(() => server.stop())

test('laporan tersimpan dengan judul saat dilaporkan, satu orang satu laporan', async () => {
  const id = await create('Kumpul Uang')
  assert.equal((await report('budi', id, { reason: 'scam', note: 'minta transfer dulu' })).status, 204)
  assert.equal((await report('budi', id, { reason: 'spam' })).status, 204)
  const { rows } = await server.db.query('SELECT reason, note, event_title, host_name, status FROM reports WHERE event_id = $1', [id])
  assert.deepEqual(rows, [{ reason: 'scam', note: 'minta transfer dulu', event_title: 'Kumpul Uang', host_name: 'sari', status: 'open' }])
  assert.deepEqual([await sees('budi', id), await sees('rani', id)], [false, true])
})

test('tiga pelapor berbeda menyembunyikan acara dari umum, tapi tidak dari pembuat dan pesertanya', async () => {
  const id = await create('Mencurigakan')
  await call('POST', `/events/${id}/join`, { token: token.nina })
  await report('budi', id)
  await report('budi', id)
  await report('rani', id)
  assert.equal(await sees('tamu', id), true)
  await report('yoga', id)
  assert.deepEqual([await sees('tamu', id), await sees('sari', id), await sees('nina', id)], [false, true, true])
  assert.equal((await call('GET', `/events/${id}`)).status, 404)
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.budi })).status, 404)
  assert.equal((await call('GET', `/events/${id}`, { token: token.sari })).body.hidden, true)

  await server.db.query("UPDATE reports SET status = 'dismissed' WHERE event_id = $1", [id])
  assert.equal(await sees('tamu', id), true)
})

test('yang tidak boleh melapor, dan isian yang salah', async () => {
  const id = await create('Biasa')
  assert.equal((await report('tamu', id)).status, 401)
  assert.equal((await report('sari', id)).status, 409)
  assert.equal((await report('budi', 99999)).status, 404)
  for (const body of [{}, { reason: 'benci' }, { reason: 'spam', note: 'x'.repeat(501) }]) assert.equal((await report('budi', id, body)).status, 400)
})

test('acara yang punya laporan tetap bisa dihapus pembuatnya', async () => {
  const id = await create('Dihapus')
  await report('budi', id)
  assert.equal((await call('DELETE', `/events/${id}`, { token: token.sari })).status, 204)
})

test('satu orang tidak bisa membanjiri laporan', async () => {
  const statuses = []
  for (let index = 0; index < 12; index += 1) statuses.push((await report('nina', await create(`Acara ${index}`))).status)
  assert.deepEqual(statuses.slice(-3), [204, 429, 429].slice(-3))
})
