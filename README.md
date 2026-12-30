# Ramein

> Ada acara di dekatmu? Ramein!

A mobile-first React event discovery prototype for nearby community activities.

## Run

```powershell
cd "E:\Project\Our Project"
npm install
npm run dev
```

Then open `http://localhost:5173`.

## Included MVP interactions

- Discover and filter events
- Save events and view them in the Saved tab
- Join or leave events
- Open event group chat and send messages
- Share planning updates
- Create a new event
- Persist events, saved state, joined state, and chat locally

## Status prototype

- Masih prototype: data disimpan lokal di browser (localStorage), belum ada backend.
- Saran lokasi hanya untuk Indonesia, memakai Photon (data OpenStreetMap). Butuh internet, dan teks yang diketik dikirim ke server Photon.
- Event contoh berlokasi di Jakarta dan hanya data tiruan.
- Peta memakai Leaflet dan tile OpenStreetMap (butuh internet). Koordinat event contoh hanya perkiraan. Event buatan sendiri muncul di peta kalau lokasinya dipilih dari saran.

- Foto kategori berasal dari Unsplash (Unsplash License) dan dimuat lewat internet.
