// Dimuat sebelum server (lihat "start" di package.json), supaya New Relic bisa mengikuti Express dan PostgreSQL.
// Tanpa kunci, server berjalan biasa tanpa monitoring.
if (process.env.NEW_RELIC_LICENSE_KEY) {
  process.env.NEW_RELIC_NO_CONFIG_FILE ??= 'true'
  process.env.NEW_RELIC_APP_NAME ??= 'Ramein Server'
  process.env.NEW_RELIC_LOG ??= 'stdout'
  await import('newrelic/esm-loader.mjs')
  await import('newrelic')
}
