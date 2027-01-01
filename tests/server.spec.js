import { createGoogle, startServer } from '../server/tests/helpers.js'
import { card, createEvent, detail, enterName, expect, messageBox, openDetail, test } from './helpers.js'

// Dua orang dengan HP berbeda, memakai server Ramein sungguhan dan database sementara
test.use({ realServer: true })

let server
let google
test.beforeAll(async () => { google = await createGoogle(); server = await startServer(undefined, { google, port: 4100, origins: ['http://localhost:4173'] }) })
test.afterAll(() => server.stop())
test.beforeEach(({ page }) => page.on('dialog', (dialog) => dialog.accept()))
test.afterEach(() => server.db.query('TRUNCATE users, events, participants, messages, sessions, attempts, reports'))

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

const openChat = (page, title) => card(page, title).getByRole('button', { name: 'Buka obrolan acara' }).click()
const live = (page) => expect(page.locator('.live-chat [role=status]')).toContainText('orang')
const say = async (page, text) => { await messageBox(page).fill(text); await page.locator('.chat-send').click() }
// Budi ikut acara Sari, lalu obrolannya dibuka. friend: Sari, langsung lewat server
const startChat = async (page) => {
  const { token, event } = await other()
  await startSignedIn(page, 'Budi')
  await card(page, 'Lari Pagi').locator('.going-button').click()
  await expect(toast(page)).toContainText('Kamu ikut')
  await detail(page).getByRole('button', { name: 'Obrolan' }).click()
  await live(page)
  const path = `/events/${event.id}/messages`
  return { event, token, friend: (body) => server.call('POST', path, { token, body: { body } }), stored: async () => (await server.call('GET', path, { token })).body.map((item) => item.body) }
}

test('dua HP saling mengobrol tanpa memuat ulang', async ({ page, browser }) => {
  const { token } = await startChat(page)
  const context = await browser.newContext()
  const second = await context.newPage()
  await second.addInitScript((value) => {
    localStorage.setItem('local-loop-session', value)
    localStorage.setItem('local-loop-profile', JSON.stringify({ name: 'Sari' }))
  }, JSON.stringify({ token, user: (await server.call('GET', '/auth/me', { token })).body }))
  await second.goto('/')
  await openChat(second, 'Lari Pagi')
  await live(second)
  await say(page, 'halo Sari')
  await expect(second.locator('.chat-message.theirs')).toContainText('halo Sari')
  await expect(second.locator('.chat-message.theirs')).toContainText('Budi')
  await say(second, 'halo Budi')
  await expect(page.locator('.chat-message.theirs')).toContainText('halo Budi')
  await expect(page.locator('.chat-message')).toHaveCount(2)
  await expect(page.locator('.chat-message.mine').getByLabel('Dibaca semua')).toBeVisible()
  await context.close()
})

test('pesan yang masuk saat sambungan putus menyusul setelah tersambung lagi', async ({ page, context }) => {
  const { friend } = await startChat(page)
  await context.setOffline(true)
  await expect(page.locator('.live-chat [role=status]')).toContainText('Menyambungkan')
  await friend('kamu di mana?')
  await context.setOffline(false)
  await expect(page.locator('.chat-message.theirs')).toContainText('kamu di mana?')
  await friend('sudah sampai')
  await expect(page.locator('.chat-message.theirs')).toHaveCount(2)
})

test('pesan gagal bisa dikirim lagi, dan tidak pernah terkirim dua kali', async ({ page, context }) => {
  const { stored } = await startChat(page)
  // pesannya sampai ke server, tapi jawabannya hilang dan sambungan langsungnya mati
  await page.evaluate(() => { window.WebSocket = class { close() {} } })
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await context.route('**/messages', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    await route.fetch()
    return route.abort()
  })
  await say(page, 'otw')
  await expect(page.locator('.chat-failed')).toBeVisible()
  await context.unroute('**/messages')
  await page.locator('.chat-failed').click()
  await expect(page.locator('.chat-failed')).toHaveCount(0)
  await expect(page.locator('.chat-message.mine').getByLabel('Terkirim')).toBeVisible()
  expect(await stored()).toEqual(['otw'])
})

