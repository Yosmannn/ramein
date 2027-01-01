import { startServer } from '../server/tests/helpers.js'
import { card, createEvent, detail, enterName, expect, openDetail, test } from './helpers.js'

// Dua orang dengan HP berbeda, memakai server Ramein sungguhan dan database sementara
test.use({ realServer: true })

let server
test.beforeAll(async () => { server = await startServer(undefined, { port: 4100, origins: ['http://localhost:4173'] }) })
test.afterAll(() => server.stop())
test.beforeEach(({ page }) => page.on('dialog', (dialog) => dialog.accept()))
test.afterEach(() => server.db.query('TRUNCATE users, events, participants, messages, sessions, attempts'))

const tomorrow = () => new Date(Date.now() + 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const sheet = (page) => page.locator('.account-sheet')
const toast = (page) => page.locator('.toast')
const openProfile = (page) => page.locator('.bottom-tab', { hasText: 'Profil' }).click()

const start = async (page, name, url = '/') => {
  await page.goto(url)
  await enterName(page, name)
}
const register = async (page, email) => {
  await sheet(page).locator('[name=email]').fill(email)
  await sheet(page).locator('[name=password]').fill('password-tes')
  await sheet(page).locator('.submit-button').click()
  await expect(sheet(page)).toHaveCount(0)
}
const startSignedIn = async (page, name, url) => {
  await start(page, name, url)
  await openProfile(page)
  await page.getByRole('button', { name: 'Daftar atau masuk' }).click()
  await register(page, `${name}@contoh.com`)
  await page.locator('.bottom-tab', { hasText: 'Jelajah' }).click()
}
// orang lain, langsung lewat server
const other = async (title = 'Lari Pagi', change = {}) => {
  const { body: { token } } = await server.call('POST', '/auth/register', { body: { name: 'Sari', email: 'sari@contoh.com', password: 'password-tes' } })
  const { body: event } = await server.call('POST', '/events', {
    token, body: { title, category: 'Fitness', location: 'GBK', starts_at: new Date(Date.now() + 86400000).toISOString(), capacity: 5, ...change },
  })
  return { token, event }
}

test('acara yang dibuat seseorang muncul di HP orang lain, lengkap dengan perubahannya', async ({ page, browser }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(toast(page)).toContainText('Terbit')
  await expect(card(page, 'Nobar Final')).toBeVisible()

  const context = await browser.newContext()
  const second = await context.newPage()
  await start(second, 'Sari')
  await expect(card(second, 'Nobar Final')).toContainText('19')
  await openDetail(second, 'Nobar Final')
  await expect(detail(second)).toContainText('Budi')
  await expect(detail(second).getByRole('button', { name: 'Ubah' })).toHaveCount(0)

  await openDetail(page, 'Nobar Final')
  await detail(page).getByRole('button', { name: 'Ubah' }).click()
  await page.locator('[name=title]').fill('Nobar Pindah')
  await page.locator('.submit-button').click()
  await expect(card(page, 'Nobar Pindah')).toBeVisible()
  await second.reload()
  await expect(card(second, 'Nobar Pindah')).toBeVisible()

  await openDetail(page, 'Nobar Pindah')
  await detail(page).getByRole('button', { name: 'Hapus' }).click()
  await expect(card(page, 'Nobar Pindah')).toHaveCount(0)
  await second.reload()
  await expect(card(second, 'yoga')).toBeVisible()
  await expect(card(second, 'Nobar Pindah')).toHaveCount(0)
  await context.close()
})

test('ikut tanpa akun: diminta daftar dulu, lalu langsung ikut', async ({ page }) => {
  const { event } = await other()
  await start(page, 'Budi')
  await card(page, 'Lari Pagi').locator('.going-button').click()
  await expect(sheet(page)).toContainText('Masuk dulu untuk ikut Lari Pagi')
  await register(page, 'budi@contoh.com')
  await expect(toast(page)).toContainText('Kamu ikut')
  await expect.poll(async () => (await server.call('GET', `/events/${event.id}`)).body.joined).toBe(2)
  await detail(page).locator('.detail-going').click()
  await expect.poll(async () => (await server.call('GET', `/events/${event.id}`)).body.joined).toBe(1)
})

test('acara yang penuh saat itu juga memberi tahu, dan hitungannya tidak berubah', async ({ page }) => {
  const { event } = await other('Padel', { capacity: 2 })
  await startSignedIn(page, 'Budi')
  await expect(card(page, 'Padel')).toBeVisible()
  const { body: { token } } = await server.call('POST', '/auth/register', { body: { name: 'Yoga', email: 'yoga@contoh.com', password: 'password-tes' } })
  await server.call('POST', `/events/${event.id}/join`, { token })
  await card(page, 'Padel').locator('.going-button').click()
  await expect(toast(page)).toContainText('penuh')
  expect((await server.call('GET', `/events/${event.id}`)).body.joined).toBe(2)
})

test('password salah dijelaskan, lalu bisa masuk dengan yang benar', async ({ page }) => {
  await other()
  await start(page, 'Sari')
  await openProfile(page)
  await page.getByRole('button', { name: 'Daftar atau masuk' }).click()
  await sheet(page).getByRole('button', { name: 'Sudah punya akun' }).click()
  await sheet(page).locator('[name=email]').fill('sari@contoh.com')
  await sheet(page).locator('[name=password]').fill('salah-sekali')
  await sheet(page).locator('.submit-button').click()
  await expect(sheet(page).getByRole('alert')).toContainText('salah')
  await sheet(page).locator('[name=password]').fill('password-tes')
  await sheet(page).locator('.submit-button').click()
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Sari')
})

test('keluar akun menghapus token dan status milikku dari HP', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(card(page, 'Nobar Final')).toBeVisible()
  const { token } = JSON.parse(await page.evaluate(() => localStorage.getItem('local-loop-session')))
  await openProfile(page)
  await page.getByRole('button', { name: 'Keluar akun' }).click()
  await expect(toast(page)).toContainText('Kamu sudah keluar')
  expect(await page.evaluate(() => localStorage.getItem('local-loop-session'))).toBe('null')
  expect((await server.call('GET', '/auth/me', { token })).status).toBe(401)
  await page.locator('.bottom-tab', { hasText: 'Jelajah' }).click()
  await openDetail(page, 'Nobar Final')
  await expect(detail(page).getByRole('button', { name: 'Hapus' })).toHaveCount(0)
})

