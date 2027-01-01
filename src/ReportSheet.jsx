import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { t } from './i18n.js'

const reasons = { scam: 'Scam or asks for money', danger: 'Dangerous or illegal', offensive: 'Offensive or inappropriate', spam: 'Spam or fake event', other: 'Something else' }

// onSubmit mengembalikan false kalau laporannya gagal terkirim, supaya isiannya tidak hilang
function ReportSheet({ event, onSubmit, onClose }) {
  const [busy, setBusy] = useState(false)
  const sheet = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    sheet.current.focus()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ''; opener?.focus?.() }
  }, [])
  const submit = async (submitted) => {
    submitted.preventDefault()
    if (busy) return
    const data = new FormData(submitted.currentTarget)
    setBusy(true)
    if (!await onSubmit({ reason: data.get('reason'), note: data.get('note').trim() })) setBusy(false)
  }
  return (
    <div className="sheet-backdrop open" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <section className="event-sheet report-sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div className="sheet-grip" />
        <div className="sheet-header"><h2 id="report-title">{t('Report this event')}</h2><button type="button" onClick={onClose} aria-label={t('Close')}><X /></button></div>
        <p className="account-reason">{event.title}</p>
        <form onSubmit={submit}>
          <fieldset className="report-reasons">
            <legend>{t('What’s wrong?')}</legend>
            {Object.entries(reasons).map(([value, label]) => <label key={value}><input type="radio" name="reason" value={value} required /> {t(label)}</label>)}
          </fieldset>
          <label><span>{t('More detail (optional)')}</span><textarea name="note" rows="3" maxLength={500} /></label>
          <small>{t('The host won’t know who reported it. In an emergency, contact the local authorities directly.')}</small>
          <button className="submit-button" type="submit" disabled={busy}>{t(busy ? 'One moment…' : 'Send report')}</button>
        </form>
      </section>
    </div>
  )
}

export default ReportSheet
