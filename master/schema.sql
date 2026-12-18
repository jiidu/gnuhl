-- GnuHL server list: one row per game server that has announced itself
CREATE TABLE IF NOT EXISTS servers (
  url TEXT PRIMARY KEY,        -- wss://host[:port], where browsers connect
  name TEXT NOT NULL,
  motd TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL,
  protocol INTEGER NOT NULL,
  passworded INTEGER NOT NULL DEFAULT 0,
  players INTEGER NOT NULL DEFAULT 0,
  spectators INTEGER NOT NULL DEFAULT 0,
  rooms INTEGER NOT NULL DEFAULT 0,
  last_seen INTEGER NOT NULL   -- unix time in seconds
);
CREATE INDEX IF NOT EXISTS servers_last_seen ON servers (last_seen);

-- Games hosted in a player's browser (HOST): listed while the host is connected to its Game object
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,         -- the code players join with
  name TEXT NOT NULL,
  version TEXT NOT NULL,
  protocol INTEGER NOT NULL,
  passworded INTEGER NOT NULL DEFAULT 0,
  players INTEGER NOT NULL DEFAULT 0,
  spectators INTEGER NOT NULL DEFAULT 0,
  last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS games_last_seen ON games (last_seen);
