import { Bookmark, MapPin, MessageCircle } from 'lucide-react'
import { cardImage, distanceLabel, getCountdown, getTimeLabel, isHost, isStarter } from './events.js'
import { t } from './i18n.js'

function EventCard({ event, index, count, saved, going, unread, origin, onOpen, onSave, onChat, onJoin }) {
  const countdown = getCountdown(event)
  return (
    <article className="event-card" onClick={(clickEvent) => {
      if (!clickEvent.target.closest('button')) onOpen()
    }}>
      <div className="event-image"><img {...cardImage(event.image)} alt={event.title} fetchPriority={index === 0 ? 'high' : 'auto'} loading={index < 3 ? 'eager' : 'lazy'} /><span className="category-tag" data-category={event.category}>{t(event.category)}</span></div>
      <div className="event-body">
        <div><p className="event-time">{getTimeLabel(event)}</p><div className="event-badges">{isStarter(event.id) ? <span className="badge-where">{t('Example')}</span> : isHost(event) && !event.remote && <span className="badge-where">{t('Only on this phone')}</span>}{countdown && <span className="badge-soon">{countdown}</span>}{event.capacity && count >= event.capacity ? <span className="badge-full">{t('Full')}</span> : event.capacity && count >= event.capacity * 0.8 && <span className="badge-full">{t('Almost full')}</span>}</div><h2><button className="event-title" type="button" onClick={() => onOpen()}>{event.title}</button></h2><div className="event-location"><MapPin /><span>{event.location}{distanceLabel(event, origin)}</span></div></div>
        <div className="card-actions">
          <div className="card-icon-actions">
            <button className={`icon-button ${saved ? 'saved' : ''}`} type="button" onClick={onSave} aria-label={t(saved ? 'Unsave event' : 'Save event')}><Bookmark /></button>
            {going && <button className="icon-button chat-event-button" type="button" onClick={onChat} aria-label={t('Open event chat')}><MessageCircle />{unread && <b className="unread-dot" aria-label={t('New messages')} />}</button>}
          </div>
          {isHost(event) && going ? <span className="host-label">{t('Your event')}</span> : <button className={`going-button ${going ? 'going' : ''}`} type="button" onClick={onJoin}>{going ? t('Leave') : t(event.capacity && count >= event.capacity ? 'Event full' : 'Join in!')}</button>}
        </div>
      </div>
    </article>
  )
}

export default EventCard
