import { card, createEvent, expect, open, openDetail, test } from './helpers.js'

const header = (page) => page.getByRole('button', { name: 'Pilih lokasi' })
const sheet = (page) => page.locator('.place-sheet')
const titles = (page) => page.locator('.event-title').allInnerTexts()

test('dekat saya: yang terdekat lebih dulu, dan tetap diingat', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -6.2607, longitude: 106.8143 }) // Kemang
  await open(page)
  await expect(card(page, 'yoga').locator('.event-location')).not.toContainText('km')
  await header(page).click()
  await sheet(page).getByRole('button', { name: 'Pakai lokasi saya' }).click()
  await expect(header(page)).toContainText('Dekat saya')
  expect((await titles(page))[0]).toContain('Clay & coffee')
  await openDetail(page, 'Clay')
  await expect(page.locator('.event-detail-panel')).toContainText('dari lokasimu')
  await page.reload()
  await expect(header(page)).toContainText('Dekat saya')
  await expect(card(page, 'Clay').locator('.event-location')).toContainText('km')
})

test('izin lokasi ditolak: dijelaskan, lalu bisa memilih daerah sendiri', async ({ page }) => {
  await open(page)
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (_, fail) => fail({ code: 1 }) })
  await header(page).click()
  await sheet(page).getByRole('button', { name: 'Pakai lokasi saya' }).click()
  await expect(sheet(page).getByRole('alert')).toContainText('diblokir')
  await sheet(page).getByRole('button', { name: 'Menteng' }).click()
  await expect(header(page)).toContainText('Menteng')
  expect((await titles(page))[0]).toContain('yoga')
})

test('mencari daerah lain: acara Jakarta tidak ikut tampil, acara di sana muncul', async ({ page }) => {
  await open(page)
  await header(page).click()
  await sheet(page).getByRole('searchbox').fill('bandung')
  await sheet(page).getByRole('button', { name: /^Bandung/ }).first().click()
  await expect(header(page)).toContainText('Bandung')
  await expect(page.locator('.empty-state')).toContainText('Belum ada acara dalam 15 km')
  await createEvent(page, { title: 'Kopi Braga', location: 'Rumah' })
  // lokasi tanpa titik tidak bisa diukur, jadi pilihan daerah dilepas supaya acaranya terlihat
  await expect(card(page, 'Kopi Braga')).toBeVisible()
  await expect(header(page)).toContainText('Semua daerah')
})

test('urutkan terdekat tanpa lokasi membuka pilihan lokasi, dan Kembali menutupnya', async ({ page }) => {
  await open(page)
  await page.locator('.filter-more select').selectOption('near')
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => history.back())
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('.event-card')).toHaveCount(4)
})
