import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CheckCheck,
  Compass,
  Settings,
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
import LocationInput from './LocationInput.jsx'
import PhotoInput from './PhotoInput.jsx'
import { locale, setLanguage, t } from './i18n.js'
import '../styles.css'

const EventMap = lazy(() => import('./EventMap.jsx'))

const starterEvents = [
  { id: 1, title: 'Golden hour walk at GBK', category: 'Outdoors', time: 'Today, 6:30 PM', location: 'Gelora Bung Karno, Senayan', distance: '0.8 mi', attendees: 8, lat: -6.2186, lng: 106.8019, capacity: 10, image: 'https://images.unsplash.com/photo-1758613171826-94fe6df8fd44?auto=format&fit=crop&w=800&q=75' },
  { id: 2, title: 'Easy yoga in the park', category: 'Fitness', time: 'Tomorrow, 8:00 AM', location: 'Taman Suropati, Menteng', distance: '1.2 mi', attendees: 12, lat: -6.1995, lng: 106.8326, capacity: 20, image: 'https://images.unsplash.com/photo-1758274535230-3641d0632878?auto=format&fit=crop&w=800&q=75' },
  { id: 3, title: 'Clay & coffee: beginner pottery', category: 'Arts', time: 'Sat, 11:00 AM', location: 'Clay studio, Kemang', distance: '1.6 mi', attendees: 6, lat: -6.2607, lng: 106.8143, capacity: 8, image: 'https://images.unsplash.com/photo-1764507768797-5b7de6eedcb7?auto=format&fit=crop&w=800&q=75' },
  { id: 4, title: 'Saturday night street food market', category: 'Food', time: 'Sat, 5:00 PM', location: 'Blok M, Jakarta Selatan', distance: '0.5 mi', attendees: 24, lat: -6.2444, lng: 106.7991, capacity: 30, image: 'https://images.unsplash.com/photo-1552538962-40822613a09d?auto=format&fit=crop&w=800&q=75' },
]

// Pesan contoh hanya untuk 4 event bawaan (id 1-4)
const seedMessages = {
  1: { author: 'Maya', text: 'I’ll meet everyone near the entrance at 6:30.' },
  2: { author: 'Nina', text: 'Bringing mats for anyone who needs one!' },
  3: { author: 'Theo', text: 'Should we bring aprons or are they provided?' },
  4: { author: 'Sam', text: 'Let’s meet near the east side first.' },
}
const isStarter = (id) => id <= 4

// Gambar bawaan per kategori, dipakai kalau tidak ada foto yang diupload
const genericImage = 'https://images.unsplash.com/photo-1681641092941-b1acee507ee0?auto=format&fit=crop&w=800&q=75'
// foto bawaan lama (Unsplash) diganti ilustrasi sendiri
const isOldDefault = (image) => /images\.unsplash\.com\/|^\/art\//.test(String(image))
const categoryImage = (category) => starterEvents.find((event) => event.category === category)?.image || genericImage

