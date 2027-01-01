-- Masuk dengan Google. google_id adalah nomor akun Google yang tidak pernah berubah, tidak seperti email.
-- Akun Google tidak punya password, jadi password_hash boleh kosong, asalkan salah satunya ada.
ALTER TABLE users
  ADD COLUMN google_id TEXT UNIQUE,
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD CONSTRAINT users_can_sign_in CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL);
