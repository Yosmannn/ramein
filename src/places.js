// Tempat populer di Jakarta dan sekitarnya. Muncul tanpa internet, jadi saran tetap ada saat server Photon mati.
// Koordinat dari Wikipedia. Format: [nama, wilayah, lat, lng, kata kunci lain]
const list = [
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

const places = list.map(([name, region, lat, lng, extra = '']) => ({
  label: `${name}, ${region}`,
  coords: [lat, lng],
  name: name.toLowerCase(),
  text: `${name} ${region} ${extra}`.toLowerCase(),
}))

// semua kata harus cocok di awal kata; nama yang diawali teks pencarian didahulukan
export function findPlaces(query) {
  const typed = query.trim().toLowerCase()
  if (typed.length < 3) return []
  const words = typed.split(/[\s,]+/).filter(Boolean)
  const starts = (place) => (place.name.startsWith(typed) ? 0 : 1)
  return places
    .filter((place) => {
      const parts = place.text.split(/[\s,()]+/)
      return words.every((word) => parts.some((part) => part.startsWith(word)))
    })
    .sort((a, b) => starts(a) - starts(b))
    .slice(0, 4)
}
