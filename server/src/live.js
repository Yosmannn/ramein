import { WebSocketServer } from 'ws'
import { messageColumns } from './messages.js'
import { findSession } from './sessions.js'

const LOGIN_TIME = 10 * 1000
const OVERLAP = 50

// Sambungan langsung: dipakai server untuk mengantar pesan begitu ada, tanpa HP perlu bertanya terus.
// Mengirim pesan tetap lewat POST, jadi pemeriksaannya hanya ada di satu tempat.
export function createLive(db, { heartbeat = 30 * 1000, checkEvery = 2000 } = {}) {
  const sockets = new Set() // yang sudah masuk saja

  // Pengirim dan penerima bisa tersambung ke salinan server yang berbeda. Jadi selama ada yang tersambung,
  // setiap salinan juga mengecek database untuk pesan yang ditulis salinan lain.
  let delivered = new Set()
  let last = 0
  let timer
  let starting
  const newest = async () => {
    // Mundur sedikit: pesan bernomor lebih kecil bisa saja selesai disimpan belakangan
    const { rows } = await db.query(`SELECT ${messageColumns} FROM messages JOIN users ON users.id = messages.user_id
      WHERE messages.id > $1 ORDER BY messages.id`, [last - OVERLAP])
    return rows
  }
  const remember = (rows) => {
    for (const { id } of rows) { delivered.add(id); last = Math.max(last, id) }
    if (delivered.size > 1000) delivered = new Set([...delivered].filter((id) => id > last - OVERLAP))
  }
  const check = async () => {
    try {
      for (const message of await newest()) await publish(message)
    } catch (error) {
      console.error('Mengecek pesan baru:', error.message)
    }
    timer = sockets.size ? setTimeout(check, checkEvery) : undefined
  }
  const start = async () => {
    if (timer) return
    starting ??= (async () => {
      last = (await db.query('SELECT COALESCE(MAX(id), 0) AS last FROM messages')).rows[0].last
      remember(await newest())
      timer = setTimeout(check, checkEvery)
    })().finally(() => { starting = undefined })
    await starting
  }

  // Peserta dibaca dari database setiap kali, jadi yang baru keluar langsung berhenti menerima
  async function publish(message) {
    if (delivered.has(message.id)) return // sudah diantar
    remember([message])
    await toMembers(message.event_id, { type: 'message', message })
  }
  // Tanda dibaca hanya diantar oleh salinan server ini; HP di salinan lain mengambilnya sendiri secara berkala
  const publishRead = (eventId, person) => toMembers(eventId, { type: 'read', event_id: eventId, person })

  async function toMembers(eventId, packet) {
    if (!sockets.size) return
    const { rows } = await db.query('SELECT user_id FROM participants WHERE event_id = $1', [eventId])
    const members = new Set(rows.map((row) => row.user_id))
    const data = JSON.stringify(packet)
    for (const socket of sockets) {
      if (members.has(socket.session.user.id) && socket.readyState === socket.OPEN) socket.send(data)
    }
  }
  const server = new WebSocketServer({ noServer: true, maxPayload: 1024 })

  server.on('connection', (socket) => {
    socket.alive = true
    const limit = setTimeout(() => socket.close(4401, 'Belum masuk'), LOGIN_TIME)
    socket.on('pong', () => { socket.alive = true })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => { clearTimeout(limit); sockets.delete(socket) })
    // Pesan pertama berisi token. Tidak ditaruh di alamat, karena alamat sering tercatat di log.
    socket.once('message', async (data) => {
      clearTimeout(limit)
      try {
        let token
        try { token = JSON.parse(data).token } catch { /* dianggap tanpa token */ }
        socket.session = await findSession(db, token)
        if (!socket.session) return socket.close(4401, 'Belum masuk')
        await start()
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
        // Vercel meneruskan /live ke api/index.js, jadi alamatnya bisa terbaca sebagai keduanya
        if (!['/live', '/api/index'].includes(request.url.split('?')[0])) return socket.destroy()
        server.handleUpgrade(request, socket, head, (client) => server.emit('connection', client))
      })
    },
    publish,
    publishRead,
    endSession(tokenHash) {
      for (const socket of sockets) if (socket.session.tokenHash === tokenHash) socket.close(4401, 'Sudah keluar')
    },
    close() {
      clearInterval(interval)
      sockets.clear()
      clearTimeout(timer)
      for (const socket of server.clients) socket.terminate()
    },
  }
}
