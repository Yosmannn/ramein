# Ramein

[![Tes](https://github.com/Yosmannn/ramein/actions/workflows/tests.yml/badge.svg)](https://github.com/Yosmannn/ramein/actions/workflows/tests.yml)

> Ada acara di dekatmu? Ramein!

Aplikasi web untuk menemukan dan membuat acara komunitas di sekitar Jakarta.
*A React prototype for discovering nearby community events in Jakarta.*

**Coba langsung:** https://ramein-seven.vercel.app

![Tampilan Ramein](screenshot.png)

## Fitur

- Cari acara, filter kategori, urutkan (paling cepat mulai, terdekat, paling ramai)
- Lihat acara dalam 15 km dari posisimu atau dari kota yang kamu cari, di daftar atau di peta
- Buat, ubah, dan hapus acara, lengkap dengan foto dan saran lokasi
- Simpan acara, ikut atau keluar, dan obrolan per acara
- Profil sendiri, dua bahasa (Indonesia dan Inggris), tampilan untuk HP dan desktop
- Tambah acara ke Google Kalender atau unduh berkas `.ics`
- Riwayat acara buatan sendiri yang sudah selesai
- Bagikan acara lewat link: teman bisa langsung melihat, menyimpan, dan ikut
- Pengingat di dalam aplikasi mulai 3 jam sebelum acara yang diikuti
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

## Tes otomatis

67 tes [Playwright](https://playwright.dev) menjalankan Ramein di browser berukuran HP: membuat dan mengubah acara, chat, link acara, data rusak, dan tombol Kembali. GitHub menjalankannya di setiap Pull Request.

```bash
npx playwright install chromium   # sekali saja
npm run build
npm test
```

## Susunan kode

| Berkas di `src/` | Isi |
| --- | --- |
| `App.jsx` | Menyimpan data dan menghubungkan semua bagian |
| `EventCard`, `EventDetail`, `EventForm` | Kartu, detail, dan formulir acara |
| `PlaceSheet`, `location.js`, `usePlaceSearch.js` | Pilih lokasi, posisi HP, dan pencarian tempat |
| `ChatPanel`, `ChatList` | Obrolan acara contoh dan daftar obrolan |
| `LiveChat`, `useLiveChat.js` | Obrolan bersama lewat server |
| `AccountSheet`, `GoogleButton`, `useServer.js`, `api.js`, `remote.js` | Akun dan acara di server |
| `ProfilePanel`, `Welcome`, `EventReminder` | Profil, layar sambutan, pengingat |
| `events.js`, `messages.js`, `share.js`, `storage.js` | Aturan acara, isi obrolan, link, dan data tersimpan |
| `places.js`, `LocationInput` | Pencarian lokasi |

## Server (sedang dibuat)

Folder `server/` berisi API Node.js + PostgreSQL. Aplikasi belum memakainya.

| Alamat | Isi |
| --- | --- |
| `GET /events` | Acara yang belum selesai, terdekat dulu |
| `GET /events/:id` | Satu acara |
| `POST /events` | Membuat acara (harus masuk) |
| `POST /events/:id/reports` | Melaporkan acara. Setelah 3 orang berbeda melapor, acaranya disembunyikan dari umum |
| `PUT`, `DELETE /events/:id` | Mengubah dan menghapus acara (khusus penyelenggara) |
| `POST`, `DELETE /events/:id/join` | Ikut dan keluar acara (harus masuk) |
| `GET /events/:id/participants` | Nama peserta (harus masuk) |
| `GET`, `POST /events/:id/messages` | Riwayat dan kirim pesan (khusus peserta) |
| WebSocket `/live` | Mengantar pesan baru langsung ke semua peserta yang sedang tersambung |
| `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/logout-all` | Daftar, masuk, keluar, keluar dari semua HP |
| `POST /auth/google` | Masuk dengan surat keterangan (ID token) dari Google |
| `GET`, `PUT`, `DELETE /auth/me` | Melihat akun, mengganti nama, dan menghapus akun beserta isinya |
| `GET /health`, `/health/database` | Memeriksa server, dan database |

```bash
cd server
npm install
cp .env.example .env   # lalu isi DATABASE_URL
npm run dev
npm test               # memakai database sementara, bukan Neon
```

Server ini dipasang di Vercel sebagai proyek kedua dengan Root Directory `server` (lihat `server/vercel.json`). Percobaan login dibatasi 10 kali per email dalam 15 menit.

Tabelnya ada di `server/db/`: jalankan `001_tabel.sql`, `003_sesi.sql`, `004_chat.sql`, `005_percobaan.sql`, `006_rincian_acara.sql`, `007_google.sql`, `008_dibaca.sql`, `009_kategori_game.sql`, lalu `010_laporan.sql`. `002_contoh.sql` hanya untuk latihan.

### Memeriksa laporan

Belum ada halaman admin. Lihat laporan yang belum diperiksa di Neon:

```sql
SELECT event_id, event_title, host_name, reason, note, created_at FROM reports WHERE status = 'open' ORDER BY event_id, id;
```

Kalau laporannya tidak terbukti, tampilkan lagi acaranya dengan `UPDATE reports SET status = 'dismissed' WHERE event_id = ...`. Kalau terbukti, hapus acaranya.

## Monitoring (opsional)

Ramein bisa mengirim data kecepatan, error JavaScript, permintaan jaringan, dan pemakaian fitur ke New Relic Browser. Tanpa pengaturan, monitoring mati dan tidak ada yang dikirim.

1. Buat aplikasi Browser bernama `Ramein` di New Relic dengan metode Copy/Paste.
2. Isi variabel di `.env.example` (di komputer: salin menjadi `.env.local`; di Vercel: Settings > Environment Variables), lalu deploy ulang.
3. Impor `monitoring/dashboard.json` di Dashboards > Import dashboard, setelah mengganti `0` pada `accountIds` dengan ID akunmu.

Yang tidak dikirim: nama, foto, judul acara, isi obrolan, dan teks lokasi. Cookie, rekaman layar, dan jejak klik dimatikan.

## Batasan (masih prototype)

- Acara yang dibuat tanpa akun hanya tersimpan di browser itu. Acara contoh dan obrolannya juga tidak terlihat oleh orang lain.
- Belum ada lupa password, konfirmasi email, pemberitahuan pesan baru saat aplikasi ditutup, dan foto unggahan untuk acara di server.
- Acara contoh dan jumlah peserta adalah data tiruan. Jarak dihitung garis lurus dari posisi atau daerah yang dipilih.
- Lampiran obrolan hanya menyimpan nama file.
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
