import { useEffect, useState } from 'react'
import { Bookmark, CalendarDays, CalendarPlus, Flag, MapPin, MessageCircle, Pencil, Share2, Trash2, X } from 'lucide-react'
import { downloadCalendarFile, googleCalendarUrl } from './calendar.js'
import { distanceLabel, getStart, getTimeLabel, isHost, isPast, isStarter } from './events.js'
import { t } from './i18n.js'
import { track } from './monitoring.js'

const initial = (name) => [...name][0].toUpperCase()

// known: acaranya sudah ada di daftar. Acara dari link belum, sampai disimpan atau diikuti.
function EventDetail({ event, known, count, going, place, profile, call, onClose, onChat, onJoin, onSave, onEdit, onDelete, onShare, onReport }) {
  const myInitial = initial(profile.name)
  const hostInitial = event.from ? initial(event.from) : myInitial
  const ended = isPast(event)
  // nama peserta hanya ditampilkan ke sesama peserta
  const [people, setPeople] = useState([])
  const listed = event.remote && going && call
  useEffect(() => {
    if (!listed) return undefined
    let closed = false
    call('GET', `/events/${-event.id}/participants`).then((list) => { if (!closed) setPeople(list) }, () => {})
    return () => { closed = true }
  }, [listed, call, event.id, count])
  return (
    <aside className="event-detail-panel" aria-label={t('Event details')}>
      <button className="detail-close" type="button" onClick={onClose} aria-label={t('Close event details')}><X /></button>
      <img className="detail-image" src={event.image} alt={event.title} />
      <div className="detail-content">
        <span className="detail-category">{t(event.category)}</span>
        <h2>{event.title}</h2>
        <div className="detail-meta"><CalendarDays /><span>{getTimeLabel(event)}{ended && <em className="ended-label">{t('Ended')}</em>}</span></div>
        <div className="detail-meta"><MapPin /><span>{event.location}{distanceLabel(event, place?.coords)}{event.lat && place ? ` ${place.near ? t('from you') : t('from {place}', { place: place.label })}` : ''}</span></div>
        <p className="detail-description">{event.description || t('Meet neighbors for an easy group activity. Plans and updates will be shared in the event chat.')}</p>
        <div className="detail-organizer"><div className="detail-faces"><span>{isStarter(event.id) ? 'M' : hostInitial}</span></div><div><strong>{t('Hosted by {name}', { name: isStarter(event.id) ? 'Maya' : event.from || t('you') })}</strong><span>{t('Community organizer')}</span></div></div>
        <div className="detail-attendees"><strong>{count}{event.capacity ? ` / ${event.capacity}` : ''} {t('people')}</strong><div className="detail-faces">{isStarter(event.id) ? <><span>M</span><span>L</span><span>J</span></> : listed && people.length ? people.slice(0, 5).map((person) => <span key={person.id}>{initial(person.name)}</span>) : <>{event.from && <span>{hostInitial}</span>}{going && <span>{myInitial}</span>}</>}</div></div>
        {listed && people.length > 1 && <p className="detail-people">{people.map((person) => person.name).join(', ')}</p>}
        {event.hidden && <p className="detail-hidden" role="note">{t('This event is hidden from the public because several people reported it. Ramein will review it.')}</p>}
        <div className="detail-actions">
          <button className="detail-chat" type="button" onClick={onChat}><MessageCircle /> {t('Chat')}</button>
          {!ended && !(isHost(event) && going) && <button className={`detail-going ${going ? 'going' : ''}`} type="button" onClick={onJoin}>{going ? t('Leave event') : t(event.capacity && count >= event.capacity ? 'Event full' : 'Join in!')}</button>}
        </div>
        {event.from && !event.remote && !ended && <p className="link-note">{t('{name} can’t see that you joined yet. Let them know directly.', { name: event.from })}</p>}
        {!ended && (
          <details className="detail-calendar">
            <summary><CalendarPlus /> {t('Add to calendar')}</summary>
            <div>
              <a href={googleCalendarUrl(event, getStart(event))} target="_blank" rel="noreferrer" onClick={() => track('calendar_added', { type: 'google' })}>{t('Google Calendar')}</a>
              <button type="button" onClick={() => { downloadCalendarFile(event, getStart(event)); track('calendar_added', { type: 'file' }) }}>{t('iPhone or other')}</button>
            </div>
          </details>
        )}
        {!known && !ended && (
          <div className="detail-owner-actions">
            <button type="button" onClick={onSave}><Bookmark /> {t('Save event')}</button>
          </div>
        )}
        {known && !isStarter(event.id) && (!event.remote || event.mine) && (
          <div className="detail-owner-actions">
            {isHost(event) && <button type="button" onClick={onEdit}><Pencil /> {t('Edit')}</button>}
            <button type="button" className="danger" onClick={onDelete}><Trash2 /> {t('Delete')}</button>
          </div>
        )}
        <div className="detail-secondary-actions"><button type="button" onClick={onShare}><Share2 /> {t('Share')}</button>{event.remote && !isHost(event) && <button type="button" onClick={onReport}><Flag /> {t('Report')}</button>}</div>
      </div>
    </aside>
  )
}

export default EventDetail
