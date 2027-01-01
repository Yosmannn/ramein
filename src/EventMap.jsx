import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Peta asli (OpenStreetMap). File ini baru dimuat saat peta ditampilkan
export default function EventMap({ events, place, onSelect }) {
  const box = useRef(null)
  const map = useRef(null)
  const pins = useRef(null)
  const select = useRef(onSelect)
  const fit = useRef(() => {})
  select.current = onSelect
  // peta hanya digambar ulang kalau daftar pin berubah
  const points = JSON.stringify(events.filter((e) => e.lat && e.lng).map((e) => [e.id, e.lat, e.lng, e.title, e.count]))
  const center = JSON.stringify(place?.coords ?? null)

  useEffect(() => {
    map.current = L.map(box.current).setView([-6.225, 106.815], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current)
    pins.current = L.layerGroup().addTo(map.current)
    // ukuran kotak bisa berubah setelah peta dibuat, jadi pas-kan ulang semua pin
    const watcher = new ResizeObserver(() => {
      map.current.invalidateSize()
      fit.current()
    })
    watcher.observe(box.current)
    return () => {
      watcher.disconnect()
      map.current.remove()
    }
  }, [])

  useEffect(() => {
    pins.current.clearLayers()
    const list = JSON.parse(points)
    const here = JSON.parse(center)
    if (here) L.circleMarker(here, { radius: 8, color: '#fff', weight: 3, fillColor: '#3c86e8', fillOpacity: 1, interactive: false }).addTo(pins.current)
    list.forEach(([id, lat, lng, title, count]) => {
      const icon = L.divIcon({ className: 'event-pin', html: `<span><b>${Number(count)}</b></span>`, iconSize: [36, 36], iconAnchor: [18, 36] })
      L.marker([lat, lng], { icon, title, alt: title }).on('click', () => select.current(id)).addTo(pins.current)
    })
    fit.current = () => {
      const spots = [...list.map(([, lat, lng]) => [lat, lng]), ...(here ? [here] : [])]
      if (spots.length) map.current.fitBounds(spots, { padding: [40, 40], maxZoom: 14, animate: false })
    }
    fit.current()
  }, [points, center])

  return <div ref={box} className="event-map" />
}
