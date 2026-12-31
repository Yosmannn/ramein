// Kota besar di Indonesia dan tempat populer di Jakarta. Muncul tanpa internet, jadi saran tetap ada saat server Photon mati.
// Koordinat dari Wikipedia. Format: [nama, wilayah, lat, lng, kata kunci lain]
const list = [
  // kota: titiknya pusat kota, jadi jaraknya perkiraan
  ['Jakarta', 'DKI Jakarta', -6.18, 106.83],
  ['Jakarta Pusat', 'DKI Jakarta', -6.17, 106.82],
  ['Jakarta Selatan', 'DKI Jakarta', -6.25, 106.8],
  ['Jakarta Barat', 'DKI Jakarta', -6.2, 106.7],
  ['Jakarta Timur', 'DKI Jakarta', -6.21, 106.94],
  ['Jakarta Utara', 'DKI Jakarta', -6.12, 106.9],
  ['Bandung', 'Jawa Barat', -6.90219, 107.61876],
  ['Bogor', 'Jawa Barat', -6.5978, 106.79926],
  ['Depok', 'Jawa Barat', -6.40503, 106.81731],
  ['Bekasi', 'Jawa Barat', -6.23674, 106.99904],
  ['Cirebon', 'Jawa Barat', -6.73969, 108.55297],
  ['Tangerang', 'Banten', -6.1703, 106.6403],
  ['Tangerang Selatan', 'Banten', -6.2889, 106.7181, 'bsd bintaro'],
  ['Semarang', 'Jawa Tengah', -6.99, 110.4225],
  ['Surakarta (Solo)', 'Jawa Tengah', -7.57, 110.82],
  ['Yogyakarta', 'DI Yogyakarta', -7.80046, 110.39128, 'jogja jogjakarta yogya'],
  ['Surabaya', 'Jawa Timur', -7.24628, 112.73777],
  ['Malang', 'Jawa Timur', -7.96893, 112.63273],
  ['Denpasar', 'Bali', -8.6717, 115.2339],
  ['Mataram', 'Nusa Tenggara Barat', -8.58286, 116.10981, 'lombok'],
  ['Medan', 'Sumatera Utara', 3.5894, 98.6739],
  ['Padang', 'Sumatera Barat', -0.95556, 100.36056],
  ['Pekanbaru', 'Riau', 0.50917, 101.44528],
  ['Batam', 'Kepulauan Riau', 1.13, 104.0531],
  ['Palembang', 'Sumatera Selatan', -2.9833, 104.7644],
  ['Bandar Lampung', 'Lampung', -5.42897, 105.26114],
  ['Pontianak', 'Kalimantan Barat', -0.0206, 109.3414],
  ['Banjarmasin', 'Kalimantan Selatan', -3.31443, 114.59225],
  ['Balikpapan', 'Kalimantan Timur', -1.23793, 116.85625],
  ['Samarinda', 'Kalimantan Timur', -0.5022, 117.1536],
  ['Makassar', 'Sulawesi Selatan', -5.1331, 119.4136],
  ['Manado', 'Sulawesi Utara', 1.49306, 124.84126],
  // tempat
  ['Monumen Nasional (Monas)', 'Jakarta Pusat', -6.17539, 106.82714],
  ['Masjid Istiqlal', 'Jakarta Pusat', -6.1698, 106.83092],
  ['Katedral Jakarta', 'Jakarta Pusat', -6.16918, 106.83313, 'gereja'],
  ['Lapangan Banteng', 'Jakarta Pusat', -6.17027, 106.83483, 'taman'],
  ['Gedung Kesenian Jakarta', 'Jakarta Pusat', -6.16654, 106.83442, 'pasar baru gkj'],
  ['Museum Nasional Indonesia', 'Jakarta Pusat', -6.1761, 106.8217, 'museum gajah'],
  ['Bundaran HI', 'Jakarta Pusat', -6.19498, 106.82305, 'hotel indonesia thamrin selamat datang'],
  ['Grand Indonesia', 'Jakarta Pusat', -6.19518, 106.82044, 'mall mal'],
  ['Plaza Indonesia', 'Jakarta Pusat', -6.1931, 106.8217, 'mall mal'],
  ['Taman Suropati', 'Menteng, Jakarta Pusat', -6.1993, 106.8326],
  ['Taman Menteng', 'Menteng, Jakarta Pusat', -6.19633, 106.82959],
  ['Pasar Senen', 'Jakarta Pusat', -6.17616, 106.84272],
  ['Gelora Bung Karno (GBK)', 'Senayan, Jakarta Pusat', -6.21858, 106.80251, 'stadion sugbk'],
  ['Jakarta International Convention Center (JICC)', 'Senayan, Jakarta Pusat', -6.21444, 106.8075, 'jcc'],
  ['Plaza Senayan', 'Jakarta Pusat', -6.22547, 106.79941, 'mall mal'],
  ['Senayan City', 'Jakarta Pusat', -6.22672, 106.79779, 'mall mal'],
  ['JIExpo Kemayoran', 'Jakarta Pusat', -6.1467, 106.84568, 'jakarta international expo prj'],
  ['Pacific Place', 'SCBD, Jakarta Selatan', -6.2245, 106.8096, 'mall mal'],
  ['Blok M', 'Jakarta Selatan', -6.24455, 106.80068],
  ['Kemang', 'Jakarta Selatan', -6.2608, 106.8208],
  ['Taman Langsat (Taman Bendera Pusaka)', 'Jakarta Selatan', -6.24601, 106.79311],
  ['Tebet Eco Park', 'Jakarta Selatan', -6.23909, 106.85568, 'taman'],
  ['Kota Kasablanka', 'Jakarta Selatan', -6.22332, 106.84267, 'kokas mall mal'],
  ['Gandaria City', 'Jakarta Selatan', -6.24418, 106.78353, 'gancit mall mal'],
  ['Pondok Indah Mall', 'Jakarta Selatan', -6.26571, 106.7843, 'pim mal'],
  ['Kebun Binatang Ragunan', 'Jakarta Selatan', -6.31014, 106.82106, 'taman margasatwa'],
  ['Setu Babakan', 'Jakarta Selatan', -6.34167, 106.82389, 'betawi danau'],
  ['Kota Tua (Taman Fatahillah)', 'Jakarta Barat', -6.1347, 106.8133, 'museum sejarah'],
  ['Museum Bank Indonesia', 'Kota Tua, Jakarta Barat', -6.13733, 106.81282],
  ['Glodok', 'Jakarta Barat', -6.1453, 106.813, 'pecinan chinatown'],
  ['Museum MACAN', 'Jakarta Barat', -6.19091, 106.76788],
  ['Mal Taman Anggrek', 'Jakarta Barat', -6.17837, 106.792, 'mall'],
  ['Central Park', 'Jakarta Barat', -6.17775, 106.79102, 'mall mal'],
  ['Pelabuhan Sunda Kelapa', 'Jakarta Utara', -6.12744, 106.80903],
  ['Taman Impian Jaya Ancol', 'Jakarta Utara', -6.12274, 106.83153, 'pantai'],
  ['Pantai Indah Kapuk (PIK)', 'Jakarta Utara', -6.113, 106.763],
  ['Dunia Fantasi (Dufan)', 'Ancol, Jakarta Utara', -6.12533, 106.83353],
  ['Jakarta International Stadium (JIS)', 'Jakarta Utara', -6.12444, 106.86028, 'stadion'],
  ['Summarecon Mall Kelapa Gading', 'Jakarta Utara', -6.15727, 106.90843, 'mkg mal'],
  ['Mall of Indonesia', 'Kelapa Gading, Jakarta Utara', -6.15145, 106.89189, 'moi mal'],
  ['Jakarta International Velodrome', 'Rawamangun, Jakarta Timur', -6.19109, 106.89023, 'velodrom sepeda'],
  ['Taman Mini Indonesia Indah (TMII)', 'Jakarta Timur', -6.30167, 106.89667],
  ['Bandara Halim Perdanakusuma', 'Jakarta Timur', -6.26639, 106.89111],
  ['Universitas Indonesia', 'Depok', -6.36228, 106.82667, 'ui kampus'],
  ['Stasiun Gambir', 'Jakarta Pusat', -6.17672, 106.83051],
  ['Stasiun Pasar Senen', 'Jakarta Pusat', -6.17361, 106.84417],
  ['Stasiun Cikini', 'Jakarta Pusat', -6.19861, 106.84139],
  ['Stasiun Tanah Abang', 'Jakarta Pusat', -6.18944, 106.81167],
  ['Stasiun Palmerah', 'Jakarta Pusat', -6.20737, 106.79747],
  ['Stasiun Jakarta Kota', 'Jakarta Barat', -6.13758, 106.81463, 'beos'],
  ['Stasiun Manggarai', 'Jakarta Selatan', -6.20778, 106.85278],
  ['Stasiun Tebet', 'Jakarta Selatan', -6.22611, 106.85611],
  ['Stasiun Kebayoran', 'Jakarta Selatan', -6.23723, 106.78254],
  ['Stasiun Jatinegara', 'Jakarta Timur', -6.215, 106.87],
  ['Stasiun MRT Bundaran HI', 'Jakarta Pusat', -6.19341, 106.82286],
  ['Stasiun MRT Blok M', 'Jakarta Selatan', -6.24453, 106.79821],
  ['Stasiun MRT Lebak Bulus', 'Jakarta Selatan', -6.28925, 106.77494],
]

