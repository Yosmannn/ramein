import { WebSocketServer } from 'ws'
import { findSession } from './sessions.js'

const LOGIN_TIME = 10 * 1000

// Sambungan langsung: dipakai server untuk mengantar pesan begitu ada, tanpa HP perlu bertanya terus.
// Mengirim pesan tetap lewat POST, jadi pemeriksaannya hanya ada di satu tempat.
export function createLive(db, { heartbeat = 30 * 1000 } = {}) {
  const sockets = new Set() // yang sudah masuk saja
  const server = new WebSocketServer({ noServer: true, maxPayload: 1024 })

  server.on('connection', (socket) => {
    socket.alive = true
    const timer = setTimeout(() => socket.close(4401, 'Belum masuk'), LOGIN_TIME)
    socket.on('pong', () => { socket.alive = true })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => { clearTimeout(timer); sockets.delete(socket) })
    // Pesan pertama berisi token. Tidak ditaruh di alamat, karena alamat sering tercatat di log.
    socket.once('message', async (data) => {
      clearTimeout(timer)
      try {
        let token
        try { token = JSON.parse(data).token } catch { /* dianggap tanpa token */ }
        socket.session = await findSession(db, token)
        if (!socket.session) return socket.close(4401, 'Belum masuk')
        if (socket.readyState !== socket.OPEN) return
        sockets.add(socket)
        socket.send(JSON.stringify({ type: 'ready' }))
      } catch (error) {
        console.error('Sambungan langsung:', error.message)
        socket.close(1011)
      }
    })
  })

  // HP yang kehilangan sinyal tidak selalu pamit, jadi setiap 30 detik dicek apakah masih menjawab
  const interval = setInterval(() => {
    for (const socket of server.clients) {
      if (!socket.alive) { socket.terminate(); continue }
      if (socket.session?.expiresAt <= new Date()) { socket.close(4401, 'Sesi berakhir'); continue }
      socket.alive = false
      socket.ping()
    }
  }, heartbeat)

  return {
    attach(http) {
      http.on('upgrade', (request, socket, head) => {
        if (request.url !== '/live') return socket.destroy()
        server.handleUpgrade(request, socket, head, (client) => server.emit('connection', client))
      })
    },
    // Peserta dibaca dari database setiap kali, jadi yang baru keluar langsung berhenti menerima
    async publish(message) {
      const { rows } = await db.query('SELECT user_id FROM participants WHERE event_id = $1', [message.event_id])
      const members = new Set(rows.map((row) => row.user_id))
      const data = JSON.stringify({ type: 'message', message })
      for (const socket of sockets) {
        if (members.has(socket.session.user.id) && socket.readyState === socket.OPEN) socket.send(data)
      }
    },
    endSession(tokenHash) {
      for (const socket of sockets) if (socket.session.tokenHash === tokenHash) socket.close(4401, 'Sudah keluar')
    },
    close() {
      clearInterval(interval)
      for (const socket of server.clients) socket.terminate()
    },
  }
}
