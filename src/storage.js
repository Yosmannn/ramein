// Membaca data tersimpan dengan aman. Bagian yang rusak dibuang, supaya aplikasi tidak macet karenanya.
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isId = (value) => Number.isFinite(value)
const isEvent = (event) => isObject(event) && isId(event.id)
  && ['title', 'location', 'category', 'time', 'image'].every((field) => typeof event[field] === 'string')
  && ['undefined', 'string'].includes(typeof event.from)
  && (!event.date || !Number.isNaN(Date.parse(event.date)))

// acara bawaan selalu ada, dalam urutan tersimpan kalau datanya utuh
export function readEvents(starters) {
  const stored = read('local-loop-events')
  const events = Array.isArray(stored) ? stored.filter(isEvent) : []
  const missing = starters.filter((starter) => !events.some((event) => event.id === starter.id))
  return [...events.map((event) => ({ ...event, attendees: Number(event.attendees) || 0 })), ...missing]
}

export const readRemoteEvents = () => {
  const stored = read('local-loop-remote')
  return Array.isArray(stored) ? stored.filter((event) => isEvent(event) && event.id < 0) : []
}

export function readSession() {
  const stored = read('local-loop-session')
  return isObject(stored) && typeof stored.token === 'string' && isObject(stored.user) && typeof stored.user.name === 'string' ? stored : null
}

// Pesan terakhir yang sudah dibaca di HP ini, per acara di server: { nomor acara: nomor pesan }
export function readSeen() {
  const stored = read('local-loop-seen')
  return isObject(stored) ? Object.fromEntries(Object.entries(stored).filter(([, id]) => isId(id))) : {}
}

// Token yang belum sempat dimatikan di server
export function readSignOuts() {
  const stored = read('local-loop-signouts')
  return Array.isArray(stored) ? stored.filter((item) => typeof item === 'string').slice(-5) : []
}

// Lokasi yang dipilih: { label, coords }. near: posisi HP ini, bukan nama daerah. Hanya disimpan di HP.
export function readPlace() {
  const stored = read('local-loop-place')
  const valid = isObject(stored) && Array.isArray(stored.coords) && stored.coords.length === 2 && stored.coords.every(isId)
  return valid && (stored.near === true || typeof stored.label === 'string') ? stored : null
}

export function readIds(key) {
  const stored = read(key)
  return new Set(Array.isArray(stored) ? stored.filter(isId) : [])
}

export function readChats() {
  const stored = read('local-loop-chats')
  if (!isObject(stored)) return {}
  return Object.fromEntries(Object.entries(stored)
    .filter(([, messages]) => Array.isArray(messages))
    .map(([id, messages]) => [id, messages.filter((message) => isObject(message) && typeof message.text === 'string')]))
}

export function readDismissed() {
  const stored = read('local-loop-reminders')
  return Array.isArray(stored) ? stored.filter((key) => typeof key === 'string') : []
}

export function readVotes() {
  const stored = read('local-loop-votes')
  return isObject(stored) ? stored : {}
}

export function readProfile(fallback) {
  const stored = read('local-loop-profile')
  if (!isObject(stored) || typeof stored.name !== 'string' || !stored.name.trim()) return null
  return {
    ...fallback,
    ...stored,
    username: typeof stored.username === 'string' ? stored.username : fallback.username,
    photo: typeof stored.photo === 'string' && stored.photo ? stored.photo : fallback.photo,
  }
}

export const readLanguage = () => (read('local-loop-lang') === 'en' ? 'en' : 'id')
export const readLastChat = () => { const id = read('local-loop-last-chat'); return isId(id) ? id : null }

export const defaultProfile = {
  name: 'Tamu',
  username: 'tamu',
  photo: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23cbee66'/%3E%3Ccircle cx='20' cy='15' r='7' fill='%23222'/%3E%3Cpath d='M6 40c0-18 28-18 28 0z' fill='%23222'/%3E%3C/svg%3E",
}

// Menyimpan tanpa membuat aplikasi mati kalau penyimpanan browser penuh atau diblokir
export function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