// Singkatan yang biasa diketik orang. Berlaku untuk kolom lokasi dan kotak "Cari acara".
const shortForms = {
  jkt: 'jakarta', jkrt: 'jakarta', jakpus: 'jakarta pusat', jaksel: 'jakarta selatan', jakbar: 'jakarta barat', jaktim: 'jakarta timur', jakut: 'jakarta utara',
  bdg: 'bandung', bdng: 'bandung', bgr: 'bogor', dpk: 'depok', bks: 'bekasi', bksi: 'bekasi', crb: 'cirebon', tng: 'tangerang', tgr: 'tangerang', tangsel: 'tangerang selatan',
  smg: 'semarang', slo: 'surakarta', solo: 'surakarta', jgj: 'yogyakarta', jgja: 'yogyakarta', jogja: 'yogyakarta', yogya: 'yogyakarta', diy: 'yogyakarta',
  sby: 'surabaya', sbya: 'surabaya', mlg: 'malang', dps: 'denpasar', mtr: 'mataram',
  mdn: 'medan', pdg: 'padang', pku: 'pekanbaru', btm: 'batam', plg: 'palembang', plb: 'palembang', bdl: 'bandar lampung', lpg: 'lampung',
  ptk: 'pontianak', pnk: 'pontianak', bjm: 'banjarmasin', bpn: 'balikpapan', bpp: 'balikpapan', smd: 'samarinda', smr: 'samarinda', mks: 'makassar', mksr: 'makassar', mdo: 'manado',
  tmn: 'taman', sta: 'stasiun', stsn: 'stasiun', snyn: 'senayan', kmg: 'kemang', mntg: 'menteng',
}
// "jkt sel" -> "jakarta sel"
export const expandShortForms = (text) => text.toLowerCase().split(/[\s,]+/).filter(Boolean).map((word) => (Object.hasOwn(shortForms, word) ? shortForms[word] : word)).join(' ')

