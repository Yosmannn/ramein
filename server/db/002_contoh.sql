-- Data contoh untuk latihan. Jangan dijalankan di database yang dipakai pengguna sungguhan.
INSERT INTO users (name, email, password_hash) VALUES
  ('Sari', 'sari@contoh.com', 'contoh'),
  ('Budi', 'budi@contoh.com', 'contoh');

INSERT INTO events (creator_id, title, location, starts_at, capacity) VALUES
  (1, 'Yoga', 'Taman Menteng', '2027-01-02 07:00+07', 12),
  (1, 'Nobar', 'Tebet', '2027-01-05 19:00+07', 3);

INSERT INTO participants (user_id, event_id) VALUES (1, 1), (1, 2), (2, 1), (2, 2);

INSERT INTO messages (event_id, user_id, body) VALUES
  (2, 2, 'Halo'),
  (2, 2, 'Jadi jam berapa?'),
  (2, 1, 'Jam 7 ya');
