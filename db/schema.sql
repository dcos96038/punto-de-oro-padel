CREATE TABLE players (
  id uuid PRIMARY KEY,
  position bigint GENERATED ALWAYS AS IDENTITY,
  name text NOT NULL,
  side text NOT NULL CHECK (side IN ('Drive','Revés','Ambos')),
  details jsonb NOT NULL
);
CREATE UNIQUE INDEX player_name ON players (lower(name));
CREATE UNIQUE INDEX player_username ON players ((details->>'username'));
CREATE TABLE events (
  id uuid PRIMARY KEY,
  club text NOT NULL,
  day date NOT NULL,
  start_time time NOT NULL,
  courts smallint NOT NULL CHECK (courts BETWEEN 1 AND 3),
  details jsonb NOT NULL
);
CREATE TABLE registrations (
  event_id uuid REFERENCES events ON DELETE CASCADE,
  player_id uuid REFERENCES players ON DELETE CASCADE,
  position smallint NOT NULL,
  PRIMARY KEY(event_id,player_id),
  UNIQUE(event_id,position)
);
CREATE TABLE sessions (
  token text PRIMARY KEY,
  player_id uuid REFERENCES players ON DELETE CASCADE,
  is_admin boolean NOT NULL,
  expires bigint NOT NULL,
  CHECK (is_admin = (player_id IS NULL))
);
