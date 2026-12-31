import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Check,
  CheckCheck,
  Compass,
  WifiOff,
  Map,
  MapPin,
  MessageCircle,
  Plus,
  Pencil,
  Trash2,
  Radar,
  Search,
  Send,
  Share2,
  Flag,
  Info,
  SlidersHorizontal,
  UserRound,
  X,
} from 'lucide-react'
import { downloadCalendarFile, googleCalendarUrl } from './calendar.js'
import ErrorBoundary from './ErrorBoundary.jsx'
import InstallApp from './InstallApp.jsx'
import LocationInput from './LocationInput.jsx'
import PhotoInput from './PhotoInput.jsx'
import { locale, setLanguage, t } from './i18n.js'
import { monitoringEnabled, track } from './monitoring.js'
import { expandShortForms } from './places.js'
import EventReminder from './EventReminder.jsx'
import { findReminders, reminderKey } from './reminder.js'
import { eventUrl, takeSharedEvent } from './share.js'
import { readChats, readDismissed, readEvents, readIds, readLanguage, readLastChat, readProfile, readVotes } from './storage.js'
import '../styles.css'

const EventMap = lazy(() => import('./EventMap.jsx'))

const starterEvents = [
  { id: 1, title: 'Golden hour walk at GBK', category: 'Outdoors', time: 'Today, 6:30 PM', location: 'Gelora Bung Karno, Senayan', attendees: 8, lat: -6.2186, lng: 106.8019, capacity: 10, image: 'https://images.unsplash.com/photo-1758613171826-94fe6df8fd44?auto=format&fit=crop&w=800&q=75' },
  { id: 2, title: 'Easy yoga in the park', category: 'Fitness', time: 'Tomorrow, 8:00 AM', location: 'Taman Suropati, Menteng', attendees: 12, lat: -6.1995, lng: 106.8326, capacity: 20, image: 'https://images.unsplash.com/photo-1758274535230-3641d0632878?auto=format&fit=crop&w=800&q=75' },
  { id: 3, title: 'Clay & coffee: beginner pottery', category: 'Arts', time: 'Sat, 11:00 AM', location: 'Clay studio, Kemang', attendees: 6, lat: -6.2607, lng: 106.8143, capacity: 8, image: 'https://images.unsplash.com/photo-1764507768797-5b7de6eedcb7?auto=format&fit=crop&w=800&q=75' },
  { id: 4, title: 'Saturday night street food market', category: 'Food', time: 'Sat, 5:00 PM', location: 'Blok M, Jakarta Selatan', attendees: 24, lat: -6.2444, lng: 106.7991, capacity: 30, image: 'https://images.unsplash.com/photo-1552538962-40822613a09d?auto=format&fit=crop&w=800&q=75' },
]

// Pesan contoh hanya untuk 4 event bawaan (id 1-4)
const seedMessages = {
  1: { author: 'Maya', text: 'I’ll meet everyone near the entrance at 6:30.' },
  2: { author: 'Nina', text: 'Bringing mats for anyone who needs one!' },
  3: { author: 'Theo', text: 'Should we bring aprons or are they provided?' },
  4: { author: 'Sam', text: 'Let’s meet near the east side first.' },
}
const isStarter = (id) => id <= 4
// semua acara selain acara bawaan dibuat oleh pengguna ini
const isHost = (event) => !isStarter(event.id) && !event.from // from: nama pengirim, hanya ada di acara dari link

// Gambar bawaan per kategori, dipakai kalau tidak ada foto yang diupload
const genericImage = 'https://images.unsplash.com/photo-1681641092941-b1acee507ee0?auto=format&fit=crop&w=800&q=75'
// foto bawaan lama (Unsplash) diganti ilustrasi sendiri
const isOldDefault = (image) => /images\.unsplash\.com\/|^\/art\//.test(String(image))
// Kartu hanya menampilkan foto kecil, jadi minta ukuran yang pas dari Unsplash. Foto unggahan dipakai apa adanya.
const thumb = (image, width) => image.replace('w=800&q=75', `w=${width}&h=${width * 1.5}&q=70`)
const cardImage = (image) => (image.startsWith('https://images.unsplash.com/')
  ? { src: thumb(image, 480), srcSet: [240, 360, 480].map((width) => `${thumb(image, width)} ${width}w`).join(', '), sizes: '(max-width: 620px) 118px, 220px' }
  : { src: image })
const categoryImage = (category) => starterEvents.find((event) => event.category === category)?.image || genericImage

// Jam kirim; kalau beda hari, tanggalnya ikut ditampilkan. Pesan lama tanpa waktu dibiarkan kosong
function formatSentAt(at) {
  if (!at) return ''
  const sent = new Date(at)
  const clock = sent.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
  if (sent.toDateString() === new Date().toDateString()) return clock
  return `${sent.toLocaleDateString(locale(), { month: 'short', day: 'numeric' })}, ${clock}`
}

// Label hitung mundur di kartu event
function getCountdown(event) {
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

const defaultProfile = {
  name: 'Tamu',
  username: 'tamu',
  photo: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23cbee66'/%3E%3Ccircle cx='20' cy='15' r='7' fill='%23222'/%3E%3Cpath d='M6 40c0-18 28-18 28 0z' fill='%23222'/%3E%3C/svg%3E",
}

// Menyimpan tanpa membuat aplikasi mati kalau penyimpanan browser penuh atau diblokir
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

// Label waktu dihitung dari tanggal event, bukan selalu "Today"
const localTime = (label, clock) => (locale() === 'id-ID' ? label.replace(/\d{1,2}[:.]\d{2}\s*[AP]M/i, clock.replace(':', '.')) : label)

// pusat perkiraan tiap daerah; acara dalam radius 3 km dianggap "di sekitar" daerah itu
const areas = { Senayan: [-6.2241, 106.8044], Menteng: [-6.1964, 106.8324], Kemang: [-6.2607, 106.8143], 'Blok M': [-6.2444, 106.7991], 'Kelapa Gading': [-6.1607, 106.9056], Grogol: [-6.1623, 106.7896] }
const cityCenter = [-6.1754, 106.8272]
const getKm = (event, [lat, lng]) => {
  if (!event.lat) return Infinity
  const rad = Math.PI / 180
  return 6371 * rad * Math.hypot(event.lat - lat, (event.lng - lng) * Math.cos(lat * rad))
}

function getTimeLabel(event) {
  if (!event.date) return localTime(event.time.replace(/^(Today|Tomorrow|Sat)/, (word) => t(word)), getClock(event))
  const [hour, minute] = getClock(event).split(':').map(Number)
  const clock = new Date(2000, 0, 1, hour, minute).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })
  const date = new Date(`${event.date}T00:00`)
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (date.toDateString() === new Date().toDateString()) return `${t('Today')}, ${clock}`
  if (date.toDateString() === tomorrow.toDateString()) return `${t('Tomorrow')}, ${clock}`
  return `${date.toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' })}, ${clock}`
}

