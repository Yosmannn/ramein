// Monitoring New Relic Browser. Tidak aktif kalau variabel di .env.example belum diisi.
// Ambil satu per satu: memakai import.meta.env utuh akan ikut menyalin semua variabel VITE_ lain ke file publik
const config = {
  licenseKey: import.meta.env.VITE_NEW_RELIC_LICENSE_KEY?.trim(),
  applicationID: import.meta.env.VITE_NEW_RELIC_APP_ID?.trim(),
  accountID: import.meta.env.VITE_NEW_RELIC_ACCOUNT_ID?.trim(),
  beacon: import.meta.env.VITE_NEW_RELIC_BEACON?.trim() || 'bam.nr-data.net',
}
export const monitoringEnabled = Boolean(config.licenseKey && config.applicationID && config.accountID)

let ready = null

// Dimuat terpisah supaya aplikasi tetap ringan dan tetap jalan walau monitoring gagal dimuat atau diblokir
export function startMonitoring() {
  if (!monitoringEnabled || ready) return
  ready = import('./newrelic.js').then((module) => module.createAgent(config)).catch(() => null)
}

// Kirim hanya data teknis: jangan pernah masukkan nama, judul acara, isi chat, atau teks lokasi
export function track(name, attributes = {}) {
  ready?.then((agent) => agent?.addPageAction(name, attributes))
}

// Kesalahan yang sudah ditahan ErrorBoundary tidak terlihat oleh New Relic, jadi dilaporkan sendiri
export function reportError(error, area) {
  ready?.then((agent) => agent?.noticeError(error, { area }))
}
