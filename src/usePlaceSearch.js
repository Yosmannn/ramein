import { useEffect, useState } from 'react'
import { locale } from './i18n.js'
import { track } from './monitoring.js'
import { expandShortForms, findPlaces, guessPlaces, loadRegions } from './places.js'

// Mencari tempat setelah 3 huruf: tempat bawaan dulu, lalu hasil Photon (data OpenStreetMap)
export function usePlaceSearch(query) {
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
  return { suggestions, guessing, notFound, online: places.length > 0 }
}
