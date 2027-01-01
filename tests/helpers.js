import { expect, test as base } from '@playwright/test'

const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPpfDwAEBwHAx9G4iwAAAABJRU5ErkJggg==', 'base64')

// Foto, peta, dan saran lokasi memakai data tiruan supaya hasil tes tidak bergantung pada internet
async function mockNetwork(context) {
  await context.route((url) => url.hostname !== 'localhost', (route) => (route.request().url().includes('photon')
    ? route.fulfill({ json: { features: [{ properties: { countrycode: 'ID', name: 'Taman Bungkul', city: 'Surabaya', state: 'Jawa Timur' }, geometry: { coordinates: [112.7398, -7.2913] } }] } })
    : route.fulfill({ body: pixel, contentType: 'image/png' })))
}

// Setiap tes gagal kalau ada error JavaScript, walau tampilannya terlihat benar
export const test = base.extend({
  // true: acara dan akun memakai server Ramein sungguhan di port 4100. false: server dianggap kosong.
  realServer: [false, { option: true }],
  page: async ({ page, context, realServer }, run) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await mockNetwork(context)
    if (!realServer) await context.route('http://localhost:4100/**', (route) => route.fulfill({ json: [], headers: { 'Access-Control-Allow-Origin': '*' } }))
    await run(page)
    expect(errors, 'error JavaScript').toEqual([])
  },
})
export { expect }

// Jam selalu diatur, supaya "hari ini" dan "besok" tidak berubah-ubah
export async function open(page, { at = '2026-12-31T10:00:00+07:00', name = 'Budi', url = '/' } = {}) {
  await page.clock.install({ time: new Date(at) })
  await page.goto(url)
  if (name) await enterName(page, name)
}

export async function enterName(page, name) {
  await page.locator('.welcome input[name=name]').fill(name)
  await page.locator('.welcome-start').click()
}

export async function createEvent(page, { title = 'Nobar Bola', date = '2027-01-02', time = '19:00', location = 'Rumah', category = 'Social' } = {}) {
  await page.locator('.bottom-create').click()
  await page.locator('[name=title]').fill(title)
  await page.locator('[name=category]').selectOption(category)
  await page.locator('[name=time]').fill(time)
  await page.locator('[name=date]').fill(date)
  await page.locator('[name=location]').fill(location)
  await page.locator('.submit-button').click()
}

export const card = (page, title) => page.locator('.event-card', { hasText: title })
export const detail = (page) => page.locator('.event-detail-panel')
export const messageBox = (page) => page.locator('.chat-composer input[type=text], .chat-composer textarea')
export const openDetail = (page, title) => card(page, title).locator('.event-title').click()
