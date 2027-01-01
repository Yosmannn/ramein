import { useEffect, useRef, useState } from 'react'
import { LocateFixed, MapPin, X } from 'lucide-react'
import { areas } from './events.js'
import { t } from './i18n.js'
import { findMe } from './location.js'
import { track } from './monitoring.js'
import { usePlaceSearch } from './usePlaceSearch.js'

const shortName = (label) => label.split(',')[0]

function PlaceSheet({ place, onChoose, onClose }) {
  const [query, setQuery] = useState('')
  const [finding, setFinding] = useState(false)
  const [problem, setProblem] = useState('')
  const { suggestions, notFound, online } = usePlaceSearch(query)
  const sheet = useRef(null)
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    const opener = document.activeElement
    sheet.current.focus()
    document.body.style.overflow = 'hidden'
    return () => { open.current = false; document.body.style.overflow = ''; opener?.focus?.() }
  }, [])

  const choose = (kind, next) => { track('place_chosen', { kind }); onChoose(next) }
  const useMine = async () => {
    setFinding(true)
    setProblem('')
    try {
      const coords = await findMe()
      if (open.current) choose('near', { near: true, coords })
    } catch (error) {
      if (!open.current) return
      setFinding(false)
      setProblem(t(error.message === 'denied'
        ? 'Location is blocked for Ramein. Allow it in your phone settings, or search for your area below.'
        : 'Your position could not be found. Turn on location, or search for your area below.'))
    }
  }

  return (
    <div className="sheet-backdrop open" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <section className="event-sheet place-sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="place-title">
        <div className="sheet-grip" />
        <div className="sheet-header"><h2 id="place-title">{t('Where are you?')}</h2><button type="button" onClick={onClose} aria-label={t('Close')}><X /></button></div>
        <button className="place-near" type="button" disabled={finding} onClick={useMine}><LocateFixed /> {t(finding ? 'Finding you…' : 'Use my location')}</button>
        {problem ? <p className="account-problem" role="alert">{problem}</p> : <small>{t('Your position stays on this phone.')}</small>}
        <label className="place-search"><span>{t('Search a city or area')}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('e.g. Bandung, Depok, Tebet')} autoComplete="off" /></label>
        {suggestions.length > 0 && (
          <ul className="location-list">
            {suggestions.map((item) => <li key={item.label}><button type="button" onClick={() => choose('search', { label: shortName(item.label), coords: item.coords })}><MapPin /> {item.label}</button></li>)}
          </ul>
        )}
        {online && <small>Data © OpenStreetMap contributors</small>}
        {notFound && query && !suggestions.length && <small role="status">{t('No place found. Check the spelling.')}</small>}
        {!query && (
          <div className="place-quick" role="group" aria-label={t('Quick picks')}>
            <button type="button" aria-pressed={!place} onClick={() => choose('all', null)}>{t('All areas')}</button>
            {Object.entries(areas).map(([label, coords]) => <button type="button" key={label} aria-pressed={place?.label === label} onClick={() => choose('quick', { label, coords })}>{label}</button>)}
          </div>
        )}
      </section>
    </div>
  )
}

export default PlaceSheet
