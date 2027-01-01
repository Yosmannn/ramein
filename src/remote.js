// Menerjemahkan acara dari server ke bentuk yang dipakai aplikasi, dan sebaliknya
import { categoryImage, isPast } from './events.js'

// Nomor dari server dibuat negatif supaya tidak pernah sama dengan acara bawaan atau acara di HP ini
export function fromServer(event) {
  const start = new Date(event.starts_at)
  const clock = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
  const converted = {
    id: -event.id,
    remote: true,
    mine: event.mine,
    hidden: event.hidden ?? false,
    joinedByMe: event.joined_by_me,
    lastMessage: event.last_message ?? null,
    lastRead: event.last_read_id ?? 0,
    title: event.title,
    category: event.category,
    description: event.description,
    location: event.location,
    lat: event.lat,
    lng: event.lng,
    capacity: event.capacity,
    // jumlah selain pengguna ini, sama seperti acara lain
    attendees: event.joined - (event.joined_by_me ? 1 : 0),
    from: event.mine ? undefined : event.host,
    date: start.toLocaleDateString('en-CA'),
    clock,
    time: `Today, ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`,
    image: categoryImage(event.category),
  }
  return { ...converted, ended: isPast(converted) }
}

export const toServer = ({ title, category, description, location, lat, lng, capacity, date, clock }) => ({
  title, category, description, location, lat, lng, capacity, starts_at: new Date(`${date}T${clock}`).toISOString(),
})
