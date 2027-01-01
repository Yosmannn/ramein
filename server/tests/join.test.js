import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { connect } from '../src/db.js'
import { startServer } from './helpers.js'

const register = async (server, name) => (await server.call('POST', '/auth/register', {
  body: { name, email: `${name}@contoh.com`, password: 'password-tes' },
})).body.token
const createEvent = async (server, token, capacity) => (await server.call('POST', '/events', {
  token, body: { title: 'Nobar', location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity },
})).body.id

let server
let call
const token = {}
before(async () => {
  server = await startServer()
  call = server.call
  for (const name of ['sari', 'budi', 'tono']) token[name] = await register(server, name)
})
after(() => server.stop())

test('ikut, lihat peserta, lalu keluar', async () => {
  const id = await createEvent(server, token.sari, 5)
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.budi })).body.joined, 2)
  assert.deepEqual((await call('GET', `/events/${id}/participants`, { token: token.tono })).body.map((user) => user.name), ['sari', 'budi'])
  assert.equal((await call('DELETE', `/events/${id}/join`, { token: token.budi })).body.joined, 1)
})

test('menekan Ikut dua kali tetap dihitung satu', async () => {
  const id = await createEvent(server, token.sari, 5)
  await call('POST', `/events/${id}/join`, { token: token.budi })
  const { status, body } = await call('POST', `/events/${id}/join`, { token: token.budi })
  assert.deepEqual([status, body.joined], [200, 2])
})

test('acara penuh menolak, lalu terbuka lagi setelah ada yang keluar', async () => {
  const id = await createEvent(server, token.sari, 2)
  await call('POST', `/events/${id}/join`, { token: token.budi })
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.tono })).status, 409)
  // yang sudah ikut tidak ditolak walau acaranya penuh
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.budi })).status, 200)
  await call('DELETE', `/events/${id}/join`, { token: token.budi })
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.tono })).status, 200)
})

test('ditolak: belum masuk, acara tidak ada, acara selesai, penyelenggara keluar', async () => {
  const id = await createEvent(server, token.sari, 5)
  for (const [method, path] of [['POST', 'join'], ['DELETE', 'join'], ['GET', 'participants']]) {
    assert.equal((await call(method, `/events/${id}/${path}`)).status, 401)
    assert.equal((await call(method, `/events/999/${path}`, { token: token.budi })).status, 404)
    assert.equal((await call(method, `/events/abc/${path}`, { token: token.budi })).status, 400)
  }
  assert.equal((await call('DELETE', `/events/${id}/join`, { token: token.sari })).status, 409)
  await server.db.query("UPDATE events SET starts_at = now() - INTERVAL '3 hours' WHERE id = $1", [id])
  assert.equal((await call('POST', `/events/${id}/join`, { token: token.budi })).status, 409)
})

// Butuh beberapa koneksi sekaligus, jadi memakai PostgreSQL asli. Di GitHub selalu dijalankan.
const url = process.env.TEST_DATABASE_URL
test('12 orang berebut 3 tempat pada saat yang sama: hanya 3 yang masuk', { skip: !url && 'TEST_DATABASE_URL tidak diisi' }, async () => {
  // schema sementara, supaya tidak menyentuh tabel yang sudah ada
  const schema = `tes_${Date.now()}`
  const admin = connect(url)
  await admin.query(`CREATE SCHEMA ${schema}`)
  const real = await startServer(connect(`${url}${url.includes('?') ? '&' : '?'}options=-c%20search_path%3D${schema}`))
  try {
    const host = await register(real, 'host')
    const guests = await Promise.all(Array.from({ length: 12 }, (_, index) => register(real, `tamu${index}`)))
    for (let round = 0; round < 5; round += 1) {
      const id = await createEvent(real, host, 4)
      const results = await Promise.all(guests.map((guest) => real.call('POST', `/events/${id}/join`, { token: guest })))
      assert.equal(results.filter(({ status }) => status === 200).length, 3)
      assert.equal(results.filter(({ status }) => status === 409).length, 9)
      assert.equal((await real.call('GET', `/events/${id}`)).body.joined, 4)
    }
  } finally {
    await real.stop()
    await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    await admin.close()
  }
})
