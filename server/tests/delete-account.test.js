import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startServer } from './helpers.js'

let server
let call
before(async () => { server = await startServer(); call = server.call })
after(() => server.stop())

test('hapus akun membersihkan semua miliknya, dan tidak menyentuh milik orang lain', async () => {
  const account = (name) => ({ name, email: `${name}@contoh.com`, password: 'password-tes' })
  const register = async (name) => (await call('POST', '/auth/register', { body: account(name) })).body.token
  const [sari, budi, rani] = [await register('sari'), await register('budi'), await register('rani')]
  const create = async (token, title) => (await call('POST', '/events', { token, body: { title, location: 'Tebet', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 5 } })).body.id
  const [own, other] = [await create(sari, 'Acara Sari'), await create(budi, 'Acara Budi')]
  for (const [id, token] of [[own, budi], [other, sari], [other, rani]]) await call('POST', `/events/${id}/join`, { token })
  for (const [id, token] of [[own, budi], [other, sari], [other, rani]]) await call('POST', `/events/${id}/messages`, { token, body: { body: 'halo' } })
  await call('POST', `/events/${other}/reports`, { token: sari, body: { reason: 'spam' } })
  await call('POST', `/events/${own}/reports`, { token: rani, body: { reason: 'spam' } })
  const secondPhone = (await call('POST', '/auth/login', { body: account('sari') })).body.token
  const live = await server.connect(secondPhone)
  await live.next()

  assert.equal((await call('DELETE', '/auth/me')).status, 401)
  assert.equal((await call('DELETE', '/auth/me', { token: sari })).status, 204)
  assert.deepEqual(await live.next(), { closed: 4401 })
  for (const token of [sari, secondPhone]) assert.equal((await call('GET', '/auth/me', { token })).status, 401)
  assert.equal((await call('POST', '/auth/login', { body: account('sari') })).status, 401)

  assert.deepEqual((await call('GET', '/events')).body.map((event) => [event.title, event.joined]), [['Acara Budi', 2]])
  assert.deepEqual((await call('GET', `/events/${other}/messages`, { token: budi })).body.map((message) => message.author.name), ['rani'])
  const left = async (table) => (await server.db.query(`SELECT COUNT(*)::int AS n FROM ${table}`)).rows[0].n
  assert.deepEqual([await left('users'), await left('events'), await left('participants'), await left('messages'), await left('reports')], [2, 1, 2, 1, 0])

  // emailnya bisa dipakai mendaftar lagi, sebagai akun baru yang kosong
  const fresh = await register('sari')
  assert.deepEqual((await call('GET', '/events', { token: fresh })).body.map((event) => event.joined_by_me), [false])
})
