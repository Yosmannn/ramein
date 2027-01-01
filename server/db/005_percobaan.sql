-- Hitungan percobaan masuk dan daftar. Disimpan di database supaya berlaku di semua salinan server.
-- key berisi sidik email atau alamat pengunjung, bukan aslinya.
CREATE TABLE attempts (
  key       TEXT PRIMARY KEY,
  count     INT NOT NULL,
  resets_at TIMESTAMPTZ NOT NULL
);
