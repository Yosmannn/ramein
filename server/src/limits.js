// Membatasi percobaan, misalnya menebak password. Hitungannya disimpan di memori dan hilang saat server dimulai ulang.
export function createLimiter({ max, minutes, now = Date.now }) {
  const entries = new Map()
  const current = (key) => {
    const entry = entries.get(key)
    if (entry && entry.until > now()) return entry
    entries.delete(key)
    return undefined
  }
  return {
    // true kalau masih boleh. Dihitung sebelum passwordnya diperiksa, supaya banyak percobaan serentak tidak lolos.
    take(key) {
      const entry = current(key)
      if (entry) {
        if (entry.count >= max) return false
        entry.count += 1
        return true
      }
      if (entries.size >= 10000) for (const old of entries.keys()) if (!current(old)) entries.delete(old)
      entries.set(key, { count: 1, until: now() + minutes * 60 * 1000 })
      return true
    },
    giveBack(key) {
      const entry = current(key)
      if (entry) entry.count -= 1
    },
    clear: (key) => entries.delete(key),
  }
}
