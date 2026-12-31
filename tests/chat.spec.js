import { card, expect, messageBox, open, test } from './helpers.js'

test.beforeEach(async ({ page }) => {
  await open(page)
  await card(page, 'yoga').locator('.going-button').click()
})

test('pesan terkirim dan tetap ada setelah dimuat ulang', async ({ page }) => {
  await messageBox(page).fill('halo semua')
  await page.locator('.chat-send').click()
  await expect(page.locator('.chat-message.mine')).toContainText('halo semua')
  await page.reload()
  await page.locator('.bottom-tab', { hasText: 'Obrolan' }).click()
  await expect(page.locator('.chat-message.mine')).toContainText('halo semua')
})

test('draf pesan tidak terbawa ke obrolan lain', async ({ page }) => {
  await messageBox(page).fill('belum dikirim')
  await page.locator('.chat-back').click()
  await card(page, 'Golden').locator('.going-button').click()
  await expect(messageBox(page)).toHaveValue('')
  await page.locator('.chat-back').click()
  await card(page, 'yoga').getByRole('button', { name: 'Buka obrolan acara' }).click()
  await expect(messageBox(page)).toHaveValue('belum dikirim')
})

test('pesan panjang tidak meluber ke samping', async ({ page }) => {
  await messageBox(page).fill('W'.repeat(500))
  await page.locator('.chat-send').click()
  await expect(page.locator('.chat-message.mine')).toBeVisible()
  expect(await page.locator('.chat-messages').evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0)
})

test('penyimpanan penuh memberi pemberitahuan, bukan layar putih', async ({ page }) => {
  await page.evaluate(() => {
    let text = ''
    for (let size = 1 << 22; size >= 1;) {
      try {
        localStorage.setItem('penuh', text + 'x'.repeat(size))
        text += 'x'.repeat(size)
      } catch { size = Math.floor(size / 2) }
    }
  })
  await messageBox(page).fill('pesan saat penuh')
  await page.locator('.chat-send').click()
  await expect(page.locator('.toast')).toContainText('Penyimpanan penuh')
  await expect(page.locator('.chat-panel')).toBeVisible()
})
