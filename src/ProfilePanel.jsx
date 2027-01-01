import { useState } from 'react'
import { ChevronRight, LogIn, LogOut, Pencil, X } from 'lucide-react'
import { cardImage, getStart } from './events.js'
import { locale, t } from './i18n.js'
import InstallApp from './InstallApp.jsx'
import PhotoInput from './PhotoInput.jsx'
import { defaultProfile } from './storage.js'

// Kata konfirmasi harus diketik, supaya tidak terhapus karena salah pencet
function DeleteAccount({ ownEvents, onDelete }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const word = t('DELETE')
  const ready = typed.trim().toUpperCase() === word
  const submit = async (submitted) => {
    submitted.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    if (!await onDelete()) setBusy(false)
  }
  if (!open) return <button type="button" className="delete-account-open" onClick={() => setOpen(true)}>{t('Delete account')}</button>
  return (
    <form className="delete-account" onSubmit={submit}>
      <strong>{t('Delete your account for good?')}</strong>
      <p>{ownEvents > 0 ? t('{n} events you host and their chats will disappear for everyone who joined.', { n: ownEvents }) : t('You don’t host any events.')} {t('You will also leave every event, and all your messages will be deleted. This cannot be undone.')}</p>
      <label><span>{t('Type {word} to confirm', { word })}</span><input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" /></label>
      <div><button type="button" className="quiet" onClick={() => { setOpen(false); setTyped('') }}>{t('Cancel')}</button><button type="submit" className="danger" disabled={!ready || busy}>{t(busy ? 'One moment…' : 'Delete account')}</button></div>
    </form>
  )
}

// onSave mengembalikan false kalau profil gagal disimpan, supaya isian tidak hilang
function ProfilePanel({ onDeleteAccount, ownEvents, account, onSignIn, onSignOut, profile, history, joinedCount, savedCount, eventCount, onSave, onOpenEvent, onClose }) {
  const [editing, setEditing] = useState(false)
  const submit = async (submitted) => {
    submitted.preventDefault()
    const data = new FormData(submitted.currentTarget)
    const next = {
      name: data.get('name').trim() || defaultProfile.name,
      username: data.get('username').trim().replace(/^@+/, '') || defaultProfile.username,
      photo: data.get('photo') || defaultProfile.photo,
    }
    if (await onSave(next)) setEditing(false)
  }

  return (
    <aside className="profile-panel" aria-label={t('Profile settings')}>
      <div className="profile-header"><div><span className="profile-kicker">{t('Account')}</span><h2>{t('Your profile')}</h2></div><button type="button" onClick={onClose} aria-label={t('Close profile')}><X /></button></div>
      <div className="profile-user"><img src={profile.photo} alt="Profile" /><div><strong>{profile.name}</strong><span>@{profile.username}</span></div><button type="button" className="profile-edit" onClick={() => setEditing((current) => !current)}><Pencil /> {t('Edit')}</button></div>
      {editing && (
        <form className="profile-form" onSubmit={submit}>
          <label><span>{t('Name')}</span><input name="name" defaultValue={profile.name} maxLength={40} required /></label>
          <label><span>{t('Username')}</span><input name="username" defaultValue={profile.username} maxLength={24} required /></label>
          <PhotoInput defaultValue={profile.photo !== defaultProfile.photo && profile.photo.startsWith('data:') ? profile.photo : ''} hint={t('If empty, the default photo is used.')} />
          <button type="submit">{t('Save profile')}</button>
        </form>
      )}
      <div className="profile-stats"><div><strong>{joinedCount}</strong><span>{t('Joined')}</span></div><div><strong>{savedCount}</strong><span>{t('Saved')}</span></div><div><strong>{eventCount}</strong><span>{t('Your events')}</span></div></div>
      <section className="account-box">
        {account ? (
          <>
            <p>{t('Signed in as {name}', { name: account.name })}</p>
            <div><button type="button" onClick={() => onSignOut(false)}><LogOut /> {t('Sign out')}</button><button type="button" className="quiet" onClick={() => onSignOut(true)}>{t('Sign out on all phones')}</button></div>
            <DeleteAccount ownEvents={ownEvents} onDelete={onDeleteAccount} />
          </>
        ) : (
          <>
            <p>{t('Sign in to share events with others and join theirs.')}</p>
            <div><button type="button" onClick={onSignIn}><LogIn /> {t('Create account or sign in')}</button></div>
          </>
        )}
      </section>
      <InstallApp />
      <section className="history" aria-labelledby="history-title">
        <h3 id="history-title">{t('Finished events')}</h3>
        {history.length ? <ul>{history.map((event) => (
          <li key={event.id}><button type="button" onClick={() => onOpenEvent(event.id)}>
            <img src={cardImage(event.image).src} alt="" loading="lazy" />
            <span><strong>{event.title}</strong><small>{getStart(event).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} · {event.location}</small></span>
            <ChevronRight />
          </button></li>
        ))}</ul> : <p>{t('Events you create will move here once they end.')}</p>}
      </section>
    </aside>
  )
}

export default ProfilePanel
