import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { t } from './i18n.js'
import { usePlaceSearch } from './usePlaceSearch.js'

export default function LocationInput({ defaultValue = '', defaultCoords = null }) {
  const [coords, setCoords] = useState(defaultCoords)
  const [value, setValue] = useState(defaultValue)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1) // saran yang disorot lewat keyboard
  const { suggestions, guessing, notFound, online } = usePlaceSearch(query)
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
      {showList && online && <small>Data © OpenStreetMap contributors</small>}
    </div>
  )
}
