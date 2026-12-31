# Ramein

> Ada acara di dekatmu? Ramein!

Aplikasi web untuk menemukan dan membuat acara komunitas di sekitar Jakarta.
*A React prototype for discovering nearby community events in Jakarta.*

**Coba langsung:** https://ramein-seven.vercel.app

![Tampilan Ramein](screenshot.png)

## Fitur

- Cari acara, filter kategori, urutkan (paling cepat mulai, terdekat, paling ramai)
- Pilih daerah (radius 3 km) dan lihat acara di peta
- Buat, ubah, dan hapus acara, lengkap dengan foto dan saran lokasi
- Simpan acara, ikut atau keluar, dan obrolan per acara
- Profil sendiri, dua bahasa (Indonesia dan Inggris), tampilan untuk HP dan desktop
- Tambah acara ke Google Kalender atau unduh berkas `.ics`
- Riwayat acara buatan sendiri yang sudah selesai
- Bisa dipasang di layar utama HP dan tetap terbuka saat offline

## Teknologi

React, Vite, Leaflet + OpenStreetMap, Photon (saran lokasi), localStorage, New Relic Browser (opsional), di-deploy di Vercel.

## Menjalankan di komputer

```bash
git clone https://github.com/Yosmannn/ramein.git
cd ramein
npm install
npm run dev
```

Lalu buka http://localhost:5173.

## Monitoring (opsional)

Ramein bisa mengirim data kecepatan, error JavaScript, permintaan jaringan, dan pemakaian fitur ke New Relic Browser. Tanpa pengaturan, monitoring mati dan tidak ada yang dikirim.

1. Buat aplikasi Browser bernama `Ramein` di New Relic dengan metode Copy/Paste.
2. Isi variabel di `.env.example` (di komputer: salin menjadi `.env.local`; di Vercel: Settings > Environment Variables), lalu deploy ulang.
3. Impor `monitoring/dashboard.json` di Dashboards > Import dashboard, setelah mengganti `0` pada `accountIds` dengan ID akunmu.

Yang tidak dikirim: nama, foto, judul acara, isi obrolan, dan teks lokasi. Cookie, rekaman layar, dan jejak klik dimatikan.

## Batasan (masih prototype)

- Belum ada server atau akun. Semua data tersimpan di browser masing-masing, jadi acara dan obrolan tidak terlihat oleh orang lain.
- Acara contoh dan jumlah peserta adalah data tiruan. Jarak dihitung garis lurus dari pusat Jakarta atau daerah yang dipilih.
- Tombol Report hanya menampilkan pesan, dan lampiran obrolan hanya menyimpan nama file.
- Saran lokasi khusus Indonesia. Tempat populer di Jakarta, semua kecamatan di Indonesia, dan kelurahan di Jabodetabek tersedia tanpa server, termasuk koreksi salah ketik ("jakr" menjadi Jakarta) dan singkatan ("mlg" menjadi Malang); tempat lain dicari lewat server Photon, jadi teks yang diketik dikirim ke sana.
- Kalau Photon sedang mati, lokasi di luar daftar bawaan diketik manual dan tidak muncul di peta.
- Foto dan peta membutuhkan internet.

## Case study: user testing round (December 2026)

**Problem.** The prototype worked on the happy path, but had never been tested the way a real visitor would use it.

**Investigation.** The main user journeys (join, create, edit, delete, search, save, chat, map) were run in a real browser at phone and desktop sizes, including edge cases such as full browser storage, events that had already ended, and blank input. The tests used stand-in photos, map tiles and location results.

**Key fixes**

| Issue | Fix |
| --- | --- |
| Sending a chat message with full browser storage crashed the app to a blank page | Storage writes are handled safely and the user sees a message |
| On phones, the join button covered the event location | Card actions moved to their own row |
| New events were hidden by active filters | Filters reset after publishing |
| Finished events could still be joined | Events close two hours after they start |
| An event in Surabaya was labelled "Nearby" | Distance is always calculated from coordinates |

**Result.** 16 issues fixed. All 48 automated browser checks passed on the final version. Testing and fixes were done with AI assistance (Claude).

## Kredit

- Peta dan data lokasi: © kontributor OpenStreetMap
- Koordinat tempat bawaan: Wikipedia
- Kecamatan dan kelurahan: paket npm `geografis` (MIT)
- Foto contoh: Unsplash
- Proyek ini dibuat dengan bantuan AI (Claude) sebagai sarana belajar.
