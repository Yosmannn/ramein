// Supaya Ramein tetap terbuka saat offline. Halaman selalu diambil dari internet dulu, jadi versi baru langsung tampil.
const CACHE = 'ramein-v1'
const MAX_FILES = 80

async function save(request, response) {
  if (!response.ok) return
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
  // buang berkas versi lama supaya penyimpanan tidak terus bertambah
  const keys = await cache.keys()
  const old = keys.filter((key) => new URL(key.url).pathname.startsWith('/assets/')).slice(0, Math.max(0, keys.length - MAX_FILES))
  await Promise.all(old.map((key) => cache.delete(key)))
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil((async () => {
    const page = await fetch('/', { cache: 'no-store' })
    const html = await page.clone().text()
    await save('/', page)
    const files = [...new Set(html.match(/\/assets\/[^"']+/g) || [])]
    const copies = await Promise.all(files.map((file) => fetch(file)))
    // peta dimuat terpisah, namanya tertulis di dalam berkas utama
    const code = (await Promise.all(copies.map((copy) => copy.clone().text()))).join('')
    const later = [...new Set(code.match(/assets\/EventMap-[\w-]+\.(?:js|css)/g) || [])].map((file) => `/${file}`)
    await Promise.all(files.map((file, index) => save(file, copies[index])))
    await Promise.all(later.map(async (file) => save(file, await fetch(file))))
  })().catch(() => {}))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith('ramein-') && name !== CACHE).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (url.pathname === '/') event.waitUntil(save('/', response.clone()))
      return response
    }).catch(async () => (await caches.match('/', { ignoreVary: true })) || Response.error()))
    return
  }

  // nama berkas di /assets berubah setiap versi, jadi salinannya selalu aman dipakai
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const saved = await caches.match(request, { ignoreVary: true })
      if (saved) return saved
      const response = await fetch(request)
      event.waitUntil(save(request, response.clone()))
      return response
    })())
  }
})
