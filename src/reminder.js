// Pengingat di dalam aplikasi untuk acara yang diikuti: muncul mulai 3 jam sebelum acara sampai acaranya selesai.
const HOUR = 60 * 60 * 1000
const BEFORE = 3 * HOUR
const LASTS = 2 * HOUR

// jam mulai ikut dicatat, jadi pengingat muncul lagi kalau jadwal acaranya diubah
export const reminderKey = (event, start) => `${event.id}:${start.getTime()}`

export function findReminders(events, getStart, dismissed, now = Date.now()) {
  return events
    .map((event) => ({ event, start: getStart(event) }))
    .filter(({ event, start }) => start - now <= BEFORE && now - start < LASTS && !dismissed.includes(reminderKey(event, start)))
    .map((item) => ({ ...item, started: item.start <= now }))
    // yang belum mulai lebih penting daripada yang sudah berjalan
    .sort((a, b) => a.started - b.started || a.start - b.start)
}
