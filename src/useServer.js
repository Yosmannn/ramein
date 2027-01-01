import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, request } from './api.js'
import { fromServer, toServer } from './remote.js'
import { readRemoteEvents, readSession, readSignOuts, store } from './storage.js'

// Akun dan acara yang tersimpan di server. Salinan terakhir disimpan supaya tetap tampil saat offline.
export function useServer({ onSignedOut }) {
  const [session, setSession] = useState(readSession)
  const [events, setEvents] = useState(readRemoteEvents)
  const [unreachable, setUnreachable] = useState(false)
  const token = session?.token
  const current = useRef(token)
  current.current = token
  // bertambah setiap ada perubahan dari HP ini, supaya daftar yang terlanjur diminta sebelumnya tidak menimpanya
  const changes = useRef(0)
  const signedOut = useRef(onSignedOut)
  signedOut.current = onSignedOut

  useEffect(() => { store('local-loop-remote', events) }, [events])

  const changeSession = useCallback((next) => {
    const before = readSession()?.user.name
    store('local-loop-session', next)
    current.current = next?.token
    setSession(next)
    // milik siapa dan siapa yang ikut hanya berlaku untuk akun tadi
    if (!next) setEvents((list) => list.filter((event) => !event.ended).map((event) => ({
      ...event, mine: false, joinedByMe: false, lastMessage: null, attendees: event.attendees + (event.joinedByMe ? 1 : 0), from: event.from || before,
    })))
  }, [])

  const call = useCallback(async (method, path, body) => {
    const used = current.current
    try {
      return await request(method, path, { token: used, body })
    } catch (error) {
      // token mati (kedaluwarsa, atau keluar dari HP lain). Abaikan kalau sementara itu sudah masuk lagi.
      if (error instanceof ApiError && error.status === 401 && used && used === current.current) {
        changeSession(null)
        signedOut.current()
      }
      throw error
    }
  }, [changeSession])

  const refresh = useCallback(async () => {
    const used = current.current
    const before = changes.current
    try {
      const list = await call('GET', '/events')
      // jawaban untuk akun sebelumnya tidak dipakai
      if (used === current.current && before === changes.current) setEvents(list.map(fromServer))
      setUnreachable(false)
    } catch (error) {
      if (error.status !== 401) setUnreachable(true)
    }
  }, [call])

  useEffect(() => {
    refresh()
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    // masuk atau keluar di tab lain
    const onStorage = ({ key }) => { if (key === 'local-loop-session') { const next = readSession(); current.current = next?.token; setSession(next) } }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    window.addEventListener('storage', onStorage)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      window.removeEventListener('storage', onStorage)
    }
  }, [refresh, token])

  // Selama Ramein terbuka, pesan baru dicek tiap menit. Hanya untuk yang punya obrolan, supaya server bisa tidur.
  const hasChat = Boolean(token) && events.some((event) => event.joinedByMe && !event.ended)
  useEffect(() => {
    if (!hasChat) return undefined
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 60000)
    return () => window.clearInterval(timer)
  }, [hasChat, refresh])

  const put = (answer) => {
    changes.current += 1
    const event = fromServer(answer)
    setEvents((list) => [event, ...list.filter((item) => item.id !== event.id)])
    return event
  }
  // Keluar akun saat offline: tokennya sudah dilupakan HP ini, tapi baru dimatikan di server begitu tersambung
  useEffect(() => {
    const finish = async () => {
      for (const old of readSignOuts()) {
        const done = await request('POST', '/auth/logout', { token: old }).then(() => true, (error) => error.status === 401)
        if (done) store('local-loop-signouts', readSignOuts().filter((item) => item !== old))
      }
    }
    finish()
    window.addEventListener('online', finish)
    return () => window.removeEventListener('online', finish)
  }, [])

  const path = (id) => `/events/${-id}`
  const drop = useCallback((id) => {
    changes.current += 1
    setEvents((list) => list.filter((event) => event.id !== id))
  }, [])
  // Jumlah peserta terbaru saat sebuah acara dibuka. false kalau acaranya sudah dihapus.
  const check = useCallback(async (id) => {
    const before = changes.current
    try {
      const fresh = fromServer(await call('GET', `/events/${-id}`))
      if (before === changes.current) setEvents((list) => list.map((event) => (event.id === id ? fresh : event)))
    } catch (error) {
      if (error.status === 404) { drop(id); return false }
    }
    return true
  }, [call, drop])

  return {
    session,
    events,
    call,
    unreachable,
    signIn: async (mode, body) => {
      const { token: fresh, user, linked } = await request('POST', `/auth/${mode}`, { body })
      changeSession({ token: fresh, user })
      return { linked, user }
    },
    signOut: async (everywhere) => {
      // token di HP ini tetap dilupakan walau servernya tidak terjangkau
      const sent = await call('POST', everywhere ? '/auth/logout-all' : '/auth/logout').then(() => true, (error) => error.status === 401)
      if (everywhere && !sent) return false
      if (!sent && current.current) store('local-loop-signouts', [...readSignOuts(), current.current])
      changeSession(null)
      return true
    },
    check,
    drop,
    deleteAccount: async () => {
      await call('DELETE', '/auth/me')
      changes.current += 1
      setEvents((list) => list.filter((event) => !event.mine))
      changeSession(null)
      store('local-loop-seen', {})
    },
    rename: async (name) => changeSession({ token: current.current, user: await call('PUT', '/auth/me', { name }) }),
    find: async (id) => put(await call('GET', path(id))),
    create: async (values) => put(await call('POST', '/events', toServer(values))),
    update: async (id, values) => put(await call('PUT', path(id), toServer(values))),
    report: (id, body) => call('POST', `${path(id)}/reports`, body),
    join: async (id) => put(await call('POST', `${path(id)}/join`)),
    leave: async (id) => put(await call('DELETE', `${path(id)}/join`)),
    remove: async (id) => {
      await call('DELETE', path(id))
      drop(id)
    },
  }
}
