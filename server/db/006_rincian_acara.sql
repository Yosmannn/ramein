-- Rincian acara yang dipakai aplikasi. Acara lama mendapat kategori Social dan deskripsi kosong.
ALTER TABLE events
  ADD COLUMN category    TEXT NOT NULL DEFAULT 'Social'
    CHECK (category IN ('Outdoors', 'Fitness', 'Arts', 'Food', 'Social')),
  ADD COLUMN description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  ADD COLUMN lat         DOUBLE PRECISION,
  ADD COLUMN lng         DOUBLE PRECISION;
