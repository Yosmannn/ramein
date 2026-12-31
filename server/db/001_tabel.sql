CREATE TABLE users (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

CREATE TABLE events (
  id         INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  creator_id INT NOT NULL REFERENCES users(id),
  title      TEXT NOT NULL,
  location   TEXT NOT NULL,
  starts_at  TIMESTAMPTZ NOT NULL,
  capacity   INT NOT NULL CHECK (capacity BETWEEN 2 AND 100)
);

CREATE TABLE participants (
  user_id   INT NOT NULL REFERENCES users(id),
  event_id  INT NOT NULL REFERENCES events(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE messages (
  id       INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id INT NOT NULL REFERENCES events(id),
  user_id  INT NOT NULL REFERENCES users(id),
  body     TEXT NOT NULL CHECK (length(body) <= 1000),
  sent_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
