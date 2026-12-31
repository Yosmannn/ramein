import { useState } from 'react'
import { t } from './i18n.js'

// Foto diperkecil dulu (maks. 900px, JPEG) supaya muat di localStorage dan tetap ringan
async function shrink(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.75)
}

export default function PhotoInput({ defaultValue = '', hint = t('If empty, the picture follows the category.') }) {
  const [photo, setPhoto] = useState(defaultValue)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const pick = async (event) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      setPhoto(await shrink(file))
      setError('')
    } catch {
      setError(t('This photo cannot be read. Try JPG or PNG.'))
    }
    setBusy(false)
    input.value = ''
  }

  return (
    <div className="photo-field">
      <label><span>{t('Photo (optional)')}</span>
        <input className="file-input" type="file" accept="image/*" onChange={pick} />
        <span className="file-button">{t('Choose photo')}</span>
      </label>
      <input type="hidden" name="photo" value={photo} />
      {busy && <input type="hidden" name="photoBusy" value="1" />}
      {photo && (
        <div className="photo-preview">
          <img src={photo} alt={t('Photo preview')} />
          <button type="button" onClick={() => setPhoto('')}>{t('Remove photo')}</button>
        </div>
      )}
      <small role="status">{busy ? t('Preparing photo…') : error || hint}</small>
    </div>
  )
}
