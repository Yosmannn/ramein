import { lazy, Suspense, useEffect, useRef, useState, useCallback } from 'react'
import { Bookmark, ChevronDown, Compass, Map, MessageCircle, Plus, Radar, Search, SlidersHorizontal, UserRound, WifiOff } from 'lucide-react'
import AccountSheet from './AccountSheet.jsx'
import ChatList from './ChatList.jsx'
import ChatPanel from './ChatPanel.jsx'
import LiveChat from './LiveChat.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import EventCard from './EventCard.jsx'
import EventDetail from './EventDetail.jsx'
import EventForm from './EventForm.jsx'
import EventReminder from './EventReminder.jsx'
import { categories, categoryImage, getKm, getStart, getTimeLabel, isHost, isPast, isStarter, loadEvents, NEAR_KM } from './events.js'
import { setLanguage, t } from './i18n.js'
import LanguageToggle from './LanguageToggle.jsx'
import { getMessages } from './messages.js'
import { track } from './monitoring.js'
import { expandShortForms } from './places.js'
import DeleteAccountDialog from './DeleteAccountDialog.jsx'
import ReportSheet from './ReportSheet.jsx'
import PlaceSheet from './PlaceSheet.jsx'
import { findMe } from './location.js'
import ProfilePanel from './ProfilePanel.jsx'
import { findReminders, reminderKey } from './reminder.js'
import { eventUrl, takeSharedEvent } from './share.js'
import { defaultProfile, readChats, readDismissed, readIds, readLanguage, readLastChat, readProfile, readVotes, store, readPlace, readSeen } from './storage.js'
import { serverMessage } from './api.js'
import { useServer } from './useServer.js'
import Welcome from './Welcome.jsx'
import '../styles.css'

const EventMap = lazy(() => import('./EventMap.jsx'))

// dibaca sebelum layar pertama digambar dan sebelum monitoring mulai
const firstLink = takeSharedEvent()

