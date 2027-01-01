-- Mempercepat pengambilan pesan satu acara. Tanpa ini, database membaca semua pesan dari semua acara.
CREATE INDEX messages_event_id_id ON messages (event_id, id);
