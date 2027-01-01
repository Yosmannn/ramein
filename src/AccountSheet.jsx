import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import GoogleButton from './GoogleButton.jsx'
import { serverMessage } from './api.js'
import { t } from './i18n.js'

const explain = (error, mode, lang) => ({
  0: t('Ramein’s server can’t be reached. Check your connection.'),
  401: t(mode === 'google' ? 'Google sign-in failed. Try again.' : 'Wrong email or password.'),
  409: t(mode === 'google' ? 'This email already has a password account. Sign in with that password.' : 'This email already has an account. Sign in instead.'),
  429: t('Too many attempts. Wait a few minutes, then try again.'),
}[error.status] || serverMessage(error, lang) || t('Something went wrong. Try again.'))

// reason: kenapa diminta masuk, misalnya "untuk ikut acara ini"
function AccountSheet({ reason, name, lang, onSubmit, onClose }) {
  const [mode, setMode] = useState('register')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const sheet = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    sheet.current.focus()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ''; opener?.focus?.() }
  }, [])

  const enter = async (way, data) => {
    if (busy) return
    setBusy(true)
    setProblem('')
    try {
      await onSubmit(way, data)
    } catch (error) {
      setProblem(explain(error, way, lang))
      setBusy(false)
    }
  }
  const submit = (submitted) => {
    submitted.preventDefault()
    enter(mode, Object.fromEntries(new FormData(submitted.currentTarget)))
  }
  const change = (next) => { setMode(next); setProblem('') }
  const register = mode === 'register'

  return (
    <div className="sheet-backdrop open account-backdrop" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <section className="event-sheet account-sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="account-title">
        <div className="sheet-grip" />
        <div className="sheet-header"><h2 id="account-title">{t(register ? 'Create an account' : 'Sign in')}</h2><button type="button" onClick={onClose} aria-label={t('Close')}><X /></button></div>
        {reason && <p className="account-reason">{reason}</p>}
        <GoogleButton lang={lang} onCredential={(credential) => enter('google', { credential })} />
        <div className="account-tabs">
          <button type="button" aria-pressed={register} onClick={() => change('register')}>{t('New here')}</button>
          <button type="button" aria-pressed={!register} onClick={() => change('login')}>{t('I have an account')}</button>
        </div>
        <form onSubmit={submit} onInput={() => setProblem('')}>
          {register && <label><span>{t('Name')}</span><input name="name" type="text" defaultValue={name} maxLength={40} autoComplete="name" pattern=".*\S.*" required /></label>}
          <label><span>{t('Email')}</span><input name="email" type="email" maxLength={254} autoComplete="email" required /></label>
          <label><span>{t('Password')}</span><input name="password" type={showPassword ? 'text' : 'password'} minLength={register ? 8 : undefined} maxLength={200} autoComplete={register ? 'new-password' : 'current-password'} required /></label>
          <label className="account-show"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> {t('Show password')}</label>
          {register && <small>{t('At least 8 characters. Keep it somewhere safe: passwords can’t be reset yet.')}</small>}
          {problem && <p className="account-problem" role="alert">{problem}</p>}
          <button className="submit-button" type="submit" disabled={busy}>{t(busy ? 'One moment…' : register ? 'Create account' : 'Sign in')}</button>
          {register && <small>{t('Others can see your name on events you create or join. Your email is never shown.')}</small>}
        </form>
        <p className="account-privacy"><a href="/privasi.html" target="_blank" rel="noreferrer">{t('How Ramein uses your data')}</a></p>
      </section>
    </div>
  )
}

export default AccountSheet
