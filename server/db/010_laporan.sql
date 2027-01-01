-- Laporan acara. Satu orang satu laporan per acara. Judul dan pembuatnya ikut dicatat saat melapor,
-- karena acaranya bisa diubah setelah dilaporkan. status: open = belum diperiksa, dismissed = laporannya tidak terbukti.
CREATE TABLE reports (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id    INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  reporter_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL CHECK (reason IN ('scam', 'danger', 'offensive', 'spam', 'other')),
  note        TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  event_title TEXT NOT NULL,
  host_name   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, reporter_id)
);
