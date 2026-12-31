import { BellRing, X } from 'lucide-react'
import { t } from './i18n.js'

function EventReminder({ reminder, others, time, onOpen, onDismiss }) {
  const { event, start, started } = reminder
  const minutes = Math.max(1, Math.ceil((start - Date.now()) / 60000))
  const hours = Math.floor(minutes / 60)
  const left = [hours && t('{n} h', { n: hours }), minutes % 60 && t('{n} min', { n: minutes % 60 })].filter(Boolean).join(' ')
  return (
    <section className="event-reminder" aria-label={t('Event reminder')}>
      <button className="reminder-open" type="button" onClick={onOpen}>
        <BellRing />
        <span>
          <strong>{started ? t('Your event is on now') : t('Your event starts in {left}', { left })}</strong>
          <span className="reminder-title">{event.title}</span>
          <small>{time} · {event.location}</small>
          {others > 0 && <small>{t('and {n} more', { n: others })}</small>}
        </span>
      </button>
      <button className="reminder-close" type="button" onClick={onDismiss} aria-label={t('Close reminder')}><X /></button>
    </section>
  )
}

export default EventReminder
