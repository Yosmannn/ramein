// Menambahkan acara ke kalender. Lama acara dianggap 2 jam, sama seperti batas "Sedang berlangsung".
const HOURS = 2
const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '')
const endOf = (start) => new Date(start.getTime() + HOURS * 60 * 60 * 1000)

export function googleCalendarUrl(event, start) {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(start)}/${stamp(endOf(start))}`,
    location: event.location,
    details: event.description || '',
  })
  return `https://calendar.google.com/calendar/render?${query}`
}

const escapeText = (text) => String(text).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

// aturan format .ics: satu baris paling panjang 75 byte, sambungannya diawali spasi
function fold(line) {
  const encoder = new TextEncoder()
  const rows = ['']
  for (const letter of line) {
    if (encoder.encode(rows.at(-1) + letter).length > 74) rows.push(' ')
    rows[rows.length - 1] += letter
  }
  return rows.join('\r\n')
}

export function calendarFile(event, start) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ramein//ID',
    'BEGIN:VEVENT',
    `UID:${event.id}-${stamp(start)}@ramein`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(endOf(start))}`,
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(event.location)}`,
    ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
    ...(event.lat ? [`GEO:${event.lat};${event.lng}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n')
}

export function downloadCalendarFile(event, start) {
  const url = URL.createObjectURL(new Blob([calendarFile(event, start)], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${event.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'acara'}.ics`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
