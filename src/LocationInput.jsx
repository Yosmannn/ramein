import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { locale, t } from './i18n.js'
import { track } from './monitoring.js'
import { expandShortForms, findPlaces, guessPlaces, loadRegions } from './places.js'

// Saran lokasi muncul setelah 3 huruf: tempat bawaan dulu, lalu hasil Photon (data OpenStreetMap)
export default function LocationInput({ defaultValue = '', defaultCoords = null }) {
  const [coords, setCoords] = useState(defaultCoords)
  const [value, setValue] = useState(defaultValue)
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState([])
  const [notFound, setNotFound] = useState(false)
  const [, setRegionsReady] = useState(false)

  useEffect(() => {
    loadRegions().then(() => setRegionsReady(true))
  }, [])

  useEffect(() => {
    setPlaces([])
    setNotFound(false)
    if (query.trim().length < 3) return undefined
    const controller = new AbortController()
    // tunggu sebentar setelah berhenti mengetik, supaya tidak membebani server
    let timeout
    const timer = setTimeout(async () => {
      // server yang tidak menjawab dalam 8 detik dianggap gagal
      timeout = setTimeout(() => { setNotFound(true); track('location_search_failed', { reason: 'timeout' }); controller.abort() }, 8000)
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(expandShortForms(query))}&limit=15&bbox=95,-11,141,6&lang=${locale() === 'id-ID' ? 'default' : 'en'}`
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error(`Photon ${response.status}`)
        const data = await response.json()
        const found = new Map()
        data.features
          .filter((feature) => feature.properties.countrycode === 'ID')
          .forEach(({ properties: p, geometry }) => {
            const label = [...new Set([p.name, p.district, p.city || p.county, p.state].filter(Boolean))].join(', ')
            if (label && !found.has(label)) found.set(label, { label, coords: [geometry.coordinates[1], geometry.coordinates[0]] })
          })
        setPlaces([...found.values()].slice(0, 5))
        if (found.size === 0) setNotFound(true)
      } catch (error) {
        // dibatalkan karena pengguna masih mengetik bukan kegagalan; selain itu beri tahu pengguna
        if (!controller.signal.aborted) {
          setNotFound(true)
          track('location_search_failed', { reason: error.message.startsWith('Photon') ? 'http_error' : 'network' })
        }
      } finally {
        clearTimeout(timeout)
      }
    }, 400)
    return () => {
      clearTimeout(timer)
      clearTimeout(timeout)
      controller.abort()
    }
  }, [query])

  const exact = findPlaces(query)
  const local = exact.length ? exact : guessPlaces(query)
  const guessing = exact.length === 0 && local.length > 0
  const suggestions = query ? [...local, ...places.filter((place) => !local.some((item) => item.label === place.label))].slice(0, 7) : []

  const choose = (place) => {
    setValue(place.label)
    setCoords(place.coords)
    setQuery('')
  }

  return (
    <div className="location-field">
      <label><span>{t('Location')}</span>
        <input name="location" value={value} onChange={(event) => { setValue(event.target.value); setQuery(event.target.value); setCoords(null) }} type="text" placeholder={t('Type at least 3 letters, e.g. Kebayoran')} autoComplete="off" required />
      </label>
      <input type="hidden" name="lat" value={coords?.[0] ?? ''} />
      <input type="hidden" name="lng" value={coords?.[1] ?? ''} />
      {guessing && suggestions.length > 0 && <small role="status">{t('Did you mean:')}</small>}
      {suggestions.length > 0 && (
        <ul className="location-list">
          {suggestions.map((place) => (
            <li key={place.label}><button type="button" onClick={() => choose(place)}><MapPin /><span>{place.label}</span></button></li>
          ))}
        </ul>
      )}
      {notFound && query && suggestions.length === 0 && <small role="status">{t('No suggestion for this place. Check the spelling, or just use what you typed.')}</small>}
      {query && places.length > 0 && <small>Data © OpenStreetMap contributors</small>}
    </div>
  )
}