test('keluar dari semua HP membuat HP lain diminta masuk lagi', async ({ page, browser }) => {
  await startSignedIn(page, 'Budi')
  const context = await browser.newContext({ storageState: await page.context().storageState() })
  const second = await context.newPage()
  await second.goto('/')
  await openProfile(second)
  await expect(second.locator('.account-box')).toContainText('Masuk sebagai Budi')
  await openProfile(page)
  await page.getByRole('button', { name: 'Keluar dari semua HP' }).click()
  await expect(toast(page)).toContainText('Kamu sudah keluar')
  await second.reload()
  await expect(toast(second)).toContainText('Sesimu berakhir')
  await context.close()
})

test('link acara di server cukup berisi nomornya dan bisa dibuka tanpa akun', async ({ page }) => {
  const { event } = await other()
  await start(page, 'Budi', `/#acara=s${event.id}`)
  await expect(detail(page)).toContainText('Lari Pagi')
  await page.goto('/#acara=s99999')
  await expect(toast(page)).toContainText('sudah tidak ada')
})

test('server tidak terjangkau: acara terakhir tetap tampil dan isian formulir tidak hilang', async ({ page, context }) => {
  await other()
  await startSignedIn(page, 'Budi')
  await expect(card(page, 'Lari Pagi')).toBeVisible()
  await context.route('http://localhost:4100/**', (route) => route.abort())
  await page.reload()
  await expect(page.locator('.offline-banner')).toContainText('belum bisa diperbarui')
  await expect(card(page, 'Lari Pagi')).toBeVisible()
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(toast(page)).toContainText('tidak terjangkau')
  await expect(page.locator('[name=title]')).toHaveValue('Nobar Final')
  await context.unroute('http://localhost:4100/**')
  await page.locator('.submit-button').click()
  await expect(card(page, 'Nobar Final')).toBeVisible()
})

test('tombol Kembali menutup layar masuk saja, formulirnya tetap ada', async ({ page }) => {
  await start(page, 'Budi')
  await page.locator('.bottom-create').click()
  await page.locator('[name=title]').fill('Setengah jadi')
  await page.getByRole('button', { name: 'Masuk supaya orang lain bisa melihatnya' }).click()
  await expect(sheet(page)).toBeVisible()
  await page.goBack()
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('[name=title]')).toHaveValue('Setengah jadi')
})
