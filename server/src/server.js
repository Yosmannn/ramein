import { createServer as createHttp } from 'node:http'
import { createApp } from './app.js'
import { createLive } from './live.js'

// db dikirim dari luar: Neon saat dijalankan, database sementara saat dites
export function createServer(db, options = {}) {
  const live = createLive(db, options)
  const http = createHttp(createApp(db, live, options))
  live.attach(http)
  http.on('close', () => live.close())
  return { http, stop: () => new Promise((resolve) => { live.close(); http.close(resolve) }) }
}
