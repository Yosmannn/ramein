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
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1) // saran yang disorot lewat keyboard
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
  const showList = open && suggestions.length > 0

  const choose = (place) => {
    setValue(place.label)
    setCoords(place.coords)
    setQuery('')
    setOpen(false)
  }

  const onKeyDown = (event) => {
    if (!showList) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => (current < 0 && step < 0 ? suggestions.length - 1 : (current + step + suggestions.length) % suggestions.length))
    } else if (event.key === 'Enter') {
      // Enter memilih saran atau menutup daftar, bukan langsung menerbitkan acara
      event.preventDefault()
      if (suggestions[active]) choose(suggestions[active])
      else setOpen(false)
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      event.nativeEvent.stopImmediatePropagation()
      setOpen(false)
    }
  }

  return (
    <div className="location-field" onFocus={() => setOpen(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <label><span>{t('Location')}</span>
        <input name="location" value={value} onChange={(event) => { setValue(event.target.value); setQuery(event.target.value); setCoords(null); setOpen(true); setActive(-1) }} onKeyDown={onKeyDown} type="text" maxLength={150} role="combobox" aria-expanded={showList} aria-controls="location-list" aria-autocomplete="list" aria-activedescendant={showList && active >= 0 ? `location-${active}` : undefined} placeholder={t('Type at least 3 letters, e.g. Kebayoran')} autoComplete="off" required />
      </label>
      <input type="hidden" name="lat" value={coords?.[0] ?? ''} />
      <input type="hidden" name="lng" value={coords?.[1] ?? ''} />
      {guessing && showList && <small role="status">{t('Did you mean:')}</small>}
      {showList && (
        <ul className="location-list" id="location-list" role="listbox" onMouseDown={(event) => event.preventDefault()}>
          {suggestions.map((place, index) => (
            <li key={place.label} id={`location-${index}`} role="option" aria-selected={index === active}><button type="button" tabIndex={-1} className={index === active ? 'active' : ''} onClick={() => choose(place)}><MapPin /><span>{place.label}</span></button></li>
          ))}
        </ul>
      )}
      {notFound && query && suggestions.length === 0 && <small role="status">{t('No suggestion for this place. Check the spelling, or just use what you typed.')}</small>}
      {!showList && suggestions.length > 0 && value.trim() && !coords && <small>{t('Pick a suggestion so your event also appears on the map.')}</small>}
      {showList && places.length > 0 && <small>Data © OpenStreetMap contributors</small>}
    </div>
  )
}
