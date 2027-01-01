// Isi obrolan: pesan contoh, nama pengirim, dan jam kirim
import { locale, t } from './i18n.js'

// Pesan contoh hanya untuk acara bawaan
const seedMessages = {
  1: { author: 'Maya', text: 'I’ll meet everyone near the entrance at 6:30.' },
  2: { author: 'Nina', text: 'Bringing mats for anyone who needs one!' },
  3: { author: 'Theo', text: 'Should we bring aprons or are they provided?' },
  4: { author: 'Sam', text: 'Let’s meet near the east side first.' },
  5: { author: 'Raka', text: 'I’ll bring two extra controllers.' },
}

// Pesan contoh selalu di atas, lalu pesan yang tersimpan
export const getMessages = (stored, id) => [...(seedMessages[id] ? [seedMessages[id]] : []), ...(stored[id] || [])]
export const authorName = (message) => (message.mine ? t('You') : message.author)
export const messageText = (message) => message.attachment || message.text

// Jam kirim; kalau beda hari, tanggalnya ikut ditampilkan. Pesan lama tanpa waktu dibiarkan kosong
export function formatSentAt(at) {
  if (!at) return ''
  const sent = new Date(at)
  const clock = sent.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
  if (sent.toDateString() === new Date().toDateString()) return clock
  return `${sent.toLocaleDateString(locale(), { month: 'short', day: 'numeric' })}, ${clock}`
}
