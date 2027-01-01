import { useEffect, useRef, useState } from 'react'
import { t } from './i18n.js'

// Dari console.cloud.google.com > Google Auth Platform > Clients. Bukan rahasia, dan hanya berlaku di alamat Ramein.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '487436335-k91re5sfo6qrq9taq5mllic7ka0nlnk4.apps.googleusercontent.com'

// Baru diambil dari Google saat layar masuk dibuka, supaya yang hanya melihat-lihat tidak terhubung ke Google
let loading
const loadGoogle = (lang) => {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://accounts.google.com/gsi/client?hl=${lang}`
    script.async = true
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : script.onerror())
    script.onerror = () => { loading = undefined; script.remove(); reject(new Error('Google')) }
    document.head.append(script)
  })
  return loading
}

function GoogleButton({ lang, onCredential }) {
  const box = useRef(null)
  const [failed, setFailed] = useState(false)
  const receive = useRef(onCredential)
  receive.current = onCredential
  useEffect(() => {
    let closed = false
    loadGoogle(lang).then((google) => {
      if (closed) return
      google.initialize({ client_id: CLIENT_ID, use_fedcm_for_button: true, callback: ({ credential }) => { if (!closed) receive.current(credential) } })
      google.renderButton(box.current, { text: 'continue_with', size: 'large', locale: lang, width: Math.min(400, box.current.clientWidth) })
    }).catch(() => { if (!closed) setFailed(true) })
    return () => { closed = true }
  }, [lang])
  return (
    <div className="google-login">
      {failed ? <small>{t('Google sign-in could not be loaded. You can use email instead.')}</small> : <div className="google-button" ref={box} />}
      <p className="google-or"><span>{t('or use email')}</span></p>
    </div>
  )
}

export default GoogleButton
