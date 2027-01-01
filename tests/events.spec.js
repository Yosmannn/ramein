import { card, createEvent, detail, expect, open, openDetail, test } from './helpers.js'

test('membuat, mengubah, lalu menghapus acara', async ({ page }) => {
  await open(page)
  await createEvent(page)
  await expect(card(page, 'Nobar Bola')).toContainText('Acaramu')

  await openDetail(page, 'Nobar Bola')
  await detail(page).getByRole('button', { name: 'Ubah' }).click()
  await page.locator('[name=title]').fill('Nobar Final')
  await page.locator('.submit-button').click()
  await page.reload()
  await expect(card(page, 'Nobar Final')).toBeVisible()

  page.on('dialog', (dialog) => dialog.accept())
  await openDetail(page, 'Nobar Final')
  await detail(page).getByRole('button', { name: 'Hapus', exact: true }).click()
  await expect(card(page, 'Nobar Final')).toHaveCount(0)
})

test('acara baru tetap terlihat walau filter sedang dipakai', async ({ page }) => {
  await open(page)
  await page.locator('.search-box input').fill('yoga')
  await createEvent(page)
  await expect(card(page, 'Nobar Bola')).toBeVisible()
})

test('nama kosong dan jam yang sudah lewat ditolak', async ({ page }) => {
  await open(page)
  await createEvent(page, { title: '   ' })
  await expect(page.locator('.event-sheet')).toBeVisible()
  await page.locator('[name=title]').fill('Nobar Bola')
  await page.locator('[name=date]').fill('2026-12-31')
  await page.locator('[name=time]').fill('07:00')
  await page.locator('.submit-button').click()
  await expect(page.locator('.event-sheet')).toBeVisible()
  await page.locator('[name=time]').fill('20:00')
  await page.locator('.submit-button').click()
  await expect(card(page, 'Nobar Bola')).toBeVisible()
})

test('saran lokasi memberi jarak, lokasi manual tidak', async ({ page }) => {
  await open(page)
  await createEvent(page, { title: 'Manual' })
  await expect(card(page, 'Manual').locator('.event-location')).toHaveText('Rumah')

  await page.locator('.bottom-create').click()
  await page.locator('[name=title]').fill('Di Monas')
  await page.locator('[name=date]').fill('2027-01-02')
  await page.locator('[name=location]').fill('monsa')
  await page.locator('.location-list button', { hasText: 'Monas' }).click()
  await page.locator('.submit-button').click()
  await page.getByRole('button', { name: 'Pilih lokasi' }).click()
  await page.locator('.place-quick').getByRole('button', { name: 'Menteng' }).click()
  await expect(card(page, 'Di Monas').locator('.event-location')).toContainText('km')
  await expect(card(page, 'Manual')).toHaveCount(0)
})

test('menyimpan acara, mencari, dan memfilter', async ({ page }) => {
  await open(page)
  await card(page, 'yoga').getByRole('button', { name: 'Simpan acara' }).click()
  await page.locator('.bottom-tab', { hasText: 'Tersimpan' }).click()
  await expect(page.locator('.event-card')).toHaveCount(1)
  await page.locator('.bottom-tab', { hasText: 'Jelajah' }).click()
  await page.locator('.filter-chip', { hasText: 'Kuliner' }).click()
  await expect(page.locator('.event-card')).toHaveCount(1)
  await expect(card(page, 'street food')).toBeVisible()
  await page.locator('.filter-chip', { hasText: 'Semua' }).click()
  await page.locator('.search-box input').fill('kemang')
  await expect(page.locator('.event-card')).toHaveCount(1)
})

test('acara yang sudah selesai hilang dari daftar dan masuk riwayat', async ({ page }) => {
  await open(page)
  await createEvent(page, { date: '2026-12-31', time: '11:00' })
  await page.clock.runFor(4 * 60 * 60 * 1000)
  await expect(card(page, 'Nobar Bola')).toHaveCount(0)
  await page.locator('.bottom-tab', { hasText: 'Profil' }).click()
  await expect(page.locator('.history')).toContainText('Nobar Bola')
})

test('peta menampilkan pin dan bahasa bisa diganti', async ({ page }) => {
  await open(page)
  await page.locator('.map-toggle').click()
  await expect(page.locator('.event-pin')).toHaveCount(5)
  await page.locator('.map-toggle').click()
  await page.locator('.topbar .lang-toggle').click()
  await expect(page.locator('.going-button').first()).toHaveText('Join in!')
})

test('jadwal acara contoh mengikuti hari, bukan nama harinya saja', async ({ page }) => {
  await open(page, { at: '2027-01-01T10:00:00+07:00' }) // Jumat
  await expect(card(page, 'Clay').locator('.event-time')).toHaveText('Besok, 11.00')
  await open(page, { at: '2027-01-02T09:00:00+07:00', name: '' })
  await expect(card(page, 'Clay').locator('.event-time')).toHaveText('Hari ini, 11.00')
})

test('kategori Game bisa dipilih, disaring, dan punya foto sendiri', async ({ page }) => {
  await open(page)
  await createEvent(page, { title: 'Board game malam Minggu', category: 'Games' })
  await page.locator('.filter-chip', { hasText: 'Game' }).click()
  await expect(page.locator('.event-card')).toHaveCount(2)
  await expect(card(page, 'Board game').locator('.category-tag')).toHaveText('Game')
  await expect(card(page, 'Mabar')).toContainText('Contoh')
})
