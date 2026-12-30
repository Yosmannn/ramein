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

## Teknologi

React, Vite, Leaflet + OpenStreetMap, Photon (saran lokasi), localStorage, di-deploy di Vercel.

## Menjalankan di komputer

```bash
git clone https://github.com/Yosmannn/ramein.git
cd ramein
npm install
npm run dev
```

Lalu buka http://localhost:5173.

## Batasan (masih prototype)

- Belum ada server atau akun. Semua data tersimpan di browser masing-masing, jadi acara dan obrolan tidak terlihat oleh orang lain.
- Acara contoh dan jumlah peserta adalah data tiruan. Jarak dihitung garis lurus dari pusat Jakarta atau daerah yang dipilih.
- Tombol Report hanya menampilkan pesan, dan lampiran obrolan hanya menyimpan nama file.
- Saran lokasi khusus Indonesia. Teks yang diketik di kolom lokasi dikirim ke server Photon.
- Foto, peta, dan saran lokasi membutuhkan internet.

## Kredit

- Peta dan data lokasi: © kontributor OpenStreetMap
- Foto contoh: Unsplash
- Proyek ini dibuat dengan bantuan AI (Claude) sebagai sarana belajar.