// Jam kirim; kalau beda hari, tanggalnya ikut ditampilkan. Pesan lama tanpa waktu dibiarkan kosong
function formatSentAt(at) {
  if (!at) return ''
  const sent = new Date(at)
  const clock = sent.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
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

function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

// Label waktu dihitung dari tanggal event, bukan selalu "Today"
const localTime = (label, clock) => (locale() === 'id-ID' ? label.replace(/\d{1,2}[:.]\d{2}\s*[AP]M/i, clock.replace(':', '.')) : label)
const formatDistance = (distance) => {
  if (locale() !== 'id-ID') return distance
  const miles = parseFloat(distance)
  return Number.isNaN(miles) ? t(distance) : `${(miles * 1.609).toFixed(1).replace('.', ',')} km`
}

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
  if (date.toDateString() === new Date().toDateString()) return `${t('Today')}, ${clock}`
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

// Event dianggap lewat kalau harinya sudah berlalu
const isPast = (event) => getStart(event) < new Date().setHours(0, 0, 0, 0)
const todayValue = () => new Date().toLocaleDateString('en-CA')

function App() {
  const [events, setEvents] = useState(() => readStored('local-loop-events', starterEvents).map((event) => starterEvents.find((starter) => starter.id === event.id) || (isOldDefault(event.image) ? { ...event, image: categoryImage(event.category) } : event)))
  const [savedIds, setSavedIds] = useState(() => new Set(readStored('local-loop-saved', [])))
  const [goingIds, setGoingIds] = useState(() => new Set(readStored('local-loop-going', [])))
  const [chatMessages, setChatMessages] = useState(() => readStored('local-loop-chats', {}))
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [area, setArea] = useState('')
  const [sortBy, setSortBy] = useState('soon')
  const origin = areas[area] || cityCenter
  const distanceLabel = (event) => ((area || sortBy === 'near') && event.lat ? `${getKm(event, origin).toFixed(1).replace('.', locale() === 'id-ID' ? ',' : '.')} km` : formatDistance(event.distance))
  const [view, setView] = useState('discover')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [chatEventId, setChatEventId] = useState(null)
  const [lastChatEventId, setLastChatEventId] = useState(() => {
    const storedLastChat = readStored('local-loop-last-chat', null)
    const joined = readStored('local-loop-going', [])
    return storedLastChat !== null && joined.includes(storedLastChat) ? storedLastChat : (joined[0] || null)
  })
  const [chatListOpen, setChatListOpen] = useState(false)
  const [chatText, setChatText] = useState('')
  const [attachmentName, setAttachmentName] = useState('')
  const [receiptMessageIndex, setReceiptMessageIndex] = useState(null)
  const [detailEventId, setDetailEventId] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState(() => readStored('local-loop-profile', defaultProfile))
  const [profileEditing, setProfileEditing] = useState(false)
  // layar sambutan hanya untuk pengunjung yang belum punya profil
  const [welcome, setWelcome] = useState(() => !readStored('local-loop-profile', null))
  const [, setClockTick] = useState(0)
  const [lang, setLang] = useState(() => readStored('local-loop-lang', 'id'))
  setLanguage(lang)
  useEffect(() => {
    localStorage.setItem('local-loop-lang', JSON.stringify(lang))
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
    const timer = window.setInterval(() => setClockTick((tick) => tick + 1), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const [planVotes, setPlanVotes] = useState(() => readStored('local-loop-votes', {}))
  const [typingVisible, setTypingVisible] = useState(false)
  const [unreadChats, setUnreadChats] = useState(0)
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [preferences, setPreferences] = useState(() => readStored('local-loop-preferences', {
    location: true,
    reminders: true,
    chatPreview: true,
  }))
  const [toast, setToast] = useState('')
  const toastTimer = useRef()
  const [scrollIndicator, setScrollIndicator] = useState({ visible: false, top: 76 })

  useEffect(() => {
    try {
      localStorage.setItem('local-loop-events', JSON.stringify(events))
    } catch {
      showToast(t('Storage is full. The latest photo was not saved.'))
    }
  }, [events])
  useEffect(() => localStorage.setItem('local-loop-saved', JSON.stringify([...savedIds])), [savedIds])
  useEffect(() => localStorage.setItem('local-loop-going', JSON.stringify([...goingIds])), [goingIds])
  useEffect(() => {
    if (lastChatEventId !== null) localStorage.setItem('local-loop-last-chat', JSON.stringify(lastChatEventId))
  }, [lastChatEventId])
  useEffect(() => localStorage.setItem('local-loop-chats', JSON.stringify(chatMessages)), [chatMessages])
  useEffect(() => localStorage.setItem('local-loop-votes', JSON.stringify(planVotes)), [planVotes])
  useEffect(() => localStorage.setItem('local-loop-preferences', JSON.stringify(preferences)), [preferences])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [view])

  useEffect(() => {
    let hideTimer
    const updateScrollIndicator = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop
      const scrollRange = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      const progress = Math.min(Math.max(scrollTop / scrollRange, 0), 1)
      const top = 84 + progress * Math.max(window.innerHeight - 156, 1)
      setScrollIndicator({ visible: scrollRange > 20, top })
      window.clearTimeout(hideTimer)
      hideTimer = window.setTimeout(() => setScrollIndicator((current) => ({ ...current, visible: false })), 650)
    }
    updateScrollIndicator()
    window.addEventListener('scroll', updateScrollIndicator, { passive: true })
    window.addEventListener('resize', updateScrollIndicator)
    return () => {
      window.removeEventListener('scroll', updateScrollIndicator)
      window.removeEventListener('resize', updateScrollIndicator)
      window.clearTimeout(hideTimer)
    }
  }, [])

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false)
        setPreferencesOpen(false)
        setSheetOpen(false)
        setEditingId(null)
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
    if (keyword && !`${event.title} ${event.location}`.toLowerCase().includes(keyword)) return false
    if (filter === 'All') return true
    if (filter === 'Today') return getStart(event).toDateString() === new Date().toDateString()
    return event.category === filter
  }).sort((a, b) => {
    if (sortBy === 'popular') return countAttendees(b) - countAttendees(a)
    if (sortBy === 'near') return (getKm(a, origin) - getKm(b, origin)) || 0
    return getStart(a) - getStart(b)
  })

  const activeChatEvent = events.find((event) => event.id === chatEventId)

  // Pesan contoh selalu di atas, lalu pesan yang tersimpan
  const getMessages = (id) => [...(seedMessages[id] ? [seedMessages[id]] : []), ...(chatMessages[id] || [])]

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
      next.add(event.id)
      setLastChatEventId(event.id)
      setChatEventId(event.id)
      showToast(t('You’re interested! Check-in details will follow.'))
    }
    setGoingIds(next)
  }

  // Jumlah peserta = angka awal + kamu (kalau ikut)

  const shareEvent = async (event) => {
    const text = `${event.title} - ${getTimeLabel(event)} at ${event.location}`
    try {
      if (navigator.share) await navigator.share({ title: event.title, text })
      else {
        await navigator.clipboard.writeText(text)
        showToast(t('Event details copied'))
      }
    } catch (error) {
      if (error.name !== 'AbortError') showToast(t('Could not share this event'))
    }
  }

  const updateChatText = (event) => {
    setChatText(event.target.value)
    setTypingVisible(Boolean(event.target.value.trim()))
    window.clearTimeout(updateChatText.timeout)
    updateChatText.timeout = window.setTimeout(() => setTypingVisible(false), 1800)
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
    setTypingVisible(false)
    setReceiptMessageIndex(getMessages(chatEventId).length)
  }

  const attachFile = (event) => {
    const file = event.target.files?.[0]
    if (!file || chatEventId === null) return
    setAttachmentName(file.name)
    setChatMessages((current) => ({
      ...current,
      [chatEventId]: [...(current[chatEventId] || []), {
        author: 'You', at: Date.now(), text: `Attached ${file.name}`, attachment: file.name, mine: true, receipt: 'read', readBy: ['Maya', 'Leo'],
      }],
    }))
    showToast(t('{name} attached', { name: file.name }))
  }

  const sharePlan = () => {
    if (chatEventId === null) return
    setChatMessages((current) => ({
      ...current,
      [chatEventId]: [...(current[chatEventId] || []), {
        author: 'You', at: Date.now(),
        text: 'Planning update: meet at the main entrance, then decide the next stop together.',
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
    setPreferencesOpen(false)
    setChatListOpen(false)
    setChatEventId(null)
    setDetailEventId(null)
    setReceiptMessageIndex(null)
  }
  const goTo = (nextView) => { closePanels(); setView(nextView) }

  const finishWelcome = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim() || defaultProfile.name
    const next = { name, username: name.toLowerCase().replace(/[^a-z0-9]+/g, '') || defaultProfile.username, photo: data.get('photo') || defaultProfile.photo }
    try {
      localStorage.setItem('local-loop-profile', JSON.stringify(next))
    } catch {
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
    try {
      localStorage.setItem('local-loop-profile', JSON.stringify(next))
    } catch {
      showToast(t('Storage is full. The photo could not be saved.'))
      return
    }
    setProfile(next)
    setProfileEditing(false)
    showToast(t('Profile updated'))
  }

  const openCreate = () => { setEditingId(null); setSheetOpen(true) }
  const closeSheet = () => { setSheetOpen(false); setEditingId(null) }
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
    const title = data.get('title')
    const category = data.get('category')
    const location = data.get('location')
    const time = data.get('time')
    const date = data.get('date')
    const capacity = Number(data.get('capacity') || 12)
    const description = data.get('description')
    const image = data.get('photo') || categoryImage(category)
    const lat = Number(data.get('lat')) || null
    const lng = Number(data.get('lng')) || null
    const timeLabel = new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

    if (editingEvent) {
      setEvents((current) => current.map((item) => item.id === editingEvent.id
        ? { ...item, image, lat, lng, title, category, location, capacity, description, date: date || '', clock: time, time: `Today, ${timeLabel}` }
        : item))
      closeSheet()
      showToast(t('Event updated'))
      return
    }

    const id = Date.now()
    setGoingIds((current) => new Set(current).add(id))
    setEvents((current) => [{
      id, title, category, location, distance: 'Nearby', attendees: 0, capacity, description,
      date: date || '', clock: time, time: `Today, ${timeLabel}`,
      image, lat, lng,
    }, ...current])
    event.currentTarget.reset()
    setSheetOpen(false)
    setView('discover')
    showToast(t('Your event is live'))
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => goTo('discover')}><span className="brand-mark"><Radar /></span><span>Ramein</span></button>
        <nav className="main-nav" aria-label="Primary navigation">
          <button className={`nav-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => setView('discover')}><Compass /><span>{t('Discover')}</span></button>
          <button className={`nav-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => setView('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        </nav>
        <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} aria-label="Ganti bahasa / Change language"><span className={lang === 'id' ? 'on' : ''}>ID</span><span className={lang === 'en' ? 'on' : ''}>EN</span></button>
        <button className="profile-button" type="button" aria-label="Open profile" onClick={() => setProfileOpen((open) => !open)}><img src={profile.photo} alt="Profile" /></button>
      </header>

      <main>
        {isOffline && <div className="offline-banner" role="status"><WifiOff /> {t('You’re offline. Data is saved on this device; location suggestions are unavailable.')}</div>}
        <div className="main-map-background" aria-hidden="true" />
        <div className="main-map-wash" aria-hidden="true" />
        <section className="discovery-header">
          <div><p className="eyebrow">{t(view === 'saved' ? 'Your collection' : 'Events near you? Ramein!')}</p>{view === 'saved' ? <h1 className="saved-heading">{t('Saved events')}</h1> : <label className="location-button"><span>{area ? `${area}, Jakarta` : 'Jakarta, Indonesia'}</span><ChevronDown /><select aria-label={t('Choose area')} value={area} onChange={(event) => setArea(event.target.value)}><option value="">{t('All Jakarta')}</option>{Object.keys(areas).map((name) => <option key={name} value={name}>{t('Around')} {name} (3 km)</option>)}</select></label>}</div>
          <button className="primary-button" type="button" onClick={openCreate}><Plus /><span>{t('Create event')}</span></button>
        </section>

        <label className="search-box">
          <Search />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('Search events or places')} aria-label="Search events" />
        </label>

        <section className="filter-row" aria-label="Event filters">
          {['All', 'Today', 'Outdoors', 'Fitness', 'Arts', 'Food', 'Social'].map((item) => (
            <button key={item} className={`filter-chip ${filter === item ? 'active' : ''}`} type="button" onClick={() => setFilter(item)}>{t(item)}</button>
          ))}
          <label className={`filter-chip filter-more ${sortBy !== 'soon' ? 'active' : ''}`}><SlidersHorizontal /><select aria-label={t('Sort by')} value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="soon">{t('Starting soonest')}</option><option value="near">{t('Nearest')}</option><option value="popular">{t('Most popular')}</option></select></label>
        </section>

        <section className="content-grid">
          <div className="feed">
            {visibleEvents.length ? visibleEvents.map((event) => {
              const saved = savedIds.has(event.id)
              const going = goingIds.has(event.id)
              return (
                <article className="event-card" key={event.id} onClick={(clickEvent) => {
                  if (!clickEvent.target.closest('button')) setDetailEventId(event.id)
                }}>
                  <div className="event-image"><img src={event.image} alt={event.title} /><span className="category-tag" data-category={event.category}>{t(event.category)}</span></div>
                  <div className="event-body">
                    <div><p className="event-time">{getTimeLabel(event)}</p><div className="event-badges">{getCountdown(event) && <span className="badge-soon">{getCountdown(event)}</span>}{event.capacity && countAttendees(event) >= event.capacity ? <span className="badge-full">{t('Full')}</span> : event.capacity && countAttendees(event) >= event.capacity * 0.8 && <span className="badge-full">{t('Almost full')}</span>}</div><h2>{event.title}</h2><div className="event-location"><MapPin /><span>{event.location} · {distanceLabel(event)}</span></div></div>
                    <div className="card-actions">
                      <div className="card-icon-actions">
                        <button className={`icon-button ${saved ? 'saved' : ''}`} type="button" onClick={() => toggleSaved(event.id)} aria-label={saved ? 'Unsave event' : 'Save event'}><Bookmark /></button>
                        {going && <button className="icon-button chat-event-button" type="button" onClick={() => { setLastChatEventId(event.id); setChatEventId((current) => current === event.id ? null : event.id) }} aria-label="Open event chat"><MessageCircle /></button>}
                      </div>
                      <button className={`going-button ${going ? 'going' : ''}`} type="button" onClick={() => toggleGoing(event)}>{going ? t('Leave') : t('Join in!')}</button>
                    </div>
                  </div>
                </article>
              )
            }) : <div className="empty-state"><h2>{t(view === 'saved' ? 'No saved events yet' : 'No events here yet')}</h2><p>{view === 'saved' ? t('Save an event to keep it here for later.') : search.trim() ? t('Nothing matches "{q}". Try another word or filter.', { q: search.trim() }) : t('Try another filter or save an event to find it later.')}</p></div>}
          </div>

          <aside className={`map-panel ${mapOpen ? 'open' : ''}`} aria-label="Map view">
            <div className="map-toolbar"><span><Map /> {t('Map view')}</span></div>
            <div className="map-canvas">
              {(wideScreen || mapOpen) && (
                <Suspense fallback={<p className="map-loading">{t('Loading map…')}</p>}>
                  <EventMap events={visibleEvents.map((e) => ({ ...e, count: countAttendees(e) }))} onSelect={setDetailEventId} />
                </Suspense>
              )}
            </div>
          </aside>
          <button className="map-toggle" type="button" onClick={() => setMapOpen((open) => !open)}><Map /> {t(mapOpen ? 'List' : 'Map')}</button>
        </section>
      </main>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button className={`bottom-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => goTo('discover')}><Compass /><span>{t('Explore')}</span></button>
        <button className={`bottom-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => goTo('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        <button className="bottom-create" type="button" aria-label="Create event" onClick={openCreate}><Plus /></button>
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
        <aside className="profile-panel" aria-label="Your chats">
          <div className="profile-header"><div><span className="profile-kicker">{t('Group chats')}</span><h2>{t('Your chats')}</h2></div><button type="button" onClick={() => setChatListOpen(false)} aria-label="Close chat list"><X /></button></div>
          {events.filter((e) => goingIds.has(e.id)).map((e) => (
            <button className="chat-item" type="button" key={e.id} onClick={() => { setChatListOpen(false); setReceiptMessageIndex(null); setLastChatEventId(e.id); setChatEventId(e.id) }}>
              <img src={e.image} alt="" />
              <span className="chat-item-text">
                <strong>{e.title}</strong>
                <span>{getMessages(e.id).at(-1) ? `${getMessages(e.id).at(-1).author}: ${getMessages(e.id).at(-1).text}` : t('No messages yet. Say hi!')}</span>
                <small>{getTimeLabel(e)} · {countAttendees(e)} {t('people')}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </aside>
      )}

      {sheetOpen && (
        <div className="sheet-backdrop open" onMouseDown={(event) => event.target === event.currentTarget && closeSheet()}>
          <section className="event-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
            <div className="sheet-grip" /><div className="sheet-header"><h2 id="sheet-title">{t(editingEvent ? 'Edit event' : 'Create an event')}</h2><button type="button" onClick={closeSheet} aria-label="Close"><X /></button></div>
            <form key={editingId ?? 'new'} onSubmit={createEvent}>
              <label><span>{t('Event name')}</span><input name="title" defaultValue={editingEvent?.title} type="text" placeholder={t('e.g. Evening neighborhood walk')} required /></label>
              <div className="form-row"><label><span>{t('Category')}</span><select name="category" defaultValue={editingEvent?.category}>{['Outdoors', 'Fitness', 'Arts', 'Food', 'Social'].map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label><label><span>{t('Time')}</span><input name="time" type="time" defaultValue={editingEvent ? getClock(editingEvent) : '18:30'} required /></label></div>
              <div className="form-row"><label><span>{t('Date')}</span><input name="date" type="date" onClick={(event) => event.currentTarget.showPicker?.()} onKeyDown={(event) => { if (!['Tab', 'Enter', 'Escape'].includes(event.key)) { event.preventDefault(); event.currentTarget.showPicker?.() } }} min={todayValue()} defaultValue={editingEvent?.date} required /></label><label><span>{t('Capacity')}</span><input name="capacity" type="number" min="2" max="100" defaultValue={editingEvent?.capacity || 12} required /></label></div>
              <LocationInput defaultValue={editingEvent?.location} defaultCoords={editingEvent?.lat ? [editingEvent.lat, editingEvent.lng] : null} />
              <PhotoInput defaultValue={editingEvent?.image.startsWith('data:') ? editingEvent.image : ''} />
              <label><span>{t('Description')}</span><textarea name="description" defaultValue={editingEvent?.description} rows="3" placeholder={t('What should people know?')} /></label>
              <button className="submit-button" type="submit">{t(editingEvent ? 'Save changes' : 'Publish event')}</button>
            </form>
          </section>
        </div>
      )}

      {profileOpen && (
        <>
        <button className="profile-backdrop" type="button" aria-label="Close profile" onClick={() => { setProfileOpen(false); setPreferencesOpen(false) }} />
        <aside className="profile-panel" aria-label="Profile settings">
          <div className="profile-header"><div><span className="profile-kicker">{t('Account')}</span><h2>{t('Your profile')}</h2></div><button type="button" onClick={() => { setProfileOpen(false); setPreferencesOpen(false) }} aria-label="Close profile"><X /></button></div>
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
          <button className="profile-row" type="button" onClick={() => setPreferencesOpen((open) => !open)} aria-expanded={preferencesOpen}><Settings /><span>{t('Preferences')}</span></button>
          <button className="profile-row" type="button" onClick={() => setPreferences((current) => ({ ...current, reminders: !current.reminders }))}><span>{t('Notifications')}</span><strong>{t(preferences.reminders ? 'On' : 'Off')}</strong></button>
          {preferencesOpen && (
            <section className="preferences-sheet" aria-label="Preferences">
              <div className="preferences-heading"><strong>{t('Preferences')}</strong><button type="button" onClick={() => setPreferencesOpen(false)} aria-label="Close preferences"><X /></button></div>
              <label className="preference-row"><span><strong>{t('Nearby location')}</strong><small>{t('Use your location for nearby events')}</small></span><input type="checkbox" checked={preferences.location} onChange={(event) => setPreferences((current) => ({ ...current, location: event.target.checked }))} /></label>
              <label className="preference-row"><span><strong>{t('Event reminders')}</strong><small>{t('Get reminders before joined events')}</small></span><input type="checkbox" checked={preferences.reminders} onChange={(event) => setPreferences((current) => ({ ...current, reminders: event.target.checked }))} /></label>
              <label className="preference-row"><span><strong>{t('Chat previews')}</strong><small>{t('Show unread chat previews')}</small></span><input type="checkbox" checked={preferences.chatPreview} onChange={(event) => setPreferences((current) => ({ ...current, chatPreview: event.target.checked }))} /></label>
            </section>
          )}
        </aside>
        </>
      )}

      {detailEventId !== null && (() => {
        const detailEvent = events.find((event) => event.id === detailEventId)
        if (!detailEvent) return null
        const detailGoing = goingIds.has(detailEvent.id)
        return (
          <aside className="event-detail-panel" aria-label="Event details">
            <button className="detail-close" type="button" onClick={() => setDetailEventId(null)} aria-label="Close event details"><X /></button>
            <img className="detail-image" src={detailEvent.image} alt={detailEvent.title} />
            <div className="detail-content">
              <span className="detail-category">{t(detailEvent.category)}</span>
              <h2>{detailEvent.title}</h2>
              <div className="detail-meta"><CalendarDays /><span>{getTimeLabel(detailEvent)}</span></div>
              <div className="detail-meta"><MapPin /><span>{detailEvent.location} · {distanceLabel(detailEvent)}</span></div>
              <p className="detail-description">{detailEvent.description || t('Meet neighbors for an easy group activity. Plans and updates will be shared in the event chat.')}</p>
              <div className="detail-organizer"><div className="detail-faces"><span>{isStarter(detailEvent.id) ? 'M' : 'Y'}</span></div><div><strong>{t('Hosted by {name}', { name: isStarter(detailEvent.id) ? 'Maya' : t('you') })}</strong><span>{t('Community organizer')}</span></div></div>
              <div className="detail-attendees"><strong>{countAttendees(detailEvent)}{detailEvent.capacity ? ` / ${detailEvent.capacity}` : ''} {t('people')}</strong><div className="detail-faces"><span>M</span><span>L</span><span>J</span></div></div>
              <div className="detail-actions">
                <button className="detail-chat" type="button" onClick={() => detailGoing ? (() => { setLastChatEventId(detailEvent.id); setChatEventId(detailEvent.id) })() : showToast(t('Join this event to open the group chat'))}><MessageCircle /> {t('Chat')}</button>
                <button className={`detail-going ${detailGoing ? 'going' : ''}`} type="button" onClick={() => toggleGoing(detailEvent)}>{detailGoing ? t('Leave event') : t('Join in!')}</button>
              </div>
              {!isStarter(detailEvent.id) && (
                <div className="detail-owner-actions">
                  <button type="button" onClick={() => openEdit(detailEvent.id)}><Pencil /> {t('Edit')}</button>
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
        <aside className="chat-panel open" aria-label="Event group chat">
          <header className="chat-header"><button className="chat-back" type="button" onClick={() => { setChatEventId(null); setReceiptMessageIndex(null) }} aria-label="Close chat"><ArrowLeft /></button><div className="chat-event-info"><span className="chat-live-dot" /><div><strong>{activeChatEvent.title}</strong><span>{typingVisible ? t('typing…') : t('{n} people joined', { n: countAttendees(activeChatEvent) })}</span></div></div><button className="chat-more" type="button" aria-label="Event details" title="Event details" onClick={() => { setDetailEventId(chatEventId); setChatEventId(null); setReceiptMessageIndex(null) }}><Info /></button></header>
          <section className="chat-plan"><div className="chat-plan-heading"><span>{t('Planning')}</span><button type="button" onClick={sharePlan}>{t('Share plan')}</button></div><div className="plan-item"><span className="plan-time">{getTimeLabel(activeChatEvent)}</span><span>{t('Meet at')} {activeChatEvent.location}</span></div><div className="plan-poll"><span>{t('Are you joining?')}</span><div>{['Going', 'Maybe', 'Can’t yet'].map((option) => <button type="button" key={option} className={planVotes[chatEventId] === option ? 'selected' : ''} onClick={() => setPlanVotes((current) => ({ ...current, [chatEventId]: option }))}>{t(option)}</button>)}</div></div></section>
          <div className="chat-messages"><div className="chat-day">{t('Messages')}</div>{getMessages(chatEventId).map((message, index) => (
            <div className={`chat-message ${message.mine ? 'mine' : 'theirs'}`} key={index}>
              <span className="chat-author">{message.author}</span>
              <button className={`chat-bubble ${message.attachment ? 'with-attachment' : ''}`} type="button" onClick={() => message.mine && setReceiptMessageIndex(receiptMessageIndex === index ? null : index)}>{message.attachment && <span className="attachment-label">{t('Attachment')}</span>}<span>{message.text}</span></button>
              <span className={`chat-time ${message.mine ? 'with-receipt' : ''}`}>
                {formatSentAt(message.at)}
                {message.mine && <CheckCheck className={message.receipt === 'read' ? 'read' : ''} aria-label={message.receipt === 'read' ? 'Read' : 'Delivered'} />}
              </span>
            </div>
          ))}</div>
          {receiptMessageIndex !== null && (() => {
            const receiptMessage = getMessages(chatEventId)[receiptMessageIndex]
            if (!receiptMessage?.mine) return null
            return (
              <button
                type="button"
                className="read-bubble"
                onClick={() => setReceiptMessageIndex(null)}
                aria-label="Close read details"
              >
                <span>{t('Read by')}</span>
                {(receiptMessage.readBy || ['Maya', 'Leo']).map((name) => (
                  <span className="read-avatar" title={name} key={name}>{name[0]}</span>
                ))}
              </button>
            )
          })()}
          <form className="chat-composer" onSubmit={sendMessage}><label className="chat-add" aria-label="Add attachment"><Plus /><input type="file" onChange={attachFile} hidden /></label><input value={chatText} onChange={updateChatText} type="text" placeholder={t('Message the group')} aria-label="Chat message" /><button type="submit" className="chat-send" aria-label="Send message"><Send /></button></form>
        </aside>
      )}

      {toast && <div className="toast show" role="status">{toast}</div>}
      {welcome && (
        <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <form className="welcome-card" onSubmit={finishWelcome}>
            <button className="lang-toggle" type="button" onClick={() => setLang(lang === 'id' ? 'en' : 'id')} aria-label="Ganti bahasa / Change language"><span className={lang === 'id' ? 'on' : ''}>ID</span><span className={lang === 'en' ? 'on' : ''}>EN</span></button>
            <span className="welcome-emoji" aria-hidden="true">🎉</span>
            <h2 id="welcome-title">{t('Welcome to Ramein')}</h2>
            <p>{t('What should we call you?')}</p>
            <input name="name" type="text" maxLength={30} placeholder={t('Your name')} aria-label={t('Your name')} autoFocus required />
            <PhotoInput hint={t('If empty, the default photo is used.')} />
            <button className="welcome-start" type="submit">{t('Get started')}</button>
            <small>{t('Your data stays on this device.')}</small>
          </form>
        </div>
      )}
    </div>
  )
}

export default App