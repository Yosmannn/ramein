import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createGoogle, startServer } from './helpers.js'

let server
let call
let google
const enter = async (claims, options) => call('POST', '/auth/google', { body: { credential: await google.sign(claims, options) } })
const sari = { sub: '111', email: 'sari@gmail.com', name: 'Sari Dewi' }

before(async () => {
  google = await createGoogle()
  server = await startServer(undefined, { google })
  call = server.call
})
after(() => server.stop())

test('pertama kali membuat akun, berikutnya masuk ke akun yang sama walau emailnya berganti', async () => {
  const first = await enter(sari)
  assert.equal(first.status, 200)
  assert.equal(first.body.user.name, 'Sari Dewi')
  const again = await enter({ ...sari, email: 'sari.baru@gmail.com' })
  assert.equal(again.body.user.id, first.body.user.id)
  assert.equal((await call('GET', '/auth/me', { token: again.body.token })).status, 200)
})

test('surat palsu, untuk aplikasi lain, kedaluwarsa, atau tanpa email terverifikasi ditolak', async () => {
  const stranger = await createGoogle()
  const bad = [
    'bukan-surat', undefined, 5, await stranger.sign(sari),
    await google.sign(sari, { audience: 'aplikasi-lain' }), await google.sign(sari, { issuer: 'https://jahat.test' }),
    await google.sign(sari, { expires: '-1h' }), await google.sign({ ...sari, email_verified: false }), await google.sign({ ...sari, email: undefined }),
  ]
  for (const credential of bad) assert.equal((await call('POST', '/auth/google', { body: { credential } })).status, 401)
})

test('pemilik Gmail mengambil alih akun berpassword dengan email yang sama', async () => {
  const account = { name: 'Budi', email: 'budi@gmail.com', password: 'password-tes' }
  const old = await call('POST', '/auth/register', { body: account })
  const { status, body } = await enter({ sub: '222', email: 'Budi@gmail.com', name: 'Budi G' })
  assert.deepEqual([status, body.linked, body.user], [200, true, old.body.user])
  assert.equal((await call('GET', '/auth/me', { token: old.body.token })).status, 401)
  assert.equal((await call('POST', '/auth/login', { body: account })).status, 401)
  assert.equal((await enter({ sub: '222', email: 'budi@gmail.com' })).body.linked, false)
})

test('akun berpassword tidak diambil alih kalau Google tidak menjamin emailnya, atau sudah terhubung ke akun Google lain', async () => {
  const account = { name: 'Yoga', email: 'yoga@contoh.com', password: 'password-tes' }
  await call('POST', '/auth/register', { body: account })
  assert.equal((await enter({ sub: '333', email: account.email })).status, 409)
  assert.equal((await call('POST', '/auth/login', { body: account })).status, 200)
  assert.equal((await enter({ sub: '444', email: 'budi@gmail.com' })).status, 409)
})

test('tanpa nama dari Google, nama diambil dari email', async () => {
  assert.equal((await enter({ sub: '555', email: 'nina@gmail.com' })).body.user.name, 'nina')
})

test('tanpa client ID, masuk dengan Google tertutup', async () => {
  const closed = await startServer(undefined, { google: { ...google, clientId: '' } })
  assert.equal((await closed.call('POST', '/auth/google', { body: { credential: await google.sign(sari) } })).status, 401)
  await closed.stop()
})
