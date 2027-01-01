import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { categories, categoryImage, getClock } from './events.js'
import { t } from './i18n.js'
import LocationInput from './LocationInput.jsx'
import PhotoInput from './PhotoInput.jsx'

const todayValue = (addDays = 0) => new Date(Date.now() + addDays * 86400000).toLocaleDateString('en-CA')

// pesan kesalahan memakai bahasa aplikasi, bukan bahasa browser
const explainInvalid = ({ target: field }) => {
  if (field.validity.customError) return
  const messages = {
    capacity: t('Fill in a whole number from 2 to 100.'),
    date: field.validity.valueMissing ? t('Please choose a date.') : t('Choose a date from today up to one year ahead.'),
  }
  field.setCustomValidity(messages[field.name] || t('Please fill this in.'))
}

// event: acara yang sedang diubah, kosong kalau membuat baru. formChanged dibaca App sebelum menutup formulir.
// online: acaranya terbit di server. onSave boleh menunggu server; formulir tetap terbuka kalau gagal.
function EventForm({ event, online, formChanged, onClose, onSave, onNotice, onSignIn }) {
  const [busy, setBusy] = useState(false)
  const sheet = useRef(null)
  useEffect(() => {
    formChanged.current = false
    const opener = document.activeElement
    sheet.current.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      formChanged.current = false
      document.body.style.overflow = ''
      opener?.focus?.()
    }
  }, [formChanged])

  const submit = async (submitted) => {
    submitted.preventDefault()
    if (busy) return
    const form = submitted.currentTarget
    const data = new FormData(form)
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
    if (data.get('photoBusy')) return onNotice(t('The photo is still being prepared. Try again in a moment.'))
    if (!title) return reject('title', t('Please fill this in.'))
    if (!location) return reject('location', t('Please fill this in.'))
    // jam yang sudah lewat ditolak, kecuali saat mengubah acara tanpa mengganti jadwalnya
    const scheduleChanged = !event || event.date !== date || getClock(event) !== time
    if (scheduleChanged && new Date(`${date}T${time}`) < Date.now()) return reject('time', t('That time has already passed.'))
    const image = data.get('photo') || categoryImage(category)
    const lat = Number(data.get('lat')) || null
    const lng = Number(data.get('lng')) || null
    const timeLabel = new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    setBusy(true)
    const saved = await onSave({ title, category, location, capacity, description, date: date || '', clock: time, time: `Today, ${timeLabel}`, image, lat, lng })
    if (!saved) setBusy(false)
  }

  return (
    <div className="sheet-backdrop open" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <section className="event-sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-grip" /><div className="sheet-header"><h2 id="sheet-title">{t(event ? 'Edit event' : 'Create an event')}</h2><button type="button" onClick={onClose} aria-label={t('Close')}><X /></button></div>
        <form onSubmit={submit} onInvalidCapture={explainInvalid} onInput={(input) => { formChanged.current = true; [...input.currentTarget.elements].forEach((field) => field.setCustomValidity('')) }}>
          <label><span>{t('Event name')}</span><input name="title" defaultValue={event?.title} type="text" placeholder={t('e.g. Evening neighborhood walk')} maxLength={80} required /></label>
          <div className="form-row"><label><span>{t('Category')}</span><select name="category" defaultValue={event?.category}>{categories.map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label><label><span>{t('Time')}</span><input name="time" type="time" defaultValue={event ? getClock(event) : '18:30'} required /></label></div>
          <div className="form-row"><label><span>{t('Date')}</span><input name="date" type="date" onClick={(click) => click.currentTarget.showPicker?.()} onKeyDown={(press) => { if (!['Tab', 'Enter', 'Escape'].includes(press.key)) { press.preventDefault(); press.currentTarget.showPicker?.() } }} min={todayValue()} max={todayValue(365)} defaultValue={event?.date} required /></label><label><span>{t('Capacity')}</span><input name="capacity" type="number" min="2" max="100" defaultValue={event?.capacity || 12} required /></label></div>
          <LocationInput defaultValue={event?.location} defaultCoords={event?.lat ? [event.lat, event.lng] : null} />
          {online ? <small className="form-note">{t('The photo follows the category for now.')}</small> : <PhotoInput defaultValue={event?.image.startsWith('data:') ? event.image : ''} />}
          <label><span>{t('Description')}</span><textarea name="description" defaultValue={event?.description} rows="3" maxLength={1000} placeholder={t('What should people know?')} /></label>
          {online ? <p className="form-note">{t('Everyone on Ramein can see this event, so don’t write a private address.')}</p> : !event && (
            <div className="form-note"><p>{t('Without an account, this event is only saved on this phone.')}</p><button type="button" onClick={onSignIn}>{t('Sign in so others can see it')}</button></div>
          )}
          <button className="submit-button" type="submit" disabled={busy}>{t(busy ? 'One moment…' : event ? 'Save changes' : online ? 'Publish event' : 'Save on this phone')}</button>
        </form>
      </section>
    </div>
  )
}

export default EventForm
