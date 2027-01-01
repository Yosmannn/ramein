-- Menambah kategori Games untuk mabar, board game, dan turnamen
ALTER TABLE events
  DROP CONSTRAINT events_category_check,
  ADD CONSTRAINT events_category_check CHECK (category IN ('Outdoors', 'Fitness', 'Arts', 'Food', 'Social', 'Games'));
