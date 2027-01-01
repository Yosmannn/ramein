import { t } from './i18n.js'
import LanguageToggle from './LanguageToggle.jsx'
import { monitoringEnabled } from './monitoring.js'
import PhotoInput from './PhotoInput.jsx'
import { defaultProfile } from './storage.js'

// invite: acara dari link yang dibuka pengunjung baru
function Welcome({ invite, lang, setLang, onDone }) {
  const submit = (submitted) => {
    submitted.preventDefault()
    const data = new FormData(submitted.currentTarget)
    const name = String(data.get('name') || '').trim() || defaultProfile.name
    onDone({ name, username: name.toLowerCase().replace(/[^a-z0-9]+/g, '') || defaultProfile.username, photo: data.get('photo') || defaultProfile.photo })
  }

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <form className="welcome-card" onSubmit={submit}>
        <LanguageToggle lang={lang} setLang={setLang} />
        <span className="welcome-emoji" aria-hidden="true">🎉</span>
        <h2 id="welcome-title">{t('Welcome to Ramein')}</h2>
        {invite && <p className="welcome-invite">{t('{name} invited you to {title}', { name: invite.from, title: invite.title })}</p>}
        <p>{t('What should we call you?')}</p>
        <input name="name" type="text" maxLength={30} placeholder={t('Your name')} aria-label={t('Your name')} autoFocus required />
        <PhotoInput hint={t('If empty, the default photo is used.')} />
        <button className="welcome-start" type="submit">{t('Get started')}</button>
        <small>{t('You can look around without an account.')}{monitoringEnabled && ` ${t('Only technical data (speed, errors, features used) is sent to New Relic.')}`}</small>
      </form>
    </div>
  )
}

export default Welcome
