import pg from 'pg'

// transaction: beberapa perintah dianggap satu. Semuanya berhasil, atau semuanya dibatalkan.
export function connect(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 10000 })
  // Neon memutus koneksi saat databasenya tidur. Tanpa ini, server ikut mati.
  pool.on('error', (error) => console.error('Koneksi database terputus:', error.message))
  return {
    pool,
    query: (sql, values) => pool.query(sql, values),
    close: () => pool.end(),
    async transaction(work) {
      const client = await pool.connect()
      let broken
      try {
        await client.query('BEGIN')
        const result = await work(client)
        await client.query('COMMIT')
        return result
      } catch (error) {
        // kalau pembatalannya pun gagal, koneksinya dibuang, jangan dipakai lagi
        await client.query('ROLLBACK').catch((failure) => { broken = failure })
        throw error
      } finally {
        client.release(broken)
      }
    },
  }
}
