-- Nomor pesan terakhir yang sudah dibaca tiap peserta. 0 berarti belum pernah membuka obrolannya.
ALTER TABLE participants ADD COLUMN last_read_id INT NOT NULL DEFAULT 0;
