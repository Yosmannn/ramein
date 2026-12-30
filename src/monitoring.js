// Monitoring New Relic Browser. Tidak aktif kalau variabel di .env.example belum diisi.
const env = import.meta.env
export const monitoringEnabled = Boolean(env.VITE_NEW_RELIC_LICENSE_KEY && env.VITE_NEW_RELIC_APP_ID && env.VITE_NEW_RELIC_ACCOUNT_ID)

let ready = null

// Dimuat terpisah supaya aplikasi tetap ringan dan tetap jalan walau monitoring gagal dimuat atau diblokir
export function startMonitoring() {
  if (!monitoringEnabled || ready) return
  ready = import('./newrelic.js').then((module) => module.createAgent(env)).catch(() => null)
}

// Kirim hanya data teknis: jangan pernah masukkan nama, judul acara, isi chat, atau teks lokasi
export function track(name, attributes = {}) {
  ready?.then((agent) => agent?.addPageAction(name, attributes))
}