test('pesan yang gagal tidak hilang saat obrolan ditutup', async ({ page, context }) => {
  await startChat(page)
  await context.route('**/messages', (route) => route.abort())
  await say(page, 'jangan hilang')
  await expect(page.locator('.chat-failed')).toBeVisible()
  await page.locator('.chat-back').click()
  await expect(toast(page)).toContainText('belum terkirim')
  await detail(page).getByRole('button', { name: 'Obrolan' }).click()
  await expect(messageBox(page)).toHaveValue('jangan hilang')
})

test('sambungan langsung ditutup begitu obrolan ditutup', async ({ page }) => {
  const sockets = []
  page.on('websocket', (socket) => sockets.push(socket))
  await startChat(page)
  expect(sockets.filter((socket) => !socket.isClosed())).toHaveLength(1)
  await page.locator('.chat-back').click()
  await expect.poll(() => sockets.filter((socket) => !socket.isClosed()).length).toBe(0)
})

test('banyak pesan beruntun tetap berurutan dan tidak meluber', async ({ page }) => {
  const { stored } = await startChat(page)
  const texts = Array.from({ length: 8 }, (_, index) => `pesan ${index}`)
  for (const text of [...texts, 'W'.repeat(400)]) await say(page, text)
  await expect(page.locator('.chat-message.mine').getByLabel('Terkirim')).toHaveCount(9)
  expect((await stored()).slice(0, 8)).toEqual(texts)
  expect(await page.locator('.chat-messages').evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0)
})

