// Memeriksa isian dari pengguna. Pesannya boleh ditampilkan langsung di aplikasi.
export class InputError extends Error {
  status = 400
}

const fail = (message) => { throw new InputError(message) }

export function text(value, label, max) {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (!clean || clean.includes('\0')) fail(`${label} wajib diisi.`)
  if (clean.length > max) fail(`${label} paling banyak ${max} huruf.`)
  return clean
}

export const optionalText = (value, label, max) => (value === undefined || value === null || value === '' ? '' : text(value, label, max))

const CATEGORIES = ['Outdoors', 'Fitness', 'Arts', 'Food', 'Social', 'Games']
export function category(value) {
  if (!CATEGORIES.includes(value)) fail('Kategori tidak dikenal.')
  return value
}

const REASONS = ['scam', 'danger', 'offensive', 'spam', 'other']
export function reportReason(value) {
  if (!REASONS.includes(value)) fail('Pilih alasan laporannya.')
  return value
}

// Lokasi yang diketik manual tidak punya koordinat. Kalau ada, harus lengkap dua-duanya.
export function coordinates(lat, lng) {
  if (lat == null && lng == null) return [null, null]
  const valid = typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  if (!valid) fail('Titik lokasi tidak valid.')
  return [lat, lng]
}

// huruf besar kecil disamakan, supaya Sari@... dan sari@... tidak jadi dua akun
export function email(value) {
  const clean = text(value, 'Email', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) fail('Email tidak valid.')
  return clean
}

export function newPassword(value) {
  if (typeof value !== 'string' || value.length < 8) fail('Password minimal 8 huruf.')
  if (value.length > 200) fail('Password paling banyak 200 huruf.')
  return value
}

export function futureTime(value) {
  // zona waktu wajib ada; tanpa itu jam 19.00 di Jakarta bisa dibaca sebagai 19.00 UTC
  const zoned = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/.test(value)
  const time = new Date(zoned ? value : NaN)
  if (Number.isNaN(time.getTime())) fail('Waktu mulai tidak valid.')
  if (time <= new Date()) fail('Waktu mulai sudah lewat.')
  return time
}

export function capacity(value) {
  if (!Number.isInteger(value) || value < 2 || value > 100) fail('Kapasitas harus 2 sampai 100 orang.')
  return value
}

const number = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) fail(`${label} tidak valid.`)
  return Number(value)
}
export const eventId = (value) => number(value, 'Nomor acara')
export const messageId = (value) => number(value, 'Nomor pesan')
