import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createLimiter } from '../src/limits.js'
import { startServer } from './helpers.js'

let server
const sari = { name: 'Sari', email: 'sari@contoh.com', password: 'kopi-pagi-123' }
const login = (email, password) => server.call('POST', '/auth/login', { body: { email, password } })
before(async () => {
  server = await startServer(undefined, { origins: ['https://ramein.test'] })
  await server.call('POST', '/auth/register', { body: sari })
})
after(() => server.stop())

test('menebak password berhenti setelah 10 kali, walau dikirim serentak', async () => {
  const results = await Promise.all(Array.from({ length: 25 }, (_, index) => login('budi@contoh.com', `tebakan-${index}`)))
  assert.equal(results.filter(({ status }) => status === 401).length, 10)
  assert.equal(results.filter(({ status }) => status === 429).length, 15)
  // orang lain tidak ikut terkunci
  assert.equal((await login(sari.email, sari.password)).status, 200)
})

test('login yang benar menghapus hitungan salah', async () => {
  for (let round = 0; round < 3; round += 1) {
    for (let index = 0; index < 4; index += 1) assert.equal((await login(sari.email, 'salah-sekali')).status, 401)
    assert.equal((await login(sari.email.toUpperCase(), sari.password)).status, 200)
  }
})

test('kunci terbuka lagi setelah waktunya lewat, dan email tidak tersimpan apa adanya', async () => {
  const limiter = createLimiter(server.db, 'tes', { max: 2, minutes: 15 })
  const results = []
  for (const key of ['a@b.com', 'a@b.com', 'a@b.com', 'lain']) results.push(await limiter.take(key))
  assert.deepEqual(results, [true, true, false, true])
  assert.ok(!JSON.stringify((await server.db.query('SELECT key FROM attempts')).rows).includes('a@b.com'))
  await server.db.query("UPDATE attempts SET resets_at = now() - INTERVAL '1 second'")
  assert.equal(await limiter.take('a@b.com'), true)
})

test('browser hanya boleh memakai server dari alamat Ramein', async () => {
  const ask = async (origin, method) => {
    const response = await fetch(`${server.url}/events`, { method, headers: { Origin: origin } })
    await response.text()
    return [response.status, response.headers.get('access-control-allow-origin')]
  }
  assert.deepEqual(await ask('https://ramein.test', 'GET'), [200, 'https://ramein.test'])
  assert.deepEqual(await ask('https://ramein.test', 'OPTIONS'), [204, 'https://ramein.test'])
  const allowed = await fetch(`${server.url}/events/1`, { method: 'OPTIONS', headers: { Origin: 'https://ramein.test' } })
  assert.match(allowed.headers.get('access-control-allow-methods'), /PUT.*DELETE/)
  assert.deepEqual(await ask('https://jahat.test', 'GET'), [200, null])
})

test('pemeriksaan rutin tidak membangunkan database', async () => {
  const query = server.db.query
  server.db.query = async () => { throw new Error('database disentuh') }
  try {
    assert.equal((await server.call('GET', '/health')).status, 200)
  } finally {
    server.db.query = query
  }
})
