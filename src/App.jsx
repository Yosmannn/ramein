import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Bookmark, ChevronDown, Compass, Map, MessageCircle, Plus, Radar, Search, SlidersHorizontal, UserRound, WifiOff } from 'lucide-react'
import ChatList from './ChatList.jsx'
import ChatPanel from './ChatPanel.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import EventCard from './EventCard.jsx'
import EventDetail from './EventDetail.jsx'
import EventForm from './EventForm.jsx'
import EventReminder from './EventReminder.jsx'
import { areas, categories, categoryImage, cityCenter, getKm, getStart, getTimeLabel, isPast, isStarter, loadEvents } from './events.js'
import { setLanguage, t } from './i18n.js'
import LanguageToggle from './LanguageToggle.jsx'
import { getMessages } from './messages.js'
import { track } from './monitoring.js'
import { expandShortForms } from './places.js'
import ProfilePanel from './ProfilePanel.jsx'
import { findReminders, reminderKey } from './reminder.js'
import { eventUrl, takeSharedEvent } from './share.js'
import { defaultProfile, readChats, readDismissed, readIds, readLanguage, readLastChat, readProfile, readVotes, store } from './storage.js'
import Welcome from './Welcome.jsx'
import '../styles.css'

const EventMap = lazy(() => import('./EventMap.jsx'))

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
  const reminders = findReminders(joinedEvents, getStart, dismissed)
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

  const showToast = (message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2200)
  }

  // Jumlah peserta = angka awal + kamu (kalau ikut)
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

  const openChat = (id) => { setLastChatEventId(id); setChatEventId(id) }
  const sendMessage = (message) => {
    setChatMessages((current) => ({ ...current, [chatEventId]: [...(current[chatEventId] || []), message] }))
  }

  const editingEvent = events.find((event) => event.id === editingId)

  const closePanels = () => {
    setMapOpen(false)
    setProfileOpen(false)
    setChatListOpen(false)
    setChatEventId(null)
    setDetailEventId(null)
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

  const finishWelcome = (next) => {
    if (!store('local-loop-profile', next)) showToast(t('Storage is full. The photo could not be saved.'))
    setProfile(next)
    setWelcome(false)
  }
  const saveProfile = (next) => {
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

  const saveEvent = (values) => {
    if (editingEvent) {
      setEvents((current) => current.map((item) => (item.id === editingEvent.id ? { ...item, ...values, rev: Date.now() } : item)))
      closeSheet()
      showToast(t('Event updated'))
      return
    }

    const id = Date.now()
    setGoingIds((current) => new Set(current).add(id))
    setEvents((current) => [{ id, attendees: 0, ...values }, ...current])
    setSheetOpen(false)
    // bersihkan filter supaya acara baru pasti terlihat
    setFilter('All')
    setSearch('')
    setArea('')
    goTo('discover')
    track('event_created', { category: values.category, hasCoordinates: Boolean(values.lat && values.lng), hasPhoto: values.image.startsWith('data:') })
    showToast(t('Your event is live'))
  }

  // acara dari link belum tentu ada di daftar
  const knownDetail = events.find((event) => event.id === detailEventId)
  const detailEvent = knownDetail || (linkEvent && linkEvent.id === detailEventId ? linkEvent : null)

  return (
    <div className="app-shell">
      <header className="topbar" inert={sheetOpen}>
        <button className="brand" type="button" onClick={() => goTo('discover')}><span className="brand-mark"><Radar /></span><span>Ramein</span></button>
        <nav className="main-nav" aria-label={t('Primary navigation')}>
          <button className={`nav-tab ${view === 'discover' ? 'active' : ''}`} type="button" onClick={() => setView('discover')}><Compass /><span>{t('Discover')}</span></button>
          <button className={`nav-tab ${view === 'saved' ? 'active' : ''}`} type="button" onClick={() => setView('saved')}><Bookmark /><span>{t('Saved')}</span></button>
        </nav>
        <LanguageToggle lang={lang} setLang={setLang} />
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
          {['All', 'Today', ...categories].map((item) => (
            <button key={item} className={`filter-chip ${filter === item ? 'active' : ''}`} type="button" onClick={() => setFilter(item)}>{t(item)}</button>
          ))}
          <label className={`filter-chip filter-more ${sortBy !== 'soon' ? 'active' : ''}`}><SlidersHorizontal /><select aria-label={t('Sort by')} value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="soon">{t('Starting soonest')}</option><option value="near">{t('Nearest')}</option><option value="popular">{t('Most popular')}</option></select></label>
        </section>

        <section className="content-grid">
          <div className="feed">
            {visibleEvents.length ? visibleEvents.map((event, index) => (
              <EventCard key={event.id} event={event} index={index} count={countAttendees(event)} origin={origin}
                saved={savedIds.has(event.id)} going={goingIds.has(event.id)}
                onOpen={() => setDetailEventId(event.id)} onSave={() => toggleSaved(event.id)}
                onChat={() => (chatEventId === event.id ? setChatEventId(null) : openChat(event.id))} onJoin={() => toggleGoing(event)} />
            )) : <div className="empty-state"><h2>{t(view !== 'saved' ? 'No events here yet' : hasSaved ? 'No saved events match' : 'No saved events yet')}</h2><p>{view === 'saved' && !hasSaved ? t('Save an event to keep it here for later.') : search.trim() ? t('Nothing matches "{q}". Try another word or filter.', { q: search.trim() }) : t('Try another filter.')}</p></div>}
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
          if (chatEventId !== null || chatListOpen) { closePanels(); return }
          closePanels()
          if (joinedEvents.length === 0) showToast(t('Join an event to open its group chat'))
          else if (joinedEvents.length === 1) setChatEventId(joinedEvents[0].id)
          else setChatListOpen(true)
        }}><MessageCircle /><span>{t('Chats')}</span></button>
        <button className="bottom-tab" type="button" onClick={() => { const open = !profileOpen; closePanels(); setProfileOpen(open) }}><UserRound /><span>{t('Profile')}</span></button>
      </nav>

      {chatListOpen && (
        <ChatList events={joinedEvents} chats={chatMessages} countAttendees={countAttendees}
          onOpen={(id) => { setChatListOpen(false); openChat(id) }} onClose={() => setChatListOpen(false)} />
      )}

      {sheetOpen && (
        <EventForm key={editingId ?? 'new'} event={editingEvent} formChanged={formChanged} onClose={askCloseSheet} onSave={saveEvent} onNotice={showToast} />
      )}

      {profileOpen && (
        <>
          <button className="profile-backdrop" type="button" aria-label={t('Close profile')} onClick={() => setProfileOpen(false)} />
          <ProfilePanel profile={profile} history={history} joinedCount={goingIds.size} savedCount={savedIds.size} eventCount={events.length}
            onSave={saveProfile} onOpenEvent={(id) => { setProfileOpen(false); setDetailEventId(id) }} onClose={() => setProfileOpen(false)} />
        </>
      )}

      {detailEvent && (
        <EventDetail event={detailEvent} known={Boolean(knownDetail)} count={countAttendees(detailEvent)} going={goingIds.has(detailEvent.id)}
          area={area} origin={origin} profile={profile} onClose={() => setDetailEventId(null)}
          onChat={() => (goingIds.has(detailEvent.id) ? openChat(detailEvent.id) : showToast(t('Join this event to open the group chat')))}
          onJoin={() => toggleGoing(detailEvent)} onSave={() => { keepLinkEvent(detailEvent); toggleSaved(detailEvent.id) }}
          onEdit={() => openEdit(detailEvent.id)} onDelete={() => deleteEvent(detailEvent)}
          onShare={() => shareEvent(detailEvent)} onReport={() => showToast(t('Report submitted'))} />
      )}

      {(chatEventId !== null || chatListOpen || detailEventId !== null) && (
        <button className="profile-backdrop" type="button" tabIndex={-1} aria-label={t('Close')} onClick={closePanels} />
      )}

      {activeChatEvent && (
        <ChatPanel key={chatEventId} event={activeChatEvent} messages={getMessages(chatMessages, chatEventId)} count={countAttendees(activeChatEvent)}
          draft={drafts[chatEventId] || ''} vote={planVotes[chatEventId]}
          onDraft={(text) => setDrafts((current) => ({ ...current, [chatEventId]: text }))} onSend={sendMessage}
          onVote={(option) => setPlanVotes((current) => ({ ...current, [chatEventId]: option }))}
          onClose={() => setChatEventId(null)} onOpenDetail={() => { setDetailEventId(chatEventId); setChatEventId(null) }} onNotice={showToast} />
      )}

      {toast && <div className="toast show" role="status">{toast}</div>}
      {welcome && <Welcome invite={linkEvent} lang={lang} setLang={setLang} onDone={finishWelcome} />}
    </div>
  )
}

export default App