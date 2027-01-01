// Link acara: data acara dititipkan setelah tanda # supaya tidak pernah terkirim ke server.
// Foto tidak ikut (terlalu besar); penerima melihat foto bawaan sesuai kategorinya.
import { categories, isStarter } from './events.js'

const MARK = '#acara='

const encode = (value) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const decode = (text) => {
  const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function eventUrl(event, hostName) {
  const start = `${window.location.origin}/${MARK}`
  if (isStarter(event.id)) return `${start}${event.id}`
  if (event.remote) return `${start}s${-event.id}` // ada di server, jadi cukup nomornya
  if (!event.date || !event.clock) return '' // acara dari versi lama tanpa jadwal lengkap
  return start + encode([
    event.id, event.title, categories.indexOf(event.category), event.date, event.clock, event.location,
    event.lat || 0, event.lng || 0, event.capacity || 0, event.description || '', event.from || hostName, event.rev || event.id,
  ])
}

// Isi link bisa diubah siapa saja, jadi setiap bagian diperiksa dulu
const isText = (value, max) => typeof value === 'string' && value.trim() !== '' && value.length <= max
const inRange = (value, min, max) => typeof value === 'number' && value >= min && value <= max

export function parseEvent(text) {
  if (/^[1-5]$/.test(text)) return { id: Number(text) }
  if (/^s[1-9]\d{0,8}$/.test(text)) return { id: -Number(text.slice(1)), remote: true }
  try {
    const [id, title, category, date, clock, location, lat, lng, capacity, description, from, rev] = decode(text)
    const valid = Number.isSafeInteger(id) && id > 0 && !isStarter(id) && isText(title, 80) && Number.isInteger(category) && categories[category]
      && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && /^([01]\d|2[0-3]):[0-5]\d$/.test(clock)
      && isText(location, 150) && inRange(lat, -90, 90) && inRange(lng, -180, 180)
      && (capacity === 0 || (Number.isInteger(capacity) && inRange(capacity, 2, 100)))
      && typeof description === 'string' && description.length <= 1000 && isText(from, 40) && Number.isSafeInteger(rev)
    if (!valid) return null
    const time = new Date(`2000-01-01T${clock}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    return {
      id, title, category: categories[category], date, clock, time: `Today, ${time}`, location,
      lat: lat || null, lng: lng || null, capacity: capacity || undefined, description, from, rev,
      attendees: 1, // penyelenggaranya
    }
  } catch {
    return null
  }
}

// Mengambil acara dari alamat halaman, lalu membersihkan alamatnya. undefined: tidak ada link; null: link rusak
export function takeSharedEvent() {
  const { hash, pathname, search } = window.location
  if (!hash.startsWith(MARK)) return undefined
  window.history.replaceState(null, '', pathname + search)
  return parseEvent(hash.slice(MARK.length))
}
