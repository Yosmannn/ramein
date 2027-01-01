-- Tanda masuk (sesi). Yang disimpan hanya sidik tokennya, jadi isi tabel ini tidak bisa dipakai untuk masuk.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id),
  expires_at TIMESTAMPTZ NOT NULL
);