function App() {
  // Dua sumber acara: yang hanya ada di HP ini (termasuk contoh), dan yang terbit di server
  const [localEvents, setLocalEvents] = useState(loadEvents)
  const server = useServer({ onSignedOut: () => showToast(t('Your session ended. Please sign in again.')) })
  const events = [...server.events, ...localEvents]
  const [savedIds, setSavedIds] = useState(() => readIds('local-loop-saved'))
  const [localGoing, setLocalGoing] = useState(() => readIds('local-loop-going'))
  const goingIds = new Set([...localGoing, ...server.events.filter((event) => event.joinedByMe).map((event) => event.id)])
  // alasan diminta masuk, dan apa yang dilanjutkan setelahnya
  const [signIn, setSignIn] = useState(null)
  const working = useRef(false)
  const [chatMessages, setChatMessages] = useState(readChats)
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  // lokasi yang dipilih pengguna; kosong berarti semua daerah
  const [place, setPlace] = useState(readPlace)
  const [placeOpen, setPlaceOpen] = useState(false)
  const [deleting, setDeleting] = useState(false) // peringatan hapus akun sedang terbuka
  const [reporting, setReporting] = useState(null) // acara yang sedang dilaporkan
  const [sortBy, setSortBy] = useState(place ? 'near' : 'soon')
  const origin = place?.coords
  const placeName = !place ? t('All areas') : place.near ? t('Near me') : place.label
  const [view, setView] = useState('discover')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [chatEventId, setChatEventId] = useState(null)
  const [lastChatEventId, setLastChatEventId] = useState(() => {
    const storedLastChat = readLastChat()
    const joined = [...readIds('local-loop-going')]
    return storedLastChat !== null && joined.includes(storedLastChat) ? storedLastChat : (joined[0] || null)
  })
  const [seen, setSeen] = useState(readSeen)
  const isUnread = (event) => Boolean(event.joinedByMe && event.lastMessage && !event.lastMessage.mine && event.lastMessage.id > Math.max(seen[event.id] || 0, event.lastRead || 0))
  const [chatListOpen, setChatListOpen] = useState(false)
  // draf disimpan per acara supaya tidak terbawa ke obrolan lain
  const [drafts, setDrafts] = useState({})
  const [detailEventId, setDetailEventId] = useState(null)
  // acara dari link, belum masuk daftar sampai disimpan atau diikuti
  const [linkEvent, setLinkEvent] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState(() => readProfile(defaultProfile) || defaultProfile)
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
  const joinedEvents = events.filter((event) => goingIds.has(event.id))
  const unreadCount = joinedEvents.filter(isUnread).length
  const reminders = findReminders(joinedEvents, getStart, dismissed)
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine)
  const [toast, setToast] = useState('')
  // ikuti perubahan dari tab lain, supaya tab ini tidak menimpanya dengan data lama
  useEffect(() => {
    const reload = {
      'local-loop-events': () => setLocalEvents(loadEvents()),
      'local-loop-saved': () => setSavedIds(readIds('local-loop-saved')),
      'local-loop-going': () => setLocalGoing(readIds('local-loop-going')),
      'local-loop-seen': () => setSeen(readSeen()),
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
  const signInRef = useRef(null)
  signInRef.current = signIn
  const reportingRef = useRef(null)
  reportingRef.current = reporting
  const deletingRef = useRef(false)
  deletingRef.current = deleting

  const persist = (key, value) => {
    if (store(key, value)) return
    track('storage_full', { key })
    showToast(t('Storage is full. The latest change was not saved.'))
  }
  useEffect(() => persist('local-loop-events', localEvents), [localEvents])
  useEffect(() => persist('local-loop-saved', [...savedIds]), [savedIds])
  useEffect(() => persist('local-loop-going', [...localGoing]), [localGoing])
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
        if (signInRef.current) { setSignIn(null); return }
        if (reportingRef.current) { setReporting(null); return }
        if (deletingRef.current) { setDeleting(false); return }
        setPlaceOpen(false)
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

  const showToast = (message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2200)
  }

  // Jumlah peserta = angka awal + kamu (kalau ikut)
  const countAttendees = (event) => event.attendees + (goingIds.has(event.id) ? 1 : 0)
  const visibleEvents = events.filter((event) => {
    if (isPast(event)) return false
    if (place && view !== 'saved' && getKm(event, origin) > NEAR_KM) return false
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
    if (sortBy === 'near' && place) return (getKm(a, origin) - getKm(b, origin)) || 0
    return getStart(a) - getStart(b)
  })

  // acara bawaan selalu berulang, jadi riwayat hanya berisi acara buatan pengguna
  const history = events.filter((event) => !isStarter(event.id) && isPast(event)).sort((a, b) => getStart(b) - getStart(a))

  const hasSaved = events.some((event) => savedIds.has(event.id) && !isPast(event))

  // obrolan di server hanya untuk peserta yang sudah masuk
  const activeChatEvent = events.find((event) => event.id === chatEventId && (!event.remote || (event.joinedByMe && server.session)))

  const keepLinkEvent = (event) => {
    setLocalEvents((current) => (current.some((item) => item.id === event.id) ? current : [event, ...current]))
  }
  const serverProblem = (error) => showToast(error.status === 0 ? t('Ramein’s server can’t be reached. Check your connection.')
    : error.status === 404 ? t('This event is no longer available.') : serverMessage(error, lang) || t('Something went wrong. Try again.'))
  // satu permintaan ke server dalam satu waktu, supaya ketukan ganda tidak terkirim dua kali
  const withServer = async (work, id) => {
    if (working.current) return false
    working.current = true
    try {
      await work()
      return true
    } catch (error) {
      if (error.status === 404 && id) forget(id)
      if (error.status === 401) setSignIn({ reason: t('Your session ended. Please sign in again.') })
      else serverProblem(error)
      return false
    } finally {
      working.current = false
    }
  }
  const openRemote = async (id) => {
    track('link_opened', { remote: true })
    try {
      const event = await server.find(id)
      closePanels()
      setLinkEvent(event)
      setDetailEventId(id)
    } catch (error) { serverProblem(error) }
  }
  const openLink = (shared) => {
    if (shared === undefined) return false
    if (shared === null) {
      showToast(t('This event link is incomplete. Ask for the link again.'))
      return true
    }
    if (shared.remote) { openRemote(shared.id); return true }
    const known = events.find((event) => event.id === shared.id)
    const incoming = { ...shared, image: categoryImage(shared.category) }
    if (!known) setLinkEvent(incoming)
    // penyelenggara mengubah acaranya lalu membagikan link baru
    else if (known.from && shared.rev > known.rev) {
      setLocalEvents((current) => current.map((event) => (event.id === shared.id ? incoming : event)))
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

  // acara yang sudah dihapus pembuatnya ikut hilang dari HP ini
  const forget = (id) => {
    server.drop(id)
    setLinkEvent((current) => (current?.id === id ? null : current))
    setDetailEventId(null)
    setChatEventId(null)
  }
  const openedRemote = detailEventId < 0 ? detailEventId : chatEventId < 0 ? chatEventId : null
  const checkEvent = server.check
  useEffect(() => {
    if (openedRemote === null) return
    checkEvent(openedRemote).then((exists) => {
      if (exists) return
      setLinkEvent((current) => (current?.id === openedRemote ? null : current))
      showToast(t('This event is no longer available.'))
    })
  }, [openedRemote, checkEvent])
  const joinRemote = (event) => withServer(async () => {
    const updated = await server.join(event.id)
    track('event_joined', { category: event.category, remote: true })
    setDetailEventId(event.id)
    showToast(t('You’re in! {name} can see that you joined.', { name: updated.from || t('The host') }))
  }, event.id)
  const askReport = (event) => {
    if (server.session) setReporting(event)
    else setSignIn({ reason: t('Sign in to report this event.'), then: () => setReporting(event) })
  }
  const sendReport = (report) => withServer(async () => {
    const event = reporting
    await server.report(event.id, report)
    track('event_reported', { reason: report.reason })
    setReporting(null)
    // yang melapor tidak perlu melihat acaranya lagi, kecuali kalau dia pesertanya
    if (!goingIds.has(event.id)) forget(event.id)
    showToast(t('Thank you. Your report was sent.'))
  }, reporting?.id)
  const toggleGoing = (event) => {
    const isGoing = goingIds.has(event.id)
    // diperiksa sebelum meminta masuk, supaya orang tidak mendaftar sia-sia
    if (!isGoing && isPast(event)) {
      showToast(t('This event has ended'))
      return
    }
    if (!isGoing && event.capacity && event.attendees >= event.capacity) {
      showToast(t('This event is full'))
      return
    }
    if (event.remote && !isGoing && !server.session) {
      setSignIn({ reason: t('Sign in to join {title}.', { title: event.title }), then: () => joinRemote(event) })
      return
    }
    if (isGoing && !window.confirm(t('Leave {title}?', { title: event.title }))) return


    if (event.remote) {
      if (!isGoing) joinRemote(event)
      else withServer(async () => { await server.leave(event.id); setDetailEventId(null); showToast(t('You left this event')) }, event.id)
      return
    }

    const next = new Set(localGoing)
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
    setLocalGoing(next)
  }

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

  const markSeen = useCallback((id, message) => setSeen((current) => {
    if ((current[id] || 0) >= message) return current
    const next = { ...current, [id]: message }
    store('local-loop-seen', next)
    return next
  }), [])
  const openChat = (id) => { setLastChatEventId(id); setChatEventId(id) }
  const keepUnsent = (id, text) => {
    setDrafts((current) => ({ ...current, [id]: [text, current[id]].filter(Boolean).join('\n').slice(0, 1000) }))
    showToast(t('A message was not sent. It is back in the message box.'))
  }
  const sendMessage = (message) => {
    setChatMessages((current) => ({ ...current, [chatEventId]: [...(current[chatEventId] || []), message] }))
  }

  const editingEvent = events.find((event) => event.id === editingId)
  // acara baru terbit di server kalau sudah masuk; acara lama tetap di tempat asalnya
  const online = editingEvent ? Boolean(editingEvent.remote) : Boolean(server.session)

  const closePanels = () => {
    setMapOpen(false)
    setProfileOpen(false)
    setChatListOpen(false)
    setChatEventId(null)
    setDetailEventId(null)
  }
  // Tombol Kembali di HP menutup panel yang terbuka, bukan langsung keluar dari aplikasi
  const layerOpen = signIn !== null || deleting || placeOpen || reporting !== null || sheetOpen || profileOpen || chatListOpen || chatEventId !== null || detailEventId !== null || (mapOpen && !wideScreen) || view === 'saved'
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
    if (signIn) setSignIn(null)
    else if (deleting) setDeleting(false)
    else if (reporting) setReporting(null)
    else if (placeOpen) setPlaceOpen(false)
    else if (sheetOpen) askCloseSheet()
    // obrolan yang dibuka dari detail kembali ke detailnya, sama seperti panah di obrolan
    else if (chatEventId !== null && detailEventId !== null) setChatEventId(null)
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

  const finishWelcome = (next) => {
    if (!store('local-loop-profile', next)) showToast(t('Storage is full. The photo could not be saved.'))
    setProfile(next)
    setWelcome(false)
  }
  const saveProfile = async (next) => {
    // nama di akun ikut berubah, karena itu yang dilihat orang lain
    if (server.session && next.name !== server.session.user.name && !await withServer(() => server.rename(next.name))) return false
    const saved = store('local-loop-profile', next)
    if (saved) setProfile(next)
    showToast(t(saved ? 'Profile updated' : 'Storage is full. The photo could not be saved.'))
    return saved
  }

  const openCreate = () => { setEditingId(null); setSheetOpen(true) }
  const closeSheet = () => { setSheetOpen(false); setEditingId(null) }
  // tanya dulu kalau ada isian yang belum disimpan
  const formChanged = useRef(false)
  const askCloseSheet = () => {
    if (!formChanged.current || window.confirm(t('Discard what you filled in?'))) closeSheet()
  }
  const openEdit = (id) => { setEditingId(id); setDetailEventId(null); setSheetOpen(true) }

  const deleteEvent = (target) => {
    if (!window.confirm(t('Delete {title}? This cannot be undone.', { title: target.title }))) return
    if (target.remote) {
      withServer(async () => { await server.remove(target.id); setDetailEventId(null); showToast(t('Event deleted')) }, target.id)
      return
    }
    const without = (ids) => new Set([...ids].filter((id) => id !== target.id))
    setLocalEvents((current) => current.filter((event) => event.id !== target.id))
    setSavedIds(without)
    setLocalGoing(without)
    setChatMessages((current) => Object.fromEntries(Object.entries(current).filter(([id]) => Number(id) !== target.id)))
    if (lastChatEventId === target.id) setLastChatEventId(null)
    setChatEventId(null)
    setDetailEventId(null)
    showToast(t('Event deleted'))
  }

  const choosePlace = (next) => {
    setPlace(next)
    store('local-loop-place', next)
    setSortBy(next ? 'near' : 'soon')
    setPlaceOpen(false)
  }
  // posisi diperbarui diam-diam saat Ramein dibuka, hanya kalau izinnya memang sudah ada
  useEffect(() => {
    if (!place?.near) return
    navigator.permissions?.query({ name: 'geolocation' }).then(async ({ state }) => {
      if (state !== 'granted') return
      const coords = await findMe()
      setPlace((current) => (current?.near ? { near: true, coords } : current))
      store('local-loop-place', { near: true, coords })
    }).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const showNewEvent = (values) => {
    setSheetOpen(false)
    // bersihkan filter supaya acara baru pasti terlihat
    setFilter('All')
    setSearch('')
    if (place && !(getKm(values, origin) <= NEAR_KM)) choosePlace(null)
    goTo('discover')
    track('event_created', { category: values.category, hasCoordinates: Boolean(values.lat && values.lng), hasPhoto: values.image.startsWith('data:'), remote: online })
  }
  // true kalau tersimpan; kalau tidak, formulirnya tetap terbuka
  const saveEvent = async (values) => {
    if (editingId !== null && !editingEvent) { closeSheet(); showToast(t('This event is no longer available.')); return false }
    if (online) {
      return withServer(async () => {
        if (editingEvent) {
          await server.update(editingEvent.id, values)
          closeSheet()
          showToast(t('Event updated'))
          return
        }
        await server.create(values)
        showNewEvent(values)
        showToast(t('Published! Everyone on Ramein can see it.'))
      })
    }
    if (editingEvent) {
      setLocalEvents((current) => current.map((item) => (item.id === editingEvent.id ? { ...item, ...values, rev: Date.now() } : item)))
      closeSheet()
      showToast(t('Event updated'))
      return true
    }

    const id = Date.now()
    setLocalGoing((current) => new Set(current).add(id))
    setLocalEvents((current) => [{ id, attendees: 0, ...values }, ...current])
    showNewEvent(values)
    showToast(t('Saved on this phone'))
    return true
  }

  const finishSignIn = async (mode, data) => {
    const { linked, user } = await server.signIn(mode, data)
    track('signed_in', { mode })
    const { then } = signIn
    setSignIn(null)
    if (user.name !== profile.name) setProfile((current) => { const next = { ...current, name: user.name }; store('local-loop-profile', next); return next })
    showToast(t(linked ? 'Your account now uses Google. The old password no longer works.' : 'You’re signed in'))
    then?.()
  }
  const signOut = async (everywhere) => {
    if (!window.confirm(t(everywhere ? 'Sign out on every phone that uses this account?' : 'Sign out of this account on this phone?'))) return
    const done = await server.signOut(everywhere)
    showToast(t(done ? 'You’re signed out' : 'Ramein’s server can’t be reached. Check your connection.'))
  }

  const deleteAccount = () => withServer(async () => {
    await server.deleteAccount()
    setDeleting(false)
    setSeen({})
    track('account_deleted', {})
    showToast(t('Your account and everything in it were deleted.'))
  })

  // acara dari link belum tentu ada di daftar
  const knownDetail = events.find((event) => event.id === detailEventId)
  const detailEvent = knownDetail || (linkEvent && linkEvent.id === detailEventId ? linkEvent : null)

  return (
    <div className="app-shell">
      <header className="topbar" inert={sheetOpen || placeOpen || reporting !== null || deleting || signIn !== null}>
        <button className="brand" type="button" onClick={() => goTo('discover')}><span className="brand-mark"><Radar /></span><span>Ramein</span></button>
        <nav className="main-nav" aria-label={t('Primary navigation')}>
          <button className={`nav-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => setView('discover')}><Compass /><span>{t('Discover')}</span></button>
          <button className={`nav-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => setView('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        </nav>
        <LanguageToggle lang={lang} setLang={setLang} />
        <button className="profile-button" type="button" aria-label={t('Open profile')} onClick={() => setProfileOpen((open) => !open)}><img src={profile.photo} alt="Profile" /></button>
      </header>

      <main inert={sheetOpen || placeOpen || reporting !== null || deleting || signIn !== null}>
        {isOffline && <div className="offline-banner" role="status"><WifiOff /> {t('You’re offline. Data is saved on this device; location suggestions are limited.')}</div>}
        {!isOffline && server.unreachable && <div className="offline-banner" role="status"><WifiOff /> {t('Events from others could not be refreshed. Ramein will try again.')}</div>}
        {reminders.length > 0 && (
          <EventReminder reminder={reminders[0]} others={reminders.length - 1} time={getTimeLabel(reminders[0].event)}
            onOpen={() => { track('reminder_opened', { started: reminders[0].started }); setDetailEventId(reminders[0].event.id) }}
            onDismiss={() => setDismissed((current) => [...current, reminderKey(reminders[0].event, reminders[0].start)].slice(-50))} />
        )}
        <div className="main-map-background" aria-hidden="true" />
        <div className="main-map-wash" aria-hidden="true" />
        <section className="discovery-header">
          <div><p className="eyebrow">{t(view === 'saved' ? 'Your collection' : 'Events near you? Ramein!')}</p>{view === 'saved' ? <h1 className="saved-heading">{t('Saved events')}</h1> : <button className="location-button" type="button" aria-label={`${t('Choose location')}: ${placeName}`} onClick={() => setPlaceOpen(true)}><span>{placeName}</span><ChevronDown /></button>}</div>
          <button className="primary-button" type="button" aria-label={t('Create event')} onClick={openCreate}><Plus /><span>{t('Create event')}</span></button>
        </section>

        <label className="search-box">
          <Search />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('Search events or places')} aria-label={t('Search events')} />
        </label>

        <section className="filter-row" aria-label={t('Event filters')}>
          {['All', 'Today', ...categories].map((item) => (
            <button key={item} className={`filter-chip ${filter === item ? 'active' : ''}`} type="button" onClick={() => setFilter(item)}>{t(item)}</button>
          ))}
          <label className={`filter-chip filter-more ${sortBy !== 'soon' ? 'active' : ''}`}><SlidersHorizontal /><select aria-label={t('Sort by')} value={sortBy} onChange={(event) => { if (event.target.value === 'near' && !place) setPlaceOpen(true); else setSortBy(event.target.value) }}><option value="soon">{t('Starting soonest')}</option><option value="near">{t('Nearest')}</option><option value="popular">{t('Most popular')}</option></select></label>
        </section>

        <section className="content-grid">
          <div className="feed">
            {visibleEvents.length ? visibleEvents.map((event, index) => (
              <EventCard key={event.id} event={event} index={index} count={countAttendees(event)} origin={origin}
                saved={savedIds.has(event.id)} going={goingIds.has(event.id)} unread={isUnread(event)}
                onOpen={() => setDetailEventId(event.id)} onSave={() => toggleSaved(event.id)}
                onChat={() => (chatEventId === event.id ? setChatEventId(null) : openChat(event.id))} onJoin={() => toggleGoing(event)} />
            )) : <div className="empty-state"><h2>{t(view !== 'saved' ? 'No events here yet' : hasSaved ? 'No saved events match' : 'No saved events yet')}</h2><p>{view !== 'saved' && place && filter === 'All' && !search.trim() ? t('Nothing within {km} km yet. Be the first to create one!', { km: NEAR_KM }) : view === 'saved' && !hasSaved ? t('Save an event to keep it here for later.') : search.trim() ? t('Nothing matches "{q}". Try another word or filter.', { q: search.trim() }) : t('Try another filter.')}</p>{view !== 'saved' && place && <button className="empty-all" type="button" onClick={() => choosePlace(null)}>{t('Show all areas')}</button>}</div>}
          </div>

          <aside className={`map-panel ${mapOpen ? 'open' : ''}`} aria-label={t('Map view')}>
            <div className="map-toolbar"><span><Map /> {t('Map view')}</span></div>
            <div className="map-canvas">
              {(wideScreen || mapOpen) && (
                <ErrorBoundary area="map" message={t('The map could not be loaded. Check your connection.')}>
                <Suspense fallback={<p className="map-loading">{t('Loading map…')}</p>}>
                  <EventMap place={place} events={visibleEvents.map((e) => ({ ...e, count: countAttendees(e) }))} onSelect={setDetailEventId} />
                </Suspense>
                </ErrorBoundary>
              )}
            </div>
          </aside>
          <button className="map-toggle" type="button" onClick={() => setMapOpen((open) => !open)}><Map /> {t(mapOpen ? 'List' : 'Map')}</button>
        </section>
      </main>

      <nav className="bottom-nav" inert={sheetOpen || placeOpen || reporting !== null || deleting || signIn !== null} aria-label={t('Mobile navigation')}>
        <button className={`bottom-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => goTo('discover')}><Compass /><span>{t('Explore')}</span></button>
        <button className={`bottom-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => goTo('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        <button className="bottom-create" type="button" aria-label={t('Create event')} onClick={openCreate}><Plus /></button>
        <button className="bottom-tab chat-bottom-tab" type="button" onClick={() => {
          if (chatEventId !== null || chatListOpen) { closePanels(); return }
          closePanels()
          if (joinedEvents.length === 0) showToast(t('Join an event to open its group chat'))
          else if (joinedEvents.length === 1) setChatEventId(joinedEvents[0].id)
          else setChatListOpen(true)
        }}><MessageCircle />{unreadCount > 0 && <b className="unread-dot" aria-label={t('{n} chats with new messages', { n: unreadCount })}>{unreadCount}</b>}<span>{t('Chats')}</span></button>
        <button className="bottom-tab" type="button" onClick={() => { const open = !profileOpen; closePanels(); setProfileOpen(open) }}><UserRound /><span>{t('Profile')}</span></button>
      </nav>

      {chatListOpen && (
        <ChatList events={[...joinedEvents].sort((a, b) => isUnread(b) - isUnread(a))} isUnread={isUnread} chats={chatMessages} countAttendees={countAttendees}
          onOpen={(id) => { setChatListOpen(false); openChat(id) }} onClose={() => setChatListOpen(false)} />
      )}

      {sheetOpen && (
        <EventForm key={editingId ?? 'new'} event={editingEvent} online={online} formChanged={formChanged} onClose={askCloseSheet} onSave={saveEvent} onNotice={showToast}
          onSignIn={() => setSignIn({ reason: t('Sign in so others can see your event.') })} />
      )}

      {profileOpen && (
        <>
          <button className="profile-backdrop" type="button" aria-label={t('Close profile')} onClick={() => setProfileOpen(false)} />
          <ProfilePanel onDeleteAccount={() => setDeleting(true)} account={server.session?.user} onSignIn={() => setSignIn({})} onSignOut={signOut} profile={profile} history={history} joinedCount={goingIds.size} savedCount={events.filter((event) => savedIds.has(event.id)).length} eventCount={events.filter((event) => (event.remote ? event.mine : isHost(event))).length}
            onSave={saveProfile} onOpenEvent={(id) => { setProfileOpen(false); setDetailEventId(id) }} onClose={() => setProfileOpen(false)} />
        </>
      )}

      {detailEvent && (
        <EventDetail event={detailEvent} known={Boolean(knownDetail)} count={countAttendees(detailEvent)} going={goingIds.has(detailEvent.id)}
          place={place} profile={profile} call={server.session ? server.call : null} onClose={() => setDetailEventId(null)}
          onChat={() => (goingIds.has(detailEvent.id) ? openChat(detailEvent.id) : showToast(t('Join this event to open the group chat')))}
          onJoin={() => toggleGoing(detailEvent)} onSave={() => { if (!detailEvent.remote) keepLinkEvent(detailEvent); toggleSaved(detailEvent.id) }}
          onEdit={() => openEdit(detailEvent.id)} onDelete={() => deleteEvent(detailEvent)}
          onShare={() => shareEvent(detailEvent)} onReport={() => askReport(detailEvent)} />
      )}

      {(chatEventId !== null || chatListOpen || detailEventId !== null) && (
        <button className="profile-backdrop" type="button" tabIndex={-1} aria-label={t('Close')} onClick={closePanels} />
      )}

      {activeChatEvent?.remote && (
        <LiveChat key={chatEventId} event={activeChatEvent} session={server.session} call={server.call} count={countAttendees(activeChatEvent)}
          draft={drafts[chatEventId] || ''} onDraft={(text) => setDrafts((current) => ({ ...current, [activeChatEvent.id]: text }))}
          onSeen={markSeen} onUnsent={(text) => keepUnsent(activeChatEvent.id, text)}
          onClose={() => setChatEventId(null)} onOpenDetail={() => { setDetailEventId(chatEventId); setChatEventId(null) }} />
      )}
      {activeChatEvent && !activeChatEvent.remote && (
        <ChatPanel key={chatEventId} event={activeChatEvent} messages={getMessages(chatMessages, chatEventId)} count={countAttendees(activeChatEvent)}
          draft={drafts[chatEventId] || ''} vote={planVotes[chatEventId]}
          onDraft={(text) => setDrafts((current) => ({ ...current, [chatEventId]: text }))} onSend={sendMessage}
          onVote={(option) => setPlanVotes((current) => ({ ...current, [chatEventId]: option }))}
          onClose={() => setChatEventId(null)} onOpenDetail={() => { setDetailEventId(chatEventId); setChatEventId(null) }} onNotice={showToast} />
      )}

      {deleting && server.session && <DeleteAccountDialog name={server.session.user.name} ownEvents={server.events.filter((event) => event.mine).length} onDelete={deleteAccount} onClose={() => setDeleting(false)} />}
      {reporting && <ReportSheet event={reporting} onSubmit={sendReport} onClose={() => setReporting(null)} />}
      {placeOpen && <PlaceSheet place={place} onChoose={choosePlace} onClose={() => setPlaceOpen(false)} />}
      {signIn && <AccountSheet reason={signIn.reason} lang={lang} name={profile.name === defaultProfile.name ? '' : profile.name} onSubmit={finishSignIn} onClose={() => setSignIn(null)} />}
      {toast && <div className="toast show" role="status">{toast}</div>}
      {welcome && <Welcome invite={linkEvent} lang={lang} setLang={setLang} onDone={finishWelcome} />}
    </div>
  )
}

export default App