function getClock(event) {
  if (event.clock) return event.clock
  const match = event.time.match(/(\d{1,2})[:.](\d{2})\s*([AP]M)?/i)
  if (!match) return '18:30'
  let hour = Number(match[1])
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0)
  return `${String(hour).padStart(2, '0')}:${match[2]}`
}

// Waktu mulai event. Event contoh tanpa tanggal dibaca dari labelnya (Today, Tomorrow, Sat)
function getStart(event) {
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
const isPast = (event) => getStart(event) < Date.now() - 2 * 60 * 60 * 1000
const todayValue = (addDays = 0) => new Date(Date.now() + addDays * 86400000).toLocaleDateString('en-CA')

// foto dan isi acara bawaan selalu memakai versi terbaru
const loadEvents = () => readEvents(starterEvents).map((event) => starterEvents.find((starter) => starter.id === event.id) || (isOldDefault(event.image) ? { ...event, image: categoryImage(event.category) } : event))

// dibaca sebelum layar pertama digambar dan sebelum monitoring mulai
const firstLink = takeSharedEvent()

function App() {
  const [events, setEvents] = useState(loadEvents)
  const [savedIds, setSavedIds] = useState(() => readIds('local-loop-saved'))
  const [goingIds, setGoingIds] = useState(() => readIds('local-loop-going'))
  const [chatMessages, setChatMessages] = useState(readChats)
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [area, setArea] = useState('')
  const [sortBy, setSortBy] = useState('soon')
  const origin = areas[area] || cityCenter
  // jarak selalu dihitung dari koordinat; acara tanpa koordinat tidak menampilkan jarak
  const distanceLabel = (event) => (event.lat ? ` · ${getKm(event, origin).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km` : '')
  const [view, setView] = useState('discover')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [chatEventId, setChatEventId] = useState(null)
  const [lastChatEventId, setLastChatEventId] = useState(() => {
    const storedLastChat = readLastChat()
    const joined = [...readIds('local-loop-going')]
    return storedLastChat !== null && joined.includes(storedLastChat) ? storedLastChat : (joined[0] || null)
  })
  const [chatListOpen, setChatListOpen] = useState(false)
  // draf disimpan per acara supaya tidak terbawa ke obrolan lain
  const [drafts, setDrafts] = useState({})
  const chatText = drafts[chatEventId] || ''
  const setChatText = (text) => setDrafts((current) => ({ ...current, [chatEventId]: text }))
  const chatScroll = useRef(null)
  const [receiptMessageIndex, setReceiptMessageIndex] = useState(null)
  const [detailEventId, setDetailEventId] = useState(null)
  // acara dari link, belum masuk daftar sampai disimpan atau diikuti
  const [linkEvent, setLinkEvent] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState(() => readProfile(defaultProfile) || defaultProfile)
  const [profileEditing, setProfileEditing] = useState(false)
  // layar sambutan hanya untuk pengunjung yang belum punya profil
  const [welcome, setWelcome] = useState(() => !readProfile(defaultProfile))
  const [, setClockTick] = useState(0)
  const [lang, setLang] = useState(readLanguage)
  setLanguage(lang)
  useEffect(() => {
    store('local-loop-lang', lang)
    document.documentElement.lang = lang
  }, [lang])
  const [mapOpen, setMapOpen] = useState(false)
  const [wideScreen, setWideScreen] = useState(() => window.matchMedia('(min-width: 981px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 981px)')
    const update = () => setWideScreen(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const tick = () => setClockTick((count) => count + 1)
    const timer = window.setInterval(tick, 60000)
    // HP menghentikan hitungan saat aplikasi di latar belakang; hitung ulang begitu dibuka lagi
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [])
  const [planVotes, setPlanVotes] = useState(readVotes)
  const [dismissed, setDismissed] = useState(readDismissed)
  const reminders = findReminders(events.filter((event) => goingIds.has(event.id)), getStart, dismissed)
  const [unreadChats, setUnreadChats] = useState(0)
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine)
  const [toast, setToast] = useState('')
  // ikuti perubahan dari tab lain, supaya tab ini tidak menimpanya dengan data lama
  useEffect(() => {
    const reload = {
      'local-loop-events': () => setEvents(loadEvents()),
      'local-loop-saved': () => setSavedIds(readIds('local-loop-saved')),
      'local-loop-going': () => setGoingIds(readIds('local-loop-going')),
      'local-loop-chats': () => setChatMessages(readChats()),
      'local-loop-votes': () => setPlanVotes(readVotes()),
      'local-loop-reminders': () => setDismissed(readDismissed()),
      'local-loop-profile': () => { const next = readProfile(defaultProfile); if (next) { setProfile(next); setWelcome(false) } },
    }
    const onStorage = ({ key, newValue }) => { if (newValue !== null) reload[key]?.() }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const toastTimer = useRef()

  const persist = (key, value) => {
    if (store(key, value)) return
    track('storage_full', { key })
    showToast(t('Storage is full. The latest change was not saved.'))
  }
  useEffect(() => persist('local-loop-events', events), [events])
  useEffect(() => persist('local-loop-saved', [...savedIds]), [savedIds])
  useEffect(() => persist('local-loop-going', [...goingIds]), [goingIds])
  useEffect(() => persist('local-loop-reminders', dismissed), [dismissed])
  useEffect(() => {
    if (lastChatEventId !== null) persist('local-loop-last-chat', lastChatEventId)
  }, [lastChatEventId])
  useEffect(() => persist('local-loop-chats', chatMessages), [chatMessages])
  useEffect(() => persist('local-loop-votes', planVotes), [planVotes])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [view])

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false)
        askCloseSheet()
        setChatListOpen(false)
        setDetailEventId(null)
        setChatEventId(null)
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])
  useEffect(() => {
    const updateConnection = () => setIsOffline(!navigator.onLine)
    window.addEventListener('online', updateConnection)
    window.addEventListener('offline', updateConnection)
    return () => {
      window.removeEventListener('online', updateConnection)
      window.removeEventListener('offline', updateConnection)
    }
  }, [])

  useEffect(() => {
    if (!profileOpen) setProfileEditing(false)
  }, [profileOpen])

  const showToast = (message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2200)
  }

  const countAttendees = (event) => event.attendees + (goingIds.has(event.id) ? 1 : 0)
  const visibleEvents = events.filter((event) => {
    if (isPast(event)) return false
    if (area && view !== 'saved' && getKm(event, origin) > 3) return false
    if (view === 'saved' && !savedIds.has(event.id)) return false
    const keyword = search.trim().toLowerCase()
    // "jaksel" juga menemukan "Jakarta Selatan", dan sebaliknya
    const text = `${event.title} ${event.location}`
    if (keyword && !text.toLowerCase().includes(keyword) && !expandShortForms(text).includes(expandShortForms(keyword))) return false
    if (filter === 'All') return true
    if (filter === 'Today') return getStart(event).toDateString() === new Date().toDateString()
    return event.category === filter
  }).sort((a, b) => {
    if (sortBy === 'popular') return countAttendees(b) - countAttendees(a)
    if (sortBy === 'near') return (getKm(a, origin) - getKm(b, origin)) || 0
    return getStart(a) - getStart(b)
  })

  // acara bawaan selalu berulang, jadi riwayat hanya berisi acara buatan pengguna
  const history = events.filter((event) => !isStarter(event.id) && isPast(event)).sort((a, b) => getStart(b) - getStart(a))

  const hasSaved = events.some((event) => savedIds.has(event.id) && !isPast(event))

  const activeChatEvent = events.find((event) => event.id === chatEventId)

  // Pesan contoh selalu di atas, lalu pesan yang tersimpan
  const getMessages = (id) => [...(seedMessages[id] ? [seedMessages[id]] : []), ...(chatMessages[id] || [])]

  const authorName = (message) => (message.mine ? t('You') : message.author)
  const messageText = (message) => message.attachment || message.text
  const messageCount = chatEventId === null ? 0 : getMessages(chatEventId).length
  useEffect(() => {
    if (chatScroll.current) chatScroll.current.scrollTop = chatScroll.current.scrollHeight
  }, [chatEventId, messageCount])

  const keepLinkEvent = (event) => {
    setEvents((current) => (current.some((item) => item.id === event.id) ? current : [event, ...current]))
  }
  const openLink = (shared) => {
    if (shared === undefined) return false
    if (shared === null) {
      showToast(t('This event link is incomplete. Ask for the link again.'))
      return true
    }
    const known = events.find((event) => event.id === shared.id)
    const incoming = { ...shared, image: categoryImage(shared.category) }
    if (!known) setLinkEvent(incoming)
    // penyelenggara mengubah acaranya lalu membagikan link baru
    else if (known.from && shared.rev > known.rev) {
      setEvents((current) => current.map((event) => (event.id === shared.id ? incoming : event)))
      showToast(t('Event details were updated'))
    }
    closePanels()
    setDetailEventId(shared.id)
    track('link_opened', { known: Boolean(known) })
    return true
  }
  useEffect(() => { openLink(firstLink) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSaved = (id) => {
    setSavedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
        showToast(t('Removed from saved events'))
      } else {
        next.add(id)
        showToast(t('Saved to your list'))
      }
      return next
    })
  }

  const toggleGoing = (event) => {
    const isGoing = goingIds.has(event.id)
    if (isGoing && !window.confirm(t('Leave {title}?', { title: event.title }))) return

    if (!isGoing && isPast(event)) {
      showToast(t('This event has ended'))
      return
    }
    if (!isGoing && event.capacity && event.attendees >= event.capacity) {
      showToast(t('This event is full'))
      return
    }

    const next = new Set(goingIds)
    if (isGoing) {
      next.delete(event.id)
      if (chatEventId === event.id) setChatEventId(null)
      if (lastChatEventId === event.id) setLastChatEventId(null)
      setDetailEventId(null)
      showToast(t('You left this event'))
    } else {
      if (event.from) keepLinkEvent(event)
      next.add(event.id)
      track('event_joined', { category: event.category, starter: isStarter(event.id) })
      setLastChatEventId(event.id)
      setChatEventId(event.id)
      showToast(t('You’re interested! Check-in details will follow.'))
    }
    setGoingIds(next)
  }

  // Jumlah peserta = angka awal + kamu (kalau ikut)

  const shareEvent = async (event) => {
    const text = `${event.title} - ${getTimeLabel(event)} ${t('at')} ${event.location}`
    const url = eventUrl(event, profile.name)
    try {
      if (navigator.share) await navigator.share({ title: event.title, text, ...(url && { url }) })
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`.trim())
        showToast(t(url ? 'Event link copied' : 'Event details copied'))
      }
      track('event_shared', { starter: isStarter(event.id) })
    } catch (error) {
      if (error.name !== 'AbortError') showToast(t('Could not share this event'))
    }
  }

  const updateChatText = (event) => {
    setChatText(event.target.value)
  }

  const sendMessage = (event) => {
    event.preventDefault()
    const text = chatText.trim()
    if (!text || chatEventId === null) return
    setChatMessages((current) => ({
      ...current,
      [chatEventId]: [...(current[chatEventId] || []), {
        author: 'You', at: Date.now(),
        text,
        mine: true,
        receipt: 'read',
        readBy: ['Maya', 'Leo'],
      }],
    }))
    setChatText('')
    setReceiptMessageIndex(getMessages(chatEventId).length)
  }

  const attachFile = (event) => {
    const file = event.target.files?.[0]
    if (!file || chatEventId === null) return
    setChatMessages((current) => ({
      ...current,
      [chatEventId]: [...(current[chatEventId] || []), {
        author: 'You', at: Date.now(), text: file.name, attachment: file.name, mine: true, receipt: 'read', readBy: ['Maya', 'Leo'],
      }],
    }))
    event.target.value = '' // supaya file yang sama bisa dipilih lagi
    showToast(t('{name} attached', { name: file.name }))
  }

  const sharePlan = () => {
    if (chatEventId === null) return
    setChatMessages((current) => ({
      ...current,
      [chatEventId]: [...(current[chatEventId] || []), {
        author: 'You', at: Date.now(),
        text: t('Planning update: meet at the main entrance, then decide the next stop together.'),
        mine: true,
        receipt: 'read',
        readBy: ['Maya', 'Leo'],
      }],
    }))
    setReceiptMessageIndex(getMessages(chatEventId).length)
    showToast(t('Plan shared with the group'))
  }

  const editingEvent = events.find((event) => event.id === editingId)

  const closePanels = () => {
    setMapOpen(false)
    setProfileOpen(false)
    setChatListOpen(false)
    setChatEventId(null)
    setDetailEventId(null)
    setReceiptMessageIndex(null)
  }
  // Tombol Kembali di HP menutup panel yang terbuka, bukan langsung keluar dari aplikasi
  const layerOpen = sheetOpen || profileOpen || chatListOpen || chatEventId !== null || detailEventId !== null || (mapOpen && !wideScreen) || view === 'saved'
  const openLinkRef = useRef(() => false)
  openLinkRef.current = openLink
  const goBack = useRef(() => {})
  goBack.current = () => {
    if (window.history.state?.panel) return
    if (!layerOpen) {
      // tidak ada yang perlu ditutup: teruskan ke halaman sebelumnya
      if (backUsed.current) window.history.back()
      return
    }
    const panelOpen = profileOpen || chatListOpen || chatEventId !== null || detailEventId !== null
    if (sheetOpen) askCloseSheet()
    else if (panelOpen) closePanels()
    else if (mapOpen && !wideScreen) setMapOpen(false)
    else setView('discover')
    // masih ada yang terbuka (peta, atau formulir yang batal ditutup): siapkan lagi untuk Kembali berikutnya
    setBackCount((count) => count + 1)
  }
  const backUsed = useRef(false)
  const [backCount, setBackCount] = useState(0)
  useEffect(() => {
    if (!layerOpen || window.history.state?.panel) return
    window.history.pushState({ panel: true }, '')
    backUsed.current = true
  }, [layerOpen, backCount])
  useEffect(() => {
    const onBack = () => {
      // link acara yang dibuka saat Ramein sudah terbuka juga sampai ke sini
      if (openLinkRef.current(takeSharedEvent())) setBackCount((count) => count + 1)
      else goBack.current()
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const goTo = (nextView) => { closePanels(); setView(nextView) }

  const finishWelcome = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim() || defaultProfile.name
    const next = { name, username: name.toLowerCase().replace(/[^a-z0-9]+/g, '') || defaultProfile.username, photo: data.get('photo') || defaultProfile.photo }
    if (!store('local-loop-profile', next)) {
      showToast(t('Storage is full. The photo could not be saved.'))
    }
    setProfile(next)
    setWelcome(false)
  }

  const saveProfile = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = {
      name: data.get('name').trim() || defaultProfile.name,
      username: data.get('username').trim().replace(/^@+/, '') || defaultProfile.username,
      photo: data.get('photo') || defaultProfile.photo,
    }
    if (!store('local-loop-profile', next)) {
      showToast(t('Storage is full. The photo could not be saved.'))
      return
    }
    setProfile(next)
    setProfileEditing(false)
    showToast(t('Profile updated'))
  }

  const openCreate = () => { setEditingId(null); setSheetOpen(true) }
  const closeSheet = () => { setSheetOpen(false); setEditingId(null) }
  // tanya dulu kalau ada isian yang belum disimpan
  const formChanged = useRef(false)
  const askCloseSheet = () => {
    if (!formChanged.current || window.confirm(t('Discard what you filled in?'))) closeSheet()
  }
  const sheet = useRef(null)
  useEffect(() => {
    if (!sheetOpen) return undefined
    formChanged.current = false
    const opener = document.activeElement
    sheet.current.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      formChanged.current = false
      document.body.style.overflow = ''
      opener?.focus?.()
    }
  }, [sheetOpen])

  // pesan kesalahan memakai bahasa aplikasi, bukan bahasa browser
  const explainInvalid = ({ target: field }) => {
    if (field.validity.customError) return
    const messages = {
      capacity: t('Fill in a whole number from 2 to 100.'),
      date: field.validity.valueMissing ? t('Please choose a date.') : t('Choose a date from today up to one year ahead.'),
    }
    field.setCustomValidity(messages[field.name] || t('Please fill this in.'))
  }
  const openEdit = (id) => { setEditingId(id); setDetailEventId(null); setSheetOpen(true) }

  const deleteEvent = (target) => {
    if (!window.confirm(t('Delete {title}? This cannot be undone.', { title: target.title }))) return
    const without = (ids) => new Set([...ids].filter((id) => id !== target.id))
    setEvents((current) => current.filter((event) => event.id !== target.id))
    setSavedIds(without)
    setGoingIds(without)
    setChatMessages((current) => Object.fromEntries(Object.entries(current).filter(([id]) => Number(id) !== target.id)))
    if (lastChatEventId === target.id) setLastChatEventId(null)
    setChatEventId(null)
    setDetailEventId(null)
    showToast(t('Event deleted'))
  }

  const createEvent = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const form = event.currentTarget
    const title = data.get('title').trim()
    const category = data.get('category')
    const location = data.get('location').trim()
    const time = data.get('time')
    const date = data.get('date')
    const capacity = Number(data.get('capacity') || 12)
    const description = data.get('description')
    const reject = (field, message) => {
      form.elements[field].setCustomValidity(message)
      form.elements[field].reportValidity()
    }
    if (data.get('photoBusy')) return showToast(t('The photo is still being prepared. Try again in a moment.'))
    if (!title) return reject('title', t('Please fill this in.'))
    if (!location) return reject('location', t('Please fill this in.'))
    // jam yang sudah lewat ditolak, kecuali saat mengubah acara tanpa mengganti jadwalnya
    const scheduleChanged = !editingEvent || editingEvent.date !== date || getClock(editingEvent) !== time
    if (scheduleChanged && new Date(`${date}T${time}`) < Date.now()) return reject('time', t('That time has already passed.'))
    const image = data.get('photo') || categoryImage(category)
    const lat = Number(data.get('lat')) || null
    const lng = Number(data.get('lng')) || null
    const timeLabel = new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

    if (editingEvent) {
      setEvents((current) => current.map((item) => item.id === editingEvent.id
        ? { ...item, rev: Date.now(), image, lat, lng, title, category, location, capacity, description, date: date || '', clock: time, time: `Today, ${timeLabel}` }
        : item))
      closeSheet()
      showToast(t('Event updated'))
      return
    }

    const id = Date.now()
    setGoingIds((current) => new Set(current).add(id))
    setEvents((current) => [{
      id, title, category, location, attendees: 0, capacity, description,
      date: date || '', clock: time, time: `Today, ${timeLabel}`,
      image, lat, lng,
    }, ...current])
    setSheetOpen(false)
    // bersihkan filter supaya acara baru pasti terlihat
    setFilter('All')
    setSearch('')
    setArea('')
    goTo('discover')
    track('event_created', { category, hasCoordinates: Boolean(lat && lng), hasPhoto: Boolean(data.get('photo')) })
    showToast(t('Your event is live'))
  }

  return (
    <div className="app-shell">
      <header className="topbar" inert={sheetOpen}>
        <button className="brand" type="button" onClick={() => goTo('discover')}><span className="brand-mark"><Radar /></span><span>Ramein</span></button>
        <nav className="main-nav" aria-label={t('Primary navigation')}>
          <button className={`nav-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => setView('discover')}><Compass /><span>{t('Discover')}</span></button>
          <button className={`nav-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => setView('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        </nav>
        <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} aria-label="Ganti bahasa / Change language"><span className={lang === 'id' ? 'on' : ''}>ID</span><span className={lang === 'en' ? 'on' : ''}>EN</span></button>
        <button className="profile-button" type="button" aria-label={t('Open profile')} onClick={() => setProfileOpen((open) => !open)}><img src={profile.photo} alt="Profile" /></button>
      </header>

      <main inert={sheetOpen}>
        {isOffline && <div className="offline-banner" role="status"><WifiOff /> {t('You’re offline. Data is saved on this device; location suggestions are limited.')}</div>}
        {reminders.length > 0 && (
          <EventReminder reminder={reminders[0]} others={reminders.length - 1} time={getTimeLabel(reminders[0].event)}
            onOpen={() => { track('reminder_opened', { started: reminders[0].started }); setDetailEventId(reminders[0].event.id) }}
            onDismiss={() => setDismissed((current) => [...current, reminderKey(reminders[0].event, reminders[0].start)].slice(-50))} />
        )}
        <div className="main-map-background" aria-hidden="true" />
        <div className="main-map-wash" aria-hidden="true" />
        <section className="discovery-header">
          <div><p className="eyebrow">{t(view === 'saved' ? 'Your collection' : 'Events near you? Ramein!')}</p>{view === 'saved' ? <h1 className="saved-heading">{t('Saved events')}</h1> : <label className="location-button"><span>{area ? `${area}, Jakarta` : 'Jakarta, Indonesia'}</span><ChevronDown /><select aria-label={t('Choose area')} value={area} onChange={(event) => setArea(event.target.value)}><option value="">{t('All Jakarta')}</option>{Object.keys(areas).map((name) => <option key={name} value={name}>{t('Around')} {name} (3 km)</option>)}</select></label>}</div>
          <button className="primary-button" type="button" aria-label={t('Create event')} onClick={openCreate}><Plus /><span>{t('Create event')}</span></button>
        </section>

        <label className="search-box">
          <Search />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('Search events or places')} aria-label={t('Search events')} />
        </label>

        <section className="filter-row" aria-label={t('Event filters')}>
          {['All', 'Today', 'Outdoors', 'Fitness', 'Arts', 'Food', 'Social'].map((item) => (
            <button key={item} className={`filter-chip ${filter === item ? 'active' : ''}`} type="button" onClick={() => setFilter(item)}>{t(item)}</button>
          ))}
          <label className={`filter-chip filter-more ${sortBy !== 'soon' ? 'active' : ''}`}><SlidersHorizontal /><select aria-label={t('Sort by')} value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="soon">{t('Starting soonest')}</option><option value="near">{t('Nearest')}</option><option value="popular">{t('Most popular')}</option></select></label>
        </section>

        <section className="content-grid">
          <div className="feed">
            {visibleEvents.length ? visibleEvents.map((event, index) => {
              const saved = savedIds.has(event.id)
              const going = goingIds.has(event.id)
              return (
                <article className="event-card" key={event.id} onClick={(clickEvent) => {
                  if (!clickEvent.target.closest('button')) setDetailEventId(event.id)
                }}>
                  <div className="event-image"><img {...cardImage(event.image)} alt={event.title} fetchPriority={index === 0 ? 'high' : 'auto'} loading={index < 3 ? 'eager' : 'lazy'} /><span className="category-tag" data-category={event.category}>{t(event.category)}</span></div>
                  <div className="event-body">
                    <div><p className="event-time">{getTimeLabel(event)}</p><div className="event-badges">{getCountdown(event) && <span className="badge-soon">{getCountdown(event)}</span>}{event.capacity && countAttendees(event) >= event.capacity ? <span className="badge-full">{t('Full')}</span> : event.capacity && countAttendees(event) >= event.capacity * 0.8 && <span className="badge-full">{t('Almost full')}</span>}</div><h2><button className="event-title" type="button" onClick={() => setDetailEventId(event.id)}>{event.title}</button></h2><div className="event-location"><MapPin /><span>{event.location}{distanceLabel(event)}</span></div></div>
                    <div className="card-actions">
                      <div className="card-icon-actions">
                        <button className={`icon-button ${saved ? 'saved' : ''}`} type="button" onClick={() => toggleSaved(event.id)} aria-label={t(saved ? 'Unsave event' : 'Save event')}><Bookmark /></button>
                        {going && <button className="icon-button chat-event-button" type="button" onClick={() => { setLastChatEventId(event.id); setChatEventId((current) => current === event.id ? null : event.id) }} aria-label={t('Open event chat')}><MessageCircle /></button>}
                      </div>
                      {isHost(event) && going ? <span className="host-label">{t('Your event')}</span> : <button className={`going-button ${going ? 'going' : ''}`} type="button" onClick={() => toggleGoing(event)}>{going ? t('Leave') : t('Join in!')}</button>}
                    </div>
                  </div>
                </article>
              )
            }) : <div className="empty-state"><h2>{t(view !== 'saved' ? 'No events here yet' : hasSaved ? 'No saved events match' : 'No saved events yet')}</h2><p>{view === 'saved' && !hasSaved ? t('Save an event to keep it here for later.') : search.trim() ? t('Nothing matches "{q}". Try another word or filter.', { q: search.trim() }) : t('Try another filter.')}</p></div>}
          </div>

          <aside className={`map-panel ${mapOpen ? 'open' : ''}`} aria-label={t('Map view')}>
            <div className="map-toolbar"><span><Map /> {t('Map view')}</span></div>
            <div className="map-canvas">
              {(wideScreen || mapOpen) && (
                <ErrorBoundary area="map" message={t('The map could not be loaded. Check your connection.')}>
                <Suspense fallback={<p className="map-loading">{t('Loading map…')}</p>}>
                  <EventMap events={visibleEvents.map((e) => ({ ...e, count: countAttendees(e) }))} onSelect={setDetailEventId} />
                </Suspense>
                </ErrorBoundary>
              )}
            </div>
          </aside>
          <button className="map-toggle" type="button" onClick={() => setMapOpen((open) => !open)}><Map /> {t(mapOpen ? 'List' : 'Map')}</button>
        </section>
      </main>

      <nav className="bottom-nav" inert={sheetOpen} aria-label={t('Mobile navigation')}>
        <button className={`bottom-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => goTo('discover')}><Compass /><span>{t('Explore')}</span></button>
        <button className={`bottom-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => goTo('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        <button className="bottom-create" type="button" aria-label={t('Create event')} onClick={openCreate}><Plus /></button>
        <button className="bottom-tab chat-bottom-tab" type="button" onClick={() => {
          setUnreadChats(0)
          if (chatEventId !== null || chatListOpen) { closePanels(); return }
          closePanels()
          const joined = events.filter((e) => goingIds.has(e.id))
          if (joined.length === 0) showToast(t('Join an event to open its group chat'))
          else if (joined.length === 1) setChatEventId(joined[0].id)
          else setChatListOpen(true)
        }}><span className="bottom-icon-wrap"><MessageCircle />{unreadChats > 0 && <span className="chat-badge">{unreadChats}</span>}</span><span>{t('Chats')}</span></button>
        <button className="bottom-tab" type="button" onClick={() => { const open = !profileOpen; closePanels(); setProfileOpen(open) }}><UserRound /><span>{t('Profile')}</span></button>
      </nav>

      {chatListOpen && (
        <aside className="profile-panel" aria-label={t('Your chats')}>
          <div className="profile-header"><div><span className="profile-kicker">{t('Group chats')}</span><h2>{t('Your chats')}</h2></div><button type="button" onClick={() => setChatListOpen(false)} aria-label={t('Close chat list')}><X /></button></div>
          {events.filter((e) => goingIds.has(e.id)).map((e) => (
            <button className="chat-item" type="button" key={e.id} onClick={() => { setChatListOpen(false); setReceiptMessageIndex(null); setLastChatEventId(e.id); setChatEventId(e.id) }}>
              <img src={e.image} alt="" />
              <span className="chat-item-text">
                <strong>{e.title}</strong>
                <span>{getMessages(e.id).at(-1) ? `${authorName(getMessages(e.id).at(-1))}: ${messageText(getMessages(e.id).at(-1))}` : t('No messages yet. Say hi!')}</span>
                <small>{getTimeLabel(e)} · {countAttendees(e)} {t('people')}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </aside>
      )}

      {sheetOpen && (
        <div className="sheet-backdrop open" onMouseDown={(event) => event.target === event.currentTarget && askCloseSheet()}>
          <section className="event-sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sheet-title">
            <div className="sheet-grip" /><div className="sheet-header"><h2 id="sheet-title">{t(editingEvent ? 'Edit event' : 'Create an event')}</h2><button type="button" onClick={askCloseSheet} aria-label={t('Close')}><X /></button></div>
            <form key={editingId ?? 'new'} onSubmit={createEvent} onInvalidCapture={explainInvalid} onInput={(event) => { formChanged.current = true; [...event.currentTarget.elements].forEach((field) => field.setCustomValidity('')) }}>
              <label><span>{t('Event name')}</span><input name="title" defaultValue={editingEvent?.title} type="text" placeholder={t('e.g. Evening neighborhood walk')} maxLength={80} required /></label>
              <div className="form-row"><label><span>{t('Category')}</span><select name="category" defaultValue={editingEvent?.category}>{['Outdoors', 'Fitness', 'Arts', 'Food', 'Social'].map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label><label><span>{t('Time')}</span><input name="time" type="time" defaultValue={editingEvent ? getClock(editingEvent) : '18:30'} required /></label></div>
              <div className="form-row"><label><span>{t('Date')}</span><input name="date" type="date" onClick={(event) => event.currentTarget.showPicker?.()} onKeyDown={(event) => { if (!['Tab', 'Enter', 'Escape'].includes(event.key)) { event.preventDefault(); event.currentTarget.showPicker?.() } }} min={todayValue()} max={todayValue(365)} defaultValue={editingEvent?.date} required /></label><label><span>{t('Capacity')}</span><input name="capacity" type="number" min="2" max="100" defaultValue={editingEvent?.capacity || 12} required /></label></div>
              <LocationInput defaultValue={editingEvent?.location} defaultCoords={editingEvent?.lat ? [editingEvent.lat, editingEvent.lng] : null} />
              <PhotoInput defaultValue={editingEvent?.image.startsWith('data:') ? editingEvent.image : ''} />
              <label><span>{t('Description')}</span><textarea name="description" defaultValue={editingEvent?.description} rows="3" maxLength={1000} placeholder={t('What should people know?')} /></label>
              <button className="submit-button" type="submit">{t(editingEvent ? 'Save changes' : 'Publish event')}</button>
            </form>
          </section>
        </div>
      )}

      {profileOpen && (
        <>
        <button className="profile-backdrop" type="button" aria-label={t('Close profile')} onClick={() => setProfileOpen(false)} />
        <aside className="profile-panel" aria-label={t('Profile settings')}>
          <div className="profile-header"><div><span className="profile-kicker">{t('Account')}</span><h2>{t('Your profile')}</h2></div><button type="button" onClick={() => setProfileOpen(false)} aria-label={t('Close profile')}><X /></button></div>
          <div className="profile-user"><img src={profile.photo} alt="Profile" /><div><strong>{profile.name}</strong><span>@{profile.username}</span></div><button type="button" className="profile-edit" onClick={() => setProfileEditing((editing) => !editing)}><Pencil /> {t('Edit')}</button></div>
          {profileEditing && (
            <form className="profile-form" onSubmit={saveProfile}>
              <label><span>{t('Name')}</span><input name="name" defaultValue={profile.name} maxLength={40} required /></label>
              <label><span>{t('Username')}</span><input name="username" defaultValue={profile.username} maxLength={24} required /></label>
              <PhotoInput defaultValue={profile.photo !== defaultProfile.photo && profile.photo.startsWith('data:') ? profile.photo : ''} hint={t('If empty, the default photo is used.')} />
              <button type="submit">{t('Save profile')}</button>
            </form>
          )}
          <div className="profile-stats"><div><strong>{goingIds.size}</strong><span>{t('Joined')}</span></div><div><strong>{savedIds.size}</strong><span>{t('Saved')}</span></div><div><strong>{events.length}</strong><span>{t('Local events')}</span></div></div>
          <InstallApp />
          <section className="history" aria-labelledby="history-title">
            <h3 id="history-title">{t('Finished events')}</h3>
            {history.length ? <ul>{history.map((event) => (
              <li key={event.id}><button type="button" onClick={() => { setProfileOpen(false); setDetailEventId(event.id) }}>
                <img src={cardImage(event.image).src} alt="" loading="lazy" />
                <span><strong>{event.title}</strong><small>{getStart(event).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} · {event.location}</small></span>
                <ChevronRight />
              </button></li>
            ))}</ul> : <p>{t('Events you create will move here once they end.')}</p>}
          </section>
        </aside>
        </>
      )}

      {detailEventId !== null && (() => {
        const known = events.find((event) => event.id === detailEventId)
        const detailEvent = known || (linkEvent?.id === detailEventId ? linkEvent : null)
        if (!detailEvent) return null
        const hostInitial = [...(detailEvent.from || profile.name)][0].toUpperCase()
        const detailGoing = goingIds.has(detailEvent.id)
        const ended = isPast(detailEvent)
        return (
          <aside className="event-detail-panel" aria-label={t('Event details')}>
            <button className="detail-close" type="button" onClick={() => setDetailEventId(null)} aria-label={t('Close event details')}><X /></button>
            <img className="detail-image" src={detailEvent.image} alt={detailEvent.title} />
            <div className="detail-content">
              <span className="detail-category">{t(detailEvent.category)}</span>
              <h2>{detailEvent.title}</h2>
              <div className="detail-meta"><CalendarDays /><span>{getTimeLabel(detailEvent)}{ended && <em className="ended-label">{t('Ended')}</em>}</span></div>
              <div className="detail-meta"><MapPin /><span>{detailEvent.location}{distanceLabel(detailEvent)}{detailEvent.lat ? ` ${t('from {place}', { place: area || t('central Jakarta') })}` : ''}</span></div>
              <p className="detail-description">{detailEvent.description || t('Meet neighbors for an easy group activity. Plans and updates will be shared in the event chat.')}</p>
              <div className="detail-organizer"><div className="detail-faces"><span>{isStarter(detailEvent.id) ? 'M' : hostInitial}</span></div><div><strong>{t('Hosted by {name}', { name: isStarter(detailEvent.id) ? 'Maya' : detailEvent.from || t('you') })}</strong><span>{t('Community organizer')}</span></div></div>
              <div className="detail-attendees"><strong>{countAttendees(detailEvent)}{detailEvent.capacity ? ` / ${detailEvent.capacity}` : ''} {t('people')}</strong><div className="detail-faces">{isStarter(detailEvent.id) ? <><span>M</span><span>L</span><span>J</span></> : <>{detailEvent.from && <span>{hostInitial}</span>}{detailGoing && <span>{[...profile.name][0].toUpperCase()}</span>}</>}</div></div>
              <div className="detail-actions">
                <button className="detail-chat" type="button" onClick={() => detailGoing ? (() => { setLastChatEventId(detailEvent.id); setChatEventId(detailEvent.id) })() : showToast(t('Join this event to open the group chat'))}><MessageCircle /> {t('Chat')}</button>
                {!ended && !(isHost(detailEvent) && detailGoing) && <button className={`detail-going ${detailGoing ? 'going' : ''}`} type="button" onClick={() => toggleGoing(detailEvent)}>{detailGoing ? t('Leave event') : t('Join in!')}</button>}
              </div>
              {detailEvent.from && !ended && <p className="link-note">{t('{name} can’t see that you joined yet. Let them know directly.', { name: detailEvent.from })}</p>}
              {!ended && (
                <details className="detail-calendar">
                  <summary><CalendarPlus /> {t('Add to calendar')}</summary>
                  <div>
                    <a href={googleCalendarUrl(detailEvent, getStart(detailEvent))} target="_blank" rel="noreferrer" onClick={() => track('calendar_added', { type: 'google' })}>{t('Google Calendar')}</a>
                    <button type="button" onClick={() => { downloadCalendarFile(detailEvent, getStart(detailEvent)); track('calendar_added', { type: 'file' }) }}>{t('iPhone or other')}</button>
                  </div>
                </details>
              )}
              {!known && !ended && (
                <div className="detail-owner-actions">
                  <button type="button" onClick={() => { keepLinkEvent(detailEvent); toggleSaved(detailEvent.id) }}><Bookmark /> {t('Save event')}</button>
                </div>
              )}
              {known && !isStarter(detailEvent.id) && (
                <div className="detail-owner-actions">
                  {isHost(detailEvent) && <button type="button" onClick={() => openEdit(detailEvent.id)}><Pencil /> {t('Edit')}</button>}
                  <button type="button" className="danger" onClick={() => deleteEvent(detailEvent)}><Trash2 /> {t('Delete')}</button>
                </div>
              )}
              <div className="detail-secondary-actions"><button type="button" onClick={() => shareEvent(detailEvent)}><Share2 /> {t('Share')}</button><button type="button" onClick={() => showToast(t('Report submitted'))}><Flag /> {t('Report')}</button></div>
            </div>
          </aside>
        )
      })()}

      {(chatEventId !== null || chatListOpen || detailEventId !== null) && (
        <button className="profile-backdrop" type="button" tabIndex={-1} aria-label={t('Close')} onClick={closePanels} />
      )}

      {chatEventId !== null && activeChatEvent && (
        <aside className="chat-panel open" aria-label={t('Event group chat')}>
          <header className="chat-header"><button className="chat-back" type="button" onClick={() => { setChatEventId(null); setReceiptMessageIndex(null) }} aria-label={t('Close chat')}><ArrowLeft /></button><div className="chat-event-info"><span className="chat-live-dot" /><div><strong>{activeChatEvent.title}</strong><span>{t('{n} people joined', { n: countAttendees(activeChatEvent) })}</span></div></div><button className="chat-more" type="button" aria-label={t('Event details')} title={t('Event details')} onClick={() => { setDetailEventId(chatEventId); setChatEventId(null); setReceiptMessageIndex(null) }}><Info /></button></header>
          <section className="chat-plan"><div className="chat-plan-heading"><span>{t('Planning')}</span><button type="button" onClick={sharePlan}>{t('Share plan')}</button></div><div className="plan-item"><span className="plan-time">{getTimeLabel(activeChatEvent)}</span><span>{t('Meet at')} {activeChatEvent.location}</span></div><div className="plan-poll"><span>{t('Are you joining?')}</span><div>{['Going', 'Maybe', 'Can’t yet'].map((option) => <button type="button" key={option} className={planVotes[chatEventId] === option ? 'selected' : ''} onClick={() => setPlanVotes((current) => ({ ...current, [chatEventId]: option }))}>{t(option)}</button>)}</div></div></section>
          <div className="chat-messages" ref={chatScroll}><div className="chat-day">{t('Messages')}</div>{getMessages(chatEventId).map((message, index) => (
            <div className={`chat-message ${message.mine ? 'mine' : 'theirs'}`} key={index}>
              <span className="chat-author">{authorName(message)}</span>
              <button className={`chat-bubble ${message.attachment ? 'with-attachment' : ''}`} type="button" onClick={() => message.mine && setReceiptMessageIndex(receiptMessageIndex === index ? null : index)}>{message.attachment && <span className="attachment-label">{t('Attachment')}</span>}<span>{messageText(message)}</span></button>
              <span className={`chat-time ${message.mine ? 'with-receipt' : ''}`}>
                {formatSentAt(message.at)}
                {message.mine && (isStarter(chatEventId) ? <CheckCheck className="read" aria-label={t('Read')} /> : <Check aria-label={t('Sent')} />)}
              </span>
            </div>
          ))}</div>
          {/* pembaca contoh hanya ada di acara bawaan */}
          {receiptMessageIndex !== null && isStarter(chatEventId) && (() => {
            const receiptMessage = getMessages(chatEventId)[receiptMessageIndex]
            if (!receiptMessage?.mine) return null
            return (
              <button
                type="button"
                className="read-bubble"
                onClick={() => setReceiptMessageIndex(null)}
                aria-label={t('Close read details')}
              >
                <span>{t('Read by')}</span>
                {(receiptMessage.readBy || ['Maya', 'Leo']).map((name) => (
                  <span className="read-avatar" title={name} key={name}>{name[0]}</span>
                ))}
              </button>
            )
          })()}
          <form className="chat-composer" onSubmit={sendMessage}><label className="chat-add"><Plus /><input className="file-input" type="file" onChange={attachFile} aria-label={t('Add attachment')} /></label><input value={chatText} onChange={updateChatText} type="text" maxLength={1000} placeholder={t('Message the group')} aria-label={t('Chat message')} /><button type="submit" className="chat-send" aria-label={t('Send message')}><Send /></button></form>
        </aside>
      )}

      {toast && <div className="toast show" role="status">{toast}</div>}
      {welcome && (
        <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <form className="welcome-card" onSubmit={finishWelcome}>
            <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} aria-label="Ganti bahasa / Change language"><span className={lang === 'id' ? 'on' : ''}>ID</span><span className={lang === 'en' ? 'on' : ''}>EN</span></button>
            <span className="welcome-emoji" aria-hidden="true">🎉</span>
            <h2 id="welcome-title">{t('Welcome to Ramein')}</h2>
            {linkEvent && <p className="welcome-invite">{t('{name} invited you to {title}', { name: linkEvent.from, title: linkEvent.title })}</p>}
            <p>{t('What should we call you?')}</p>
            <input name="name" type="text" maxLength={30} placeholder={t('Your name')} aria-label={t('Your name')} autoFocus required />
            <PhotoInput hint={t('If empty, the default photo is used.')} />
            <button className="welcome-start" type="submit">{t('Get started')}</button>
            <small>{t('Your data stays on this device.')}{monitoringEnabled && ` ${t('Only technical data (speed, errors, features used) is sent to New Relic.')}`}</small>
          </form>
        </div>
      )}
    </div>
  )
}

export default App