const toPlace = ([name, region, lat, lng, extra = '']) => ({
  label: `${name}, ${region}`,
  coords: [lat, lng],
  name: name.toLowerCase(),
  names: `${name} ${extra}`.toLowerCase().split(/[\s()]+/).filter(Boolean),
  parts: `${name} ${region} ${extra}`.toLowerCase().split(/[\s,().]+/).filter(Boolean),
})
let places = list.map(toPlace)

// Kecamatan se-Indonesia dan kelurahan Jabodetabek (sekitar 90 KB), dimuat sekali saat formulir lokasi dibuka
let loading = null
export function loadRegions() {
  loading ??= import('./regions-data.js').then(({ default: data }) => {
    const known = new Set(places.map((place) => place.label))
    const regions = []
    let city = ''
    let area = ''
    data.split('\n').forEach((line) => {
      if (line.startsWith('#')) {
        const [name, province] = line.slice(1).split('|')
        city = name
        area = province ? `${city}, ${province}` : city
        return
      }
      let district = ''
      line.split(';').forEach((entry) => {
        const [name, point] = entry.split(':')
        const [lat, lng] = point.split(',').map((value) => value / 1000)
        // aplikasi ini berfokus di Jakarta, jadi daerah lain ditaruh setelahnya
        regions.push({ ...toPlace([name, district ? `${district}, ${city}` : area, lat, lng]), far: !city.startsWith('Jakarta') })
        district ||= name
      })
    })
    places = places.concat(regions.filter((place) => !known.has(place.label)))
  }).catch(() => { loading = null }) // gagal dimuat: tempat bawaan tetap bisa dipakai, dan dicoba lagi nanti
  return loading
}

// Jumlah huruf yang salah, kurang, lebih, atau tertukar di antara dua kata
function typos(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) rows[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
    }
  }
  return rows[a.length][b.length]
}

// Bandingkan dengan awal kata, karena pengguna bisa saja belum selesai mengetik ("jakr" -> "jakar...")
function wordTypos(typed, word) {
  if (typed[0] !== word[0]) return Infinity
  const lengths = [typed.length - 1, typed.length, typed.length + 1, word.length]
  return Math.min(...lengths.map((length) => typos(typed, word.slice(0, length))))
}

// "Mungkin maksudmu": dipakai kalau pencarian biasa tidak menemukan apa-apa
export function guessPlaces(query) {
  const words = expandShortForms(query).split(' ')
  if (!words.some((word) => word.length >= 4)) return []
  return places
    .map((place) => {
      let score = place.far ? 2 : 0
      const left = [...place.names] // satu kata pada nama hanya boleh dipakai sekali
      for (const word of words) {
        const allowed = word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0
        const scores = left.map((name) => wordTypos(word, name))
        const best = Math.min(...scores)
        if (best > allowed) return null
        left.splice(scores.indexOf(best), 1)
        // nama yang langsung diawali kata itu lebih mungkin dimaksud
        score += best * 2 + (wordTypos(word, place.names[0]) === best ? 0 : 1)
      }
      return { place, score }
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map(({ place }) => place)
}

// semua kata harus cocok di awal kata; nama yang persis sama, lalu yang diawali teks pencarian, didahulukan
export function findPlaces(query) {
  if (query.trim().length < 3) return []
  const typed = expandShortForms(query)
  const words = typed.split(' ').filter(Boolean)
  const rank = (place) => (place.name === typed ? 0 : place.name.startsWith(typed) || place.names.includes(typed) ? 1 : 2) + (place.far ? 1.5 : 0)
  return places
    .filter((place) => words.every((word) => place.parts.some((part) => part.startsWith(word))))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 5)
}
