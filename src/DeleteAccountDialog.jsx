import { useEffect, useRef, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { t } from './i18n.js'

// Kata konfirmasi harus diketik, supaya akun tidak terhapus karena salah pencet
function DeleteAccountDialog({ name, ownEvents, onDelete, onClose }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const word = t('DELETE')
  const ready = typed.trim().toUpperCase() === word
  useEffect(() => {
    const opener = document.activeElement
    box.current.focus()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ''; opener?.focus?.() }
  }, [])
  const submit = async (submitted) => {
    submitted.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    if (!await onDelete()) setBusy(false)
  }
  return (
    <div className="sheet-backdrop open dialog-backdrop" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <form className="event-sheet delete-account" ref={box} tabIndex={-1} onSubmit={submit} role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-text">
        <span className="delete-icon"><TriangleAlert /></span>
        <h2 id="delete-title">{t('Delete your account for good?')}</h2>
        <div id="delete-text">
          <p>{t('The account {name} and everything in it will be deleted:', { name })}</p>
          <ul>
            {ownEvents > 0 && <li>{t('{n} events you host and their chats, for everyone who joined', { n: ownEvents })}</li>}
            <li>{t('your place in every event you joined')}</li>
            <li>{t('all the messages you sent')}</li>
          </ul>
          <p><strong>{t('This cannot be undone.')}</strong></p>
        </div>
        <label><span>{t('Type {word} to confirm', { word })}</span><input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" /></label>
        <div className="delete-buttons"><button type="button" onClick={onClose}>{t('Cancel')}</button><button type="submit" className="danger" disabled={!ready || busy}>{t(busy ? 'One moment…' : 'Yes, delete')}</button></div>
      </form>
    </div>
  )
}

export default DeleteAccountDialog
