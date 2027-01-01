import { useCallback, useEffect, useRef, useState } from 'react'
import { liveUrl } from './api.js'

const PAGE = 200 // jumlah pesan terbanyak dalam satu jawaban server
const OVERLAP = 50 // pesan bernomor lebih kecil bisa selesai disimpan belakangan, jadi mundur sedikit
const byId = (a, b) => a.id - b.id

// Obrolan satu acara. Sambungan langsung hanya dibuka selama obrolannya terlihat di layar.
// onUnsent dipanggil kalau pesan gagal terkirim setelah obrolannya ditutup.
export function useLiveChat({ eventId, token, userId, call, onUnsent }) {
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState([]) // belum dijawab server: { key, body, since, failed }
  const [readers, setReaders] = useState([]) // peserta dan pesan terakhir yang dibacanya: { id, name, joined_at, last_read_id }
  const reported = useRef(0) // pesan terakhir yang sudah dilaporkan terbaca
  const [status, setStatus] = useState('connecting') // connecting, live, closed (bukan peserta, atau acaranya dihapus)
  const [loaded, setLoaded] = useState(false)
  const [hasOlder, setHasOlder] = useState(false)
  const [unreachable, setUnreachable] = useState(false)
  const known = useRef(new Map())
  const waiting = useRef([])
  const open = useRef(false)
  const queue = useRef(Promise.resolve())
  const unsent = useRef(onUnsent)
  unsent.current = onUnsent
  const path = `/events/${-eventId}/messages`

  const changeWaiting = useCallback((next) => { waiting.current = next; setPending(next) }, [])
  const newest = () => Math.max(0, ...known.current.keys())

  const receive = useCallback((list) => {
    const fresh = list.filter((message) => !known.current.has(message.id))
    if (!fresh.length) return
    let rest = waiting.current
    for (const message of fresh) {
      known.current.set(message.id, message)
      if (message.author.id !== userId) continue
      // pesanku bisa datang lewat sambungan langsung sebelum jawaban kirimnya
      const sent = rest.find((item) => item.body === message.body && message.id > item.since)
      if (sent) rest = rest.filter((item) => item !== sent)
    }
    if (rest !== waiting.current) changeWaiting(rest)
    setMessages([...known.current.values()].sort(byId))
  }, [changeWaiting, userId])

  const loadReaders = useCallback(() => call('GET', `/events/${-eventId}/reads`).then(setReaders, () => {}), [call, eventId])
  const markRead = useCallback((id) => {
    if (id <= reported.current) return
    const before = reported.current
    reported.current = id
    call('POST', `/events/${-eventId}/reads`, { message_id: id }).catch(() => { if (reported.current === id) reported.current = before })
  }, [call, eventId])

  // Mengambil pesan yang terlewat selama sambungan putus
  const catchUp = useCallback(async () => {
    let after = Math.max(0, newest() - OVERLAP)
    for (;;) {
      const list = await call('GET', after ? `${path}?after=${after}` : path)
      receive(list)
      if (!after) setHasOlder(list.length === PAGE)
      if (!after || list.length < PAGE) break
      after = list.at(-1).id
    }
    setLoaded(true)
    setUnreachable(false)
  }, [call, path, receive])

  const loadOlder = useCallback(async () => {
    const list = await call('GET', `${path}?before=${Math.min(...known.current.keys())}`)
    receive(list)
    setHasOlder(list.length === PAGE)
  }, [call, path, receive])

  useEffect(() => {
    let socket
    let retry
    let tries = 0
    open.current = true
    const sync = () => catchUp().then(loadReaders).catch((error) => {
      if (error.status === 403 || error.status === 404) { stop(); setStatus('closed') }
      else setUnreachable(true)
    })
    const connect = () => {
      window.clearTimeout(retry)
      if (socket || !open.current || document.visibilityState !== 'visible') return
      const current = new WebSocket(liveUrl)
      socket = current
      current.onopen = () => current.send(JSON.stringify({ token }))
      current.onmessage = ({ data }) => {
        const packet = JSON.parse(data)
        if (packet.type === 'ready') { tries = 0; setStatus('live'); sync() }
        else if (packet.type === 'message' && packet.message.event_id === -eventId) receive([packet.message])
        // daftarnya diambil utuh, karena bisa saja ada peserta yang baru bergabung
        else if (packet.type === 'read' && packet.event_id === -eventId) loadReaders()
      }
      current.onclose = ({ code }) => {
        if (socket !== current) return
        socket = undefined
        setStatus('connecting')
        // token ditolak: pemeriksaan ini yang akan mengeluarkan akunnya dari HP
        if (code === 4401) call('GET', '/auth/me').catch(() => {})
        retry = window.setTimeout(connect, Math.min(30000, 1000 * 2 ** tries))
        tries += 1
      }
    }
    const disconnect = () => {
      window.clearTimeout(retry)
      const current = socket
      socket = undefined
      current?.close()
    }
    const stop = () => { open.current = false; disconnect() }
    const reconnect = () => { disconnect(); setStatus('connecting'); tries = 0; connect() }
    const onVisible = () => { if (document.visibilityState === 'visible') reconnect(); else disconnect() }
    const onOffline = () => { disconnect(); setStatus('connecting') }

    sync()
    connect()
    // HP tidak selalu tahu kalau sambungannya diam-diam mati, jadi tetap dicek sesekali
    const safety = window.setInterval(() => { if (open.current && document.visibilityState === 'visible') sync() }, 30000)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', reconnect)
    window.addEventListener('offline', onOffline)
    return () => {
      stop()
      window.clearInterval(safety)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', reconnect)
      window.removeEventListener('offline', onOffline)
      const failed = waiting.current.filter((item) => item.failed)
      if (failed.length) unsent.current(failed.map((item) => item.body).join('\n'))
    }
  }, [call, catchUp, eventId, loadReaders, receive, token])

  const isWaiting = (key) => waiting.current.some((item) => item.key === key)
  // satu per satu, supaya urutannya sama dengan urutan mengetik
  const deliver = (item, again) => {
    queue.current = queue.current.then(async () => {
      try {
        // jawaban yang tidak sampai bukan berarti pesannya gagal: periksa dulu supaya tidak terkirim dua kali
        if (again) await catchUp()
        if (!isWaiting(item.key)) return
        const message = await call('POST', path, { body: item.body })
        changeWaiting(waiting.current.filter((other) => other.key !== item.key))
        receive([message])
      } catch (error) {
        if (open.current && (error.status === 403 || error.status === 404)) setStatus('closed')
        if (open.current) changeWaiting(waiting.current.map((other) => (other.key === item.key ? { ...other, failed: true } : other)))
        else if (isWaiting(item.key)) unsent.current(item.body)
      }
    })
  }
  const send = (body) => {
    const item = { key: crypto.randomUUID(), body, since: newest(), failed: false }
    changeWaiting([...waiting.current, item])
    deliver(item)
  }
  const resend = (key) => {
    const item = waiting.current.find((other) => other.key === key)
    if (!item?.failed) return
    changeWaiting(waiting.current.map((other) => (other.key === key ? { ...other, failed: false } : other)))
    deliver(item, true)
  }
  return { messages, hasOlder, loadOlder, readers, markRead, loadReaders, pending, status, loaded, unreachable, send, resend }
}
