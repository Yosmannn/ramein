import { card, createEvent, detail, enterName, expect, open, openDetail, test } from './helpers.js'

async function shareLink(page, title) {
  await page.evaluate(() => { navigator.share = async (data) => { window.shared = data } })
  await openDetail(page, title)
  await detail(page).getByRole('button', { name: 'Bagikan' }).click()
  await expect.poll(() => page.evaluate(() => window.shared?.url)).toContain('#acara=')
  return page.evaluate(() => window.shared.url)
}

test('teman membuka link, melihat undangan, lalu ikut', async ({ page, browser }) => {
  await open(page, { name: 'Sari' })
  await createEvent(page, { title: 'Kopi Pagi ☕' })
  const url = await shareLink(page, 'Kopi Pagi')

  const context = await browser.newContext()
  const friend = await context.newPage()
  await friend.route((address) => address.hostname !== 'localhost', (route) => route.abort())
  await open(friend, { url, name: null })
  await expect(friend.locator('.welcome')).toContainText('Sari mengajakmu ke Kopi Pagi ☕')
  await enterName(friend, 'Budi')
  await expect(detail(friend)).toContainText('Diadakan oleh Sari')
  await expect(detail(friend).getByRole('button', { name: 'Ubah' })).toHaveCount(0)
  await expect(card(friend, 'Kopi Pagi')).toHaveCount(0)
  await detail(friend).locator('.detail-going').click()
  await friend.reload()
  await expect(card(friend, 'Kopi Pagi')).toBeVisible()
  await context.close()
})

for (const [name, hash] of Object.entries({
  terpotong: 'WzE3OTg3MDAwMDAwMDAsIkp1ZHVs',
  sampah: '%%%',
  'berisi data palsu': Buffer.from(JSON.stringify([1798700000000, { a: 1 }, 0, '2027-01-02', '19:00', 'Monas', 0, 0, 12, '', 'Sari', 1])).toString('base64url'),
})) {
  test(`link ${name} ditolak dengan pesan yang jelas`, async ({ page }) => {
    await open(page)
    await page.goto('about:blank')
    await page.goto(`/#acara=${hash}`)
    await expect(page.locator('.toast')).toContainText('tidak lengkap')
    await expect(page.locator('.event-card')).toHaveCount(4)
  })
}