// Skrip Google tiruan: tombolnya langsung mengirim surat keterangan untuk orang ini
const fakeGoogle = async (page, claims) => {
  const credential = await google.sign(claims)
  await page.route('https://accounts.google.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: `
    let receive
    window.google = { accounts: { id: {
      initialize: (options) => { if (options.client_id === 'ramein-tes') receive = options.callback },
      renderButton: (box) => { const button = document.createElement('button'); button.textContent = 'Google tiruan'; button.onclick = () => receive({ credential: ${JSON.stringify(credential)} }); box.append(button) },
    } } }` }))
}

test('ikut acara dengan akun Google, tanpa mengisi apa pun', async ({ page }) => {
  const { event } = await other()
  await fakeGoogle(page, { sub: '1', email: 'budi@gmail.com', name: 'Budi Google' })
  await start(page, 'Budi')
  await card(page, 'Lari Pagi').locator('.going-button').click()
  await sheet(page).getByRole('button', { name: 'Google tiruan' }).click()
  await expect(toast(page)).toContainText('Kamu ikut')
  expect((await server.call('GET', `/events/${event.id}`)).body.joined).toBe(2)
  await page.reload()
  await openProfile(page)
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Budi Google')
})

test('akun berpassword yang dipindah ke Google memberi tahu pemiliknya', async ({ page }) => {
  await server.call('POST', '/auth/register', { body: { name: 'Budi', email: 'budi@gmail.com', password: 'password-tes' } })
  await fakeGoogle(page, { sub: '1', email: 'budi@gmail.com', name: 'Budi Google' })
  await start(page, 'Budi')
  await openProfile(page)
  await page.getByRole('button', { name: 'Daftar atau masuk' }).click()
  await sheet(page).getByRole('button', { name: 'Google tiruan' }).click()
  await expect(toast(page)).toContainText('Password lama tidak berlaku')
})

test('tombol Google yang gagal dimuat tidak menghalangi daftar dengan email', async ({ page }) => {
  await page.route('https://accounts.google.com/**', (route) => route.abort())
  await start(page, 'Budi')
  await openProfile(page)
  await page.getByRole('button', { name: 'Daftar atau masuk' }).click()
  await expect(sheet(page)).toContainText('Kamu tetap bisa pakai email')
  await register(page, 'budi@contoh.com')
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Budi')
})

test('pembuat acara melihat jumlah dan nama peserta terbaru tanpa memuat ulang', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(card(page, 'Nobar Final')).toBeVisible()
  const { token } = await other()
  const { body: list } = await server.call('GET', '/events')
  await server.call('POST', `/events/${list.find((event) => event.title === 'Nobar Final').id}/join`, { token })
  await openDetail(page, 'Nobar Final')
  await expect(detail(page).locator('.detail-attendees')).toContainText('2 / 12')
  await expect(detail(page).locator('.detail-people')).toHaveText('Budi, Sari')
})

test('terbit sekali saja walau jawaban server hilang', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await page.route('**/events', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    await route.fetch()
    return route.abort()
  })
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(toast(page)).toContainText('tidak terjangkau')
  await page.unroute('**/events')
  await page.locator('.submit-button').click()
  await expect(card(page, 'Nobar Final')).toHaveCount(1)
  expect((await server.call('GET', '/events')).body).toHaveLength(1)
})

test('acara yang dihapus pembuatnya hilang dari HP peserta, termasuk hitungan tersimpannya', async ({ page }) => {
  const { token, event } = await other()
  await start(page, 'Budi')
  await card(page, 'Lari Pagi').getByRole('button', { name: /simpan/i }).click()
  await server.call('DELETE', `/events/${event.id}`, { token })
  await openDetail(page, 'Lari Pagi')
  await expect(toast(page)).toContainText('sudah tidak ada')
  await expect(detail(page)).toHaveCount(0)
  await expect(card(page, 'Lari Pagi')).toHaveCount(0)
  await openProfile(page)
  await expect(page.locator('.profile-stats div').nth(1)).toContainText('0')
})

test('ganti nama di profil mengubah nama yang dilihat orang lain', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(card(page, 'Nobar Final')).toBeVisible()
  await openProfile(page)
  await page.getByRole('button', { name: 'Ubah' }).click()
  await page.locator('.profile-form [name=name]').fill('Budi Santoso')
  await page.getByRole('button', { name: 'Simpan profil' }).click()
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Budi Santoso')
  expect((await server.call('GET', '/events')).body[0].host).toBe('Budi Santoso')
  await expect(page.locator('.profile-stats div').nth(2)).toContainText('1')
})

test('pesan baru saat membaca pesan lama diberi tahu, tanpa menggeser layar', async ({ page }) => {
  const { friend } = await startChat(page)
  for (let index = 0; index < 20; index += 1) await friend(`pesan ${index}`)
  await expect(page.locator('.chat-message')).toHaveCount(20)
  const box = page.locator('.chat-messages')
  await box.evaluate((element) => { element.scrollTop = 0 })
  await page.waitForTimeout(200)
  await friend('yang terbaru')
  await page.getByRole('button', { name: 'Pesan baru' }).click()
  await expect(page.getByText('yang terbaru')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Pesan baru' })).toHaveCount(0)
})

test('mengirim pesan ke acara yang sudah dihapus dijelaskan, bukan disuruh coba lagi', async ({ page }) => {
  const { event, token } = await startChat(page)
  await server.call('DELETE', `/events/${event.id}`, { token })
  await say(page, 'halo?')
  await expect(page.locator('.live-chat')).toContainText('Obrolan ini sudah ditutup')
})

test('tombol Kembali dari obrolan kembali ke detail acaranya', async ({ page }) => {
  await startChat(page)
  await page.goBack()
  await expect(page.locator('.live-chat')).toHaveCount(0)
  await expect(detail(page)).toBeVisible()
  await page.goBack()
  await expect(detail(page)).toHaveCount(0)
})

test('sesi habis saat menerbitkan: diminta masuk, lalu isiannya bisa langsung diterbitkan', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await page.locator('.bottom-create').click()
  await page.locator('[name=title]').fill('Nobar Final')
  await page.locator('[name=date]').fill(tomorrow())
  await page.locator('[name=location]').fill('Rumah')
  await server.db.query('DELETE FROM sessions')
  await page.locator('.submit-button').click()
  await expect(sheet(page)).toContainText('Sesimu berakhir')
  await sheet(page).getByRole('button', { name: 'Sudah punya akun' }).click()
  await sheet(page).locator('[name=email]').fill('budi@contoh.com')
  await sheet(page).locator('[name=password]').fill('password-tes')
  await sheet(page).locator('.submit-button').click()
  await expect(sheet(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Terbitkan' }).click()
  await expect(card(page, 'Nobar Final')).toBeVisible()
  expect((await server.call('GET', '/events')).body).toHaveLength(1)
})

test('keluar akun saat offline tetap mematikan token di server begitu tersambung', async ({ page, context }) => {
  await startSignedIn(page, 'Budi')
  const { token } = JSON.parse(await page.evaluate(() => localStorage.getItem('local-loop-session')))
  await context.setOffline(true)
  await openProfile(page)
  await page.getByRole('button', { name: 'Keluar akun' }).click()
  await expect(toast(page)).toContainText('Kamu sudah keluar')
  expect((await server.call('GET', '/auth/me', { token })).status).toBe(200)
  await context.setOffline(false)
  await expect.poll(async () => (await server.call('GET', '/auth/me', { token })).status).toBe(401)
  expect(await page.evaluate(() => localStorage.getItem('local-loop-signouts'))).toBe('[]')
})

test('obrolan yang dibuka saat offline menjelaskan keadaannya, lalu memuat sendiri', async ({ page, context }) => {
  const { friend } = await startChat(page)
  await friend('sudah kumpul')
  await page.goBack()
  await context.setOffline(true)
  await detail(page).getByRole('button', { name: 'Obrolan' }).click()
  await expect(page.locator('.chat-empty')).toContainText('belum bisa dimuat')
  await context.setOffline(false)
  await expect(page.locator('.chat-message.theirs')).toContainText('sudah kumpul')
})

test('pesan baru memberi tanda di tab Obrolan, dan hilang setelah dibaca', async ({ page }) => {
  const { friend } = await startChat(page)
  const badge = page.locator('.chat-bottom-tab .unread-dot')
  await friend('dibaca langsung')
  await expect(page.locator('.chat-message.theirs')).toHaveCount(1)
  await page.goBack()
  await page.goBack()
  await page.reload()
  await expect(card(page, 'Lari Pagi')).toBeVisible()
  await expect(badge).toHaveCount(0)

  await friend('jangan lupa bawa minum')
  await page.reload()
  await expect(badge).toHaveText('1')
  await expect(card(page, 'Lari Pagi').getByLabel('Pesan baru')).toBeVisible()
  await openChat(page, 'Lari Pagi')
  await expect(page.locator('.chat-message.theirs')).toHaveCount(2)
  await expect(badge).toHaveCount(0)
  await say(page, 'siap')
  await expect(page.locator('.chat-message.mine')).toBeVisible()
  await page.reload()
  await expect(card(page, 'Lari Pagi')).toBeVisible()
  await expect(badge).toHaveCount(0)
})

test('daftar obrolan menampilkan pesan terakhir, yang belum dibaca paling atas', async ({ page }) => {
  const { friend } = await startChat(page)
  await page.goBack()
  await page.goBack()
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await friend('kumpul di pintu 5')
  await page.reload()
  await expect(page.locator('.chat-bottom-tab .unread-dot')).toHaveText('1')
  await page.locator('.chat-bottom-tab').click()
  await expect(page.locator('.chat-item').first()).toContainText('Sari: kumpul di pintu 5')
  await expect(page.locator('.chat-item').nth(1)).toContainText('Belum ada pesan')
})

test('dibaca oleh: nama yang sebenarnya, dan dua centang hanya kalau semua sudah membaca', async ({ page }) => {
  const { event, token } = await startChat(page)
  const { body: { token: rani } } = await server.call('POST', '/auth/register', { body: { name: 'Rani', email: 'rani@contoh.com', password: 'password-tes' } })
  await server.call('POST', `/events/${event.id}/join`, { token: rani })
  await say(page, 'kumpul jam 6 ya')
  const bubble = page.getByRole('button', { name: 'kumpul jam 6 ya' })
  await bubble.click()
  await expect(page.locator('.chat-readers')).toHaveText('Belum ada yang membaca')
  const { body: [message] } = await server.call('GET', `/events/${event.id}/messages`, { token })
  const read = (who) => server.call('POST', `/events/${event.id}/reads`, { token: who, body: { message_id: message.id } })
  await read(token)
  await expect(page.locator('.chat-readers')).toHaveText('Dibaca oleh Sari')
  await expect(page.locator('.chat-message.mine').getByLabel('Terkirim')).toBeVisible()
  await read(rani)
  await expect(page.locator('.chat-readers')).toHaveText('Dibaca oleh Sari, Rani')
  await expect(page.locator('.chat-message.mine').getByLabel('Dibaca semua')).toBeVisible()
  await bubble.click()
  await expect(page.locator('.chat-readers')).toHaveCount(0)
})

test('yang sudah dibaca di satu HP tidak bertanda baru di HP lain', async ({ page, browser }) => {
  const { friend } = await startChat(page)
  await friend('sudah kumpul')
  await expect(page.locator('.chat-message.theirs')).toBeVisible()
  const { body } = await server.call('POST', '/auth/login', { body: { email: 'budi@contoh.com', password: 'password-tes' } })
  await expect.poll(async () => (await server.call('GET', '/events', { token: body.token })).body[0].last_read_id).toBeGreaterThan(0)
  const context = await browser.newContext()
  const second = await context.newPage()
  await second.addInitScript((value) => {
    localStorage.setItem('local-loop-session', value)
    localStorage.setItem('local-loop-profile', JSON.stringify({ name: 'Budi' }))
  }, JSON.stringify(body))
  await second.goto('/')
  await expect(card(second, 'Lari Pagi').getByRole('button', { name: 'Buka obrolan acara' })).toBeVisible()
  await expect(second.locator('.chat-bottom-tab .unread-dot')).toHaveCount(0)
  await context.close()
})

test('bagan beberapa baris di obrolan tetap rapi', async ({ page }) => {
  const { stored } = await startChat(page)
  const bracket = 'Babak 1\nAndi vs Budi\nCaca vs Dodi'
  await messageBox(page).fill(bracket)
  await page.locator('.chat-send').click()
  await expect(page.locator('.chat-message.mine').getByLabel('Terkirim')).toBeVisible()
  expect(await stored()).toEqual([bracket])
  expect(await page.locator('.chat-message.mine .chat-bubble').innerText()).toBe(bracket)
  await expect(messageBox(page)).toHaveValue('')
})

test('di komputer Enter mengirim, Shift+Enter membuat baris baru', async ({ browser }) => {
  const { token, event } = await other()
  const context = await browser.newContext({ locale: 'id-ID', viewport: { width: 1200, height: 800 }, hasTouch: false, isMobile: false })
  const desktop = await context.newPage()
  await desktop.addInitScript((value) => {
    localStorage.setItem('local-loop-session', value)
    localStorage.setItem('local-loop-profile', JSON.stringify({ name: 'Sari' }))
  }, JSON.stringify({ token, user: (await server.call('GET', '/auth/me', { token })).body }))
  await desktop.goto('/')
  await openChat(desktop, 'Lari Pagi')
  await live(desktop)
  await messageBox(desktop).pressSequentially('satu')
  await messageBox(desktop).press('Shift+Enter')
  await messageBox(desktop).pressSequentially('dua')
  await messageBox(desktop).press('Enter')
  await expect(desktop.locator('.chat-message.mine').getByLabel('Terkirim')).toBeVisible()
  expect((await server.call('GET', `/events/${event.id}/messages`, { token })).body.map((message) => message.body)).toEqual(['satu\ndua'])
  await context.close()
})

test('pesan lebih lama bisa dimuat tanpa kehilangan posisi baca', async ({ page }) => {
  const { event } = await startChat(page)
  await page.goBack()
  const { rows: [sari] } = await server.db.query("SELECT id FROM users WHERE name = 'Sari'")
  await server.db.query("INSERT INTO messages (event_id, user_id, body) SELECT $1, $2, 'pesan ' || n FROM generate_series(1, 230) AS n", [event.id, sari.id])
  await detail(page).getByRole('button', { name: 'Obrolan' }).click()
  await expect(page.locator('.chat-message')).toHaveCount(200)
  await page.locator('.chat-messages').evaluate((box) => { box.scrollTop = 0 })
  await page.getByRole('button', { name: 'Lihat pesan sebelumnya' }).click()
  await expect(page.locator('.chat-message')).toHaveCount(230)
  await expect(page.getByText('pesan 31', { exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Lihat pesan sebelumnya' })).toHaveCount(0)
})

test('acara penuh langsung diberi tahu, tanpa diminta daftar dulu', async ({ page }) => {
  const { event } = await other('Padel', { capacity: 2 })
  const { body: { token } } = await server.call('POST', '/auth/register', { body: { name: 'Yoga', email: 'yoga@contoh.com', password: 'password-tes' } })
  await server.call('POST', `/events/${event.id}/join`, { token })
  await start(page, 'Budi')
  await expect(card(page, 'Padel').locator('.going-button')).toHaveText('Sudah penuh')
  await card(page, 'Padel').locator('.going-button').click()
  await expect(toast(page)).toContainText('penuh')
  await expect(sheet(page)).toHaveCount(0)
})

test('melaporkan acara: diminta masuk dulu, laporannya tersimpan, lalu acaranya hilang dari HP pelapor', async ({ page }) => {
  const { event } = await other('Arisan Cepat Kaya')
  await start(page, 'Budi')
  await openDetail(page, 'Arisan')
  await detail(page).getByRole('button', { name: 'Laporkan' }).click()
  await expect(sheet(page)).toContainText('Masuk dulu untuk melaporkan')
  await register(page, 'budi@contoh.com')
  const form = page.locator('.report-sheet')
  await form.getByLabel('Penipuan atau minta uang').check()
  await form.locator('textarea').fill('minta transfer dulu')
  await form.getByRole('button', { name: 'Kirim laporan' }).click()
  await expect(toast(page)).toContainText('Laporanmu sudah terkirim')
  await expect(form).toHaveCount(0)
  await expect(card(page, 'Arisan')).toHaveCount(0)
  await page.reload()
  await expect(card(page, 'yoga')).toBeVisible()
  await expect(card(page, 'Arisan')).toHaveCount(0)
  expect((await server.db.query('SELECT reason, note FROM reports WHERE event_id = $1', [event.id])).rows).toEqual([{ reason: 'scam', note: 'minta transfer dulu' }])
})

test('tombol Kembali menutup formulir laporan saja', async ({ page }) => {
  await other()
  await startSignedIn(page, 'Budi')
  await openDetail(page, 'Lari Pagi')
  await detail(page).getByRole('button', { name: 'Laporkan' }).click()
  await expect(page.locator('.report-sheet')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.report-sheet')).toHaveCount(0)
  await expect(detail(page)).toBeVisible()
})

test('pembuat acara diberi tahu kalau acaranya disembunyikan', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(card(page, 'Nobar Final')).toBeVisible()
  const { body: [event] } = await server.call('GET', '/events')
  for (const name of ['a', 'b', 'c']) {
    const { body: { token } } = await server.call('POST', '/auth/register', { body: { name, email: `${name}@contoh.com`, password: 'password-tes' } })
    await server.call('POST', `/events/${event.id}/reports`, { token, body: { reason: 'spam' } })
  }
  expect((await server.call('GET', '/events')).body).toEqual([])
  await openDetail(page, 'Nobar Final')
  await expect(detail(page).locator('.detail-hidden')).toContainText('disembunyikan dari umum')
  await expect(detail(page).getByRole('button', { name: 'Laporkan' })).toHaveCount(0)
})

test('hapus akun: harus mengetik HAPUS, lalu akun dan acaranya hilang', async ({ page }) => {
  await startSignedIn(page, 'Budi')
  await createEvent(page, { title: 'Nobar Final', date: tomorrow() })
  await expect(card(page, 'Nobar Final')).toBeVisible()
  await openProfile(page)
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  const form = page.locator('.delete-account')
  await expect(form).toContainText('1 acara buatanmu')
  await expect(form.getByRole('button', { name: 'Ya, hapus' })).toBeDisabled()
  // tombol Kembali dan Batal menutup peringatannya saja, akunnya tetap ada
  await page.goBack()
  await expect(form).toHaveCount(0)
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Budi')
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await form.getByRole('button', { name: 'Batal' }).click()
  await expect(form).toHaveCount(0)
  expect((await server.db.query('SELECT 1 FROM users')).rows).toHaveLength(1)
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await form.getByRole('textbox').fill('hapus')
  await form.getByRole('button', { name: 'Ya, hapus' }).click()
  await expect(toast(page)).toContainText('sudah dihapus')
  await expect(page.locator('.account-box')).toContainText('Daftar atau masuk')
  expect((await server.db.query('SELECT 1 FROM users')).rows).toEqual([])
  await page.locator('.bottom-tab', { hasText: 'Jelajah' }).click()
  await expect(card(page, 'Nobar Final')).toHaveCount(0)
  await page.reload()
  await expect(card(page, 'yoga')).toBeVisible()
  await expect(card(page, 'Nobar Final')).toHaveCount(0)
})

test('hapus akun saat server tidak terjangkau tidak berpura-pura berhasil', async ({ page, context }) => {
  await startSignedIn(page, 'Budi')
  await openProfile(page)
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await page.locator('.delete-account').getByRole('textbox').fill('HAPUS')
  await context.route('http://localhost:4100/**', (route) => route.abort())
  await page.getByRole('button', { name: 'Ya, hapus' }).click()
  await expect(toast(page)).toContainText('tidak terjangkau')
  await expect(page.locator('.account-box')).toContainText('Masuk sebagai Budi')
  await expect(page.locator('.delete-account').getByRole('textbox')).toHaveValue('HAPUS')
})
