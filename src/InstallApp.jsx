import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { t } from './i18n.js'
import { track } from './monitoring.js'

// Chrome mengirim tawaran pasang sekali saat halaman dibuka, jadi disimpan sampai Profil dibuka
let offer = null
const listeners = new Set()
const setOffer = (next) => { offer = next; listeners.forEach((notify) => notify(next)) }
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); setOffer(event) })
window.addEventListener('appinstalled', () => { setOffer(null); track('app_installed') })

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
// iPhone dan iPad tidak punya tawaran otomatis, jadi pengguna diberi langkahnya
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export default function InstallApp() {
  const [prompt, setPrompt] = useState(offer)
  useEffect(() => {
    setPrompt(offer)
    listeners.add(setPrompt)
    return () => listeners.delete(setPrompt)
  }, [])

  if (isInstalled()) return null
  if (prompt) {
    return (
      <button className="install-app" type="button" onClick={async () => { await prompt.prompt(); setOffer(null) }}>
        <Download /><span><strong>{t('Install Ramein')}</strong><small>{t('Open it from your home screen like an app.')}</small></span>
      </button>
    )
  }
  if (isApple()) return <p className="install-app"><Download /><span><strong>{t('Install Ramein')}</strong><small>{t('In Safari, tap Share, then Add to Home Screen.')}</small></span></p>
  return null
}
