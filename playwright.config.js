import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    ...devices['Pixel 7'],
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    // service worker melewati data tiruan di tes
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  // dibangun terpisah dari dist, supaya tes memakai server tiruan dan bukan server yang sedang dipakai orang
  webServer: {
    command: 'npx vite build --outDir dist-tes && npx vite preview --outDir dist-tes --port 4173 --strictPort',
    env: { VITE_API_URL: 'http://localhost:4100', VITE_GOOGLE_CLIENT_ID: 'ramein-tes' },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
})
