import { card, createEvent, detail, expect, open, openDetail, test } from './helpers.js'

test('data tersimpan yang rusak tidak membuat aplikasi macet', async ({ page }) => {
  await open(page)
  await createEvent(page, { title: 'Acara Utuh' })
  await page.evaluate(() => {
    const events = JSON.parse(localStorage['local-loop-events'])
    localStorage['local-loop-events'] = JSON.stringify([...events, null, { id: 99 }])
    for (const key of ['saved', 'chats', 'votes', 'reminders', 'last-chat']) localStorage[`local-loop-${key}`] = '5'
  })
  await page.reload()
  await expect(page.locator('.event-card')).toHaveCount(6)
  await expect(card(page, 'Acara Utuh')).toBeVisible()
})

test('dua tab tidak saling menghapus acara', async ({ page, context }) => {
  await open(page)
  const other = await context.newPage()
  await other.goto('/')
  await createEvent(page, { title: 'Dari tab A' })
  await expect(card(other, 'Dari tab A')).toBeVisible()
  await createEvent(other, { title: 'Dari tab B', date: '2027-06-01' })
  await expect(card(page, 'Dari tab B')).toBeVisible()
  await expect(card(page, 'Dari tab A')).toBeVisible()
})

test('tombol Kembali menutup panel, bukan keluar dari aplikasi', async ({ page }) => {
  await open(page)
  await page.locator('.bottom-tab', { hasText: 'Tersimpan' }).click()
  await page.evaluate(() => history.back())
  await expect(page.locator('.bottom-tab', { hasText: 'Jelajah' })).toHaveClass(/active/)
  await openDetail(page, 'yoga')
  await expect(detail(page)).toBeVisible()
  await page.evaluate(() => history.back())
  await expect(detail(page)).toHaveCount(0)
  await expect(page.locator('.event-card')).toHaveCount(5)
})

test('tarikan ke bawah tidak memuat ulang saat ada yang terbuka', async ({ page }) => {
  await open(page)
  const pull = () => page.evaluate(() => [document.documentElement, document.body].map((element) => getComputedStyle(element).overscrollBehaviorY))
  expect(await pull()).toEqual(['auto', 'auto'])
  await openDetail(page, 'yoga')
  expect(await pull()).toEqual(['none', 'none'])
  await page.locator('.bottom-tab', { hasText: 'Profil' }).click()
  expect(await pull()).toEqual(['none', 'none'])
  await page.locator('.bottom-tab', { hasText: 'Jelajah' }).click()
  expect(await pull()).toEqual(['auto', 'auto'])
  await page.locator('.bottom-create').click()
  expect(await pull()).toEqual(['none', 'none'])
})

test('pengingat muncul sebelum acara dan bisa ditutup', async ({ page }) => {
  await open(page)
  await createEvent(page, { date: '2026-12-31', time: '12:00' })
  const reminder = page.locator('.event-reminder')
  await expect(reminder).toContainText('Acaramu mulai 2 jam lagi')
  await reminder.getByRole('button', { name: 'Tutup pengingat' }).click()
  await page.reload()
  await expect(page.locator('.event-card')).toHaveCount(6)
  await expect(reminder).toHaveCount(0)
})
