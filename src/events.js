// Aturan acara: waktu, jarak, foto, dan siapa penyelenggaranya
import { locale, t } from './i18n.js'
import { readEvents } from './storage.js'

// urutannya dipakai di link acara: tambahkan yang baru di akhir, jangan diubah
export const categories = ['Outdoors', 'Fitness', 'Arts', 'Food', 'Social', 'Games']

const starterEvents = [
  { id: 1, title: 'Golden hour walk at GBK', category: 'Outdoors', time: 'Today, 6:30 PM', location: 'Gelora Bung Karno, Senayan', attendees: 8, lat: -6.2186, lng: 106.8019, capacity: 10, image: 'https://images.unsplash.com/photo-1758613171826-94fe6df8fd44?auto=format&fit=crop&w=800&q=75' },
  { id: 2, title: 'Easy yoga in the park', category: 'Fitness', time: 'Tomorrow, 8:00 AM', location: 'Taman Suropati, Menteng', attendees: 12, lat: -6.1995, lng: 106.8326, capacity: 20, image: 'https://images.unsplash.com/photo-1758274535230-3641d0632878?auto=format&fit=crop&w=800&q=75' },
  { id: 3, title: 'Clay & coffee: beginner pottery', category: 'Arts', time: 'Sat, 11:00 AM', location: 'Clay studio, Kemang', attendees: 6, lat: -6.2607, lng: 106.8143, capacity: 8, image: 'https://images.unsplash.com/photo-1764507768797-5b7de6eedcb7?auto=format&fit=crop&w=800&q=75' },
  { id: 4, title: 'Saturday night street food market', category: 'Food', time: 'Sat, 5:00 PM', location: 'Blok M, Jakarta Selatan', attendees: 24, lat: -6.2444, lng: 106.7991, capacity: 30, image: 'https://images.unsplash.com/photo-1552538962-40822613a09d?auto=format&fit=crop&w=800&q=75' },
  { id: 5, title: 'Mabar & mini tournament', category: 'Games', time: 'Sat, 7:00 PM', location: 'Game center, Tebet', attendees: 9, lat: -6.2261, lng: 106.8561, capacity: 16, image: 'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?auto=format&fit=crop&w=800&q=75' },
]

export const isStarter = (id) => id >= 1 && id <= 5
// acara bawaan dan acara dari link bukan milik pengguna ini
export const isHost = (event) => !isStarter(event.id) && !event.from // from: nama pengirim, hanya ada di acara dari link

// Gambar bawaan per kategori, dipakai kalau tidak ada foto yang diupload
const genericImage = 'https://images.unsplash.com/photo-1681641092941-b1acee507ee0?auto=format&fit=crop&w=800&q=75'
// foto bawaan lama (Unsplash) diganti ilustrasi sendiri
const isOldDefault = (image) => /images\.unsplash\.com\/|^\/art\//.test(String(image))
// Kartu hanya menampilkan foto kecil, jadi minta ukuran yang pas dari Unsplash. Foto unggahan dipakai apa adanya.
const thumb = (image, width) => image.replace('w=800&q=75', `w=${width}&h=${width * 1.5}&q=70`)
export const cardImage = (image) => (image.startsWith('https://images.unsplash.com/')
  ? { src: thumb(image, 480), srcSet: [240, 360, 480].map((width) => `${thumb(image, width)} ${width}w`).join(', '), sizes: '(max-width: 620px) 118px, 220px' }
  : { src: image })
export const categoryImage = (category) => starterEvents.find((event) => event.category === category)?.image || genericImage

// Label hitung mundur di kartu event
export function getCountdown(event) {
  const start = getStart(event)
  const minutes = Math.round((start - Date.now()) / 60000)
  if (minutes < -120) return ''
  if (minutes <= 0) return t('Happening now')
  if (minutes < 60) return t('In {n} min', { n: minutes })
  const today = new Date().setHours(0, 0, 0, 0)
  const days = Math.round((new Date(start).setHours(0, 0, 0, 0) - today) / 86400000)
  if (days === 0) return t('In {n} h', { n: Math.round(minutes / 60) })
  return days === 1 ? t('Tomorrow') : t('In {n} days', { n: days })
}

// pilihan cepat di layar lokasi, dengan pusat perkiraannya
export const areas = { Senayan: [-6.2241, 106.8044], Menteng: [-6.1964, 106.8324], Kemang: [-6.2607, 106.8143], 'Blok M': [-6.2444, 106.7991], 'Kelapa Gading': [-6.1607, 106.9056], Grogol: [-6.1623, 106.7896] }
export const NEAR_KM = 15 // acara dalam jarak ini dianggap di sekitar lokasi yang dipilih
export const getKm = (event, [lat, lng]) => {
  if (!event.lat) return Infinity
  const rad = Math.PI / 180
  return 6371 * rad * Math.hypot(event.lat - lat, (event.lng - lng) * Math.cos(lat * rad))
}

// acara tanpa koordinat tidak menampilkan jarak
export const distanceLabel = (event, origin) => (event.lat && origin ? ` · ${getKm(event, origin).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km` : '')

// Label waktu dihitung dari tanggal acara
export function getTimeLabel(event) {
  const [hour, minute] = getClock(event).split(':').map(Number)
  const clock = new Date(2000, 0, 1, hour, minute).toLocaleTimeString(locale(), { hour: locale().startsWith('id') ? '2-digit' : 'numeric', minute: '2-digit' })
  // acara contoh tidak punya tanggal, jadi dihitung dari labelnya
  const date = event.date ? new Date(`${event.date}T00:00`) : getStart(event)
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (date.toDateString() === new Date().toDateString()) return `${t('Today')}, ${clock}`
  if (date.toDateString() === tomorrow.toDateString()) return `${t('Tomorrow')}, ${clock}`
  return `${date.toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock}`
}

export function getClock(event) {
  if (event.clock) return event.clock
  const match = event.time.match(/(\d{1,2})[:.](\d{2})\s*([AP]M)?/i)
  if (!match) return '18:30'
  let hour = Number(match[1])
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0)
  return `${String(hour).padStart(2, '0')}:${match[2]}`
}

// Waktu mulai event. Event contoh tanpa tanggal dibaca dari labelnya (Today, Tomorrow, Sat)
export function getStart(event) {
  const start = event.date ? new Date(`${event.date}T00:00`) : new Date()
  if (!event.date) {
    if (event.time.startsWith('Tomorrow')) start.setDate(start.getDate() + 1)
    if (event.time.startsWith('Sat')) start.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7))
  }
  const [hour, minute] = getClock(event).split(':').map(Number)
  start.setHours(hour, minute, 0, 0)
  return start
}

// Event dianggap selesai 2 jam setelah mulai (sama dengan batas label "Sedang berlangsung")
export const isPast = (event) => getStart(event) < Date.now() - 2 * 60 * 60 * 1000

// foto dan isi acara bawaan selalu memakai versi terbaru
export const loadEvents = () => readEvents(starterEvents).map((event) => starterEvents.find((starter) => starter.id === event.id) || (isOldDefault(event.image) ? { ...event, image: categoryImage(event.category) } : event))
